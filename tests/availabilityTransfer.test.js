import test from 'node:test';
import assert from 'node:assert/strict';
import { listenForAvailabilityTransfer } from '../src/services/availabilityTransfer.js';

function setup() {
  const sent = [], events = new Map(), source = { postMessage: (...args) => sent.push(args) };
  const transferId = 'transfer-id-12345678', origin = 'http://127.0.0.1:4174';
  const host = { location: { href: `http://127.0.0.1:5175/jrcc-shift-scheduler/?availabilityTransfer=${transferId}&calendarOrigin=${encodeURIComponent(origin)}` }, opener: source,
    addEventListener: (name, callback) => events.set(name, callback), removeEventListener: name => events.delete(name), setInterval: () => 1, clearInterval: () => {} };
  const data = { format: 'jrcc.availability', version: 1, month: '2028-04', kind: 'unavailability', nightShiftDate: 'start-date', emptyDateMeaning: 'not-reported', employees: [], entries: [] };
  return { host, sent, source, events, transferId, origin, data };
}
test('trusted opener transfer is received once and returns only control acknowledgements', async () => {
  const s = setup(); let count = 0;
  const cleanup = listenForAvailabilityTransfer({ host: s.host, origins: new Set([s.origin]), onReceive: () => count++ });
  const event = { source: s.source, origin: s.origin, data: { type: 'jrcc.availability.data', transferId: s.transferId, payload: s.data } };
  await s.events.get('message')(event); await s.events.get('message')(event);
  assert.equal(count, 1); assert.equal(s.sent.at(-1)[0].type, 'jrcc.availability.received');
  assert.ok(s.sent.every(([message]) => message.payload === undefined && message.schedule === undefined));
  cleanup(); assert.equal(s.events.size, 0);
});

test('automatic transfer acknowledges application only after persistence completes', async () => {
  const s = setup(); let finish;
  listenForAvailabilityTransfer({ host: s.host, origins: new Set([s.origin]), onReceive: () => new Promise(resolve => { finish = resolve; }) });
  const event = { source: s.source, origin: s.origin, data: { type: 'jrcc.availability.data', transferId: s.transferId, payload: s.data } };
  const processing = s.events.get('message')(event);
  assert.equal(s.sent.some(([message]) => message.type === 'jrcc.availability.applied'), false);
  await s.events.get('message')(event);
  finish('applied'); await processing;
  assert.equal(s.sent.filter(([message]) => message.type === 'jrcc.availability.applied').length, 1);
  assert.ok(s.sent.every(([message]) => Object.keys(message).every(key => ['type','transferId'].includes(key))));
});

test('failed persistence returns an error without claiming application', async () => {
  const s = setup(); let error;
  listenForAvailabilityTransfer({ host: s.host, origins: new Set([s.origin]), onReceive: async () => { throw new Error('save failed'); }, onError: message => { error = message; } });
  await s.events.get('message')({ source: s.source, origin: s.origin, data: { type: 'jrcc.availability.data', transferId: s.transferId, payload: s.data } });
  assert.equal(error, 'save failed'); assert.equal(s.sent.at(-1)[0].type, 'jrcc.availability.error');
  assert.equal(s.sent.some(([message]) => message.type === 'jrcc.availability.applied'), false);
});
test('untrusted origins, wrong nonce and unrelated windows cannot deliver availability', () => {
  const s = setup(); let count = 0;
  listenForAvailabilityTransfer({ host: s.host, origins: new Set([s.origin]), onReceive: () => count++ });
  const event = { source: s.source, origin: s.origin, data: { type: 'jrcc.availability.data', transferId: s.transferId, payload: s.data } };
  s.events.get('message')({ ...event, origin: 'https://untrusted.example' });
  s.events.get('message')({ ...event, source: {} });
  s.events.get('message')({ ...event, data: { ...event.data, transferId: 'wrong' } });
  assert.equal(count, 0);
});
test('receiver does not even register outside a trusted opener handoff', () => {
  const s = setup(); listenForAvailabilityTransfer({ host: s.host, origins: new Set(), onReceive: () => assert.fail() });
  assert.equal(s.events.size, 0); assert.equal(s.sent.length, 0);
});
test('invalid payload is rejected before showing import and never echoed', () => {
  const s = setup(); let error;
  listenForAvailabilityTransfer({ host: s.host, origins: new Set([s.origin]), onReceive: () => assert.fail(), onError: message => { error = message; } });
  s.events.get('message')({ source: s.source, origin: s.origin, data: { type: 'jrcc.availability.data', transferId: s.transferId, payload: { schedule: 'malicious' } } });
  assert.ok(error); assert.equal(s.sent.at(-1)[0].type, 'jrcc.availability.error');
});
