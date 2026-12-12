import test from 'node:test';
import assert from 'node:assert/strict';
import {AUTO_REFRESH_MS, secondsSince, autoRefreshDue, dataAgeSeconds} from '../public/refresh.mjs';

test('the automatic refresh interval is 60 seconds', () => {
  assert.equal(AUTO_REFRESH_MS, 60000);
});

test('seconds since a real timestamp never go negative', () => {
  assert.equal(secondsSince(1000, 61000), 60);
  assert.equal(secondsSince(61000, 1000), 0);
  assert.equal(secondsSince(null, 1000), null);
  assert.equal(secondsSince(1000, Number.NaN), null);
});

test('refresh waits for visibility, connection and the next allowed request', () => {
  const now = 100_000;
  assert.equal(autoRefreshDue({visible: true, online: true, nextRequest: now, now}), true);
  assert.equal(autoRefreshDue({visible: false, online: true, nextRequest: now, now}), false);
  assert.equal(autoRefreshDue({visible: true, online: false, nextRequest: now, now}), false);
  assert.equal(autoRefreshDue({visible: true, online: true, nextRequest: now + 1, now}), false);
  assert.equal(autoRefreshDue({visible: true, online: true, nextRequest: null, now}), false);
});

test('the shown age comes from the data window, not from the attempt', () => {
  assert.equal(dataAgeSeconds(null, 1000), null);
  assert.equal(dataAgeSeconds({acquired: 1000, generated: 4000}, 7000), 3);
  assert.equal(dataAgeSeconds({acquired: 1000, generated: null}, 7000), 6);
});
