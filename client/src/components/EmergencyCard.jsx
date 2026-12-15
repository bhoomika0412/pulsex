import { useEffect, useState } from 'react';
import { cachedGet } from '../api';

const day = (d) => (d ? new Date(d).toLocaleDateString() : '');

function Tags({ items, empty, danger }) {
  if (!items || items.length === 0) return <span className="muted">{empty}</span>;
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
      {items.map((i) => (
        <span
          key={i}
          className="tag"
          style={danger ? { background: '#e53935', color: '#fff' } : undefined}
        >
          {i}
        </span>
      ))}
    </div>
  );
}

function Latest({ label, r }) {
  return (
    <div style={{ flex: '1 1 200px', minWidth: 0 }}>
      <b>{label}</b>
      {r ? (
        <>
          <p style={{ margin: '4px 0' }}>{r.notes || r.testName}</p>
          <p className="muted" style={{ margin: 0 }}>{r.hospital} • {day(r.date)}</p>
        </>
      ) : (
        <p className="muted" style={{ margin: '4px 0' }}>No record yet</p>
      )}
    </div>
  );
}

// patientId given: doctor view. No patientId: patient's own preview.
export default function EmergencyCard({ patientId, refreshKey }) {
  const [s, setS] = useState(null);
  const [offline, setOffline] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    let alive = true;
    const url = patientId ? '/summary/patient/' + patientId : '/summary/me';
    cachedGet(url)
      .then((r) => {
        if (!alive) return;
        setS(r.data);
        setOffline(r.offline);
        setErr('');
      })
      .catch((e) => alive && setErr(e.response?.data?.msg || 'Could not load the emergency summary'));
    return () => { alive = false; };
  }, [patientId, refreshKey]);

  const box = { border: '2px solid #e53935' };

  if (err) return <div className="card" style={box}><p className="err">{err}</p></div>;
  if (!s) return <div className="card" style={box}><p className="muted">Loading emergency summary...</p></div>;

  const p = s.profile;
  return (
    <div className="card" style={box}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0, color: '#e53935' }}>🚑 Emergency Summary</h3>
        {offline && <span className="tag warn">Offline copy</span>}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 16, margin: '12px 0', flexWrap: 'wrap' }}>
        <div>
          <b style={{ fontSize: 18 }}>{s.patient.name}</b>
          <p className="mono" style={{ margin: 0 }}>{s.patient.healthId}</p>
        </div>
        <div
          style={{
            background: '#e53935', color: '#fff', borderRadius: 12,
            padding: '6px 16px', fontSize: 22, fontWeight: 700,
          }}
        >
          {p.bloodGroup || '?'}
        </div>
      </div>

      <p style={{ marginBottom: 4 }}><b>⚠️ Allergies</b></p>
      <Tags items={p.allergies} empty="None reported" danger />

      <p style={{ marginBottom: 4 }}><b>🩺 Conditions</b></p>
      <Tags items={p.conditions} empty="None reported" />

      <p style={{ marginBottom: 4 }}><b>💊 Current medications</b></p>
      <Tags items={p.medications} empty="None reported" />

      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 16 }}>
        <Latest label="❤️ Latest ECG" r={s.latestECG} />
        <Latest label="🫀 Latest Echo" r={s.latestEcho} />
        <Latest label="📄 Latest prescription" r={s.latestPrescription} />
      </div>

      <p style={{ marginTop: 16 }}>
        <b>📞 Emergency contact:</b>{' '}
        {p.emergencyName || p.emergencyPhone ? (
          <>
            {p.emergencyName} {p.emergencyPhone && <a href={'tel:+91' + p.emergencyPhone}>+91 {p.emergencyPhone}</a>}
          </>
        ) : (
          <span className="muted">Not added</span>
        )}
      </p>
      <p className="muted" style={{ marginBottom: 0 }}>Built from {s.totalRecords} records across hospitals</p>
    </div>
  );
}