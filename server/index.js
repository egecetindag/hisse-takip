import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(cors());

const YF_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36',
};

// GET /api/bars?symbol=MU  -> daily OHLC bars for the last ~2 years
app.get('/api/bars', async (req, res) => {
  const symbol = (req.query.symbol || '').trim().toUpperCase();
  if (!symbol) return res.status(400).json({ error: 'symbol gerekli' });

  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=2y&interval=1d`;

  try {
    const yfRes = await fetch(url, { headers: YF_HEADERS });
    if (!yfRes.ok) {
      return res.status(yfRes.status).json({ error: `Yahoo Finance ${yfRes.status} döndürdü` });
    }
    const data = await yfRes.json();
    const result = data?.chart?.result?.[0];
    if (!result) {
      const errMsg = data?.chart?.error?.description || 'Sembol bulunamadı';
      return res.status(404).json({ error: errMsg });
    }

    const timestamps = result.timestamp || [];
    const quote = result.indicators?.quote?.[0] || {};
    const bars = timestamps.map((t, i) => ({
      date: new Date(t * 1000).toISOString().slice(0, 10),
      open: quote.open?.[i] ?? null,
      high: quote.high?.[i] ?? null,
      low: quote.low?.[i] ?? null,
      close: quote.close?.[i] ?? null,
    })).filter(b => b.close !== null && b.high !== null && b.low !== null);

    res.json({ symbol, bars, currency: result.meta?.currency, exchangeName: result.meta?.exchangeName });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Veri çekilemedi: ' + e.message });
  }
});

const PORT = process.env.PORT || 3001;

// In production, serve the built React app from the same service
// (client/dist gets created by `npm run build`).
const clientDist = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(clientDist));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  res.sendFile(path.join(clientDist, 'index.html'));
});

app.listen(PORT, () => console.log(`Listening on port ${PORT}`));
