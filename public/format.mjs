// Presentation helpers for EARTHGUARD.
// Pure functions only: no DOM, no storage, no clock reads. Callers pass `now`.
export const KM_PER_MILE = 1.609344;
export const UNITS = Object.freeze(['metric', 'imperial']);
export const TIME_ZONES = Object.freeze(['local', 'UTC', 'Europe/Rome', 'Europe/London', 'America/New_York', 'America/Los_Angeles', 'Asia/Tokyo', 'Australia/Sydney']);

export function normalizeUnit(unit) {
  return unit === 'imperial' ? 'imperial' : 'metric';
}
export function convertDistance(km, unit = 'metric') {
  if (typeof km !== 'number' || !Number.isFinite(km)) return null;
  return normalizeUnit(unit) === 'imperial' ? km / KM_PER_MILE : km;
}
export function unitLabel(unit = 'metric') {
  return normalizeUnit(unit) === 'imperial' ? 'mi' : 'km';
}
const numberFormats = new Map();
function numberFormat(lang, maximumFractionDigits) {
  const key = `${lang}|${maximumFractionDigits}`;
  let formatter = numberFormats.get(key);
  if (!formatter) { formatter = new Intl.NumberFormat(lang, {maximumFractionDigits}); numberFormats.set(key, formatter); }
  return formatter;
}
export function formatNumber(value, lang = 'en', maximumFractionDigits = 2) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return numberFormat(lang, maximumFractionDigits).format(value);
}
export function formatDistance(km, unit = 'metric', lang = 'en') {
  const value = convertDistance(km, unit);
  return value === null ? null : `${formatNumber(value, lang, 1)} ${unitLabel(unit)}`;
}
export function formatDepth(km, unit = 'metric', lang = 'en') {
  const value = convertDistance(km, unit);
  return value === null ? null : `${formatNumber(value, lang, 2)} ${unitLabel(unit)}`;
}
export function safeTimeZone(timeZone) {
  if (!timeZone || timeZone === 'local') return 'local';
  try {
    new Intl.DateTimeFormat('en', { timeZone });
    return timeZone;
  } catch {
    return 'local';
  }
}
// The default keeps the visitor's own zone: existing release checks compare the
// displayed timestamp with Intl defaults for the active language.
const dateFormats = new Map();
export function dateTimeFormatter(lang = 'en', timeZone = 'local') {
  const key = `${lang}|${timeZone}`;
  const cached = dateFormats.get(key);
  if (cached) return cached;
  const zone = safeTimeZone(timeZone);
  const options = { dateStyle: 'medium', timeStyle: 'medium' };
  if (zone !== 'local') options.timeZone = zone;
  const formatter = new Intl.DateTimeFormat(lang, options);
  dateFormats.set(key, formatter);
  return formatter;
}
export function formatDateTime(ms, lang = 'en', timeZone = 'local') {
  if (typeof ms !== 'number' || !Number.isFinite(ms)) return null;
  try {
    return dateTimeFormatter(lang, timeZone).format(ms);
  } catch {
    return null;
  }
}
const relativeFormats = new Map();
export function formatAge(ms, lang = 'en') {
  const minutes = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 60000));
  let formatter = relativeFormats.get(lang);
  if (!formatter) { formatter = new Intl.RelativeTimeFormat(lang, {numeric: 'auto'}); relativeFormats.set(lang, formatter); }
  return formatter.format(-minutes, 'minute');
}
export function formatDuration(ms, lang = 'en') {
  const total = Math.max(0, Math.round((Number.isFinite(ms) ? ms : 0) / 1000));
  const hours = Math.floor(total / 3600), minutes = Math.floor((total % 3600) / 60), seconds = total % 60;
  const parts = [];
  if (hours) parts.push(numberFormat(lang, 0).format(hours) + ' h');
  if (minutes) parts.push(numberFormat(lang, 0).format(minutes) + ' min');
  if (!hours && !minutes) parts.push(numberFormat(lang, 0).format(seconds) + ' s');
  return parts.join(' ');
}
export function statusKind(status) {
  if (status === 'reviewed') return 'reviewed';
  if (status === 'automatic' || status === 'preliminary') return 'preliminary';
  return 'undeclared';
}
export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
