import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ROLE_LABELS, STAGES, fmtDate, homeFor, label, tone } from '../lib.js';

/* ---------- Logo ---------- */
export function Logo({ size = 30, dark = false }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill={dark ? '#0f2430' : '#f4b400'} />
      <path d="M6 21 C12 21 12 11 18 11 S24 21 26 21" stroke={dark ? '#f4b400' : '#0f2430'} strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/* ---------- Status badge ---------- */
export function Status({ value }) {
  return (
    <span className={`status status-${tone(value)}`}>
      <i aria-hidden="true" />
      {label(value)}
    </span>
  );
}

export function RoleBadge({ role }) {
  return <span className={`role-badge role-${String(role).toLowerCase()}`}>{ROLE_LABELS[role] || role}</span>;
}

/* ---------- Route: the six-stop journey ----------
 * With `current`  -> one shipment's progress.
 * With `counts`   -> how many shipments sit at each stop (overview).
 */
export function Route({ current, counts }) {
  const idx = current ? STAGES.indexOf(current) : -1;
  return (
    <ol className={`route ${counts ? 'route-counts' : ''}`} aria-label="Shipment route">
      {STAGES.map((s, i) => {
        const state = counts ? (counts[s] > 0 ? 'has' : 'todo') : i < idx ? 'done' : i === idx ? 'current' : 'todo';
        return (
          <li key={s} className={`stop ${state} ${counts && i < STAGES.length - 1 ? 'seg' : ''}`} aria-current={state === 'current' ? 'step' : undefined}>
            <span className="stop-node" aria-hidden="true" />
            {counts && <span className="stop-count">{counts[s]}</span>}
            <span className="stop-name">{label(s)}</span>
          </li>
        );
      })}
    </ol>
  );
}

/* ---------- Status history (from the public tracking endpoint) ---------- */
export function History({ events }) {
  if (!events || events.length === 0) {
    return <Empty title="No history yet">Each status change is recorded here with its time.</Empty>;
  }
  return (
    <ol className="timeline">
      {events.map((e, i) => (
        <li key={`${e.status}-${i}`}>
          <Status value={e.status} />
          <span className="muted">{fmtDate(e.time)}</span>
        </li>
      ))}
    </ol>
  );
}

/* ---------- Page header ---------- */
export function PageHead({ title, lede, children }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {lede && <p className="lede">{lede}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  );
}

/* ---------- Notices ---------- */
export function Notice({ kind = 'error', children, action }) {
  return (
    <div className={`notice notice-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <span>{children}</span>
      {action}
    </div>
  );
}

export function Empty({ title, children }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}

export function Skeleton({ rows = 5 }) {
  return (
    <div className="skeleton" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} />
      ))}
    </div>
  );
}

/* ---------- Shown when a role may not open a page ---------- */
export function Forbidden({ role }) {
  return (
    <div className="stack">
      <h1>No access</h1>
      <p className="lede">
        Your role ({ROLE_LABELS[role] || role}) cannot open this page. The menu only shows pages your role can use.
      </p>
      <div>
        <a className="btn btn-primary" href={homeFor(role)}>
          Go to my home page
        </a>
      </div>
    </div>
  );
}

/* ---------- Pagination ---------- */
export function Pager({ page, totalPages, totalElements, onPage }) {
  if (!totalElements) return null;
  return (
    <nav className="pager" aria-label="Pagination">
      <span className="muted">
        {totalElements} {totalElements === 1 ? 'shipment' : 'shipments'} · page {page + 1} of {Math.max(totalPages, 1)}
      </span>
      <div className="pager-btns">
        <button type="button" className="btn btn-quiet btn-sm" disabled={page <= 0} onClick={() => onPage(page - 1)}>
          Previous
        </button>
        <button type="button" className="btn btn-quiet btn-sm" disabled={page + 1 >= totalPages} onClick={() => onPage(page + 1)}>
          Next
        </button>
      </div>
    </nav>
  );
}

/* ---------- Copy to clipboard ---------- */
export function CopyButton({ text }) {
  const [done, setDone] = useState(false);
  const toast = useToast();
  return (
    <button
      type="button"
      className="btn btn-quiet btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          toast('Tracking number copied');
          setTimeout(() => setDone(false), 1500);
        } catch {
          toast('Copy failed. Select the number and copy it manually.', 'error');
        }
      }}
    >
      {done ? 'Copied' : 'Copy'}
    </button>
  );
}

/* ---------- Toasts ---------- */
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((message, kind = 'ok') => {
    const id = Math.random().toString(36).slice(2);
    setItems((x) => [...x, { id, message, kind }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast toast-${t.kind}`}>
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- Search box that jumps to a shipment ---------- */
export function TrackBox({ onSubmit, autoFocus, button = 'Track shipment' }) {
  const [v, setV] = useState('');
  return (
    <form
      className="trackbox"
      onSubmit={(e) => {
        e.preventDefault();
        const n = v.trim().toUpperCase();
        if (n) onSubmit(n);
      }}
    >
      <label className="sr-only" htmlFor="track-input">
        Tracking number
      </label>
      <input id="track-input" value={v} onChange={(e) => setV(e.target.value)} placeholder="TRK-1A2B3C4D" autoFocus={autoFocus} spellCheck={false} autoComplete="off" />
      <button className="btn btn-primary" type="submit">
        {button}
      </button>
    </form>
  );
}

export function useTitle(t) {
  useEffect(() => {
    document.title = t ? `${t} · ShipTrack` : 'ShipTrack';
  }, [t]);
}
