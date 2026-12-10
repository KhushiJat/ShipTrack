import { useState } from 'react';
import { api } from '../api.js';
import { can, fmtDate, go, useAsync } from '../lib.js';
import { Empty, Notice, PageHead, Pager, Skeleton, Status, TrackBox, useTitle, useToast } from '../components/ui.jsx';

const PAGE_SIZE = 10;

// Customers see only the shipments they booked. Staff see every shipment (paged, newest first).
// Customers and admins can also book a new shipment.
export default function Shipments({ role }) {
  const mine = !can(role, 'listAllShipments');
  const canCreate = can(role, 'createShipment');
  useTitle(mine ? 'My shipments' : 'Shipments');
  const toast = useToast();

  const [page, setPage] = useState(0);
  const [q, setQ] = useState('');
  const list = useAsync(() => (mine ? api.myShipments(page, PAGE_SIZE) : api.listShipments(page, PAGE_SIZE)), [page, mine], { interval: 30000 });

  const [form, setForm] = useState({ senderName: '', recipientName: '', deliveryAddress: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const valid = Object.values(form).every((v) => v.trim());

  async function create(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()]));
      const s = await api.createShipment(body);
      toast(`Shipment ${s.trackingNumber} created`);
      go(`#/shipments/${encodeURIComponent(s.trackingNumber)}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const rows = list.data?.content ?? [];
  const needle = q.trim().toLowerCase();
  const visible = rows.filter(
    (r) =>
      !needle ||
      [r.trackingNumber, r.recipientName, r.senderName].some((v) => String(v ?? '').toLowerCase().includes(needle)),
  );

  return (
    <>
      <PageHead
        title={mine ? 'My shipments' : 'Shipments'}
        lede={mine ? 'Book a shipment and follow the ones you booked.' : 'Every shipment in the system, newest first.'}
      />

      <div className="split">
        {canCreate && (
          <section aria-labelledby="new-h">
            <h2 id="new-h" className="section-h">
              Book a shipment
            </h2>
            <form onSubmit={create} className="stack" noValidate>
              {error && <Notice>{error}</Notice>}
              <label className="field">
                <span>Sender name</span>
                <input value={form.senderName} onChange={set('senderName')} autoComplete="off" required />
              </label>
              <label className="field">
                <span>Recipient name</span>
                <input value={form.recipientName} onChange={set('recipientName')} autoComplete="off" required />
              </label>
              <label className="field">
                <span>Delivery address</span>
                <textarea rows="3" value={form.deliveryAddress} onChange={set('deliveryAddress')} required />
              </label>
              <div>
                <button className="btn btn-primary" disabled={!valid || busy}>
                  {busy ? 'Booking…' : 'Book shipment'}
                </button>
              </div>
              <p className="hint">A tracking number is generated when you book the shipment.</p>
            </form>
          </section>
        )}

        <section aria-labelledby="find-h">
          <h2 id="find-h" className="section-h">
            Find a shipment
          </h2>
          <TrackBox onSubmit={(n) => go(`#/shipments/${encodeURIComponent(n)}`)} />
          <p className="hint spaced">
            {mine ? 'You can open your own shipments here. ' : ''}
            To check any parcel with a tracking number, use the{' '}
            <a className="link" href="#/track">
              public tracking page
            </a>
            .
          </p>
        </section>
      </div>

      <section aria-labelledby="list-h">
        <div className="toolbar">
          <h2 id="list-h" className="section-h">
            {mine ? 'Your shipments' : 'All shipments'}
          </h2>
          <label className="search">
            <span className="sr-only">Search this page</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search this page" />
          </label>
        </div>

        {list.error && <Notice action={<button className="link" onClick={list.reload}>Try again</button>}>{list.error.message}</Notice>}

        {list.loading && !list.data ? (
          <Skeleton rows={5} />
        ) : visible.length === 0 ? (
          <Empty title={rows.length ? 'No matching shipments' : mine ? 'You have not booked a shipment yet' : 'No shipments yet'}>
            {rows.length ? 'Clear the search to see this page again.' : canCreate ? 'Use the form above to book your first one.' : 'Shipments appear here when customers book them.'}
          </Empty>
        ) : (
          <table className="ledger keep-all">
            <thead>
              <tr>
                <th>Tracking number</th>
                <th>Recipient</th>
                <th>Status</th>
                <th>Booked</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.trackingNumber}>
                  <td>
                    <a className="mono link" href={`#/shipments/${encodeURIComponent(r.trackingNumber)}`}>
                      {r.trackingNumber}
                    </a>
                  </td>
                  <td>{r.recipientName}</td>
                  <td>
                    <Status value={r.status} />
                  </td>
                  <td className="muted">{fmtDate(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <Pager page={list.data?.page ?? page} totalPages={list.data?.totalPages ?? 0} totalElements={list.data?.totalElements ?? 0} onPage={setPage} />
      </section>
    </>
  );
}
