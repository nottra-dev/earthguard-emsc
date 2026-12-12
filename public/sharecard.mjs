// Data model for the shareable event card. The drawing happens in app.mjs with
// canvas; this module only decides which declared fields go on the card, so a
// unit test can prove that no value is invented and no external asset is used.
const numberOrNull = value => (Number.isFinite(value) ? value : null);
const textOrNull = value => (typeof value === 'string' && value.trim() ? value.trim() : null);

export const CARD_FIELDS = Object.freeze(['mag', 'depth', 'time', 'epicentre', 'source', 'status']);

export function cardModel(event) {
  if (!event || typeof event !== 'object') return null;
  const lat = numberOrNull(event.lat), lon = numberOrNull(event.lon);
  return {
    id: textOrNull(event.originalId),
    source: textOrNull(event.source),
    name: textOrNull(event.name),
    mag: numberOrNull(event.mag),
    magType: textOrNull(event.magType),
    depthKm: numberOrNull(event.depth),
    time: numberOrNull(event.time),
    status: textOrNull(event.status),
    url: textOrNull(event.url),
    lat,
    lon,
    // The map is a plain equirectangular position on a world rectangle.
    mapPoint: lat === null || lon === null ? null : {x: (lon + 180) / 360, y: (90 - lat) / 180},
    fields: CARD_FIELDS.slice(),
  };
}

export function cardFilename(event, stamp = Date.now()) {
  const id = textOrNull(event?.originalId) ?? 'event';
  const safe = id.replace(/[^a-z0-9-]/gi, '').slice(0, 40) || 'event';
  const day = new Date(stamp).toISOString().slice(0, 10).replace(/-/g, '');
  return `earthguard-${safe}-${day}`;
}
