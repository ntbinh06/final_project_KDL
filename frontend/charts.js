const API_BASE = 'http://localhost:8017';

async function loadSeries() {
  const res = await fetch(`${API_BASE}/api/chart?limit=200`);
  return await res.json();
}

async function loadPrediction() {
  const res = await fetch(`${API_BASE}/api/prediction`);
  return await res.json();
}

function toLabels(data) {
  return data.map(d => new Date(d.timestamp).toLocaleString());
}

function series(data, key) {
  return data.map(d => (d[key] !== undefined && d[key] !== null) ? d[key] : null);
}

async function draw() {
  const data = await loadSeries();
  if (!data || !data.length) {
    document.body.insertAdjacentHTML('beforeend', '<p>No data yet. Wait ingestion run.</p>');
    return;
  }
  const labels = toLabels(data);

  const priceCtx = document.getElementById('priceChart').getContext('2d');
  new Chart(priceCtx, {
    type: 'line',
    data: { labels, datasets: [{ label: 'Gia USD', data: series(data,'gia_usd'), tension:0.2 }] }
  });

  const prodCtx = document.getElementById('prodChart').getContext('2d');
  new Chart(prodCtx, {
    type: 'line',
    data: { labels, datasets: [{ label: 'San luong', data: series(data,'san_luong'), tension:0.2 }] }
  });

  const demandCtx = document.getElementById('demandChart').getContext('2d');
  new Chart(demandCtx, {
    type: 'line',
    data: { labels, datasets: [{ label: 'Nhu cau', data: series(data,'nhu_cau'), tension:0.2 }] }
  });

  const taxCtx = document.getElementById('taxChart').getContext('2d');
  new Chart(taxCtx, {
    type: 'bar',
    data: { labels, datasets: [{ label: 'Thue', data: series(data,'thue') }] }
  });

  const riskCtx = document.getElementById('riskChart').getContext('2d');
  new Chart(riskCtx, {
    type: 'line',
    data: { labels, datasets: [{ label: 'Chien tranh', data: series(data,'chien_tranh'), tension:0.2 }] }
  });

  const shipCtx = document.getElementById('shipChart').getContext('2d');
  new Chart(shipCtx, {
    type: 'line',
    data: { labels, datasets: [{ label: 'Gia van chuyen container', data: series(data,'gia_van_chuyen'), tension:0.2 }] }
  });

  // prediction
  const pred = await loadPrediction();
  const predEl = document.getElementById('prediction');
  if (pred && pred.pred_next_day_price) {
    predEl.innerText = `Giá dự đoán ngày mai: ${pred.pred_next_day_price.toFixed(2)} (USD) - created_at: ${new Date(pred.created_at).toLocaleString()}`;
  } else {
    predEl.innerText = 'Chưa có dự đoán.';
  }
}

draw();
setInterval(draw, 2*60*1000);
