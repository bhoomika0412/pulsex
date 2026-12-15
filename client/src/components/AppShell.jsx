import { useEffect, useState } from 'react';
import './theme.css';

const ICONS = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  pulse: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
};

const Icon = ({ n, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: ICONS[n] }} />
);

const NAV = {
  patient: [
    { label: 'Overview', icon: 'home' },
    { label: 'Scan report', icon: 'camera', key: 'scan report' },
    { label: 'Emergency profile', icon: 'heart', key: 'emergency' },
    { label: 'Consent', icon: 'shield', key: 'consent' },
    { label: 'Timeline', icon: 'clock', key: 'timeline' },
    { label: 'Audit log', icon: 'list', key: 'audit' },
  ],
  doctor: [
    { label: 'Find patient', icon: 'search' },
    { label: 'Orders', icon: 'file', key: 'orders' },
    { label: 'Emergency summary', icon: 'heart', key: 'emergency' },
    { label: 'Timeline', icon: 'clock', key: 'timeline' },
  ],
};

const findCard = (key) => {
  if (!key) return null;
  const h = [...document.querySelectorAll('.shell-main h2, .shell-main h3')].find((x) =>
    x.textContent.toLowerCase().includes(key)
  );
  return h ? h.closest('.card') || h : null;
};

export default function AppShell({ user, logout, children }) {
  const role = user?.role === 'doctor' ? 'doctor' : 'patient';
  const items = NAV[role];
  const [active, setActive] = useState(items[0].label);

  useEffect(() => {
    const spy = () => {
      let cur = items[0].label;
      let best = -Infinity;
      if (window.scrollY > 40) {
        items.forEach((it) => {
          const el = findCard(it.key);
          if (!el) return;
          const top = el.getBoundingClientRect().top;
          if (top <= 180 && top > best) { best = top; cur = it.label; }
        });
      }
      setActive(cur);
    };
    spy();
    window.addEventListener('scroll', spy, { passive: true });
    const t = setInterval(spy, 1500);
    return () => { window.removeEventListener('scroll', spy); clearInterval(t); };
  }, [role]);

  const go = (it) => {
    const el = findCard(it.key);
    if (!el) return window.scrollTo({ top: 0, behavior: 'smooth' });
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const name = user?.name || 'there';
  const first = role === 'doctor' ? name : name.split(' ')[0];

  return (
    <div className="shell">
      <aside className="shell-side">
        <div className="shell-brand">
          <span className="shell-logo"><Icon n="pulse" size={20} /></span>
          <span className="t">AyuHealth</span>
        </div>
        <div className="shell-label">Menu</div>
        <nav className="shell-nav">
          {items.map((it) => (
            <button key={it.label} className={'shell-item' + (active === it.label ? ' on' : '')} onClick={() => go(it)}>
              <Icon n={it.icon} /> {it.label}
            </button>
          ))}
          <button className="shell-item shell-mlogout" onClick={logout}><Icon n="logout" /> Logout</button>
        </nav>
        <div className="shell-user">
          <div className="shell-urow">
            <div className="shell-avatar">{name.trim().charAt(0).toUpperCase()}</div>
            <div>
              <div className="shell-uname">{name}</div>
              <div className="shell-urole">{role === 'doctor' ? user?.hospital || 'Doctor' : 'Patient'}</div>
            </div>
          </div>
          <button className="shell-logout" onClick={logout}><Icon n="logout" size={16} /> Logout</button>
        </div>
      </aside>

      <main className="shell-main">
        <div className="shell-top">
          <div>
            <h1>Hello, {first} 👋</h1>
            <p>{role === 'doctor' ? 'Find a patient and view records they have consented to share.' : 'Your records. Your consent. Always in your control.'}</p>
          </div>
          <span className="shell-pill"><Icon n="lock" size={15} /> Consent protected</span>
        </div>
        {children}
      </main>
    </div>
  );
}