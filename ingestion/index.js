require('dotenv').config();
const axios = require('axios');
const { MongoClient } = require('mongodb');
const cron = require('node-cron');

const MONGO_URL = process.env.MONGO_URL || "mongodb://mongodb:27017";
const DB_NAME = process.env.DB_NAME || "oil_db";
const API_URL = process.env.OIL_API_URL;

if (!API_URL) {
  console.error("❌ ERROR: Missing OIL_API_URL in .env");
  process.exit(1);
}

async function fetchAndStore() {
  console.log("🔗 Fetching data from:", API_URL);

  try {
    const resp = await axios.get(API_URL, { timeout: 15000 });

    // Finnhub trả format:
    // { c:69.25, d:-1.17, dp:-1.6615, h:69.49, l:68.26, o:68.95, pc:70.42, t:1764104400 }
    const data = resp.data;
    console.log("📩 API response:", data);

    if (!data || !data.c) {
      console.error("❌ Finnhub returned invalid data", data);
      return;
    }

    // Lưu theo tháng (YYYY-MM)
    const now = new Date();
    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    const record = {
      timestamp: now.toISOString(),
      month: monthKey,
      gia_usd: data.c,      // current price
      open: data.o,
      high: data.h,
      low: data.l,
      change: data.d,
      percent_change: data.dp,
      previous_close: data.pc,
      unix_time: data.t,

      // mock thêm để vẽ biểu đồ nhiều line
      san_luong: Math.random() * 1000,
      nhu_cau: Math.random() * 500,
      thue: Math.random() * 100,
      chien_tranh: Math.random() * 50,
      gia_van_chuyen: Math.random() * 200,

      raw: data
    };

    const client = new MongoClient(MONGO_URL);
    await client.connect();

    const db = client.db(DB_NAME);

    // Lưu vào collection theo tháng (VD: raw_2025_01)
    const collectionName = `raw_${monthKey.replace("-", "_")}`;

    await db.collection(collectionName).insertOne(record);
    await client.close();

    console.log(`✅ Saved to ${collectionName} at ${record.timestamp}, price: ${record.gia_usd}`);
  } catch (err) {
    if (err.response) {
      console.error("❌ HTTP error:", err.response.status, err.response.data);
    } else if (err.request) {
      console.error("❌ No response:", err.request);
    } else {
      console.error("❌ Ingestion error:", err.message);
    }
  }
}

// chạy ngay khi start container
fetchAndStore();

// cron chạy mỗi 5 phút
cron.schedule("*/5 * * * *", () => {
  console.log("⏰ Cron run:", new Date().toISOString());
  fetchAndStore();
});
