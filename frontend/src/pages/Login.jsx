import { useState } from 'react';
import { api } from '../api.js';
import { Notice, useTitle } from '../components/ui.jsx';

export default function Login({ onLogin, initialError }) {
  const [mode, setMode] = useState('signin'); // 'signin' | 'register'
  useTitle(mode === 'signin' ? 'Sign in' : 'Create account');
  const [form, setForm] = useState({ fullName: '', username: '', password: '' });
  const [error, setError] = useState(initialError);
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const register = mode === 'register';
  const ready = form.username.trim() && form.password && (!register || form.fullName.trim());

  function switchMode(next) {
    setMode(next);
    setError(null);
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const username = form.username.trim();
      if (register) {
        await api.register({ username, password: form.password, fullName: form.fullName.trim() });
      }
      await api.login(username.toLowerCase(), form.password);
      await onLogin();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <section className="login-art" aria-hidden="true">
        <svg viewBox="0 0 600 520" preserveAspectRatio="xMidYMid slice">
          <path className="lane-base" d="M-20 430 C 120 430 140 300 260 300 S 400 170 470 170 S 560 90 640 90" />
          <path className="lane-live" d="M-20 430 C 120 430 140 300 260 300 S 400 170 470 170 S 560 90 640 90" pathLength="1" />
          {[[90, 430], [260, 300], [400, 215], [520, 140]].map(([x, y], i) => (
            <g key={i} className="lane-stop" style={{ animationDelay: `${0.5 + i * 0.35}s` }}>
              <circle cx={x} cy={y} r="11" />
              <circle cx={x} cy={y} r="4" />
            </g>
          ))}
        </svg>
        <div className="login-art-copy">
          <span className="brand-mark">ShipTrack</span>
          <h2>Know where every shipment is.</h2>
          <p>Book shipments, follow them along the route, and let the warehouse, courier and tracking teams each do their part.</p>
        </div>
      </section>

      <section className="login-form">
        <form onSubmit={submit} noValidate>
          <h1>{register ? 'Create account' : 'Sign in'}</h1>
          <p className="lede">{register ? 'Customer accounts can book shipments and follow their own parcels.' : 'Customers, warehouse staff, couriers and admins sign in here.'}</p>

          {error && <Notice>{error}</Notice>}

          {register && (
            <label className="field">
              <span>Full name</span>
              <input value={form.fullName} onChange={set('fullName')} autoComplete="name" autoFocus required />
            </label>
          )}
          <label className="field">
            <span>Username</span>
            <input value={form.username} onChange={set('username')} autoComplete="username" autoFocus={!register} required />
            {register && <small className="hint">3 to 30 characters: letters, numbers, dot, dash or underscore.</small>}
          </label>
          <label className="field">
            <span>Password</span>
            <input type="password" value={form.password} onChange={set('password')} autoComplete={register ? 'new-password' : 'current-password'} required />
            {register && <small className="hint">At least 6 characters.</small>}
          </label>
          <button className="btn btn-primary btn-block" disabled={busy || !ready}>
            {busy ? (register ? 'Creating account…' : 'Signing in…') : register ? 'Create account' : 'Sign in'}
          </button>

          <p className="switch">
            {register ? (
              <>
                Already have an account?{' '}
                <button type="button" className="link" onClick={() => switchMode('signin')}>
                  Sign in
                </button>
              </>
            ) : (
              <>
                New customer?{' '}
                <button type="button" className="link" onClick={() => switchMode('register')}>
                  Create an account
                </button>
              </>
            )}
          </p>
          <p className="switch">
            <a className="link" href="#/track">
              Track a parcel without signing in
            </a>
          </p>
        </form>
      </section>
    </div>
  );
}
