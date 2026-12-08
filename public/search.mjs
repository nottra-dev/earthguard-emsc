// Text search over the fields a catalogue actually publishes.
// Pure: no DOM, no storage, no clock reads.
export function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function searchHaystack(event) {
  if (!event || typeof event !== 'object') return '';
  return normalizeText([
    event.name, event.originalId, event.source, event.author,
    event.magType, event.status, event.catalog, event.emscId,
  ].filter(value => value != null).join(' '));
}

// Every token must occur; this avoids surprising OR matches across fields.
export function matchesQuery(event, query) {
  const terms = normalizeText(query).split(' ').filter(Boolean);
  if (!terms.length) return true;
  const haystack = searchHaystack(event);
  return terms.every(term => haystack.includes(term));
}

export function filterByQuery(events, query) {
  const terms = normalizeText(query);
  if (!terms) return [...(events ?? [])];
  return (events ?? []).filter(event => matchesQuery(event, terms));
}
