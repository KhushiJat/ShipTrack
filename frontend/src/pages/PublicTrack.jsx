import { api } from '../api.js';
import { fmtDate, go, useAsync, useHashRoute } from '../lib.js';
import { History, Logo, Notice, PageHead, Route, Skeleton, Status, TrackBox, useTitle } from '../components/ui.jsx';

// Open to everyone, signed in or not. Shows status and times only, never names or addresses.
export default function PublicTrack({ standalone = false }) {
  useTitle('Track a parcel');
  const [, id] = useHashRoute();
  const tn = id ? id.toUpperCase() : null;
  const { data, error, loading, reload } = useAsync(() => (tn ? api.publicTrack(tn) : Promise.resolve(null)), [tn]);

  const body = (
    <>
      <PageHead title="Track a parcel" lede="Enter a tracking number to see where a shipment is. No sign-in needed." />
      <TrackBox autoFocus={!tn} onSubmit={(n) => go(`#/track/${encodeURIComponent(n)}`)} />

      {tn && loading && !data && <Skeleton rows={4} />}
      {tn && error && <Notice action={<button className="link" onClick={reload}>Try again</button>}>{error.message}</Notice>}

      {data && (
        <>
          <header className="detail-head">
            <div>
              <p className="muted">Tracking number</p>
              <h2 className="mono big-id">{data.trackingNumber}</h2>
            </div>
            <div className="detail-head-actions">
              <Status value={data.status} />
            </div>
          </header>

          <section className="journey" aria-label="Shipment progress">
            <Route current={data.status} />
          </section>

          <div className="split">
            <section aria-labelledby="pub-h">
              <h2 id="pub-h" className="section-h">
                Status history
              </h2>
              <History events={data.history} />
            </section>
            <section aria-labelledby="pub-d">
              <h2 id="pub-d" className="section-h">
                Dates
              </h2>
              <dl className="facts">
                <div>
                  <dt>Created</dt>
                  <dd>{fmtDate(data.createdAt)}</dd>
                </div>
                <div>
                  <dt>Last updated</dt>
                  <dd>{fmtDate(data.updatedAt)}</dd>
                </div>
              </dl>
              <p className="hint">The public view shows only the status and times. Sender, recipient and address are private.</p>
            </section>
          </div>
        </>
      )}
    </>
  );

  if (!standalone) return body;
  return (
    <div className="public">
      <header className="pub-bar">
        <a className="pub-brand" href="#/" aria-label="ShipTrack">
          <Logo dark />
          <span>ShipTrack</span>
        </a>
        <a className="link" href="#/">
          Sign in
        </a>
      </header>
      <div className="public-body">{body}</div>
    </div>
  );
}
