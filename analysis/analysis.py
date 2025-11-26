import os
import time
from datetime import datetime
import pandas as pd
from pymongo import MongoClient

MONGO_URL = os.getenv('MONGO_URL', 'mongodb://mongodb:27017')
DB_NAME = os.getenv('DB_NAME', 'oil_db')

client = MongoClient(MONGO_URL)
db = client[DB_NAME]

def load_raw():
    docs = list(db.raw.find().sort('_id', 1))
    if not docs:
        return pd.DataFrame()
    df = pd.DataFrame(docs)
    # ensure timestamp as datetime
    df['timestamp'] = pd.to_datetime(df['timestamp'])
    df = df.set_index('timestamp').sort_index()
    return df

def compute_resampled(df):
    # resample daily and monthly
    res_daily = df.resample('D').mean()
    res_month = df.resample('M').mean()
    return res_daily, res_month

def compute_seasonal(series):
    try:
        from statsmodels.tsa.seasonal import seasonal_decompose
        res = seasonal_decompose(series.dropna(), model='additive', period=30)
        return {
            'trend': res.trend.dropna().to_json(date_format='iso'),
            'seasonal': res.seasonal.dropna().to_json(date_format='iso'),
            'resid': res.resid.dropna().to_json(date_format='iso')
        }
    except Exception as e:
        return {'error': str(e)}

def compute_correlation(df):
    try:
        return df[['san_luong','nhu_cau','gia_usd','thue','chien_tranh','gia_van_chuyen']].corr().to_dict()
    except Exception as e:
        return {}

def run_analysis_once():
    df = load_raw()
    if df.empty:
        print("No data to analyze")
        return
    res_daily, res_month = compute_resampled(df)
    corr = compute_correlation(df)
    seasonal = {}
    if 'gia_usd' in df.columns:
        seasonal['gia_usd'] = compute_seasonal(df['gia_usd'])
    doc = {
        'created_at': datetime.utcnow(),
        'points': int(len(df)),
        'daily_mean': res_daily.tail(30).to_dict(orient='index'),
        'monthly_mean': res_month.tail(12).to_dict(orient='index'),
        'correlation': corr,
        'seasonal': seasonal
    }
    db.analysis.insert_one(doc)
    print('Analysis written at', datetime.utcnow())

if __name__ == '__main__':
    # run immediate then every 5 minutes
    run_analysis_once()
    while True:
        time.sleep(60*5)
        try:
            run_analysis_once()
        except Exception as e:
            print('Analysis error', e)
