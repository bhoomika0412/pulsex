import { useEffect, useRef, useState, useCallback } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import api, { cachedGet } from '../api';
import Timeline from '../components/Timeline';
import HealthProfile from '../components/HealthProfile';

const toDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, 1200 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = img.width * s;
      c.height = img.height * s;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.7));
    };
    img.onerror = () => reject(new Error('Could not read this image'));
    img.src = url;
  });

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export default function PatientDashboard({ user, logout }) {
  const [records, setRecords] = useState([]);
  const [consents, setConsents] = useState([]);
  const [audit, setAudit] = useState([]);
  const [offline, setOffline] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState('');
  const [manual, setManual] = useState(false);
  const [form, setForm] = useState({ category: 'Lab Test', testName: '', hospital: '', date: '', notes: '', fileUrl: '' });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const busy = useRef(false);

  // small and frequent: consent requests, so approvals show up quickly
  const loadConsents = useCallback(async () => {
    try {
      const c = await cachedGet('/consent/mine');
      setConsents((p) => (same(p, c.data) ? p : c.data));
    } catch {}
  }, []);

  // heavier and rare: records and audit log
  const loadAll = useCallback(async (force) => {
    if (busy.current && !force) return;
    busy.current = true;
    try {
      const [r, c, a] = await Promise.all([
        cachedGet('/records/me'),
        cachedGet('/consent/mine'),
        cachedGet('/audit/me'),
      ]);
      setRecords((p) => (same(p, r.data) ? p : r.data));
      setConsents((p) => (same(p, c.data) ? p : c.data));
      setAudit((p) => (same(p, a.data) ? p : a.data));
      setOffline(r.offline);
    } catch {}
    busy.current = false;
  }, []);

  useEffect(() => {
    loadAll();
    const fast = setInterval(() => { if (!document.hidden) loadConsents(); }, 5000);
    const slow = setInterval(() => { if (!document.hidden) loadAll(); }, 30000);
    const onVis = () => { if (!document.hidden) loadAll(); };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(fast);
      clearInterval(slow);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [loadAll, loadConsents]);

  const act = async (id, action) => {
    await api.put('/consent/' + id, { action });
    loadAll(true);
  };

  const add = async (e) => {
    e.preventDefault();
    await api.post('/records', form);
    setForm({ ...form, testName: '', notes: '', fileUrl: '' });
    loadAll(true);
  };

  const scan = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setScanning(true);
    setScanMsg('🤖 AI is reading your report... (up to 60 seconds)');
    try {
      const image = await toDataUrl(file);
      const { data } = await api.post('/records/scan', { image }, { timeout: 70000 });
      setScanMsg(`✅ Saved: ${data.testName} (${data.category}) • ${data.hospital}`);
      loadAll(true);
    } catch (err) {
      setScanMsg('❌ ' + (err.response?.data?.msg || err.message || 'Scan failed'));
    }
    setScanning(false);
    e.target.value = '';
  };

  const now = new Date();
  const pending = consents.filter((c) => c.status === 'pending');
  const active = consents.filter((c) => c.status === 'approved' && new Date(c.expiresAt) > now);

  return (
    <div className="page">
      <header>
        <h2>🩺 AyuHealth</h2>
        <button className="btn" onClick={logout}>Logout</button>
      </header>
      {offline && <div className="banner">🟠 Offline mode: showing saved records</div>}

      <div className="grid">
        <div>
          <div className="card idcard">
            <h3>Health ID</h3>
            <div className="qr"><QRCodeSVG value={user.healthId} size={160} /></div>
            <h3>{user.name}</h3>
            <p className="mono">{user.healthId}</p>
            <p className="muted">Scan at any hospital</p>
          </div>

          <div className="card">
            <h3>Consent Control</h3>
            {pending.length === 0 && active.length === 0 && <p className="muted">No requests</p>}
            {pending.map((c) => (
              <div key={c._id} className="req">
                <span className="tag warn">Pending Access</span>
                <p><b>{c.doctor?.name}</b> ({c.doctor?.hospital}) requests 24hr access to {c.scope}</p>
                <button className="btn primary" onClick={() => act(c._id, 'approve')}>Approve Access (24h)</button>
                <button className="btn danger" onClick={() => act(c._id, 'deny')}>Deny</button>
              </div>
            ))}
            {active.map((c) => (
              <div key={c._id} className="req">
                <span className="tag ok">Active</span>
                <p><b>{c.doctor?.name}</b> • expires {new Date(c.expiresAt).toLocaleString()}</p>
                <button className="btn danger" onClick={() => act(c._id, 'revoke')}>Revoke access</button>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="card">
            <h3>📷 Scan Report with AI</h3>
            <p className="muted">Take a photo of any medical report. AI reads it and adds it to your timeline.</p>
            <input type="file" accept="image/*" capture="environment" onChange={scan} disabled={scanning} />
            {scanMsg && <p>{scanMsg}</p>}
            <p className="muted link" onClick={() => setManual(!manual)}>
              {manual ? 'Hide manual entry' : 'Or enter manually instead'}
            </p>
            {manual && (
              <form onSubmit={add} className="form">
                <select value={form.category} onChange={set('category')}>
                  {['Lab Test', 'ECG', 'Echo', 'Prescription', 'Imaging'].map((c) => <option key={c}>{c}</option>)}
                </select>
                <input placeholder="Test / record name (e.g. Blood Sugar HbA1c)" value={form.testName} onChange={set('testName')} required />
                <input placeholder="Hospital" value={form.hospital} onChange={set('hospital')} required />
                <input type="date" value={form.date} onChange={set('date')} required />
                <input placeholder="Notes / result" value={form.notes} onChange={set('notes')} />
                <input placeholder="Report link (optional)" value={form.fileUrl} onChange={set('fileUrl')} />
                <button className="btn primary">Add Record</button>
              </form>
            )}
          </div>

          <HealthProfile />

          <div className="card">
            <h3>My Timeline</h3>
            <Timeline records={records} />
          </div>

          <div className="card">
            <h3>Access & Audit Log <span className="tag ok">Privacy Guard</span></h3>
            {audit.length === 0 && <p className="muted">No access yet</p>}
            {audit.map((a) => (
              <div key={a._id} className="log">
                <b>{a.doctorName}</b> ({a.hospital}) {a.action}: {a.detail}
                <span className="muted"> • {new Date(a.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}