import { useEffect, useState } from 'react';
import api, { cachedGet } from '../api';
import Timeline from '../components/Timeline';
import QRScanner from '../components/QRScanner';
import EmergencyCard from '../components/EmergencyCard';

export default function DoctorPortal({ user, logout }) {
  const [hid, setHid] = useState('');
  const [pt, setPt] = useState(null);
  const [records, setRecords] = useState([]);
  const [offline, setOffline] = useState(false);
  const [order, setOrder] = useState('');
  const [dup, setDup] = useState(null);
  const [saved, setSaved] = useState(0);
  const [msg, setMsg] = useState('');
  const [scanning, setScanning] = useState(false);

  const search = async (id = hid) => {
    const clean = String(id).trim();
    if (!clean) return setMsg('Enter or scan a patient Health ID');
    try {
      const { data, offline: o } = await cachedGet('/consent/status/' + encodeURIComponent(clean));
      setPt(data);
      setOffline(o);
      if (!o) setMsg('');
    } catch (e) {
      setPt(null);
      setMsg(e.response?.data?.msg || 'Patient not found');
    }
  };

  useEffect(() => {
    if (pt?.status === 'approved') {
      cachedGet('/records/patient/' + pt.patient._id)
        .then((r) => {
          setRecords(r.data);
          setOffline((o) => o || r.offline);
        })
        .catch(() => {});
    } else setRecords([]);
  }, [pt]);

  useEffect(() => {
    if (pt?.status !== 'pending') return;
    const t = setInterval(() => search(pt.patient.healthId), 4000);
    return () => clearInterval(t);
  }, [pt]);

  const requestAccess = async () => {
    await api.post('/consent/request', { healthId: pt.patient.healthId });
    search(pt.patient.healthId);
  };

  const place = async (override) => {
    await api.post('/orders', { patientId: pt.patient._id, testName: order, override: !!override });
    setMsg('✅ Test ordered: ' + order);
    setOrder('');
    setDup(null);
  };

  const check = async (e) => {
    e.preventDefault();
    const { data } = await api.post('/orders/check', { patientId: pt.patient._id, testName: order });
    data.duplicate ? setDup(data) : place(false);
  };

  const viewReport = () => {
    setSaved((s) => s + dup.cost);
    setMsg(`♻️ Repeat avoided. Existing report: ${dup.record.testName} (${dup.record.hospital})`);
    setDup(null);
    setOrder('');
    document.getElementById('timeline')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="page">
      <header>
        <h2>🩺 AyuHealth Doctor Portal</h2>
        <div>
          <span className="muted">{user.name} • {user.hospital} </span>
          <button className="btn" onClick={logout}>Logout</button>
        </div>
      </header>
      {offline && <div className="banner">🟠 Offline-First: showing saved records</div>}
      {saved > 0 && <div className="banner ok">💰 Saved ₹{saved} by avoiding repeat tests</div>}

      <div className="card">
        <form className="row" onSubmit={(e) => { e.preventDefault(); search(); }}>
          <input placeholder="Enter patient Health ID" value={hid} onChange={(e) => setHid(e.target.value)} />
          <button className="btn primary">Search</button>
          <button type="button" className="btn" onClick={() => setScanning(true)}>📷 Scan QR</button>
        </form>
        {msg && <p>{msg}</p>}
      </div>

      {pt && (
        <>
          <div className="card">
            <h3>{pt.patient.name}</h3>
            <p className="mono">ID: {pt.patient.healthId}</p>
            {['none', 'denied', 'revoked', 'expired'].includes(pt.status) && (
              <>
                <p className="muted">Access: {pt.status}. Patient consent needed.</p>
                <button className="btn primary" onClick={requestAccess}>Request Access</button>
              </>
            )}
            {pt.status === 'pending' && <p>⏳ Waiting for patient approval...</p>}
            {pt.status === 'approved' && <span className="tag ok">Access approved until {new Date(pt.expiresAt).toLocaleString()}</span>}
          </div>

          {pt.status === 'approved' && (
            <>
              <EmergencyCard patientId={pt.patient._id} />
              <div className="card">
                <h3>Doctor Orders</h3>
                <form className="row" onSubmit={check}>
                  <input placeholder="Order a test (e.g. HbA1c, ECG, Lipid Profile)" value={order} onChange={(e) => setOrder(e.target.value)} required />
                  <button className="btn primary">Create Order</button>
                </form>
              </div>
              <div className="card">
                <h3>Unified Chronological Timeline</h3>
                <Timeline records={records} />
              </div>
            </>
          )}
        </>
      )}

      {dup && (
        <div className="modal">
          <div className="card alert">
            <h3>⚠️ Duplicate Test Alert</h3>
            <p>
              <b>{dup.record.testName}</b> was done <b>{dup.daysAgo} days ago</b> at {dup.record.hospital}.
            </p>
            {dup.record.notes && <p className="muted">Result: {dup.record.notes}</p>}
            <p>View existing report instead of reordering?</p>
            <button className="btn" onClick={viewReport}>View Report</button>
            <button className="btn primary" onClick={() => place(true)}>Order Anyway</button>
          </div>
        </div>
      )}

      {scanning && (
        <QRScanner
          onClose={() => setScanning(false)}
          onScan={(text) => {
            setScanning(false);
            setHid(text.trim());
            search(text);
          }}
        />
      )}
    </div>
  );
}