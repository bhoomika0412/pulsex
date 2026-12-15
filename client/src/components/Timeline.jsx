import { useMemo, useState } from 'react';
import api from '../api';

const CATS = ['Prescription', 'Lab Test', 'ECG', 'Echo', 'Imaging'];
const box = { flex: '1 1 150px', minWidth: 0 };

export default function Timeline({ records }) {
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const [hospital, setHospital] = useState('All');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState('new');
  const [img, setImg] = useState(null);

  const hospitals = useMemo(
    () => [...new Set(records.map((r) => r.hospital).filter(Boolean))].sort(),
    [records]
  );
  const count = (c) => records.filter((r) => r.category === c).length;

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    const start = from ? new Date(from + 'T00:00:00') : null;
    const end = to ? new Date(to + 'T23:59:59') : null;
    return records
      .filter((r) => cat === 'All' || r.category === cat)
      .filter((r) => hospital === 'All' || r.hospital === hospital)
      .filter((r) => !start || new Date(r.date) >= start)
      .filter((r) => !end || new Date(r.date) <= end)
      .filter((r) =>
        !term || [r.testName, r.notes, r.hospital, r.category].some((v) => (v || '').toLowerCase().includes(term))
      )
      .sort((a, b) => (sort === 'new' ? new Date(b.date) - new Date(a.date) : new Date(a.date) - new Date(b.date)));
  }, [records, cat, hospital, from, to, q, sort]);

  const filtered = cat !== 'All' || hospital !== 'All' || from || to || q.trim();
  const clear = () => { setCat('All'); setHospital('All'); setFrom(''); setTo(''); setQ(''); };

  const open = async (id) => {
    try {
      const { data } = await api.get(`/records/${id}/image`);
      if (data.image) setImg(data.image);
    } catch {
      alert('Report photo not available');
    }
  };

  return (
    <div id="timeline">
      <div className="chips">
        <button className={'chip ' + (cat === 'All' ? 'on' : '')} onClick={() => setCat('All')}>
          All ({records.length})
        </button>
        {CATS.map((c) => (
          <button key={c} className={'chip ' + (cat === c ? 'on' : '')} onClick={() => setCat(c)}>
            {c} ({count(c)})
          </button>
        ))}
      </div>

      <div className="row" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
        <input style={box} placeholder="Search test, result, hospital..." value={q} onChange={(e) => setQ(e.target.value)} />
        <select style={box} value={hospital} onChange={(e) => setHospital(e.target.value)}>
          <option value="All">All hospitals</option>
          {hospitals.map((h) => <option key={h} value={h}>{h}</option>)}
        </select>
        <label className="muted" style={box}>From
          <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="muted" style={box}>To
          <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </label>
        <select style={box} value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="new">Newest first</option>
          <option value="old">Oldest first</option>
        </select>
      </div>

      <p className="muted">
        Showing {list.length} of {records.length} records
        {filtered && <span className="link" onClick={clear}> • Clear filters</span>}
      </p>

      {records.length === 0 && <p className="muted">No records yet</p>}
      {records.length > 0 && list.length === 0 && <p className="muted">No records match these filters</p>}

      <div className="tl">
        {list.map((r) => (
          <div className="tl-item" key={r._id}>
            <div className="dot" />
            <div className="card">
              <span className="tag">{r.category}</span>
              {r.source === 'ai-scan' && <span className="tag ok"> AI scanned</span>}
              <h4>{r.testName}</h4>
              <p className="muted">
                {r.hospital} • {new Date(r.date).toLocaleDateString()}
              </p>
              {r.notes && <p>{r.notes}</p>}
              {r.source === 'ai-scan' && (
                <button className="btn" onClick={() => open(r._id)}>View original report</button>
              )}
              {r.fileUrl && <a href={r.fileUrl} target="_blank" rel="noreferrer">Open report</a>}
            </div>
          </div>
        ))}
      </div>

      {img && (
        <div className="modal" onClick={() => setImg(null)}>
          <img src={img} alt="report" style={{ maxWidth: '90%', maxHeight: '90%', borderRadius: 12 }} />
        </div>
      )}
    </div>
  );
}
