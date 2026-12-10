import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, can, canOpen, visibleNav, homeFor, parseDate, parseRow, buildOps, label } from './domain.js';

test('permissions match the gateway rules', () => {
  // book a shipment
  assert.equal(can('CUSTOMER', 'createShipment'), true);
  assert.equal(can('ADMIN', 'createShipment'), true);
  assert.equal(can('COURIER', 'createShipment'), false);
  assert.equal(can('WAREHOUSE', 'createShipment'), false);
  // update status
  assert.equal(can('COURIER', 'updateStatus'), true);
  assert.equal(can('ADMIN', 'updateStatus'), true);
  assert.equal(can('WAREHOUSE', 'updateStatus'), false);
  assert.equal(can('CUSTOMER', 'updateStatus'), false);
  // dispatch
  assert.equal(can('WAREHOUSE', 'dispatch'), true);
  assert.equal(can('ADMIN', 'dispatch'), true);
  assert.equal(can('COURIER', 'dispatch'), false);
  assert.equal(can('CUSTOMER', 'dispatch'), false);
  // lists of all parcels are staff only
  assert.equal(can('CUSTOMER', 'viewOps'), false);
  for (const r of ['ADMIN', 'WAREHOUSE', 'COURIER']) assert.equal(can(r, 'viewOps'), true);
  // unknown action or role is never allowed
  assert.equal(can('ADMIN', 'launchRocket'), false);
  assert.equal(can('HACKER', 'dispatch'), false);
});

test('navigation is filtered by role', () => {
  assert.deepEqual(visibleNav('CUSTOMER').map((n) => n.key), ['shipments']);
  assert.equal(visibleNav('CUSTOMER')[0].name, 'My shipments');
  assert.deepEqual(visibleNav('COURIER').map((n) => n.key), ['', 'shipments', 'tracking']);
  assert.deepEqual(visibleNav('WAREHOUSE').map((n) => n.key), ['', 'shipments', 'warehouse', 'tracking']);
  assert.deepEqual(visibleNav('ADMIN').map((n) => n.key), ['', 'shipments', 'warehouse', 'tracking']);
});

test('route guard and landing page', () => {
  assert.equal(canOpen('warehouse', 'CUSTOMER'), false);
  assert.equal(canOpen('tracking', 'CUSTOMER'), false);
  assert.equal(canOpen('warehouse', 'COURIER'), false);
  assert.equal(canOpen('warehouse', 'WAREHOUSE'), true);
  assert.equal(canOpen('shipments', 'CUSTOMER'), true);
  assert.equal(canOpen('track', 'CUSTOMER'), true); // public page
  assert.equal(canOpen('nope', 'ADMIN'), false);
  assert.equal(homeFor('CUSTOMER'), '#/shipments');
  assert.equal(homeFor('COURIER'), '#/');
});

test('timestamps without a zone are read as UTC', () => {
  const d = parseDate('2026-12-06T14:09:12.528078');
  assert.equal(d.toISOString(), '2026-12-06T14:09:12.528Z');
  assert.equal(parseDate('2026-12-06T14:09:12Z').toISOString(), '2026-12-06T14:09:12.000Z');
  assert.equal(parseDate('2026-12-06T19:39:12+05:30').toISOString(), '2026-12-06T14:09:12.000Z');
  assert.equal(parseDate([2026, 12, 6, 14, 9, 12]).toISOString(), '2026-12-06T14:09:12.000Z');
  assert.equal(parseDate(null), null);
  assert.equal(parseDate('garbage'), null);
});

test('rows: plain numbers, warehouse shipmentStatus and legacy JSON', () => {
  const plain = parseRow({ id: 1, trackingNumber: 'TRK-AAA', status: 'COLLECTED' }, 'tracking');
  assert.equal(plain.event, 'COLLECTED');

  const wh = parseRow({ id: 2, trackingNumber: 'TRK-AAA', status: 'RECEIVED_AT_WAREHOUSE', shipmentStatus: 'COLLECTED' }, 'warehouse');
  assert.equal(wh.event, 'COLLECTED');
  assert.equal(wh.state, 'RECEIVED_AT_WAREHOUSE');

  const legacy = parseRow({ id: 3, trackingNumber: '{"trackingNumber": "TRK-BBB", "status": "IN_TRANSIT"}', status: 'DISPATCHED' }, 'warehouse');
  assert.equal(legacy.trackingNumber, 'TRK-BBB');
  assert.equal(legacy.event, 'IN_TRANSIT');
});

test('buildOps counts one stage per parcel and lists parcels', () => {
  const ops = buildOps({
    warehouse: [
      { id: 1, trackingNumber: 'TRK-1', status: 'RECEIVED_AT_WAREHOUSE', shipmentStatus: 'COLLECTED' },
      { id: 2, trackingNumber: 'TRK-2', status: 'DISPATCHED', shipmentStatus: 'IN_TRANSIT' },
    ],
    tracking: [
      { id: 1, trackingNumber: 'TRK-1', status: 'COLLECTED' },
      { id: 2, trackingNumber: 'TRK-2', status: 'IN_TRANSIT' },
      { id: 3, trackingNumber: 'TRK-3', status: 'CREATED' },
    ],
  });
  assert.equal(ops.stageCounts.COLLECTED, 1);
  assert.equal(ops.stageCounts.IN_TRANSIT, 1);
  assert.equal(ops.stageCounts.CREATED, 1);
  assert.equal(ops.totals.tracked, 3);
  assert.equal(ops.totals.dispatched, 1);
  assert.equal(ops.parcels.length, 3);
  assert.deepEqual(ops.parcels.find((p) => p.trackingNumber === 'TRK-3'), { trackingNumber: 'TRK-3', stage: 'CREATED' });
});

test('labels', () => {
  assert.equal(label('OUT_FOR_DELIVERY'), 'Out for delivery');
  assert.equal(label(undefined), 'Unknown');
  assert.equal(STAGES.length, 6);
});
