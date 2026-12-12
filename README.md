MIT Licence (see LICENSE) — the code is free to use, modify and redistribute with attribution.

# EARTHGUARD

Static seismic register for exploring epicentres published by USGS, INGV and EMSC. The sources stay separate: no automatic merge, no identity verdict, no invented data. It is not an alert service and does not replace authorities, bulletins or official warnings.

Release 1.1.0 (2026-12-08). Interface in Italian, English and Arabic with RTL. Works without an account, without a backend and without API keys.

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

Coverage measured with `npm run coverage`: 95.66% lines, 85.80% branches, 92.45% functions. Coverage does not prove the absence of errors and does not replace testing with real screen readers.

Explicit live checks, outside the gate:

```sh
node tests/usgs-e2e.mjs --live-only
node tests/ingv-e2e.mjs --live-only
node tests/emsc-live.mjs
```

Each command prints `PASS`, `NOT RUN` or `FAIL`. `NOT RUN` means the machine did not get a readable HTTP 200 response: it is not a pass and does not prove a source failure.

## Measured verification

Measures run on 2026-12-08 on Windows with Node 24.22.1 and Edge headless.

| Check | Result |
| --- | --- |
| `npm ci` | 0 vulnerabilities, reproducible lockfile. |
| `npm test` | 152 unit tests passed, 16 final-stress checks, 12 benchmark invariants. |
| `npm run verify` | USGS, INGV, race and app-e2e browser suites passed. |
| `npm run coverage` | 95.66% lines, 85.80% branches, 92.45% functions. |
| `npm run lint` | 64 files, 0 errors. |
| `npm run check:csp` | 2 pages, 3 catalogue origins. |
| `npm run check:links` | 78 local references, 0 broken. |
| `npm run audit:contrast` | All reports pass; minimum text 5.54:1, minimum UI borders 3.04:1. |
| `npm run audit:a11y` | 0 WCAG A/AA violations on home and methodology. |
| Lighthouse mobile | Home 96/100/100/100; methodology 100/100/100/100. |
| Home metrics | LCP 0.8 s, CLS 0, TBT 210 ms. |
| Methodology metrics | LCP 1.7 s, CLS 0, TBT 0 ms. |
| Budget | 53.7 KiB JavaScript gzip, 3.4 KiB CSS gzip. |
| Build | 32 files; two runs with identical SHA-256 `d77ed2c022edd711948c10fac5eee94ce37e4d30c73d174381edc33afc6f4878`. |
| Screenshots | `docs/screenshots/home-360.png`, `docs/screenshots/home-1440.png`. |
| Live USGS and INGV | PASS with HTTP 200. |
| Live EMSC | NOT RUN: HTTP 500 from the source, not a pass. |

## Service worker and cache

`public/sw.js` contains `CACHE` and `SHELL`. To update the shell:

1. add or remove files in `SHELL`;
2. increment the `CACHE` suffix (for example from `8` to `9`);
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

## Licence

The project is open source under the MIT licence. The full text is in [LICENSE](LICENSE): Copyright (c) 2026 Nottra. The code may be used, modified and redistributed with attribution. `package.json` declares `"license": "MIT"`.

Seismic data are not MIT. USGS, INGV and EMSC keep their own terms and require attribution. Sources, licences, links and query limits are in [CREDITS.md](CREDITS.md). Base cartography is Natural Earth. The app footer links to the code licence and the sources.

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
- [Public methodology page](public/methodology.html)
