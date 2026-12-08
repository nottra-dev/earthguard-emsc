import test from 'node:test';
import assert from 'node:assert/strict';
import {WORLD,normalizeBox,validBox,boxContains,filterByBox,mapPointToWgs84,wgs84ToMapPoint,boxToView,viewToBox,formatBox,boxCenter} from '../public/area.mjs';

test('a box is normalised from any drag direction and clamped to WGS84', () => {
  const box = normalizeBox({lon: 14, lat: 43}, {lon: 12, lat: 42});
  assert.deepEqual(box, {west: 12, east: 14, south: 42, north: 43});
  assert.equal(normalizeBox({lon: 200, lat: 95}, {lon: 170, lat: 80}).east, 180);
  assert.equal(normalizeBox({lon: 1, lat: 1}, {lon: 1.01, lat: 1.01}), null);
  assert.equal(normalizeBox(null, {lon: 1, lat: 1}), null);
});
test('valid boxes and containment use inclusive edges', () => {
  const box = {west: 12, east: 14, south: 42, north: 43};
  assert.ok(validBox(box));
  assert.ok(boxContains(box, {lon: 12, lat: 42}));
  assert.ok(boxContains(box, {lon: 14, lat: 43}));
  assert.ok(!boxContains(box, {lon: 14.1, lat: 43}));
  assert.ok(!boxContains(box, {lon: 13, lat: null}));
  assert.equal(validBox({...box, west: 15}), false);
  assert.equal(validBox(null), false);
});
test('filterByBox returns a copy when the box is invalid', () => {
  const events = [{lon: 13, lat: 42}, {lon: 20, lat: 42}];
  assert.equal(filterByBox(events, {west: 12, east: 14, south: 41, north: 43}).length, 1);
  assert.equal(filterByBox(events, null).length, 2);
});
test('map coordinates round-trip with WGS84', () => {
  const point = mapPointToWgs84(193.4, 47.5);
  assert.ok(Math.abs(point.lon - 13.4) < 1e-9 && Math.abs(point.lat - 42.5) < 1e-9);
  const back = wgs84ToMapPoint(13.4, 42.5);
  assert.ok(Math.abs(back.x - 193.4) < 1e-9 && Math.abs(back.y - 47.5) < 1e-9);
  assert.deepEqual(mapPointToWgs84(0, 0), {lon: -180, lat: 90});
});
test('the full map view converts to the whole world box', () => {
  const world = viewToBox({x: 0, y: 0, w: 360, h: 180}, {x: 0, y: 0, w: 360, h: 180});
  assert.deepEqual(world, WORLD);
  const view = boxToView({west: 12, east: 14, south: 42, north: 43});
  assert.deepEqual(view, {x: 192, y: 47, w: 2, h: 1});
});
test('labels and centre are explicit and localised', () => {
  const box = {west: 12, east: 14, south: 42, north: 43};
  assert.match(formatBox(box, 'en'), /42°N/);
  assert.match(formatBox(box, 'en'), /12°E/);
  assert.deepEqual(boxCenter(box), {lat: 42.5, lon: 13});
  assert.equal(formatBox(null), null);
});
