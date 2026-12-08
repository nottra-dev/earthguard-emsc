// Rectangular map selection. A box is drawn by the visitor on the equirectangular
// map; it is a geographic bounding box, not an administrative boundary and not
// an estimate of affected areas. Boxes that would cross the antimeridian are
// normalised to the smaller in-map rectangle by the drawing interaction.
export const WORLD = Object.freeze({west: -180, east: 180, south: -90, north: 90});
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function normalizeBox(a, b) {
  if (!a || !b) return null;
  const west = clamp(Math.min(a.lon, b.lon), -180, 180);
  const east = clamp(Math.max(a.lon, b.lon), -180, 180);
  const south = clamp(Math.min(a.lat, b.lat), -90, 90);
  const north = clamp(Math.max(a.lat, b.lat), -90, 90);
  if (![west, east, south, north].every(Number.isFinite)) return null;
  if (east - west < 0.05 || north - south < 0.05) return null;
  return {west, east, south, north};
}

export function validBox(box) {
  if (!box || typeof box !== 'object') return false;
  const {west, east, south, north} = box;
  return [west, east, south, north].every(Number.isFinite)
    && west >= -180 && east <= 180 && south >= -90 && north <= 90
    && west < east && south < north;
}

export function boxContains(box, event) {
  if (!validBox(box) || !event) return false;
  const {lat, lon} = event;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
  return lon >= box.west && lon <= box.east && lat >= box.south && lat <= box.north;
}

export function filterByBox(events, box) {
  if (!validBox(box)) return [...(events ?? [])];
  return (events ?? []).filter(event => boxContains(box, event));
}

// Map coordinates (viewBox 0 0 360 180) to WGS84 and back.
export function mapPointToWgs84(x, y) {
  return {lon: clamp(x, 0, 360) - 180, lat: 90 - clamp(y, 0, 180)};
}
export function wgs84ToMapPoint(lon, lat) {
  return {x: clamp(lon, -180, 180) + 180, y: 90 - clamp(lat, -90, 90)};
}
export function boxToView(box) {
  if (!validBox(box)) return null;
  return {x: box.west + 180, y: 90 - box.north, w: box.east - box.west, h: box.north - box.south};
}
export function viewToBox(box, view) {
  if (!box || !view) return null;
  const west = box.x + (view.x / 360) * box.w - 180;
  const east = box.x + ((view.x + view.w) / 360) * box.w - 180;
  const north = 90 - (box.y + (view.y / 180) * box.h);
  const south = 90 - (box.y + ((view.y + view.h) / 180) * box.h);
  return normalizeBox({lon: west, lat: north}, {lon: east, lat: south});
}
export function formatBox(box, lang = 'en') {
  if (!validBox(box)) return null;
  const nf = new Intl.NumberFormat(lang, {maximumFractionDigits: 2});
  const lat = value => `${nf.format(Math.abs(value))}°${value >= 0 ? 'N' : 'S'}`;
  const lon = value => `${nf.format(Math.abs(value))}°${value >= 0 ? 'E' : 'W'}`;
  return `${lat(box.south)}–${lat(box.north)}, ${lon(box.west)}–${lon(box.east)}`;
}
export function boxCenter(box) {
  if (!validBox(box)) return null;
  return {lat: (box.south + box.north) / 2, lon: (box.west + box.east) / 2};
}
