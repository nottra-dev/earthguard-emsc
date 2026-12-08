import test from 'node:test';
import assert from 'node:assert/strict';
import {MAX_PLACES,validatePlace,placeId,addPlace,removePlace,parsePlaces,serialisePlaces,markVisit,unseenCount,unseenEvents,notificationBatch} from '../public/places.mjs';

const place = (over = {}) => ({name: 'Home', lat: 42.5, lon: 13.4, radius: 100, minMag: 3, ...over});
const event = (over = {}) => ({id: 'USGS:a', source: 'USGS', originalId: 'a', lat: 42.5, lon: 13.4, mag: 4.5, time: 5000, ...over});

test('places validate names, coordinates, radius and threshold', () => {
  assert.deepEqual(validatePlace({name: ' Home ', lat: '42.5', lon: '13.4', radius: '100', minMag: '3'}), place());
  assert.equal(validatePlace({name: '', lat: 1, lon: 1, radius: 10}), null);
  assert.equal(validatePlace({name: 'X', lat: 91, lon: 1, radius: 10}), null);
  assert.equal(validatePlace({name: 'X', lat: 1, lon: 1, radius: 0}), null);
  assert.equal(validatePlace({name: 'X', lat: 1, lon: 1, radius: 10, minMag: 12}), null);
});
test('adding is idempotent and capped', () => {
  let list = [];
  const first = addPlace(list, place(), 1000);
  assert.ok(first.id);
  assert.equal(first.places.length, 1);
  assert.equal(addPlace(first.places, place(), 2000).error, 'placeExists');
  list = first.places;
  for (let i = 1; i < MAX_PLACES; i++) list = addPlace(list, place({name: `P${i}`, lon: 13.4 + i / 100}), i).places;
  assert.equal(list.length, MAX_PLACES);
  assert.equal(addPlace(list, place({name: 'Overflow'}), 3000).error, 'placeLimit');
  assert.ok(placeId(place()));
});
test('serialisation round-trips and rejects corrupt stores', () => {
  const list = addPlace([], place(), 1000).places;
  assert.deepEqual(parsePlaces(serialisePlaces(list)), list);
  assert.deepEqual(parsePlaces('not json'), []);
  assert.deepEqual(parsePlaces({version: 2, places: list}), []);
  assert.deepEqual(parsePlaces({version: 1, places: [{name: ''}]}), []);
});
test('unseen events are after the visit, near the place and above threshold', () => {
  const base = addPlace([], place(), 1000).places[0];
  const visited = {...base, lastVisit: 5000};
  const events = [event({id: 'old', time: 5000}), event({id: 'new', time: 5001}), event({id: 'far', lon: 20, time: 6000}), event({id: 'weak', mag: 2, time: 7000})];
  assert.deepEqual(unseenEvents(visited, events).map(e => e.id), ['new']);
  assert.equal(unseenCount(visited, events), 1);
    assert.equal(unseenCount({ ...base, lastVisit: 0 }, events), 2);
});
test('a delayed event older than the recorded newest receipt is not hidden by a later visit', () => {
  const base = addPlace([], place(), 1000).places[0];
  const visited = markVisit([{...base, lastVisit: 4000}], 9000)[0];
  assert.equal(visited.lastVisit, 9000);
  const delayed = event({id: 'late', time: 4500});
  assert.equal(unseenCount(visited, [delayed]), 0);
});
test('notification batches dedupe, cap and skip notified ids', () => {
  const places = [{...addPlace([], place(), 1000).places[0], lastVisit: 0}, {...addPlace([], place({name: 'Work'}), 1000).places[0], lastVisit: 0}];
  const events = Array.from({length: 5}, (_, i) => event({id: `e${i}`, time: 6000 + i}));
  const batch = notificationBatch(places, events, new Set(), 3);
  assert.equal(batch.length, 3);
  assert.equal(new Set(batch.map(item => item.event.id)).size, 3);
  const after = notificationBatch(places, events, new Set(['e4']), 3);
  assert.ok(after.every(item => item.event.id !== 'e4'));
});
test('removing a place keeps the others', () => {
  const list = addPlace([], place(), 1000).places;
  assert.deepEqual(removePlace(list, list[0].id), []);
});
