import test from 'node:test';
import assert from 'node:assert/strict';
import {forecastQueryURL, realtimeProductURL, parseForecastProduct, parseForecast, fetchForecast} from '../public/forecast.mjs';

// Product metadata and forecast values below were read from the official USGS
// service on 2026-12-12 for event us7000u5lg (M5.1).
const detail = {
  properties: {
    products: {
      oaf: [{
        updateTime: 1797060602053,
        code: 'us7000u5lg',
        properties: {eventsource: 'us', eventsourcecode: '7000u5lg'},
        contents: {
          'forecast.json': {url: 'https://earthquake.usgs.gov/product/oaf/us7000u5lg/us/1797060602053/forecast.json'},
        },
      }],
    },
  },
};
const forecastJSON = {
  creationTime: 1797060000264,
  expireTime: 1828596600000,
  advisoryTimeFrame: '1 Week',
  template: 'Mainshock',
  model: {name: 'Reasenberg-Jones (1989, 1994) aftershock model (Bayesian Combination)'},
  forecast: [
    {timeStart: 1797060600000, timeEnd: 1797147000000, label: '1 Day', bins: [{magnitude: 3, probability: 0.2116}, {magnitude: 4, probability: 0.0471}]},
    {timeStart: 1797060600000, timeEnd: 1797665400000, label: '1 Week', bins: [{magnitude: 3, probability: 0.3307}]},
    {timeStart: 1797060600000, timeEnd: 1797665400000, label: 'Broken', bins: [{magnitude: null, probability: 'x'}]},
  ],
};

test('only USGS events with a bounded id produce a forecast query', () => {
  assert.match(forecastQueryURL({source: 'USGS', originalId: 'us7000u5lg'}), /^https:\/\/earthquake\.usgs\.gov\/fdsnws\/event\/1\/query\?/);
  assert.match(forecastQueryURL({source: 'USGS', originalId: 'us7000u5lg'}), /producttype=oaf/);
  assert.equal(forecastQueryURL({source: 'INGV', originalId: '9001'}), null);
  assert.equal(forecastQueryURL({source: 'EMSC', originalId: '20261207_0000001'}), null);
  assert.equal(forecastQueryURL({source: 'USGS', originalId: '../evil'}), null);
  assert.equal(forecastQueryURL({source: 'USGS', originalId: ''}), null);
  assert.equal(forecastQueryURL(null), null);
});

test('the browser reads the product only through the CORS-enabled host', () => {
  assert.equal(
    realtimeProductURL('https://earthquake.usgs.gov/product/oaf/us7000u5lg/us/1797060602053/forecast.json'),
    'https://earthquake.usgs.gov/realtime/product/oaf/us7000u5lg/us/1797060602053/forecast.json',
  );
  assert.equal(realtimeProductURL('https://evil.example/product/oaf/x/y/z/forecast.json'), null);
  assert.equal(realtimeProductURL('http://earthquake.usgs.gov/product/oaf/x/y/z/forecast.json'), null);
  assert.equal(realtimeProductURL('https://earthquake.usgs.gov/other/forecast.json'), null);
  assert.equal(realtimeProductURL(null), null);
});

test('an event without the product is reported as unavailable', () => {
  assert.deepEqual(parseForecastProduct({properties: {products: {}}}), {available: false, reason: 'noProduct'});
  assert.deepEqual(parseForecastProduct(null), {available: false, reason: 'noProduct'});
  const product = parseForecastProduct(detail);
  assert.equal(product.available, true);
  assert.equal(product.updated, 1797060602053);
  assert.match(product.forecastURL, /\/realtime\/product\/oaf\//);
});

test('probabilities and windows are kept as published, invalid bins dropped', () => {
  const parsed = parseForecast(forecastJSON);
  assert.equal(parsed.created, 1797060000264);
  assert.equal(parsed.expires, 1828596600000);
  assert.equal(parsed.advisoryTimeFrame, '1 Week');
  assert.equal(parsed.model, 'Reasenberg-Jones (1989, 1994) aftershock model (Bayesian Combination)');
  assert.equal(parsed.windows.length, 2);
  assert.deepEqual(parsed.windows[0].bins, [{magnitude: 3, probability: 0.2116}, {magnitude: 4, probability: 0.0471}]);
  assert.equal(parsed.windows[1].label, '1 Week');
  assert.deepEqual(parseForecast({}), {created: null, expires: null, advisoryTimeFrame: null, model: null, template: null, windows: []});
});

test('the live path is built from the two official requests', async () => {
  const seen = [];
  const fetcher = async url => {
    seen.push(url);
    if (url.includes('producttype=oaf')) return {ok: true, json: async () => detail};
    return {ok: true, json: async () => forecastJSON};
  };
  const result = await fetchForecast({source: 'USGS', originalId: 'us7000u5lg'}, {fetcher});
  assert.equal(result.state, 'available');
  assert.equal(result.updated, 1797060602053);
  assert.equal(result.forecast.windows[0].bins[0].probability, 0.2116);
  assert.equal(seen.length, 2);
  assert.match(seen[0], /producttype=oaf/);
  assert.match(seen[1], /\/realtime\/product\/oaf\//);
  assert.equal((await fetchForecast({source: 'INGV', originalId: '9001'}, {fetcher})).state, 'notUsgs');
  const missing = await fetchForecast({source: 'USGS', originalId: 'us6000uh7x'}, {fetcher: async () => ({ok: true, json: async () => ({properties: {products: {}}})})});
  assert.equal(missing.state, 'unavailable');
});
