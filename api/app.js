require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { MongoClient, ObjectId } = require('mongodb');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

const MONGO_URL = process.env.MONGO_URL || 'mongodb://mongodb:27017';
const DB_NAME = process.env.DB_NAME || 'oil_db';
const PORT = process.env.PORT || 8017;

let dbClient;
async function connectDb() {
  dbClient = new MongoClient(MONGO_URL);
  await dbClient.connect();
  console.log('API connected to MongoDB');
}
connectDb().catch(err => console.error(err));

// Helper read last N records
app.get('/api/raw', async (req, res) => {
  const limit = parseInt(req.query.limit || '200', 10);
  const db = dbClient.db(DB_NAME);
  const data = await db.collection('raw').find().sort({ _id: 1 }).limit(limit).toArray();
  res.json(data);
});

// chart raw timeseries (last N)
app.get('/api/chart', async (req, res) => {
  const limit = parseInt(req.query.limit || '200', 10);
  const db = dbClient.db(DB_NAME);

  const collections = await db.listCollections().toArray();
  const rawCollections = collections
    .filter(c => c.name.startsWith("raw"))
    .map(c => c.name);

  let allData = [];

  for (const col of rawCollections) {
    const docs = await db.collection(col)
      .find()
      .sort({ timestamp: 1 })
      .toArray();
    allData = allData.concat(docs);
  }

  // Lấy N bản ghi cuối cùng toàn hệ thống
  allData = allData.slice(-limit);

  const series = allData.map(d => ({
    timestamp: d.timestamp,
    san_luong: d.san_luong,
    nhu_cau: d.nhu_cau,
    gia_usd: d.gia_usd,
    thue: d.thue,
    chien_tranh: d.chien_tranh,
    gia_van_chuyen: d.gia_van_chuyen
  }));

  res.json(series);
});


// return analysis document (written by analysis service)
app.get('/api/analysis', async (req, res) => {
  const db = dbClient.db(DB_NAME);
  const item = await db.collection('analysis').findOne({}, { sort: { created_at: -1 } });
  res.json(item || {});
});

// return latest prediction
app.get('/api/prediction', async (req, res) => {
  const db = dbClient.db(DB_NAME);
  const item = await db.collection('prediction').findOne({}, { sort: { created_at: -1 } });
  res.json(item || {});
});

// health
app.get('/api/health', (req, res) => res.json({ ok: true }));

// optionally serve frontend if you want one image
app.use('/', express.static(path.join(__dirname, '..', 'frontend')));

app.listen(PORT, () => {
  console.log(`API server listening on port ${PORT}`);
});
