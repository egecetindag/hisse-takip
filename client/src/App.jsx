import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Plus, RefreshCw, Trash2, Settings, AlertCircle, TrendingUp, TrendingDown, Loader2 } from 'lucide-react';

const COLORS = {
  bg: '#0b0d10',
  panel: '#14171c',
  panelBorder: '#22262d',
  text: '#e7e9ec',
  textDim: '#8b929c',
  textFaint: '#5b6169',
  accentUp: '#3fb27f',
  accentUpBg: 'rgba(63,178,127,0.12)',
  accentDown: '#d9695f',
  accentDownBg: 'rgba(217,105,95,0.12)',
  accentGold: '#d6a75c',
};

const MONO = "'JetBrains Mono', 'SF Mono', ui-monospace, monospace";
const SANS = "'Inter', system-ui, -apple-system, sans-serif";
const STORAGE_KEY = 'hisse-takip:v1';

function fmtNum(n) {
  if (n === null || n === undefined || isNaN(n)) return '—';
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtPct(n) {
  if (n === null || n === undefined || isNaN(n)) return '—';
  const sign = n > 0 ? '+' : '';
  return `${sign}${n.toFixed(1)}%`;
}

async function fetchBars(symbol) {
  const res = await fetch(`/api/bars?symbol=${encodeURIComponent(symbol)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Veri çekilemedi');
  return data.bars;
}

function computeMetrics(bars, dipStart, dipEnd) {
  if (!bars || bars.length === 0) return null;
  const sorted = [...bars].sort((a, b) => (a.date < b.date ? 1 : -1));
  const current = sorted[0].close;
  const dipBars = bars.filter(b => b.date >= dipStart && b.date <= dipEnd);
  let dip = null, dipDate = null;
  if (dipBars.length > 0) {
    const lowest = dipBars.reduce((a, b) => (b.low < a.low ? b : a));
    dip = lowest.low;
    dipDate = lowest.date;
  }
  const athBar = bars.reduce((a, b) => (b.high > a.high ? b : a));
  const ath = athBar.high;
  const athDate = athBar.date;
  const dipRise = dip ? ((current - dip) / dip) * 100 : null;
  const athPotential = ((ath - current) / current) * 100;
  return { current, dip, dipDate, ath, athDate, dipRise, athPotential };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* ignore */ }
  return { stocks: [], dipStart: '2026-07-01', dipEnd: '2026-07-31' };
}

export default function App() {
  const initial = useRef(loadState());
  const [stocks, setStocks] = useState(initial.current.stocks);
  const [dipStart, setDipStart] = useState(initial.current.dipStart);
  const [dipEnd, setDipEnd] = useState(initial.current.dipEnd);
  const [showSettings, setShowSettings] = useState(false);
  const [newTicker, setNewTicker] = useState('');
  const [addError, setAddError] = useState('');
  const [refreshingAll, setRefreshingAll] = useState(false);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ stocks, dipStart, dipEnd }));
  }, [stocks, dipStart, dipEnd]);

  // Takes ticker directly instead of looking the stock up in state, so it
  // works immediately after adding a new row (before the state update has
  // committed) as well as from row buttons.
  const refreshStock = useCallback(async (id, ticker) => {
    setStocks(prev => prev.map(s => s.id === id ? { ...s, status: 'loading', error: null } : s));
    try {
      const bars = await fetchBars(ticker);
      const metrics = computeMetrics(bars, dipStart, dipEnd);
      if (!metrics) throw new Error('Veri bulunamadı');
      setStocks(prev => prev.map(s => s.id === id ? { ...s, status: 'ok', error: null, ...metrics, lastUpdated: new Date().toISOString() } : s));
    } catch (e) {
      setStocks(prev => prev.map(s => s.id === id ? { ...s, status: 'error', error: e.message } : s));
    }
  }, [dipStart, dipEnd]);

  const refreshAll = useCallback(async () => {
    setRefreshingAll(true);
    for (const s of stocks) {
      await refreshStock(s.id, s.ticker);
    }
    setRefreshingAll(false);
  }, [stocks, refreshStock]);

  const addStock = () => {
    const ticker = newTicker.trim().toUpperCase();
    if (!ticker) return;
    if (stocks.some(s => s.ticker === ticker)) {
      setAddError('Bu sembol zaten listede.');
      return;
    }
    setAddError('');
    const newStock = { id: `${ticker}-${Date.now()}`, ticker, status: 'loading', error: null,
      current: null, dip: null, ath: null, dipRise: null, athPotential: null };
    setStocks(prev => [...prev, newStock]);
    setNewTicker('');
    refreshStock(newStock.id, ticker);
  };

  const removeStock = (id) => setStocks(prev => prev.filter(s => s.id !== id));

  return (
    <div style={{ background: COLORS.bg, color: COLORS.text, fontFamily: SANS, minHeight: '100vh', padding: '40px 20px' }}>
      <div style={{ maxWidth: 780, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
          <div>
            <div style={{ fontSize: 12, letterSpacing: '0.12em', color: COLORS.textFaint, textTransform: 'uppercase', marginBottom: 4 }}>
              Yarı İletken Portföyü
            </div>
            <h1 style={{ fontSize: 22, fontWeight: 600, margin: 0 }}>Dip → Şu An → ATH Takibi</h1>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={refreshAll} disabled={refreshingAll || stocks.length === 0} style={btnStyle}>
              <RefreshCw size={14} className={refreshingAll ? 'animate-spin' : ''} /> Tümünü Yenile
            </button>
            <button onClick={() => setShowSettings(v => !v)} style={{ ...btnStyle, padding: '8px 10px' }}>
              <Settings size={14} />
            </button>
          </div>
        </div>

        {showSettings && (
          <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.panelBorder}`, borderRadius: 10, padding: 18, marginBottom: 20 }}>
            <div style={{ fontSize: 13, color: COLORS.textDim, marginBottom: 12 }}>Dip aralığı</div>
            <div style={{ display: 'flex', gap: 12 }}>
              <label style={{ fontSize: 12, color: COLORS.textFaint, flex: 1 }}>
                Başlangıç
                <input type="date" value={dipStart} onChange={e => setDipStart(e.target.value)} style={inputStyle} />
              </label>
              <label style={{ fontSize: 12, color: COLORS.textFaint, flex: 1 }}>
                Bitiş
                <input type="date" value={dipEnd} onChange={e => setDipEnd(e.target.value)} style={inputStyle} />
              </label>
            </div>
            <div style={{ fontSize: 11.5, color: COLORS.textFaint, marginTop: 10, lineHeight: 1.5 }}>
              Veri, arka plandaki Express sunucusu üzerinden Yahoo Finance'ten (key gerektirmez) çekiliyor.
              ATH, son 2 yıllık günlük barların en yükseği olarak hesaplanıyor.
            </div>
          </div>
        )}

        {stocks.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '48px 0', color: COLORS.textFaint, fontSize: 13 }}>
            Henüz hisse eklenmedi. Aşağıdan bir sembol gir ve ekle.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr 1fr 1fr 1fr 1fr 60px', gap: 8, padding: '0 14px', fontSize: 10.5, color: COLORS.textFaint, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              <div>Sembol</div><div>Dip</div><div>Şu An</div><div>ATH (2y)</div><div>Dipten Yükseliş</div><div>ATH'e Potansiyel</div><div></div>
            </div>
            {stocks.map(s => <StockRow key={s.id} stock={s} onRefresh={() => refreshStock(s.id, s.ticker)} onRemove={() => removeStock(s.id)} />)}
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, marginTop: 20 }}>
          <input type="text" value={newTicker}
            onChange={e => { setNewTicker(e.target.value); setAddError(''); }}
            onKeyDown={e => { if (e.key === 'Enter') addStock(); }}
            placeholder="Sembol gir (ör. MU, SNDK, WDC)"
            style={{ ...inputStyle, margin: 0, flex: 1 }} />
          <button onClick={addStock} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 16px', borderRadius: 8, background: COLORS.accentGold, border: 'none', color: '#1a1207', fontWeight: 600, fontSize: 13, cursor: 'pointer' }}>
            <Plus size={15} /> Ekle
          </button>
        </div>
        {addError && <div style={{ fontSize: 12, color: COLORS.accentDown, marginTop: 6 }}>{addError}</div>}
      </div>
    </div>
  );
}

