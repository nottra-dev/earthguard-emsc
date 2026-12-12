// Official USGS aftershock forecast (Operational Aftershock Forecasting).
// Two real requests are used:
//   1. the FDSN event query with producttype=oaf, to learn whether an official
//      forecast exists for this event and where its files live;
//   2. the forecast.json file, served under /realtime/product/... which answers
//      with Access-Control-Allow-Origin: *.
// Only USGS ComCat events can have this product. Other catalogues return
// "not available" instead of an estimate.
export const FDSN_EVENT = 'https://earthquake.usgs.gov/fdsnws/event/1/query';
const EVENT_ID = /^[a-z0-9]{1,32}$/i;

export function forecastQueryURL(event) {
  if (!event || event.source !== 'USGS') return null;
  const id = typeof event.originalId === 'string' ? event.originalId.trim() : '';
  if (!EVENT_ID.test(id)) return null;
  const url = new URL(FDSN_EVENT);
  url.searchParams.set('eventid', id);
  url.searchParams.set('format', 'geojson');
  url.searchParams.set('producttype', 'oaf');
  return url.href;
}

// /product/... is served without CORS; /realtime/product/... redirects to the
// PDL copy with Access-Control-Allow-Origin: *. Only the same host is allowed.
export function realtimeProductURL(url) {
  if (typeof url !== 'string') return null;
  let parsed;
  try { parsed = new URL(url); } catch { return null; }
  if (parsed.protocol !== 'https:' || parsed.hostname !== 'earthquake.usgs.gov') return null;
  if (!parsed.pathname.startsWith('/product/oaf/')) return null;
  parsed.pathname = '/realtime' + parsed.pathname;
  return parsed.href;
}

export function parseForecastProduct(detail) {
  const product = detail?.properties?.products?.oaf?.[0];
  if (!product) return {available: false, reason: 'noProduct'};
  const file = product.contents?.['forecast.json']?.url;
  const forecastURL = realtimeProductURL(file);
  if (!forecastURL) return {available: false, reason: 'noFile'};
  return {
    available: true,
    updated: Number.isFinite(product.updateTime) ? product.updateTime : null,
    forecastURL,
  };
}

const numberOrNull = value => (Number.isFinite(value) ? value : null);
const textOrNull = value => (typeof value === 'string' && value.trim() ? value.trim() : null);

export function parseForecast(json) {
  const windows = Array.isArray(json?.forecast) ? json.forecast : [];
  return {
    created: numberOrNull(json?.creationTime),
    expires: numberOrNull(json?.expireTime),
    advisoryTimeFrame: textOrNull(json?.advisoryTimeFrame),
    model: textOrNull(json?.model?.name),
    template: textOrNull(json?.template),
    windows: windows
      .map(window => ({
        label: textOrNull(window?.label),
        start: numberOrNull(window?.timeStart),
        end: numberOrNull(window?.timeEnd),
        bins: (Array.isArray(window?.bins) ? window.bins : [])
          .filter(bin => Number.isFinite(bin?.probability) && Number.isFinite(bin?.magnitude))
          .map(bin => ({magnitude: bin.magnitude, probability: bin.probability})),
      }))
      .filter(window => window.bins.length > 0),
  };
}

async function getJSON(url, {fetcher = fetch, timeoutMs = 12000} = {}) {
  const response = await fetcher(url, {
    signal: AbortSignal.timeout(timeoutMs),
    credentials: 'omit',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
  });
  if (!response.ok) {
    const error = new Error('Forecast request failed');
    error.status = response.status;
    throw error;
  }
  return response.json();
}

// Returns {state:'unavailable'} for catalogues and events without a forecast,
// {state:'available', ...} with real probabilities otherwise.
export async function fetchForecast(event, options = {}) {
  const queryURL = forecastQueryURL(event);
  if (!queryURL) return {state: 'notUsgs'};
  const detail = await getJSON(queryURL, options);
  const product = parseForecastProduct(detail);
  if (!product.available) return {state: 'unavailable', reason: product.reason};
  const forecast = parseForecast(await getJSON(product.forecastURL, options));
  if (!forecast.windows.length) return {state: 'unavailable', reason: 'emptyForecast'};
  return {state: 'available', updated: product.updated, forecast, forecastURL: product.forecastURL};
}
