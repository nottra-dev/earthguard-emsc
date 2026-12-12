MIT Licence (see LICENSE) — the code is free to use, modify and redistribute with attribution.

# EARTHGUARD

Static seismic register for exploring epicentres published by USGS, INGV and EMSC. The sources stay separate: no automatic merge, no identity verdict, no invented data. It is not an alert service and does not replace authorities, bulletins or official warnings.

Release 1.2.0 (2026-12-12). Interface in Italian, English and Arabic with RTL. Works without an account, without a backend and without API keys. Installs from the browser on iPhone, iPad, Android and desktop Chrome, Edge and Brave.

![Home at 1440 px](docs/screenshots/home-1440.png)

![Home at 360 px](docs/screenshots/home-360.png)

## What it does and for whom

EARTHGUARD is for anyone who wants to read a seismic event knowing where the data comes from, how old it is and what the source does not declare. It is useful to citizens, students, journalists and developers who compare public catalogues. It is not intended for emergencies, rescue, risk assessment or safety decisions.

Operational features:

- **Three separate catalogues.** USGS global, INGV for the Italian area, EMSC for Europe and the Mediterranean. Each catalogue has its own selector, snapshot, status, throttling, backoff, error handling and official link.
- **Register search.** Text on place, identifier, author, magnitude type and catalogue. Search is local and does not send queries to a server.
- **Drawn area filter.** Activated with "Draw area" and traced as a rectangle on the map. It is a geographic filter, not an administrative boundary and not an affected area.
- **Side-by-side comparison.** Two events in the current view, published values and time and distance differences. No merge, no confirmation.
- **Saved place history.** Events inside the place radius and in the chosen period, with an SVG magnitude/time chart built from already downloaded data. Events without magnitude stay in the table and are not included in the chart.
- **JSON and CSV export.** JSON preserves provenance, window and units. CSV follows RFC 4180, uses ISO UTC dates and does not convert magnitudes.
- **Deep link.** `#/event/<CATALOGUE>/<id>` opens an event after the catalogue is loaded; the format is validated and an unknown identifier produces an explicit message.
- **Uncertainty and revisions.** Origin time separate from received time, age of the copy, declared review state, source limits and timeline of local copies.
- **Readable map.** Magnitude or depth bands, clusters, pan and zoom, keyboard, selection rectangle and distance from a saved place.
- **Local watchlist.** Places, radius and threshold in `localStorage`; opt-in notifications, silent, at most three events per batch.
- **Honest PWA.** Versioned shell, saved copy always labelled with age and window, damaged cache recovered, explicit reload for updates.
- **Automatic refresh with a real clock.** The visible catalogue reloads at most once every 60 seconds, only while the tab is visible and the browser is online. The panel shows how many seconds ago the newest record was published by the source.
- **Estimated P and S arrival.** For the selected event the app shows the epicentral distance from the applied position and the estimated P and S arrival times, computed with declared constant crustal velocities (P 6 km/s, S 3.5 km/s), with a one-second countdown and the line "estimate, not an official alert".
- **Official USGS aftershock forecast.** When the selected USGS event carries an Operational Aftershock Forecasting product, the app shows the published probabilities, the time windows, the model name and the update time. Other events and other catalogues say "forecast not available"; no value is invented.
- **Safety sheet.** A "What to do" button with short instructions for indoors, outdoors, in a car and after the shaking, in the chosen language.
- **Image card.** A PNG or SVG card (magnitude, place, time, depth, world position, source, event identifier) built in the browser with canvas and SVG. No external service and no uploaded data.
- **One to three saved places.** Up to three places in `localStorage`, each with the events inside the chosen radius and period, their distance, and the estimated P arrival.

## What it does, which sources it uses, what it cannot do

**It does:** show epicentres and the fields each catalogue declares; keep the sources separate; show origin time, received time, the age of the copy and the declared review state; save up to three places on the device; estimate the P and S arrival from an applied position; show the official USGS aftershock forecast when one is published; export JSON and CSV; work offline with a labelled copy.

