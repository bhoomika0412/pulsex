import { useEffect, useState } from 'react';
import api, { cachedGet } from '../api';
import EmergencyCard from './EmergencyCard';

const BLOOD = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function HealthProfile() {
  const [f, setF] = useState({
    bloodGroup: '', conditions: '', allergies: '', medications: '', emergencyName: '', emergencyPhone: '',
  });
  const [msg, setMsg] = useState('');
  const [key, setKey] = useState(0);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    cachedGet('/summary/me')
      .then(({ data }) => {
        const p = data.profile;
        setF({
          bloodGroup: p.bloodGroup || '',
          conditions: (p.conditions || []).join(', '),
          allergies: (p.allergies || []).join(', '),
          medications: (p.medications || []).join(', '),
          emergencyName: p.emergencyName || '',
          emergencyPhone: p.emergencyPhone || '',
        });
      })
      .catch(() => {});
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setMsg('');
    try {
      await api.put('/summary/profile', f);
      setMsg('✅ Saved. This is what a doctor sees in an emergency.');
      setKey((k) => k + 1);
    } catch (err) {
      setMsg('❌ ' + (err.response?.data?.msg || 'Could not save. Check your connection.'));
    }
  };

  return (
    <>
      <div className="card">
        <h3>🚑 Emergency health profile</h3>
        <p className="muted">Separate items with commas. Doctors see this only after you give consent.</p>
        <form onSubmit={save} className="form">
          <select value={f.bloodGroup} onChange={set('bloodGroup')}>
            {BLOOD.map((b) => <option key={b} value={b}>{b || 'Blood group (select)'}</option>)}
          </select>
          <input placeholder="Conditions (e.g. Type 2 diabetes, Hypertension)" value={f.conditions} onChange={set('conditions')} />
          <input placeholder="Allergies (e.g. Penicillin, Peanuts)" value={f.allergies} onChange={set('allergies')} />
          <input placeholder="Current medications (e.g. Metformin 500mg, Aspirin 75mg)" value={f.medications} onChange={set('medications')} />
          <input placeholder="Emergency contact name" value={f.emergencyName} onChange={set('emergencyName')} />
          <input type="tel" inputMode="numeric" placeholder="Emergency contact number (10 digits)" value={f.emergencyPhone} onChange={set('emergencyPhone')} />
          <button className="btn primary">Save profile</button>
          {msg && <p>{msg}</p>}
        </form>
      </div>
      <EmergencyCard refreshKey={key} />
    </>
  );
}