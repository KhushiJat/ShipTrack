/*
 * Pure logic (no React): statuses, roles and permissions, row parsing, dates.
 * Kept separate so it can be unit-tested with plain Node (npm test).
 */

/* ---------- Status vocabulary ---------- */

// ShipmentStatus enum, in journey order.
export const STAGES = ['CREATED', 'PICKUP_SCHEDULED', 'COLLECTED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'];

export const LABELS = {
  CREATED: 'Created',
  PICKUP_SCHEDULED: 'Pickup scheduled',
  COLLECTED: 'Collected',
  IN_TRANSIT: 'In transit',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  RECEIVED_AT_WAREHOUSE: 'Received at warehouse',
  DISPATCHED: 'Dispatched',
};

export const label = (s) => LABELS[s] || (s ? s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ') : 'Unknown');

export function tone(s) {
  if (s === 'DELIVERED') return 'done';
  if (s === 'OUT_FOR_DELIVERY' || s === 'DISPATCHED') return 'alert';
  if (s === 'IN_TRANSIT' || s === 'COLLECTED' || s === 'RECEIVED_AT_WAREHOUSE') return 'move';
  return 'idle';
}

/* ---------- Roles and permissions ----------
 * These mirror the rules in the API gateway (JwtAuthenticationFilter). The gateway is the real
 * gatekeeper; the UI uses this table only to hide things a user could not use anyway.
 */

export const ROLES = ['CUSTOMER', 'WAREHOUSE', 'COURIER', 'ADMIN'];

export const ROLE_LABELS = {
  CUSTOMER: 'Customer',
  WAREHOUSE: 'Warehouse staff',
  COURIER: 'Courier',
  ADMIN: 'Administrator',
};

const STAFF = ['ADMIN', 'WAREHOUSE', 'COURIER'];

export const PERMS = {
  createShipment: ['ADMIN', 'CUSTOMER'], // book a shipment
  listAllShipments: STAFF, // every shipment (customers only see their own)
  viewOps: STAFF, // warehouse inventory and the tracking list
  updateStatus: ['ADMIN', 'COURIER'], // pickup, collected, out for delivery, delivered
  dispatch: ['ADMIN', 'WAREHOUSE'], // send a collected parcel out of the warehouse
};

export const can = (role, action) => (PERMS[action] ?? []).includes(role);

export const NAV = [
  { key: '', name: () => 'Overview', allow: (r) => can(r, 'viewOps') },
  { key: 'shipments', name: (r) => (r === 'CUSTOMER' ? 'My shipments' : 'Shipments'), allow: () => true },
  { key: 'warehouse', name: () => 'Warehouse', allow: (r) => r === 'ADMIN' || r === 'WAREHOUSE' },
  { key: 'tracking', name: () => 'Tracking', allow: (r) => can(r, 'viewOps') },
];

export const visibleNav = (role) => NAV.filter((n) => n.allow(role)).map((n) => ({ key: n.key, name: n.name(role) }));

// The public tracking page ('track') is open to everyone.
export const canOpen = (section, role) => {
  if (section === 'track') return true;
  const item = NAV.find((n) => n.key === section);
  return item ? item.allow(role) : false;
};

export const homeFor = (role) => (can(role, 'viewOps') ? '#/' : '#/shipments');

// "Needs action" queues on the Overview page: which shipment stages each role works on.
export const WORK = {
  COURIER: { title: 'Waiting for the courier', stages: ['CREATED', 'PICKUP_SCHEDULED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'] },
  WAREHOUSE: { title: 'Ready to dispatch', stages: ['COLLECTED'] },
  ADMIN: { title: 'Not delivered yet', stages: STAGES.slice(0, 5) },
};

/* ---------- Normalising warehouse / tracking rows ----------
 * Older rows may hold the raw Kafka event JSON in the trackingNumber column, e.g.
 *   {"trackingNumber": "TRK-1A2B3C4D", "status": "IN_TRANSIT"}
 * so a row can hold JSON or a plain number. Read both.
 */
export function parseRow(row, source) {
  let trackingNumber = row.trackingNumber ?? '';
  let event = null;
  if (typeof trackingNumber === 'string' && trackingNumber.trim().startsWith('{')) {
    try {
      const o = JSON.parse(trackingNumber);
      trackingNumber = o.trackingNumber || trackingNumber;
      event = o.status || (o.event === 'ShipmentDispatched' ? 'DISPATCHED' : null);
    } catch {
      const m = trackingNumber.match(/TRK-[A-Z0-9]+/i);
      if (m) trackingNumber = m[0].toUpperCase();
    }
  }
  // Warehouse rows carry the latest shipment status in `shipmentStatus`;
  // tracking rows keep it directly in `status`.
  if (!event && STAGES.includes(row.shipmentStatus)) event = row.shipmentStatus;
  if (!event && STAGES.includes(row.status)) event = row.status;
  return {
    id: row.id,
    source,
    trackingNumber,
    event, // latest shipment status this row knows about
    state: row.status, // the service's own status for this row
  };
}

export function buildOps(ops) {
  const warehouse = ops.warehouse.map((r) => parseRow(r, 'warehouse'));
  const tracking = ops.tracking.map((r) => parseRow(r, 'tracking'));

  // Latest shipment stage per tracking number (highest id wins within a service).
  // The warehouse sees every shipment event, so it takes priority; tracking fills any gaps.
  const latest = new Map();
  for (const rows of [tracking, warehouse]) {
    const bySource = new Map();
    for (const r of rows) {
      if (!STAGES.includes(r.event)) continue;
      const prev = bySource.get(r.trackingNumber);
      if (!prev || r.id > prev.id) bySource.set(r.trackingNumber, r);
    }
    for (const [n, r] of bySource) latest.set(n, r);
  }
  const stageCounts = Object.fromEntries(STAGES.map((s) => [s, 0]));
  for (const r of latest.values()) stageCounts[r.event] += 1;

  const parcels = [...latest.entries()].map(([trackingNumber, r]) => ({ trackingNumber, stage: r.event }));

  const numbers = new Set([...warehouse, ...tracking].map((r) => r.trackingNumber).filter(Boolean));
  const dispatched = new Set([...warehouse, ...tracking].filter((r) => r.state === 'DISPATCHED').map((r) => r.trackingNumber));
  const inWarehouse = new Set(warehouse.map((r) => r.trackingNumber).filter((n) => n && !dispatched.has(n)));

  return {
    warehouse,
    tracking,
    stageCounts,
    parcels,
    totals: {
      tracked: numbers.size,
      awaitingDispatch: inWarehouse.size,
      dispatched: dispatched.size,
      delivered: stageCounts.DELIVERED,
    },
    recent: [...warehouse, ...tracking].sort((a, b) => b.id - a.id).slice(0, 40),
  };
}

/* ---------- Dates ----------
 * The backend sends timestamps without a timezone (e.g. "2026-12-06T14:09:12.528078")
 * and the server runs in UTC. Without a "Z" the browser would read them as LOCAL time and
 * show the wrong hour, so they are treated as UTC explicitly.
 */

const HAS_ZONE = /(Z|[+-]\d\d:?\d\d)$/i;

export function parseDate(v) {
  if (!v) return null;

  // Jackson timestamp-array form: [y, mo, d, h, mi, s, nanos] (server time is UTC).
  if (Array.isArray(v)) {
    const [y, mo, d, h = 0, mi = 0, s = 0] = v;
    return new Date(Date.UTC(y, mo - 1, d, h, mi, s));
  }

  if (typeof v === 'string') {
    let str = v.trim();
    // Keep only 3 fractional digits (milliseconds); some browsers reject microseconds.
    str = str.replace(/(\.\d{3})\d+/, '$1');
    // Date-time with no zone -> mark as UTC so the browser converts it to local time.
    if (str.includes('T') && !HAS_ZONE.test(str)) str += 'Z';
    const d = new Date(str);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function fmtDate(v) {
  const d = parseDate(v);
  if (!d) return '—';
  return d.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
