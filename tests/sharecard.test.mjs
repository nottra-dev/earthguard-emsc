import test from 'node:test';
import assert from 'node:assert/strict';
import {cardModel, cardFilename, CARD_FIELDS} from '../public/sharecard.mjs';

const event = {
  id: 'USGS:us7000u5lg', originalId: 'us7000u5lg', source: 'USGS', name: 'Kuril Islands',
  mag: 5.1, magType: 'mww', depth: 35.4, lat: 51.6345, lon: 179.9356, time: 1797000000000,
  status: 'reviewed', url: 'https://earthquake.usgs.gov/earthquakes/eventpage/us7000u5lg',
};

test('the card carries only declared fields', () => {
  const card = cardModel(event);
  assert.deepEqual(card.fields, CARD_FIELDS);
  assert.equal(card.mag, 5.1);
  assert.equal(card.depthKm, 35.4);
  assert.equal(card.time, 1797000000000);
  assert.equal(card.id, 'us7000u5lg');
  assert.equal(card.source, 'USGS');
});

test('missing values stay null and are never replaced by a number', () => {
  const card = cardModel({originalId: 'x', source: 'EMSC', lat: 10, lon: 20});
  assert.equal(card.mag, null);
  assert.equal(card.depthKm, null);
  assert.equal(card.time, null);
  assert.equal(card.name, null);
  assert.equal(card.status, null);
  assert.equal(cardModel(null), null);
});

test('the map point is a plain equirectangular position', () => {
  const card = cardModel(event);
  assert.ok(Math.abs(card.mapPoint.x - (179.9356 + 180) / 360) < 1e-12);
  assert.ok(Math.abs(card.mapPoint.y - (90 - 51.6345) / 180) < 1e-12);
  assert.equal(cardModel({originalId: 'x', source: 'USGS', lat: null, lon: 20}).mapPoint, null);
});

test('the filename is safe and carries no path characters', () => {
  assert.equal(cardFilename(event, Date.parse('2026-12-12T10:00:00Z')), 'earthguard-us7000u5lg-20261212');
  assert.equal(cardFilename({originalId: '../etc/passwd'}, Date.parse('2026-12-12T10:00:00Z')), 'earthguard-etcpasswd-20261212');
  assert.equal(cardFilename(null, Date.parse('2026-12-12T10:00:00Z')), 'earthguard-event-20261212');
});
