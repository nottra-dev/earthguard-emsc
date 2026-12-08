// Readable map bands. Colour encodes ONE attribute at a time (magnitude or
// depth) so the legend always matches what is drawn. No band implies damage,
// shaking intensity or safety.
export const MAG_BANDS = Object.freeze([
  { key: 'm0', max: 2.5 },
  { key: 'm1', max: 4.5 },
  { key: 'm2', max: 6 },
  { key: 'm3', max: Infinity },
]);
export const DEPTH_BANDS = Object.freeze([
  { key: 'shallow', max: 70 },
  { key: 'intermediate', max: 300 },
  { key: 'deep', max: Infinity },
]);

export function magBand(mag) {
  if (typeof mag !== 'number' || !Number.isFinite(mag)) return 'unknown';
  return MAG_BANDS.find(band => mag < band.max)?.key ?? MAG_BANDS.at(-1).key;
}
export function depthBand(depth) {
  if (typeof depth !== 'number' || !Number.isFinite(depth) || depth < 0) return 'unknown';
  return DEPTH_BANDS.find(band => depth < band.max)?.key ?? DEPTH_BANDS.at(-1).key;
}
export function bandFor(event, colorBy = 'magnitude') {
  return colorBy === 'depth' ? depthBand(event?.depth) : magBand(event?.mag);
}
export function bandLabelKeys(colorBy = 'magnitude') {
  return colorBy === 'depth' ? DEPTH_BANDS.map(band => `depth_${band.key}`) : MAG_BANDS.map(band => `mag_${band.key}`);
}
// Cluster diameter grows with the number of events but stays within a fixed
// pixel range, so dense sequences remain readable at every zoom level.
export function clusterDiameter(count, unit = 1) {
  const n = Number.isFinite(count) && count > 0 ? count : 1;
  return Math.max(12, Math.min(30, (10 + Math.log2(n + 1) * 3.2))) * unit;
}
export function pointRadius(unit = 1) {
  return Math.max(5, 6 * unit);
}
