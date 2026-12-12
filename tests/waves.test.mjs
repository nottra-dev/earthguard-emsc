import test from 'node:test';
import assert from 'node:assert/strict';
import {P_SPEED_KM_S, S_SPEED_KM_S, travelTimes, arrivalEstimate, WAVE_DISCLAIMER_KEY} from '../public/waves.mjs';

test('declared crustal velocities are used', () => {
  assert.equal(P_SPEED_KM_S, 6);
  assert.equal(S_SPEED_KM_S, 3.5);
  assert.deepEqual(travelTimes(60), {pSeconds: 10, sSeconds: 60 / 3.5});
  assert.deepEqual(travelTimes(0), {pSeconds: 0, sSeconds: 0});
});

test('invalid distances and speeds return null, never a made-up value', () => {
  assert.equal(travelTimes(-1), null);
  assert.equal(travelTimes(Number.NaN), null);
  assert.equal(travelTimes('60'), null);
  assert.equal(travelTimes(60, {pSpeed: 0}), null);
  assert.equal(travelTimes(60, {sSpeed: -2}), null);
  assert.equal(arrivalEstimate({distanceKm: 60}), null);
  assert.equal(arrivalEstimate({originTime: 1000}), null);
});

test('arrival times follow from distance and origin time', () => {
  const origin = 1_000_000;
  const estimate = arrivalEstimate({distanceKm: 60, originTime: origin, now: origin});
  assert.equal(estimate.pArrival, origin + 10_000);
  assert.equal(estimate.sArrival, origin + (60 / 3.5) * 1000);
  assert.equal(estimate.pRemainingMs, 10_000);
  assert.equal(estimate.pArrived, false);
  assert.equal(estimate.sArrived, false);
});

test('countdown flips to arrived when the estimate is in the past', () => {
  const origin = 1_000_000;
  const later = origin + 60_000;
  const estimate = arrivalEstimate({distanceKm: 60, originTime: origin, now: later});
  assert.equal(estimate.pArrived, true);
  assert.equal(estimate.sArrived, true);
  assert.ok(estimate.pRemainingMs < 0);
});

test('the disclaimer key is part of the module contract', () => {
  assert.equal(WAVE_DISCLAIMER_KEY, 'waveDisclaimer');
});
