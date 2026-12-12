// Single source of truth for the release label shown in the UI and exported.
export const VERSION = '1.2.0';
export const RELEASE = '2026-12-12';
export const BUILD_ID = `${VERSION}+${RELEASE}`;
export const RELEASE_NOTES = Object.freeze([
  { id: 'emsc', status: 'wired', modules: ['emsc.mjs'] },
  { id: 'uncertainty', status: 'wired', modules: ['uncertainty.mjs'] },
  { id: 'revisions', status: 'wired', modules: ['revisions.mjs'] },
  { id: 'watchlist', status: 'wired', modules: ['places.mjs'] },
  { id: 'methodology', status: 'wired', modules: ['methodology.html'] },
  { id: 'search', status: 'wired', modules: ['search.mjs'] },
  { id: 'area', status: 'wired', modules: ['area.mjs'] },
  { id: 'compare', status: 'wired', modules: ['compare.mjs'] },
  { id: 'history', status: 'wired', modules: ['history.mjs'] },
  { id: 'csv', status: 'wired', modules: ['export.mjs'] },
]);
export function buildLabel() {
  return `EARTHGUARD ${VERSION}`;
}
