import { api } from '../api.js';
import { WORK, buildOps, go, useAsync } from '../lib.js';
import { Empty, Notice, PageHead, Route, Skeleton, Status, TrackBox, useTitle } from '../components/ui.jsx';

// Staff only (admin, warehouse, courier): the gateway rejects customers on both data calls.
export default function Overview({ role }) {
  useTitle('Overview');
  const { data, error, loading, reload } = useAsync(() => api.loadOps(), [], { interval: 20000 });
  const ops = data ? buildOps(data) : null;

  const work = WORK[role];
  const queue = ops && work ? ops.parcels.filter((p) => work.stages.includes(p.stage)) : [];

  return (
    <>
      <PageHead title="Overview" lede="Where every shipment stands right now. Refreshes every 20 seconds.">
        <button className="btn btn-quiet" onClick={reload}>
          Refresh
        </button>
      </PageHead>

      <section className="find" aria-label="Find a shipment">
        <h2>Find a shipment</h2>
        <TrackBox onSubmit={(n) => go(`#/shipments/${encodeURIComponent(n)}`)} />
      </section>

      {error && <Notice action={<button className="link" onClick={reload}>Try again</button>}>{error.message}</Notice>}
      {data?.warehouseError && <Notice kind="warn">Warehouse service unavailable: {data.warehouseError}</Notice>}
      {data?.trackingError && <Notice kind="warn">Tracking service unavailable: {data.trackingError}</Notice>}

      {loading && !ops ? (
        <Skeleton rows={4} />
      ) : ops ? (
        <>
          <section className="lane" aria-labelledby="lane-h">
            <h2 id="lane-h">Shipments by stop on the route</h2>
            <Route counts={ops.stageCounts} />
          </section>

          <dl className="figures">
            <div>
              <dt>Tracked shipments</dt>
              <dd>{ops.totals.tracked}</dd>
            </div>
            <div>
              <dt>Waiting in warehouse</dt>
              <dd>{ops.totals.awaitingDispatch}</dd>
            </div>
            <div>
              <dt>Dispatched (total)</dt>
              <dd>{ops.totals.dispatched}</dd>
            </div>
            <div>
              <dt>Delivered</dt>
              <dd>{ops.totals.delivered}</dd>
            </div>
          </dl>

          {work && (
            <section aria-labelledby="queue-h">
              <h2 id="queue-h" className="section-h">
                {work.title} <span className="muted">({queue.length})</span>
              </h2>
              {queue.length === 0 ? (
                <Empty title="Nothing waiting">New work shows up here as shipments reach your stage.</Empty>
              ) : (
                <table className="ledger keep-all">
                  <thead>
                    <tr>
                      <th>Tracking number</th>
                      <th>Current status</th>
                      <th className="right">
                        <span className="sr-only">Open</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {queue.slice(0, 8).map((p) => (
                      <tr key={p.trackingNumber}>
                        <td>
                          <a className="mono link" href={`#/shipments/${encodeURIComponent(p.trackingNumber)}`}>
                            {p.trackingNumber}
                          </a>
                        </td>
                        <td>
                          <Status value={p.stage} />
                        </td>
                        <td className="right">
                          <a className="btn btn-ghost btn-sm" href={`#/shipments/${encodeURIComponent(p.trackingNumber)}`}>
                            Open
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {queue.length > 8 && <p className="hint">Showing 8 of {queue.length}. Use Shipments to see the rest.</p>}
            </section>
          )}

          <section aria-labelledby="act-h">
            <h2 id="act-h" className="section-h">
              Latest activity
            </h2>
            {ops.recent.length === 0 ? (
              <Empty title="No activity yet">Create a shipment and its events will show up here.</Empty>
            ) : (
              <table className="ledger">
                <thead>
                  <tr>
                    <th>Tracking number</th>
                    <th>Event</th>
                    <th>Recorded by</th>
                  </tr>
                </thead>
                <tbody>
                  {ops.recent.slice(0, 8).map((r) => (
                    <tr key={`${r.source}-${r.id}`}>
                      <td>
                        <a className="mono link" href={`#/shipments/${encodeURIComponent(r.trackingNumber)}`}>
                          {r.trackingNumber}
                        </a>
                      </td>
                      <td>
                        <Status value={r.state === 'DISPATCHED' ? 'DISPATCHED' : r.event || r.state} />
                      </td>
                      <td>{r.source === 'warehouse' ? 'Warehouse' : 'Tracking'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      ) : null}
    </>
  );
}
