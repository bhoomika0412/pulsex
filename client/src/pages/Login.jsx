import { useState } from 'react';
import api from '../api';

export default function Login({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [role, setRole] = useState('patient');
  const [f, setF] = useState({ name: '', email: '', password: '', confirm: '', hospital: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const pick = (r) => { setRole(r); setErr(''); };
  const flip = () => { setMode(mode === 'login' ? 'register' : 'login'); setErr(''); };

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (mode === 'register' && f.password !== f.confirm) return setErr('Passwords do not match');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/' + mode, {
        name: f.name, email: f.email, password: f.password, hospital: f.hospital, role,
      });
      onAuth(data);
    } catch (e) {
      setErr(e.response?.data?.msg || (e.response ? 'Something went wrong' : 'Cannot reach the server. Check your connection.'));
      setBusy(false);
    }
  };

  return (
    <div className="center">
      <form className="card auth" onSubmit={submit}>
        <h1>AyuHealth Unified</h1>
        <p className="muted">One Health ID. Your records, your consent.</p>

        <div className="chips">
          <button type="button" className={'chip ' + (role === 'patient' ? 'on' : '')} onClick={() => pick('patient')}>I'm a Patient</button>
          <button type="button" className={'chip ' + (role === 'doctor' ? 'on' : '')} onClick={() => pick('doctor')}>I'm a Doctor</button>
        </div>

        <h3 style={{ margin: 0 }}>{mode === 'login' ? 'Login' : 'Create'} {role} account</h3>

        {mode === 'register' && (
          <>
            <input placeholder={role === 'doctor' ? 'Dr. full name' : 'Full name'} value={f.name} onChange={set('name')} required />
            {role === 'doctor' && (
              <input placeholder="Hospital / clinic name" value={f.hospital} onChange={set('hospital')} required />
            )}
          </>
        )}
        <input type="email" placeholder="Email" value={f.email} onChange={set('email')} required />
        <input type="password" placeholder="Password (min 6 characters)" value={f.password} onChange={set('password')} required />
        {mode === 'register' && (
          <input type="password" placeholder="Confirm password" value={f.confirm} onChange={set('confirm')} required />
        )}

        {err && <p className="err">{err}</p>}
        <button className="btn primary" disabled={busy}>
          {busy ? 'Please wait...' : mode === 'login' ? 'Login' : 'Register'}
        </button>
        <p className="muted link" onClick={flip}>
          {mode === 'login' ? 'New here? Create an account' : 'Have an account? Login'}
        </p>
        {mode === 'register' && role === 'patient' && (
          <p className="muted">You'll get your own Health ID and QR code right after registering.</p>
        )}
      </form>
    </div>
  );
}