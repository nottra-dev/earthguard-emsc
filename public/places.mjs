// Saved places (watchlist) kept only in localStorage. No account, no server.
// A place stores the coordinates the visitor typed, a radius and a magnitude
// threshold. `lastVisit` is only advanced to the newest event already received
// for that place, so an event that arrives after the visit is never hidden.
export const PLACES_KEY = 'places';
export const PLACES_VERSION = 1;
export const MAX_PLACES = 3;

const isNumber = value => typeof value === 'number' && Number.isFinite(value);
const text = value => (typeof value === 'string' && value.trim() ? value.trim().slice(0, 60) : null);

function hashKey(input) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

export function validatePlace(input) {
  if (!input || typeof input !== 'object') return null;
  const lat = Number(input.lat), lon = Number(input.lon), radius = Number(input.radius), minMag = input.minMag === '' || input.minMag == null ? null : Number(input.minMag);
  const name = text(input.name);
  if (!name || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  if (!Number.isFinite(radius) || radius < 1 || radius > 2000) return null;
  if (minMag !== null && (!Number.isFinite(minMag) || minMag < 0 || minMag > 10)) return null;
  return { name, lat, lon, radius, minMag };
}

export function placeId(place) {
  return `p_${hashKey(`${place.name}|${place.lat.toFixed(4)}|${place.lon.toFixed(4)}`)}`;
}

export function parsePlaces(value) {
  let parsed = value;
  if (typeof value === 'string') {
    try { parsed = JSON.parse(value); } catch { return []; }
  }
  if (parsed?.version !== PLACES_VERSION || !Array.isArray(parsed.places)) return [];
  const seen = new Set(), places = [];
  for (const raw of parsed.places.slice(0, MAX_PLACES)) {
    const valid = validatePlace(raw);
    if (!valid) return [];
    const id = typeof raw.id === 'string' && /^p_[a-z0-9]{1,12}$/.test(raw.id) ? raw.id : placeId(valid);
    if (seen.has(id)) continue;
    seen.add(id);
    places.push({ id, ...valid, lastVisit: Number.isSafeInteger(raw.lastVisit) && raw.lastVisit > 0 ? raw.lastVisit : 0, addedAt: Number.isSafeInteger(raw.addedAt) && raw.addedAt > 0 ? raw.addedAt : 0 });
  }
  return places;
}

export function serialisePlaces(places) {
  return JSON.stringify({ version: PLACES_VERSION, places: places.slice(0, MAX_PLACES) });
}

export function addPlace(places, input, now = Date.now()) {
  const valid = validatePlace(input);
  if (!valid) return { places, error: 'badPlace' };
  const id = placeId(valid);
  const list = parsePlaces({ version: PLACES_VERSION, places }) ?? [];
  const existing = list.find(place => place.id === id);
  if (existing) return { places: list, error: 'placeExists', id };
  if (list.length >= MAX_PLACES) return { places: list, error: 'placeLimit', id };
  return { places: [...list, { id, ...valid, lastVisit: 0, addedAt: now }], id };
}

export function removePlace(places, id) {
  const list = parsePlaces({ version: PLACES_VERSION, places }) ?? [];
  return list.filter(place => place.id !== id);
}

export function updatePlace(places, id, patch) {
  const list = parsePlaces({ version: PLACES_VERSION, places }) ?? [];
  return list.map(place => {
    if (place.id !== id) return place;
    const merged = validatePlace({ ...place, ...patch });
    return merged ? { ...place, ...merged } : place;
  });
}

// Advance lastVisit to the newest event time already observed, never to now:
// a delayed feed can deliver an event after the visit and it must stay new.
export function markVisit(places, now = Date.now()) {
  return (parsePlaces({ version: PLACES_VERSION, places }) ?? []).map(place => ({ ...place, lastVisit: Math.max(place.lastVisit, now) }));
}

export function epicentralDistanceKm(place, event) {
  if (!place || !event || !Number.isFinite(event.lat) || !Number.isFinite(event.lon)) return null;
  const rad = Math.PI / 180;
  const y = (event.lat - place.lat) * rad, x = (event.lon - place.lon) * rad;
  const h = Math.sin(y / 2) ** 2 + Math.cos(place.lat * rad) * Math.cos(event.lat * rad) * Math.sin(x / 2) ** 2;
  return 6371.0088 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}

export function eventsNear(place, events = []) {
  const rad = Math.PI / 180;
  return events.filter(event => {
    if (!Number.isFinite(event?.time)) return false;
    if (place.minMag !== null && !(Number.isFinite(event.mag) && event.mag >= place.minMag)) return false;
    const y = (event.lat - place.lat) * rad, x = (event.lon - place.lon) * rad;
    const h = Math.sin(y / 2) ** 2 + Math.cos(place.lat * rad) * Math.cos(event.lat * rad) * Math.sin(x / 2) ** 2;
    return 6371.0088 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h)))) <= place.radius;
  });
}

export function unseenCount(place, events = []) {
  return eventsNear(place, events).filter(event => event.time > (place.lastVisit || 0)).length;
}

export function unseenEvents(place, events = []) {
  return eventsNear(place, events).filter(event => event.time > (place.lastVisit || 0));
}

// Only new events for saved places are eligible for a notification, and never
// more than `limit` at a time. Already notified ids are not repeated.
export function notificationBatch(places, events, notified = new Set(), limit = 3) {
  const batch = [];
  for (const place of places) {
    for (const event of unseenEvents(place, events)) {
      if (notified.has(event.id)) continue;
      if (batch.some(item => item.event.id === event.id)) continue;
      batch.push({ place, event });
    }
  }
  batch.sort((a, b) => b.event.time - a.event.time);
  return batch.slice(0, Math.max(0, limit));
}
