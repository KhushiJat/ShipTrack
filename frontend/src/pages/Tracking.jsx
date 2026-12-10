import { useMemo, useState } from 'react';
import { api } from '../api.js';
import { parseRow, useAsync } from '../lib.js';
import { Empty, Notice, PageHead, Skeleton, Status, useTitle } from '../components/ui.jsx';

export default function Tracking() {
  useTitle('Tracking');
  const { data, error, loading, reload } = useAsync(() => api.getTrackings(), [], { interval: 20000 });
  const [q, setQ] = useState('');

  const rows = useMemo(() => (data || []).map((r) => parseRow(r, 'tracking')).sort((a, b) => b.id - a.id), [data]);
  const visible = rows.filter((r) => !q.trim() || r.trackingNumber.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <>
      <PageHead title="Tracking" lede="Every tracking record, newest first. The tracking service caches this list, so a change can take a moment to appear.">
        <button className="btn btn-quiet" onClick={reload}>
          Refresh
        </button>
      </PageHead>

      <div className="toolbar">
        <p className="muted">
          {rows.length} {rows.length === 1 ? 'record' : 'records'}
        </p>
        <label className="search">
          <span className="sr-only">Search tracking numbers</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tracking number" />
        </label>
      </div>

      {error && <Notice action={<button className="link" onClick={reload}>Try again</button>}>{error.message}</Notice>}

      {loading && !data ? (
        <Skeleton />
      ) : visible.length === 0 ? (
        <Empty title={rows.length ? 'No matching records' : 'No tracking records yet'}>
          {rows.length ? 'Check the tracking number and try again.' : 'Records appear after a shipment is created.'}
        </Empty>
      ) : (
        <table className="ledger keep-all">
          <thead>
            <tr>
              <th>Tracking number</th>
              <th>Shipment status</th>
              <th>Tracking state</th>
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
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
