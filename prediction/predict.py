import os
import time
from datetime import datetime, timedelta
import pandas as pd
from pymongo import MongoClient
from sklearn.linear_model import LinearRegression
import numpy as np

MONGO_URL = os.getenv('MONGO_URL', 'mongodb://mongodb:27017')
DB_NAME = os.getenv('DB_NAME', 'oil_db')
client = MongoClient(MONGO_URL)
db = client[DB_NAME]

def load_series():
    docs = list(db.raw.find().sort('_id', 1))
    if not docs:
        return pd.Series(dtype=float)
    df = pd.DataFrame(docs)
    df['timestamp'] = pd.to_datetime(df['timestamp'])
    df = df.set_index('timestamp').sort_index()
    return df['gia_usd'].astype(float)

def predict_next():
    s = load_series().dropna()
    if len(s) < 10:
        print('Not enough data for prediction')
        return None
    # simple lag features
    df = pd.DataFrame({'y': s})
    for lag in range(1,6):
        df[f'lag{lag}'] = df['y'].shift(lag)
    df = df.dropna()
    X = df[[f'lag{l}' for l in range(1,6)]].values
    y = df['y'].values
    model = LinearRegression()
    model.fit(X,y)
    last = s.tail(5).values.reshape(1,-1)
    pred = model.predict(last)[0]
    return float(pred)

def write_prediction(val):
    doc = {
        'created_at': datetime.utcnow(),
        'pred_next_day_price': val
    }
    db.prediction.insert_one(doc)
    print('Prediction stored', val)

if __name__ == '__main__':
    while True:
        try:
            pred = predict_next()
            if pred is not None:
                write_prediction(pred)
        except Exception as e:
            print('Prediction error', e)
        time.sleep(60*5)
