import { ROLE_LABELS, useHashRoute, visibleNav } from '../lib.js';
import { Logo } from './ui.jsx';

const ICONS = {
  '': <path d="M3 13h5V4H3v9Zm0 7h5v-5H3v5Zm8 0h5V11h-5v9Zm0-16v5h5V4h-5Zm8 0v16h2V4h-2Z" />,
  shipments: <path d="M3 7l9-4 9 4v10l-9 4-9-4V7Zm9 2 6-2.7M12 9v11M12 9 6 6.3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />,
  warehouse: <path d="M3 10 12 4l9 6v10H3V10Zm5 10v-6h8v6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />,
  tracking: <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Zm0-8.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />,
  track: <path d="M11 4a7 7 0 1 0 4.4 12.4l4.6 4.6 1.4-1.4-4.6-4.6A7 7 0 0 0 11 4Zm0 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z" />,
};

export default function Shell({ user, onLogout, children }) {
  const [section] = useHashRoute();
  const current = section || '';
  // The menu only lists what this role can use (the gateway enforces the same rules).
  const items = [...visibleNav(user.role), { key: 'track', name: 'Public tracking' }];
  return (
    <div className="shell">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <aside className="rail">
        <a className="brand" href="#/" aria-label="ShipTrack home">
          <Logo />
          <span>ShipTrack</span>
        </a>
        <nav aria-label="Main">
          {items.map((n) => (
            <a key={n.key} href={`#/${n.key}`} className={`nav-link ${current === n.key ? 'active' : ''}`} aria-current={current === n.key ? 'page' : undefined}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                {ICONS[n.key]}
              </svg>
              {n.name}
            </a>
          ))}
        </nav>
        <div className="rail-foot">
          <span className="who">
            Signed in as {user.username}
            <br />
            <span className="who-role">{ROLE_LABELS[user.role] || user.role}</span>
          </span>
          <button className="btn btn-rail btn-sm" onClick={onLogout}>
            Sign out
          </button>
        </div>
      </aside>
      <main id="main" className="main">
        {children}
      </main>
    </div>
  );
}
