import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { STAGES, buildOps, can, fmtDate, label, useAsync } from '../lib.js';
import { CopyButton, Empty, History, Notice, Route, Skeleton, Status, useTitle, useToast } from '../components/ui.jsx';

export default function ShipmentDetail({ trackingNumber, role }) {
  useTitle(trackingNumber);
  const toast = useToast();
  const staff = can(role, 'viewOps'); // admin, warehouse, courier
  const canStatus = can(role, 'updateStatus'); // courier, admin
  const canDispatch = can(role, 'dispatch'); // warehouse, admin

  // A customer opening someone else's shipment gets a 404 from the server.
  const shipment = useAsync(() => api.getShipment(trackingNumber), [trackingNumber]);
  // Status history (public endpoint: times and statuses only).
  const history = useAsync(() => api.publicTrack(trackingNumber).catch(() => null), [trackingNumber]);
  // Warehouse and tracking records are for staff; customers never request them.
  const ops = useAsync(() => (staff ? api.loadOps() : Promise.resolve(null)), [trackingNumber, staff], { interval: staff ? 15000 : undefined });

  const [busy, setBusy] = useState(false);
  const [confirmDispatch, setConfirmDispatch] = useState(false);
  const [fresh, setFresh] = useState(null); // the PUT response, so the page updates immediately
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const s = fresh ?? shipment.data;

  async function setStatus(status) {
    setBusy(true);
    try {
      const updated = await api.updateStatus(trackingNumber, status);
      setFresh(updated);
      toast(`Status changed to ${label(status)}`);
      ops.reload();
      history.reload();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function dispatch() {
    setBusy(true);
    setConfirmDispatch(false);
    try {
      await api.dispatch(trackingNumber);
      toast(`${trackingNumber} dispatched. Its status will change to In transit in a moment.`);
      // The shipment service moves the parcel to IN_TRANSIT after it hears the warehouse event,
      // so look again a few times.
      setFresh(null);
      const refresh = () => {
        shipment.reload();
        history.reload();
        ops.reload();
      };
      refresh();
      timers.current = [1500, 3500, 6000].map((ms) => setTimeout(refresh, ms));
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  const all = ops.data ? buildOps(ops.data) : null;
  const rows = all ? [...all.warehouse, ...all.tracking].filter((r) => r.trackingNumber === trackingNumber) : [];
  const latestOf = (src) => rows.filter((r) => r.source === src).sort((a, b) => b.id - a.id)[0];
  const wh = latestOf('warehouse');
  const tr = latestOf('tracking');
  const isDispatched = wh?.state === 'DISPATCHED';

  if (shipment.loading && !s) return <Skeleton rows={6} />;

  if (shipment.error && !s) {
    return (
      <>
        <a className="back" href="#/shipments">
          Back to shipments
        </a>
        <Notice action={<button className="link" onClick={shipment.reload}>Try again</button>}>{shipment.error.message}</Notice>
      </>
    );
  }

  const idx = STAGES.indexOf(s.status);
  const next = STAGES[idx + 1];
  const readyToDispatch = s.status === 'COLLECTED' && !isDispatched;
  const dispatchHint = !canDispatch
    ? 'Only warehouse staff and admins can dispatch parcels.'
    : isDispatched
      ? 'The warehouse has sent this parcel out.'
      : idx < STAGES.indexOf('COLLECTED')
        ? 'Available once the parcel has been collected.'
        : s.status === 'COLLECTED'
          ? 'Sends the parcel out of the warehouse. Its status then changes to In transit automatically.'
          : 'This parcel is already past the warehouse stage.';

  const details = (
    <section aria-labelledby="det-h">
      <h2 id="det-h" className="section-h">
        Details
      </h2>
      <dl className="facts">
        <div>
          <dt>Sender</dt>
          <dd>{s.senderName}</dd>
        </div>
        <div>
          <dt>Recipient</dt>
          <dd>{s.recipientName}</dd>
        </div>
        <div>
          <dt>Delivery address</dt>
          <dd className="pre">{s.deliveryAddress}</dd>
        </div>
        <div>
          <dt>Booked by</dt>
          <dd>{s.createdBy || <span className="muted">Not recorded</span>}</dd>
        </div>
        <div>
          <dt>Created</dt>
          <dd>{fmtDate(s.createdAt)}</dd>
        </div>
        <div>
          <dt>Last updated</dt>
          <dd>{fmtDate(s.updatedAt)}</dd>
        </div>
      </dl>
    </section>
  );

  const historySection = (
    <section aria-labelledby="hist-h">
      <h2 id="hist-h" className="section-h">
        Status history
      </h2>
      {history.loading && !history.data ? <Skeleton rows={3} /> : <History events={history.data?.history} />}
    </section>
  );

  return (
    <>
      <a className="back" href="#/shipments">
        Back to shipments
      </a>

      <header className="detail-head">
        <div>
          <p className="muted">Tracking number</p>
          <h1 className="mono big-id">{s.trackingNumber}</h1>
        </div>
        <div className="detail-head-actions">
          <Status value={s.status} />
          <CopyButton text={s.trackingNumber} />
        </div>
      </header>

      <section className="journey" aria-label="Shipment progress">
        <Route current={s.status} />
      </section>

      {staff ? (
        <>
          <div className="split">
            {details}

            <section aria-labelledby="act-h">
              <h2 id="act-h" className="section-h">
                Move it along
              </h2>
              <div className="stack">
                {!next ? (
                  <Notice kind="ok">This shipment has been delivered.</Notice>
                ) : next === 'IN_TRANSIT' ? (
                  <Notice kind="warn">Next step: the warehouse dispatches the parcel. It becomes In transit automatically.</Notice>
                ) : canStatus ? (
                  <button className="btn btn-primary" disabled={busy} onClick={() => setStatus(next)}>
                    Mark as {label(next).toLowerCase()}
                  </button>
                ) : (
                  <Notice kind="warn">Next step: {label(next).toLowerCase()}. Only couriers and admins can make this update.</Notice>
                )}

                <div className="divider" />

                {canDispatch &&
                  (confirmDispatch ? (
                    <div className="inline-field">
                      <button className="btn btn-danger" disabled={busy} onClick={dispatch}>
                        Yes, dispatch now
                      </button>
                      <button className="btn btn-quiet" onClick={() => setConfirmDispatch(false)}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button className="btn btn-ghost" disabled={busy || !readyToDispatch} onClick={() => setConfirmDispatch(true)}>
                      {isDispatched ? 'Dispatched from warehouse' : 'Dispatch from warehouse'}
                    </button>
                  ))}
                <p className="hint">{dispatchHint}</p>
              </div>
            </section>
          </div>

          {historySection}

          <section aria-labelledby="ev-h">
            <h2 id="ev-h" className="section-h">
              What each service knows
            </h2>
            {ops.loading && !ops.data ? (
              <Skeleton rows={2} />
            ) : !wh && !tr ? (
              <Empty title="No records yet">The warehouse and tracking services receive a shipment a few seconds after it is created or changed.</Empty>
            ) : (
              <>
                <dl className="facts">
                  <div>
                    <dt>Warehouse service</dt>
                    <dd>{wh ? <Status value={wh.state} /> : <span className="muted">No record yet</span>}</dd>
                  </div>
                  <div>
                    <dt>Tracking service</dt>
                    <dd>{tr ? <Status value={tr.event || tr.state} /> : <span className="muted">No record yet</span>}</dd>
                  </div>
                </dl>
                <p className="hint">The warehouse tracks where the parcel physically is (received, then dispatched). The tracking service follows the shipment status.</p>
              </>
            )}
          </section>
        </>
      ) : (
        <div className="split">
          {details}
          {historySection}
        </div>
      )}
    </>
  );
}
