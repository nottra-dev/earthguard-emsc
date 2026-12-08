import test from 'node:test';
import assert from 'node:assert/strict';
import {magBand,depthBand,bandFor,bandLabelKeys,clusterDiameter,MAG_BANDS,DEPTH_BANDS} from '../public/mapbands.mjs';

test('magnitude bands are half-open and never guess a missing value', () => {
  assert.equal(magBand(0), 'm0');
  assert.equal(magBand(2.4), 'm0');
  assert.equal(magBand(2.5), 'm1');
  assert.equal(magBand(4.5), 'm2');
  assert.equal(magBand(6), 'm3');
  assert.equal(magBand(9.9), 'm3');
  assert.equal(magBand(null), 'unknown');
  assert.equal(magBand(NaN), 'unknown');
});
test('depth bands cover shallow, intermediate and deep', () => {
  assert.equal(depthBand(10), 'shallow');
  assert.equal(depthBand(70), 'intermediate');
  assert.equal(depthBand(299), 'intermediate');
  assert.equal(depthBand(300), 'deep');
  assert.equal(depthBand(-1), 'unknown');
  assert.equal(depthBand(undefined), 'unknown');
});
test('the active attribute selects the band and the legend matches it', () => {
  assert.equal(bandFor({mag: 5, depth: 10}, 'magnitude'), 'm2');
  assert.equal(bandFor({mag: 5, depth: 10}, 'depth'), 'shallow');
  assert.deepEqual(bandLabelKeys('magnitude'), MAG_BANDS.map(b => `mag_${b.key}`));
  assert.deepEqual(bandLabelKeys('depth'), DEPTH_BANDS.map(b => `depth_${b.key}`));
});
test('cluster diameter grows but stays bounded', () => {
  const sizes = [1, 2, 10, 100, 1000].map(n => clusterDiameter(n));
  assert.ok(sizes.every(size => size >= 12 && size <= 30));
  assert.ok(sizes.every((size, i) => i === 0 || size >= sizes[i - 1]));
});