**Sources:**

- USGS Earthquake Hazards Program GeoJSON summary feed: global, past 7 days, updated by USGS about every minute.
- INGV ISIDe FDSN query: Italian area 35–48°N, 5–20°E, magnitude ≥ 2, past 7 days, at most 200 records.
- EMSC-CSEM SeismicPortal FDSN query: Europe and Mediterranean, magnitude ≥ 4, past 7 days, at most 200 records.
- USGS Operational Aftershock Forecasting product, only when it exists for the selected event.
- Base map: Natural Earth. Licences and attribution: [CREDITS.md](CREDITS.md).

**It cannot:** predict earthquakes; estimate shaking, damage or the safety of a place; issue official alerts; show events outside the windows above; guarantee a complete catalogue; confirm that two observations are the same event; replace authorities and bulletins. The P and S arrival is an estimate with a uniform crust, not a location-specific velocity model. The aftershock forecast is shown only as USGS publishes it.

## Step-by-step installation

Prerequisites: Node 24 (tested with 24.22.1), npm and a modern browser. No database, no account and no environment variables needed.

```sh
# 1. From the project folder
node --version        # must be >=24 <25

# 2. Reproducible dependencies (axe-core and Lighthouse are devDependencies only)
npm ci

# 3. Local static server
npm run serve
```

The server listens on `http://127.0.0.1:8787/` and serves `public/`. If the port is busy:

```sh
PORT=8791 npm run serve
# http://127.0.0.1:8791/
```

The first visit needs network access to download the selected catalogue. The project contains no preloaded events. With the service worker active, an offline visit shows a local copy that is labelled. Service worker and geolocation need HTTPS or `localhost`/`127.0.0.1`.

To stop the server use `Ctrl+C`. No build is needed for development: `public/` is already the site.

## Folder structure

```text
public/                 static site served and published
  index.html            app shell, CSP, sections and controls
  methodology.html      public methodology and limits page
  app.mjs               UI state, rendering, events, service worker
  domain.mjs            USGS feed, normalisation, filters, distance, clusters
  ingv.mjs / emsc.mjs   adapters for the two catalogues
  search.mjs            local text search
  area.mjs              geographic rectangle and map/WGS84 conversion
  compare.mjs           rows of a two-event comparison
  history.mjs           place series and chart geometry
  export.mjs            permalink, JSON and CSV
  uncertainty.mjs       declared fields, age and source limits
  revisions.mjs         timeline of local copies
  places.mjs            watchlist and epicentral distance
  advisory.mjs          advisory comparison between catalogues
  mapbands.mjs          colour bands
  waves.mjs             estimated P and S arrival times
  refresh.mjs           automatic refresh policy and data age
  forecast.mjs          USGS aftershock forecast query and parsing
  sharecard.mjs         fields of the shareable image card
  i18n.mjs              it/en/ar dictionaries
  format.mjs            numbers, dates, units and time zones
  world.mjs             simplified Natural Earth outlines
  style.css             tokens, layout and components
  sw.js                 shell cache and recovery
  manifest.webmanifest  PWA install
  icon-*.png / icon.svg PWA icons, including the maskable 512 px icon
tests/                  unit tests, browser tests and release gates
tools/                  server, build, lint, CSP, links, contrast, axe
docs/                   architecture, methodology, release notes, screenshots
skills/                 project standards
```

