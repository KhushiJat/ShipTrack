import { useCallback, useEffect, useState } from 'react';
import { api, setUnauthorizedHandler } from './api.js';
import { canOpen, go, homeFor, useHashRoute } from './lib.js';
import { Forbidden, ToastProvider } from './components/ui.jsx';
import Shell from './components/Shell.jsx';
import Login from './pages/Login.jsx';
import PublicTrack from './pages/PublicTrack.jsx';
import Overview from './pages/Overview.jsx';
import Shipments from './pages/Shipments.jsx';
import ShipmentDetail from './pages/ShipmentDetail.jsx';
import Warehouse from './pages/Warehouse.jsx';
import Tracking from './pages/Tracking.jsx';

const SIGNED_OUT = { status: 'out', user: null };

export default function App() {
  // status: 'checking' | 'in' | 'out';  user: { username, role } once signed in
  const [session, setSession] = useState({ status: 'checking', user: null });
  const [bootError, setBootError] = useState(null);
  const [section] = useHashRoute();

  useEffect(() => {
    setUnauthorizedHandler(() => setSession(SIGNED_OUT));
    api
      .me()
      .then((me) => setSession(me ? { status: 'in', user: me } : SIGNED_OUT))
      .catch((e) => {
        setBootError(e.message);
        setSession(SIGNED_OUT);
      });
  }, []);

  // Called by the login page after the cookie has been set: ask the gateway who we are.
  const onLogin = useCallback(async () => {
    const me = await api.me();
    if (!me) throw new Error('Could not start your session. Please try again.');
    setBootError(null);
    setSession({ status: 'in', user: me });
    go(homeFor(me.role));
  }, []);

  const onLogout = useCallback(async () => {
    await api.logout();
    setSession(SIGNED_OUT);
    go('');
  }, []);

  if (session.status === 'checking') {
    return (
      <div className="boot" role="status">
        <span className="boot-dot" /> Connecting to ShipTrack
      </div>
    );
  }

  if (session.status === 'out') {
    return <ToastProvider>{section === 'track' ? <PublicTrack standalone /> : <Login onLogin={onLogin} initialError={bootError} />}</ToastProvider>;
  }

  return (
    <ToastProvider>
      <Shell user={session.user} onLogout={onLogout}>
        <Routes role={session.user.role} username={session.user.username} />
      </Shell>
    </ToastProvider>
  );
}

function Routes({ role, username }) {
  const [section, id] = useHashRoute();

  // Customers have no overview page: send them to their shipments.
  const needsRedirect = !section && !canOpen('', role);
  useEffect(() => {
    if (needsRedirect) go(homeFor(role));
  }, [needsRedirect, role]);
  if (needsRedirect) return null;

  if (!canOpen(section || '', role)) return <Forbidden role={role} />;

  switch (section) {
    case 'shipments':
      return id ? <ShipmentDetail key={id} trackingNumber={id} role={role} /> : <Shipments role={role} username={username} />;
    case 'warehouse':
      return <Warehouse role={role} />;
    case 'tracking':
      return <Tracking />;
    case 'track':
      return <PublicTrack />;
    default:
      return <Overview role={role} />;
  }
}
