import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { can, label, parseRow, useAsync } from '../lib.js';
import { Empty, Notice, PageHead, Skeleton, Status, useTitle, useToast } from '../components/ui.jsx';

const FILTERS = [
  ['all', 'All'],
  ['RECEIVED_AT_WAREHOUSE', 'Received'],
  ['DISPATCHED', 'Dispatched'],
];

// Warehouse staff and admins. Only they can dispatch (the gateway enforces it too).
export default function Warehouse({ role }) {
  useTitle('Warehouse');
  const toast = useToast();
  const canDispatch = can(role, 'dispatch');
  const { data, error, loading, reload } = useAsync(() => api.loadOps(), [], { interval: 20000 });
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [arming, setArming] = useState(null); // tracking number awaiting confirmation
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    if (!arming) return undefined;
    const t = setTimeout(() => setArming(null), 4000);
    return () => clearTimeout(t);
  }, [arming]);

  const rows = useMemo(() => (data?.warehouse || []).map((r) => parseRow(r, 'warehouse')).sort((a, b) => b.id - a.id), [data]);
  // Fallback for rows that do not carry the shipment status yet: ask the tracking service's rows.
  const stage = useMemo(() => {
    const m = new Map();
    (data?.tracking || []).map((r) => parseRow(r, 'tracking')).forEach((r) => m.set(r.trackingNumber, r.event || r.state));
    return m;
  }, [data]);
  const stageOf = (r) => r.event || stage.get(r.trackingNumber);

  const visible = rows.filter(
    (r) => (filter === 'all' || r.state === filter) && (!q.trim() || r.trackingNumber.toLowerCase().includes(q.trim().toLowerCase())),
  );
  const counts = {
    all: rows.length,
    RECEIVED_AT_WAREHOUSE: rows.filter((r) => r.state === 'RECEIVED_AT_WAREHOUSE').length,
    DISPATCHED: rows.filter((r) => r.state === 'DISPATCHED').length,
  };

  async function dispatch(n) {
    setBusy(n);
    setArming(null);
    try {
      await api.dispatch(n);
      toast(`${n} dispatched`);
      reload();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageHead
        title="Warehouse"
        lede={canDispatch ? 'Inventory held by the warehouse service. Dispatch a collected parcel when it leaves the building.' : 'Inventory held by the warehouse service (read only).'}
      >
        <button className="btn btn-quiet" onClick={reload}>
          Refresh
        </button>
      </PageHead>

      <div className="toolbar">
        <div className="chips" role="group" aria-label="Filter by state">
          {FILTERS.map(([k, name]) => (
            <button key={k} className={`chip ${filter === k ? 'on' : ''}`} aria-pressed={filter === k} onClick={() => setFilter(k)}>
              {name} <span>{counts[k]}</span>
            </button>
          ))}
        </div>
        <label className="search">
          <span className="sr-only">Search tracking numbers</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tracking number" />
        </label>
      </div>

      {error && <Notice action={<button className="link" onClick={reload}>Try again</button>}>{error.message}</Notice>}
      {data?.warehouseError && <Notice>{data.warehouseError}</Notice>}

      {loading && !data ? (
        <Skeleton />
      ) : visible.length === 0 ? (
        <Empty title={rows.length ? 'No matching inventory' : 'The warehouse is empty'}>
          {rows.length ? 'Clear the search or choose another filter.' : 'Book a shipment and it will be received here.'}
        </Empty>
      ) : (
        <table className="ledger keep-all">
          <thead>
            <tr>
              <th>Tracking number</th>
              <th>Shipment status</th>
              <th>Warehouse state</th>
              {canDispatch && (
                <th className="right">
                  <span className="sr-only">Actions</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.id}>
                <td>
                  <a className="mono link" href={`#/shipments/${encodeURIComponent(r.trackingNumber)}`}>
                    {r.trackingNumber}
                  </a>
                </td>
                <td>{r.event ? <Status value={r.event} /> : <span className="muted">—</span>}</td>
                <td>
                  <Status value={r.state} />
                </td>
                {canDispatch && (
                  <td className="right">
                    {r.state !== 'DISPATCHED' &&
                      (stageOf(r) === 'COLLECTED' ? (
                        <button
                          className={`btn btn-sm ${arming === r.trackingNumber ? 'btn-danger' : 'btn-ghost'}`}
                          disabled={busy === r.trackingNumber}
                          onClick={() => (arming === r.trackingNumber ? dispatch(r.trackingNumber) : setArming(r.trackingNumber))}
                        >
                          {arming === r.trackingNumber ? 'Confirm dispatch' : 'Dispatch'}
                        </button>
                      ) : (
                        <span className="muted">{stageOf(r) ? `Not ready (${label(stageOf(r))})` : 'Not ready'}</span>
                      ))}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