`dist/` is generated by `npm run build` and must not be edited by hand. `node_modules/` and `logs/` are not part of the site.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run serve` | Static server on `127.0.0.1:8787` (override with `PORT`). |
| `npm start` | Alias of `serve`. |
| `npm test` | Unit tests, benchmark and offline release checks. |
| `npm run test:browser` | Browser suite with synthetic fixtures (alias of `verify`). |
| `npm run verify` | Full browser gate: app, USGS, INGV, race and app-e2e. |
| `npm run e2e` | Interface end-to-end suite only. |
| `npm run bench` | Benchmark of catalogue matching. |
| `npm run coverage` | Unit test coverage with the Node reporter. |
| `npm run lint` | Syntax check of modules and JSON. |
| `npm run check:csp` | CSP and catalogue origins check. |
| `npm run check:links` | Links, anchors, imports, assets and service worker shell. |
| `npm run audit:contrast` | WCAG contrast reports for tokens, light and dark themes. |
| `npm run audit:a11y` | axe-core on home and methodology in local Chromium. |
| `npm run build` | Copies to `dist/` and generates a deterministic `manifest.json`. |
| `npm run ci` | Lint, CSP, links and offline tests. |

Browser tests use the DevTools protocol with synthetic fixtures and loopback only. On Windows, if Chrome is not on the path:

```sh
CHROMIUM="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" npm run verify
```

## Tests and coverage

`npm test` runs the unit tests, the benchmark and the release checks without contacting public APIs. Browser tests add:

- USGS rendering, filters, local distance, offline state and cache;
- INGV catalogue, race condition and invalid responses;
- EMSC, uncertainty panel, revisions, advisory, watchlist and permalink;
- search, drawn area, comparison, history, CSV and deep link in `tests/app-e2e.mjs`.

Coverage measured with `npm run coverage`: 96.04% lines, 86.37% branches, 93.16% functions. Coverage does not prove the absence of errors and does not replace testing with real screen readers.

Explicit live checks, outside the gate:

```sh
node tests/usgs-e2e.mjs --live-only
node tests/ingv-e2e.mjs --live-only
node tests/emsc-live.mjs
```

Each command prints `PASS`, `NOT RUN` or `FAIL`. `NOT RUN` means the machine did not get a readable HTTP 200 response: it is not a pass and does not prove a source failure.

## Measured verification

Measures run on 2026-12-12 on Windows with Node 24.22.1 and Edge headless.

| Check | Result |
| --- | --- |
| `npm ci` | 0 vulnerabilities, reproducible lockfile. |
| `npm test` | 176 unit tests passed, 16 final-stress checks, 12 benchmark invariants. |
| `npm run verify` | USGS 16/16, INGV 17/17, features 8/8, race and app-e2e browser suites passed. |
| `npm run coverage` | 96.04% lines, 86.37% branches, 93.16% functions. |
| `npm run lint` | 64 files, 0 errors. |
| `npm run check:csp` | 3 pages, 3 catalogue origins. |
| `npm run check:links` | 114 local references, 0 broken. |
| `npm run audit:contrast` | All reports pass; minimum text 5.54:1, minimum UI borders 3.04:1. |
| `npm run audit:a11y` | 0 WCAG A/AA violations on home, methodology and sources. |
| Lighthouse mobile 13.7.0, `dist/` served on 127.0.0.1, median of 3 runs for home and methodology (2026-12-12) | Home: Performance 89 (83/89/97), Accessibility 100, Best Practices 100, SEO 100. Methodology: Performance 100, Accessibility 100, Best Practices 100, SEO 100. Sources: Performance 100, Accessibility 100, Best Practices 100, SEO 100. |
| Home metrics (median of 3) | LCP 0.98 s, CLS 0.002, TBT 432 ms. |
| Methodology metrics (median of 3) | LCP 1.73 s, CLS 0.027, TBT 0 ms. |
| Sources metrics (1 run) | LCP 1.81 s, CLS 0.00, TBT 0 ms. |
| Layout stability | Measured shifts before the fix: `main` moved down 49 px and the filter panel 24 px when the header labels and the feed status text filled in after the first paint. The space of those blocks is now reserved, so the shift is 0.002. |
| Budget | 53.7 KiB JavaScript gzip, 3.8 KiB CSS gzip. |
| Build | 48 files; two runs with identical SHA-256 `50c5a84126989c29df910bb2b7d6faf783878781e721eb292276c43e650600e8`. |
| Screenshots | `docs/screenshots/home-360.png`, `docs/screenshots/home-1440.png`. |
| Live USGS (2026-12-12 12:22 UTC) | PASS, HTTP 200, catalogue rendered in Italian and English. |
| Live INGV (2026-12-12 12:22 UTC) | PASS, HTTP 200, catalogue rendered. |
| Live EMSC (2026-12-12 12:20 UTC) | PASS, HTTP 200, 200 events parsed, newest record 2026-12-12T11:20:40Z, catalogue truncated at the record cap. |
| Live USGS aftershock forecast (2026-12-12) | PASS: 5 events in ComCat carry an `oaf` product; two forecasts were parsed with real probabilities (us7000u5lg, 1 Day window, M3 21.16%). |

## Service worker and cache

`public/sw.js` contains `CACHE` and `SHELL`. To update the shell:

1. add or remove files in `SHELL`;
2. increment the `CACHE` suffix (for example from `11` to `12`);
3. run `npm run build`;
4. publish `dist/` and reload once.

The cache is `earthguard-shell-v<version>`, with a path-bound prefix. The new worker installs alongside the previous one and the page shows "A new version is available" with a reload button. `SKIP_WAITING` is sent only after that click: no update forces a reload during browsing. If a cache is damaged, the worker deletes it and rebuilds the shell on the next visit.

## Watchlist, permissions and notifications

Saved places are in `localStorage` with key `earthguard.1.places`. They hold name, coordinates, radius and magnitude threshold. They are not sent to a server and are not synced across devices.

"New since last visit" advances only to the newest event already received, not to the current time: a delayed event is not hidden. Notifications are opt-in, need browser permission and cover only events above threshold in saved places. They are batched, silent and do not use an alert tone. If permission is denied, the app stays usable and does not simulate notifications.

## Static deployment

```sh
npm ci
npm test
npm run build
```

Publish the contents of `dist/` at the root of the site. No Node runtime is needed. Host requirements:

- HTTPS for service worker, PWA install and geolocation;
- `index.html` as the initial document; the app uses hash routing, so no server rewrites are needed;
- MIME `text/javascript` for `.mjs` and `.js`, `text/css` for `.css`, `application/manifest+json` for `.webmanifest`;
- no environment variables, no secrets, no database.

Security headers may repeat the CSP already present in the meta tag. The build generates `manifest.json` with path, bytes and SHA-256 of every file. Two builds of the same sources produce the same manifest.

## Install on a phone, a tablet or a computer

The app installs from the browser: no store, no fee, no account, no build step for the visitor. The manifest is `public/manifest.webmanifest` with `display: standalone`, `start_url`, `scope`, `theme_color`, `background_color` and three icons (192, 512 and 512 maskable).

| Platform | What is needed | How it installs |
| --- | --- | --- |
| iPhone, iPad (iOS/iPadOS 16.4 or newer) | Safari, HTTPS, the 180 px `apple-touch-icon`, the `apple-mobile-web-app-*` meta tags, the launch screens | Share > "Add to Home Screen". Opens standalone, without the browser bar |
| Android phone and tablet (Chrome 100 or newer) | HTTPS, the manifest, a service worker with a fetch handler | Chrome shows the install prompt (`beforeinstallprompt`); otherwise menu > "Install app" |
| Windows, macOS, Linux (Chrome, Edge, Brave) | HTTPS, the manifest, the service worker | Install icon in the address bar, or menu > "Install EARTHGUARD". Runs in its own window |
| Firefox on a computer, Firefox on Android | nothing to install | works as a normal site: Firefox does not install web apps on desktop |

HTTPS is required outside `localhost`. The in-app section "Install" repeats the steps in the three languages and gives the exact text to look for in the browser menu: "Add to Home Screen", "Install app", "Install EARTHGUARD".

Measured in headless Chromium: `Page.getInstallabilityErrors` on the built `dist/` returned `[]`, so the browser sees an installable app (manifest, icons, service worker, HTTPS). The real prompt and the installed window without a browser bar cannot be reproduced headless: they need a person and a device.

There is no Trusted Web Activity in this repository, no `assetlinks.json` and no store listing. The Play Store needs a paid developer account, so the Android route here is the free browser install.

## Data terms and legal position

Terms read on 2026-12-12 from the pages linked below. Full text in [NOTICE](NOTICE) and [CREDITS.md](CREDITS.md); the same content is in the app at [public/fonti.html](public/fonti.html).

| Source | Data licence | Attribution | Commercial use | Request limit |
| --- | --- | --- | --- | --- |
| USGS global feed | U.S. public domain | requested as a courtesy: "Credit: U.S. Geological Survey" | allowed | no published cap; the app asks once a minute |
| INGV ISIDe | CC BY 4.0 | required: ISIDe Working Group (2007), DOI 10.13127/ISIDE | allowed | per-IP, 429 with `X-RateLimit-Reset`; the app waits at least 60 s |
| EMSC-CSEM SeismicPortal | CC BY 4.0 for datasets and products | required: "EMSC-CSEM SeismicPortal, https://www.seismicportal.eu" | allowed with attribution | no published cap; bounded 7-day, 200-record query |
| Natural Earth | public domain | suggested: Natural Earth, naturalearthdata.com | allowed | none |

What the app does not do: no claim of official alert or official service, no third-party logo or trademark (the USGS identifier and the INGV and EMSC marks are not used), no account, no app server, no cookie, no analytics, no profiling, no uploaded coordinates, no accuracy guarantee, no replacement for civil protection, bulletins or official warnings. Seismic data and map outlines are not MIT. EMSC does not allow bulk copying or mirroring of its website, services or databases without written permission: the app sends a bounded query and stores only the events it shows.

## Architecture

A static, dependency-free PWA:

- `index.html` and `style.css` render the shell; `app.mjs` holds the interface state and the DOM wiring.
- One adapter per source (`domain.mjs` for USGS, `ingv.mjs`, `emsc.mjs`) normalises records into one event shape. Catalogues are never merged: each keeps its own snapshot, status, error, backoff and request counter.
- Pure modules do the analysis: `uncertainty.mjs` (declared fields and limits), `advisory.mjs` (cross-catalogue comparison), `revisions.mjs` (timeline of local copies), `places.mjs` (saved places), `waves.mjs` (arrival estimate), `forecast.mjs` (USGS aftershock forecast), `sharecard.mjs` (card fields). Each has an offline test in `tests/`.
- `sw.js` caches the shell and serves it offline. A saved copy is always labelled with its age and window.
- Every visible string lives in `i18n.mjs` (it/en/ar) and the page direction follows the language.
- No backend, no account, no key, no tracking. Requests go from the browser to the source, and the CSP allows only the declared origins.

## Adding a catalogue

1. Create `public/<catalogue>.mjs` with a fetch function limited to the window declared by the source.
2. Normalise records into the fields used by the app: `id`, `source`, `originalId`, `name`, `mag`, `magType`, `depth`, `lat`, `lon`, `time`, `updated`, `acquired`, `status`, `url`.
3. Add the catalogue to `CATALOGUES` in `app.mjs`, to the selector in `index.html`, to `cacheKeyFor`, to the `i18n.mjs` texts in all three languages and to the tests.
4. Add the origin to `connect-src` in the CSP of `index.html` and to `EXPECTED` in `tools/check-csp.mjs`.
5. Add the module to `SHELL` in `sw.js` and increment `CACHE`.
6. Extend the allowlist in `export.mjs` for permalinks and export, without accepting arbitrary identifiers.
7. Add fixtures and a dedicated browser test. Update `CREDITS.md` with source, licence, link and query limits.

Do not merge catalogues automatically. A comparison stays advisory and always shows the original values.

## Adding a language

EARTHGUARD is built for Italian, English and Arabic with right-to-left support for Arabic. To add another language, for example German (`de`):

1. Decide the language code. Use a stable lower-case code that matches `navigator.language` when the browser prefers that language (for example `de`, `fr`, `es`).
2. Add the code to `LANGS` in `public/i18n.mjs` if it is a supported choice in the selector, or keep it as a fallback only. The selector currently uses `it`, `en`, `ar`; the `"Segui il sistema"` option resolves any browser language through `asLang`.
3. Add the same three catalogue options to the selector if you want the language to pick a default catalogue, or leave the selector as is.
4. Copy the three reference dictionaries in `public/i18n.mjs` (`it`, `en`, `ar`) and rename one copy to your code. Translate every value by hand. Keep technical labels clear and short; keep the emergency tone in English and Arabic.
5. For right-to-left languages, add the code to the `RTL` array in `public/i18n.mjs` so `isRTL` returns true and the page switches `dir` and `lang` on `tr()`.
6. Keep every visible string inside the dictionaries. Do not write user-facing text directly in `public/index.html`, `public/methodology.html`, `public/app.mjs` or `public/methodology.mjs`. Use `data-i`, `data-ph` and `data-a` attributes in the HTML and the existing `t()` calls in the JS. The integrity test in `tests/i18n-integrity.test.mjs` checks that every key exists in all declared languages.
7. Translate the standalone methodology page too. Copy the reference `text` object in `public/methodology.mjs` to your language and adjust `render()` if the page uses new keys.
8. Translate `README.md` into the new language or keep the English README as the shared reference.
9. Keep technical values in digits and Latin characters (magnitudes, depths, identifiers, dates, time zones, catalogue names). Do not mirror the layout by hand for RTL: the page sets `document.documentElement.dir` and `lang`.
10. Translate `docs/screenshots/*` captions or keep them as reference. Run the release checks and the integrity test before publishing.

Do not merge catalogues automatically when adding a language. The interface translates all visible strings; it does not change the seismic data.

## How to contribute

Read [CONTRIBUTING.md](CONTRIBUTING.md) first. The short version:

1. Run `npm ci` and `node --test tests/*.test.mjs`.
2. Add a module under `public/` and its test under `tests/`; keep catalogues separate and never invent a value.
3. Put every new string in `public/i18n.mjs` for Italian, English and Arabic.
4. Before a pull request run `npm run ci`, `npm run verify` and `npm run build`.

Security problems: [SECURITY.md](SECURITY.md). Behaviour in the project: [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Licence

The project is open source under the MIT licence. The full text is in [LICENSE](LICENSE): Copyright (c) 2026 Nottra. The code may be used, modified and redistributed with attribution. `package.json` declares `"license": "MIT"`.

Seismic data are not MIT. USGS, INGV and EMSC keep their own terms and require attribution. Sources, licences, links and query limits are in [CREDITS.md](CREDITS.md), with the full notice in [NOTICE](NOTICE); the app shows the same content in its "Sources and licences" page. Base cartography is Natural Earth. The app footer links to the code licence and to that page.

## Known limits

- No prediction, probability, shaking, damage or safety estimate for a place.
- No public alert, no email or emergency push, no backend.
- Windows are those declared by the sources. An empty list does not mean no activity.
- INGV and EMSC do not declare review state in the format used; the field stays "not declared".
- Advisory comparison thresholds (120 s, 150 km, magnitude difference 1.0) are provisional and not scientifically validated.
- A place history depends on already downloaded data and the chosen period, not on a complete history.
- `localStorage` can be cleared by the browser; notifications can be denied or delayed.
- Live checks can return `NOT RUN` if the network or the source does not respond.
- No external WCAG certification or testing with real screen readers was done. Automated checks are described in [docs/architecture.md](docs/architecture.md).

## Documentation

- [Architecture and data flow](docs/architecture.md)
- [Methodology aligned to the public page](docs/methodology.md)
- [Release 1.1.0](docs/release-r1.md)
- [Data credits and licences](CREDITS.md)
- [Notice: sources, licences, trademarks](NOTICE)
- [Public methodology page](public/methodology.html)
- [Public sources page](public/fonti.html)
