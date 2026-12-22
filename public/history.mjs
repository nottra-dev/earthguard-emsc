// History for a saved place and chart geometry. Data comes only from the
// snapshot already downloaded for the active catalogue; nothing is invented.
import {eventsNear} from './places.mjs';

export function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function placeSeries(place, events, {limit = 60, now = Date.now()} = {}) {
  // History shows every event inside the radius; the magnitude threshold is a
  // notification preference, not a reason to hide the place's past.
  const near = eventsNear({...place, minMag: null}, events ?? [])
    .slice()
    .sort((a, b) => a.time - b.time || String(a.id).localeCompare(String(b.id)));
  const last24h = near.filter(event => Number.isFinite(event.time) && event.time >= now - 24 * 60 * 60 * 1000).length;
  const last7d = near.filter(event => Number.isFinite(event.time) && event.time >= now - 7 * 24 * 60 * 60 * 1000).length;
  const selected = near.slice(-Math.max(1, limit));
  const magnitudes = selected.map(event => event.mag).filter(value => typeof value === 'number' && Number.isFinite(value));
  const averageMag = magnitudes.length ? magnitudes.reduce((sum, value) => sum + value, 0) / magnitudes.length : null;
  const weeklyMap = new Map();
  for (const event of selected) {
    if (!Number.isFinite(event.mag) || !Number.isFinite(event.time)) continue;
    const date = new Date(event.time);
    const monday = new Date(date);
    monday.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    monday.setUTCHours(0, 0, 0, 0);
    const key = monday.getTime();
    const bucket = weeklyMap.get(key) || {start: key, magnitudes: []};
    bucket.magnitudes.push(event.mag);
    weeklyMap.set(key, bucket);
  }
  const weeklyTrend = [...weeklyMap.values()]
    .map(bucket => ({
      start: bucket.start,
      end: bucket.start + 7 * 24 * 60 * 60 * 1000 - 1,
      count: bucket.magnitudes.length,
      average: bucket.magnitudes.reduce((sum, value) => sum + value, 0) / bucket.magnitudes.length,
    }))
    .sort((a, b) => a.start - b.start);
  return {
    place,
    events: selected,
    totalNear: near.length,
    last24h,
    last7d,
    count: selected.length,
    withMagnitude: magnitudes.length,
    minMag: magnitudes.length ? Math.min(...magnitudes) : null,
    maxMag: magnitudes.length ? Math.max(...magnitudes) : null,
    medianMag: median(magnitudes),
    averageMag,
    weeklyTrend,
    start: selected.length ? selected[0].time : null,
    end: selected.length ? selected[selected.length - 1].time : null,
  };
}

// Fixed-size SVG geometry. X is event time, Y is published magnitude. Events
// without a magnitude stay in the table but are not plotted.
export function chartGeometry(series, {width = 640, height = 220, padding = 28} = {}) {
  const events = series?.events ?? [];
  const plotted = events.filter(event => Number.isFinite(event.mag) && Number.isFinite(event.time));
  if (!plotted.length) return {width, height, padding, points: [], path: '', minMag: null, maxMag: null, start: null, end: null, yTicks: []};
  const rawMin = Math.min(...plotted.map(event => event.mag));
  const rawMax = Math.max(...plotted.map(event => event.mag));
  const minMag = Math.floor((rawMin - 0.2) * 2) / 2;
  const maxMag = Math.max(minMag + 1, Math.ceil((rawMax + 0.2) * 2) / 2);
  const start = Math.min(...plotted.map(event => event.time));
  const end = Math.max(...plotted.map(event => event.time));
  const innerW = width - padding * 2, innerH = height - padding * 2;
  const xFor = time => (start === end ? padding + innerW / 2 : padding + ((time - start) / (end - start)) * innerW);
  const yFor = mag => padding + ((maxMag - mag) / (maxMag - minMag)) * innerH;
  const points = plotted.map(event => ({
    x: Math.round(xFor(event.time) * 10) / 10,
    y: Math.round(yFor(event.mag) * 10) / 10,
    mag: event.mag,
    time: event.time,
    id: event.id,
  }));
  const path = points.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
  const yTicks = Array.from({length: 4}, (_, index) => {
    const mag = maxMag - ((maxMag - minMag) * index) / 3;
    return {mag: Math.round(mag * 10) / 10, y: Math.round(yFor(mag) * 10) / 10};
  });
  return {width, height, padding, points, path, minMag, maxMag, start, end, yTicks};
}
