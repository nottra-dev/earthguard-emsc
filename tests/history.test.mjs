import test from 'node:test';
import assert from 'node:assert/strict';
import {placeSeries,chartGeometry,median} from '../public/history.mjs';

const place = {name: 'Home', lat: 42.5, lon: 13.4, radius: 300, minMag: 0, lastVisit: 0};
const event = (id, time, mag, over = {}) => ({id: `USGS:${id}`, source: 'USGS', originalId: id, name: id, lat: 42.5, lon: 13.4, time, mag, depth: 10, ...over});

test('the series stays inside the radius and threshold, sorted oldest to newest', () => {
  const events = [event('b', 2000, 4), event('a', 1000, 3), event('far', 1500, 5, {lat: 10, lon: 10})];
  const series = placeSeries(place, events);
  assert.deepEqual(series.events.map(e => e.originalId), ['a', 'b']);
  assert.equal(series.count, 2);
  assert.equal(series.totalNear, 2);
  assert.equal(series.minMag, 3);
  assert.equal(series.maxMag, 4);
  assert.equal(series.medianMag, 3.5);
  assert.equal(series.averageMag, 3.5);
  assert.equal(series.start, 1000);
  assert.equal(series.end, 2000);
  assert.equal(placeSeries({...place, minMag: 3.5}, events).count, 2);
});
test('the limit keeps the newest events', () => {
  const events = Array.from({length: 5}, (_, i) => event(`e${i}`, 1000 + i, 3 + i / 10));
  const series = placeSeries(place, events, {limit: 3});
  assert.deepEqual(series.events.map(e => e.originalId), ['e2', 'e3', 'e4']);
});
test('missing magnitudes stay in the table but not in the statistics', () => {
  const series = placeSeries(place, [event('a', 1000, null), event('b', 2000, 4)]);
  assert.equal(series.withMagnitude, 1);
  assert.equal(series.minMag, 4);
  assert.equal(median([]), null);
});
test('chart geometry plots only events with a magnitude and time', () => {
  const series = placeSeries(place, [event('a', 1000, 3), event('b', 2000, 5), event('c', 3000, null)]);
  const geo = chartGeometry(series, {width: 640, height: 220, padding: 28});
  assert.equal(geo.points.length, 2);
  assert.match(geo.path, /^M /);
  assert.ok(geo.points.every(point => point.x >= 28 && point.x <= 612 && point.y >= 28 && point.y <= 192));
  assert.equal(geo.yTicks.length, 4);
  assert.equal(geo.minMag, 2.5);
  assert.equal(geo.maxMag, 5.5);
});
test('a single event is centred and an empty series has no path', () => {
  const single = chartGeometry(placeSeries(place, [event('a', 1000, 4)]));
  assert.equal(single.points.length, 1);
  assert.equal(single.points[0].x, 320);
  const empty = chartGeometry(placeSeries(place, []));
  assert.deepEqual(empty.points, []);
  assert.equal(empty.path, '');
});

test('placeSeries counts events in the last 24 hours and 7 days using now', () => {
  const now = 10000;
  const events = [
    event('recent', now - 1000, 4),
    event('day', now - 23 * 60 * 60 * 1000, 3),
    event('week', now - 6 * 24 * 60 * 60 * 1000, 3.5),
    event('old', now - 8 * 24 * 60 * 60 * 1000, 2.5),
  ];
  const series = placeSeries(place, events, {now});
  assert.equal(series.last24h, 2);
  assert.equal(series.last7d, 3);
});
