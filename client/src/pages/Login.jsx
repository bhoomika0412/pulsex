import { useState } from 'react';
import api from '../api';
import './login.css';

const Tick = () => (
  <span className="lg-tick">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  </span>
);

export default function Login({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [role, setRole] = useState('patient');
  const [f, setF] = useState({ name: '', email: '', password: '', hospital: '' });
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr('');
    try {
      const { data } = await api.post('/auth/' + mode, { ...f, role });
      onAuth(data);
    } catch (e) {
      setErr(e.response?.data?.msg || 'Could not reach the server. Please try again.');
      setBusy(false);
    }
  };

  const isLogin = mode === 'login';

  return (
    <div className="lg-page">
      <section className="lg-hero">
        <div className="lg-brand">
          <span className="lg-logo">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
          </span>
          AyuHealth
        </div>

        <div>
          <h1 className="lg-headline">One Health ID.<br /><span>Every hospital.</span> Your consent.</h1>
          <p className="lg-lead">
            Never lose a medical report again. Doctors see your history only when you allow it, so repeat tests and treatment delays stop.
          </p>
          <div className="lg-pulse-wrap">
            <svg viewBox="0 0 400 60" width="100%" height="60">
              <path className="lg-pulse" pathLength="100" d="M0 30 H120 L140 30 L155 8 L175 52 L190 30 H260 L275 18 L290 30 H400" />
            </svg>
          </div>
          <ul className="lg-points">
            <li><Tick /> One Health ID that works at any hospital</li>
            <li><Tick /> You approve, expire or revoke every access</li>
            <li><Tick /> AI reads your report photos into a timeline</li>
            <li><Tick /> Duplicate test alerts save money and time</li>
            <li><Tick /> Works even when the internet drops</li>
          </ul>
        </div>

        <div className="lg-foot">National Health ID &amp; Record System</div>
      </section>

      <section className="lg-side">
        <form className="lg-card" onSubmit={submit}>
          <h2>{isLogin ? 'Welcome back' : 'Create your account'}</h2>
          <p className="lg-sub">
            {isLogin ? 'Log in to access your health records.' : 'It takes less than a minute.'}
          </p>

          <div className="lg-seg">
            <button type="button" className={role === 'patient' ? 'on' : ''} onClick={() => setRole('patient')}>
              I'm a Patient
            </button>
            <button type="button" className={role === 'doctor' ? 'on' : ''} onClick={() => setRole('doctor')}>
              I'm a Doctor
            </button>
          </div>

          {!isLogin && (
            <div className="lg-field">
              <label>Full name</label>
              <input className="lg-input" placeholder="e.g. Arjun Mehta" value={f.name} onChange={set('name')} required />
            </div>
          )}
          {!isLogin && role === 'doctor' && (
            <div className="lg-field">
              <label>Hospital</label>
              <input className="lg-input" placeholder="e.g. Siddartha Hospital" value={f.hospital} onChange={set('hospital')} required />
            </div>
          )}

          <div className="lg-field">
            <label>Email</label>
            <input className="lg-input" type="email" autoComplete="email" placeholder="you@example.com" value={f.email} onChange={set('email')} required />
          </div>

          <div className="lg-field">
            <label>Password</label>
            <div className="lg-pw">
              <input
                className="lg-input"
                type={show ? 'text' : 'password'}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                placeholder="Min 6 characters"
                minLength={6}
                value={f.password}
                onChange={set('password')}
                required
              />
              <button type="button" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
            </div>
          </div>

          {err && <div className="lg-err">{err}</div>}

          <button className="lg-submit" disabled={busy}>
            {busy ? 'Please wait...' : isLogin ? `Login as ${role}` : 'Create account'}
          </button>

          <p className="lg-switch">
            {isLogin ? 'New here? ' : 'Already have an account? '}
            <button type="button" onClick={() => { setMode(isLogin ? 'register' : 'login'); setErr(''); }}>
              {isLogin ? 'Create an account' : 'Login'}
            </button>
          </p>
          <p className="lg-secure">🔒 Your records are shared only with your consent</p>
        </form>
      </section>
    </div>
  );
}