const btnStyle = { display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8, background: COLORS.panel, border: `1px solid ${COLORS.panelBorder}`, color: COLORS.text, cursor: 'pointer', fontSize: 13 };
const inputStyle = { display: 'block', width: '100%', marginTop: 6, padding: '9px 10px', borderRadius: 7, background: '#1a1e24', border: `1px solid ${COLORS.panelBorder}`, color: COLORS.text, fontSize: 13, fontFamily: SANS, outline: 'none', boxSizing: 'border-box' };
const iconBtnStyle = { display: 'flex', alignItems: 'center', justifyContent: 'center', width: 24, height: 24, borderRadius: 6, background: 'transparent', border: `1px solid ${COLORS.panelBorder}`, color: COLORS.textFaint, cursor: 'pointer' };

function StockRow({ stock, onRefresh, onRemove }) {
  const s = stock;
  const rising = s.dipRise !== null && s.dipRise !== undefined && s.dipRise >= 0;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr 1fr 1fr 1fr 1fr 60px', gap: 8, alignItems: 'center', background: COLORS.panel, border: `1px solid ${COLORS.panelBorder}`, borderRadius: 10, padding: '12px 14px' }}>
      <div>
        <div style={{ fontWeight: 600, fontSize: 14 }}>{s.ticker}</div>
        {s.status === 'error' && <div style={{ fontSize: 10.5, color: COLORS.accentDown, marginTop: 2, display: 'flex', gap: 4, alignItems: 'center' }}><AlertCircle size={10} /> {s.error}</div>}
        {s.status === 'ok' && s.dipDate && <div style={{ fontSize: 10, color: COLORS.textFaint, marginTop: 2, fontFamily: MONO }}>dip: {s.dipDate}</div>}
      </div>
      {s.status === 'loading' ? (
        <div style={{ gridColumn: '2 / 7', display: 'flex', alignItems: 'center', gap: 8, color: COLORS.textFaint, fontSize: 12 }}>
          <Loader2 size={13} className="animate-spin" /> güncelleniyor…
        </div>
      ) : s.status === 'error' ? <div style={{ gridColumn: '2 / 7' }} /> : (
        <>
          <div style={{ fontFamily: MONO, fontSize: 13, color: COLORS.textDim }}>{fmtNum(s.dip)}</div>
          <div style={{ fontFamily: MONO, fontSize: 13 }}>{fmtNum(s.current)}</div>
          <div style={{ fontFamily: MONO, fontSize: 13, color: COLORS.accentGold }}>{fmtNum(s.ath)}</div>
          <div>
            <span style={{ fontFamily: MONO, fontSize: 12.5, padding: '3px 8px', borderRadius: 6, background: rising ? COLORS.accentUpBg : COLORS.accentDownBg, color: rising ? COLORS.accentUp : COLORS.accentDown, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              {rising ? <TrendingUp size={11} /> : <TrendingDown size={11} />} {fmtPct(s.dipRise)}
            </span>
          </div>
          <div style={{ fontFamily: MONO, fontSize: 12.5, color: COLORS.accentGold }}>{fmtPct(s.athPotential)}</div>
        </>
      )}
      <div style={{ display: 'flex', gap: 4, justifySelf: 'end' }}>
        <button onClick={onRefresh} title="Yenile" style={iconBtnStyle}><RefreshCw size={12} /></button>
        <button onClick={onRemove} title="Sil" style={iconBtnStyle}><Trash2 size={12} /></button>
      </div>
    </div>
  );
}
