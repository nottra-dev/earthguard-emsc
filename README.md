MIT Licence (see LICENSE) — the code is free to use, modify and redistribute with attribution.

# EARTHGUARD

Seismic register for exploring epicentres published by USGS, INGV and EMSC. The sources stay separate: no automatic merge, no identity verdict, no invented data. It is not an alert service and does not replace authorities, bulletins or official warnings.

Interface in Italian, English and Arabic (right-to-left). Works without an account, without a backend and without API keys. Installs from the browser on iPhone, iPad, Android and desktop Chrome, Edge and Brave.

- Live site: <https://earthguard-one.vercel.app>
- Repository: <https://github.com/nottra-dev/earthguard-emsc>
- Italian README: [README.it.md](README.it.md)

![EARTHGUARD home page at 1440 px, Italian interface](docs/screenshots/final-1440-home-it.png)

## Screenshots

| Home, mobile 390 px (IT) | Home, mobile 390 px (AR, RTL) |
| --- | --- |
| ![Home 390 px Italian](docs/screenshots/final-390-home-it.png) | ![Home 390 px Arabic](docs/screenshots/final-390-home-ar.png) |

| Home 1440 px (EN) | Methodology page 1440 px |
| --- | --- |
| ![Home 1440 px English](docs/screenshots/final-1440-home-en.png) | ![Methodology page](docs/screenshots/final-1440-methodology-it.png) |

![About page at 1440 px](docs/screenshots/final-1440-cos-e-it.png)

All screenshots were taken on 24 December 2026 from the built `dist/` with real USGS data.

## What it does

EARTHGUARD is for anyone who wants to read a seismic event knowing where the data comes from, how old it is and what the source does not declare. It is useful to citizens, students, journalists and developers who compare public catalogues. It is not intended for emergencies, rescue, risk assessment or safety decisions.

- **Three separate catalogues.** USGS global, INGV for the Italian area, EMSC for Europe and the Mediterranean. Each catalogue has its own selector, saved copy, status, throttling, backoff, error handling and official link. Events are never merged.
- **Event register and filters.** Text search on place, identifier, author and magnitude type; period; minimum magnitude; reviewed events only.
- **Map.** Magnitude or depth colour bands, clusters, pan and zoom, keyboard support, distance from a saved place.
- **Drawn area filter.** A rectangle drawn on the map acts as a geographic filter. It is not an administrative boundary and not an affected area.
- **Side-by-side comparison.** Two events in the current view with their published values and time and distance differences. No merge, no confirmation.
- **Saved places.** Up to three places in `localStorage`, each with events inside the radius and period, their distance and the estimated P arrival. Opt-in notifications, silent, at most three events per batch.
- **Event detail.** Origin time and received time, age of the copy, declared review state, source limits, timeline of local copies, and a link to the official source page.
- **Estimated P and S arrival.** Epicentral distance from the applied position and estimated arrival times with declared constant crustal velocities (P 6 km/s, S 3.5 km/s), labelled "estimate, not an official alert".
- **Official USGS aftershock forecast.** Shown only when the selected USGS event carries an Operational Aftershock Forecasting product: probabilities, time windows, model name and update time. Other events show "forecast not available".
- **Safety sheet.** Short "What to do" instructions for indoors, outdoors, in a car and after the shaking.
- **Image card.** PNG or SVG card (magnitude, place, time, depth, world position, source, event identifier) made in the browser. No external service.
- **JSON and CSV export.** JSON keeps provenance, window and units. CSV follows RFC 4180, uses ISO UTC dates and does not convert magnitudes.
- **Deep link.** `#/event/<CATALOGUE>/<id>` opens an event after the catalogue loads. An unknown identifier gives an explicit message.
- **Automatic refresh with a real clock.** The visible catalogue reloads at most once every 60 seconds, only while the tab is visible and online. The panel shows how many seconds ago the newest record was published.
- **Offline PWA.** Versioned shell, saved copy always labelled with age and window, damaged cache recovered, explicit reload for updates.

## Sources

- USGS Earthquake Hazards Program GeoJSON summary feed: global, past 7 days.
- INGV ISIDe FDSN query: Italian area 35–48°N, 5–20°E, magnitude ≥ 2, past 7 days, at most 200 records.
- EMSC-CSEM SeismicPortal FDSN query: Europe and Mediterranean, magnitude ≥ 4, past 7 days, at most 200 records.
- USGS Operational Aftershock Forecasting product, only when it exists for the selected event.
- Base map: Natural Earth. Licences and attribution: [CREDITS.md](CREDITS.md).

The app cannot predict earthquakes, estimate shaking or damage, issue alerts, show events outside the declared windows, or confirm that two observations are the same event.

## Quick start: one command

Requirements: Node 24 (tested with 24.22.1) and a Chromium-based browser (Chrome, Edge or Chromium). No Docker, no database, no account and no environment variables.

```sh
npm run setup
```

`npm run setup` runs five steps and stops at the first failure:

1. `npm ci` — installs the exact locked dependencies.
2. `npm run build` — builds `dist/` with a deterministic `manifest.json`.
3. `npm run ci` — lint, CSP, local links, unit tests and benchmark.
4. `npm run verify` — browser suites (USGS, INGV, features, visibility, race, app, layout, install, accessibility).
5. `npm run audit:a11y` — axe-core on the home page, methodology page and sources page.

At the end it prints a `PASS`/`FAIL` line for every step and a single result line, for example:

```text
Setup PASSED: dependencies installed, build, ci, verify and axe passed in 412.5 s.
```

If the browser is not found, the script stops before step 1 and tells you to set `CHROMIUM`:

```sh
CHROMIUM="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" npm run setup
```

Then start the site:

```sh
npm run serve
# http://127.0.0.1:8787/
```

The first visit needs network access to download a catalogue. The project contains no preloaded events.

## Installation for development

```sh
node --version        # must be >=24 <25
npm ci                # exact dependencies (axe-core, Lighthouse and build tools are devDependencies)
npm run serve         # static server on http://127.0.0.1:8787/, serves public/
```

If the port is busy, use `PORT=8791 npm run serve`. No build is needed for development: `public/` is already the site. Stop the server with `Ctrl+C`.

Service worker and geolocation need HTTPS or `localhost`/`127.0.0.1`.

## Usage

1. Open <http://127.0.0.1:8787/> (or the deployed site).
2. Pick a catalogue: USGS (global), INGV (Italy) or EMSC (Europe and Mediterranean). Each one keeps its own data.
3. Filter by period, minimum magnitude, reviewed events, text or drawn area.
4. Select an event on the map or in the register to open its detail sheet: times, depth, source, age of the copy and estimates.
5. Use "Compare" to put two events side by side, "Draw area" to filter a rectangle, "Saved places" to keep up to three places.
6. Change language (Italiano, English, العربية) and theme from the header. Arabic switches the page to right-to-left.
7. Update the catalogue with "Update data". The app never refreshes more than once every 60 seconds.

## Project structure

```text
public/                 static site served and published
  index.html            app shell, CSP, sections and controls
  methodology.html      public methodology and limits page
  fonti.html            sources, licences and attribution page
  cos-e.html            about page ("What is EARTHGUARD")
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
tools/                  server, setup, build, lint, CSP, links, contrast, axe
docs/                   architecture, methodology, release notes, screenshots
reports/                measured reports (Italian)
skills/                 project standards
README.it.md            Italian README
LICENSE                 MIT licence text
CREDITS.md / NOTICE     data sources, licences and trademarks
vercel.json             Vercel config: build, headers, rewrites
```

`dist/` is generated by `npm run build` and must not be edited by hand. `node_modules/` and `logs/` are not part of the site.

## Commands

| Command | What it does |
| --- | --- |
| `npm run setup` | Clean check: install, build, ci, verify, axe. Prints PASS or FAIL for each step. |
| `npm run serve` | Static server on `127.0.0.1:8787` (override with `PORT`). |
| `npm start` | Alias of `serve`. |
| `npm test` | Unit tests, benchmark and offline release checks. |
| `npm run verify` | Full browser gate: USGS, INGV, features, visibility, race, app, layout, install, accessibility. |
| `npm run e2e` | Interface end-to-end suite only. |
| `npm run bench` | Benchmark of catalogue matching. |
| `npm run coverage` | Unit test coverage with the Node reporter. |
| `npm run lint` | Syntax check of modules and JSON. |
| `npm run check:csp` | CSP and catalogue origins check. |
| `npm run check:links` | Links, anchors, imports, assets and service worker shell. |
| `npm run audit:contrast` | WCAG contrast reports for tokens, light and dark themes. |
| `npm run audit:a11y` | axe-core on home, methodology and sources pages in local Chromium. |
| `npm run build` | Copies to `dist/`, generates language pages and a deterministic `manifest.json`, minifies. |
| `npm run ci` | Lint, CSP, links and offline tests. |

## How to run the tests

```sh
npm run ci            # offline: lint, CSP, links, unit tests, benchmark
npm run verify        # browser suites with synthetic fixtures, loopback only
npm run audit:a11y    # axe-core WCAG A/AA audit
npm run coverage      # unit test coverage
```

`npm test` runs 184 unit tests, 12 benchmark invariants and the release checks without contacting public APIs. Browser tests use the DevTools protocol with synthetic fixtures and a local static server (`tools/serve.mjs`); they do not need Python, Docker or a network connection. They need Chrome, Edge or Chromium: set `CHROMIUM` to its path if it is not found automatically.

The browser suites cover: USGS rendering, filters, local distance, offline state and cache; INGV and EMSC catalogues, race conditions and invalid responses; uncertainty panel, revisions, advisory, watchlist and permalink; search, drawn area, comparison, history, CSV, deep link, P/S estimates, USGS forecast, safety sheet, saved places; layout at 320, 360, 390, 820 and 1440 px in Italian and Arabic, 200% zoom, language switch and `dir`; install banner; axe.

Explicit live checks, outside the gate:

```sh
node tests/usgs-e2e.mjs --live-only
node tests/ingv-e2e.mjs --live-only
node tests/emsc-live.mjs
```

Each command prints `PASS`, `NOT RUN` or `FAIL`. `NOT RUN` means the machine did not get a readable HTTP 200 response: it is not a pass and does not prove a source failure.

## Measured results

Measures from 23–24 December 2026 on Windows, Node 24.22.1, npm 12.0.2, Edge headless.

| Check | Result |
| --- | --- |
| `npm run setup` on a clean copy (no `node_modules`, `dist`, `logs`, `.git`) | PASS — install, build, ci, verify and axe in 186.2 s, exit 0 (24 December 2026). |
| `npm run ci` | 184 unit tests passed, 0 failed; 12 benchmark invariants passed; lint, CSP and local links OK. |
| `npm run verify` | USGS 16/16, INGV 17/17, features 8/8, visibility 3/3, race 0 defects, app-e2e 16 PASS, install 4/4, layout pass, accessibility pass. |
| Layout and responsive | 320, 360, 390, 820 and 1440 px in Italian and Arabic: horizontal scroll +0 px, small targets 0, clipped text 0, correct `dir`. 320 px at 200% zoom in Italian and Arabic: +0 px, clipped 0. |
| `npm run audit:a11y` | 0 WCAG A/AA violations on `/`, `/methodology.html`, `/fonti.html`. |
| `npm run build` | 56 files in `dist/`, 29 minified assets. |
| `npm run coverage` | 184 unit tests passed; 96.15% lines, 86.57% branches, 93.36% functions (24 December 2026). |
| Live USGS, INGV, EMSC (23 December 2026) | PASS, HTTP 200, catalogue rendered. |
| Live site (23 December 2026) | HTTP 200 on `/`, `/en`, `/ar`, `/cos-e`, `/about`, `/methodology.html`, `/fonti.html`. |
| Screenshots | `docs/screenshots/final-*.png` (6 images, 24 December 2026). |

### Lighthouse (24 December 2026)

Lighthouse 13.7.0, Edge headless, `dist/` served on `127.0.0.1:8819`. Mobile uses the default mobile emulation; desktop uses `--preset=desktop`. Accessibility, Best Practices and SEO are 100 in every run on every page. JSON results are in `logs/lh-quiet-*.json` and `logs/lh-final-*.json`; the full table is in [reports/earthguard-finale.md](reports/earthguard-finale.md).

| Page | Mode | Runs | Performance | FCP | LCP | TBT | CLS |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/` (IT) | mobile | 3: 95, 100, 100 | median 100 | 0.9–1.0 s | 0.9–1.0 s | 0–270 ms | 0.031 |
| `/` (IT) | desktop | 1 | 100 | 0.2 s | 0.2 s | 0 ms | 0.024 |
| `/en` | mobile | 3: 86, 100, 100 | median 100 | 0.9–1.2 s | 0.9–1.2 s | 0–550 ms | 0 |
| `/en` | desktop | 1 | 100 | 0.3 s | 0.3 s | 0 ms | 0.005 |
| `/ar` | mobile | 4: 97, 100, 100, 100 | median 100 | 0.9–1.1 s | 0.9–1.1 s | 10–190 ms | 0 |
| `/ar` | desktop | 1 | 100 | 0.3 s | 0.3 s | 10 ms | 0.005 |
| `/cos-e.html` | mobile | 1 | 100 | 0.9 s | 0.9 s | 0 ms | 0 |
| `/cos-e.html` | desktop | 1 | 100 | 0.3 s | 0.3 s | 0 ms | 0 |
| `/methodology.html` | mobile | 1 | 100 | 0.9 s | 1.7 s | 0 ms | 0.026 |
| `/methodology.html` | desktop | 1 | 100 | 0.2 s | 0.2 s | 0 ms | 0.024 |
| `/fonti.html` | mobile | 1 | 100 | 0.9 s | 1.7 s | 0 ms | 0 |
| `/fonti.html` | desktop | 1 | 100 | 0.2 s | 0.4 s | 0 ms | 0 |

Mobile performance depends on Total Blocking Time: the real feed is downloaded and parsed on the main thread, so a slow feed download lowers the score. Runs with TBT under about 200 ms score 100; the two low mobile runs above (TBT 270 and 550 ms) came from slow feed downloads. The `/ar` mobile score was accepted in the 98–100 range (median 99 over 5 runs on 23 December) without an RTL refactor; the 24 December quiet re-runs scored 97, 100, 100 and 100.

## Common errors

| Error | Cause | Fix |
| --- | --- | --- |
| `Node 24 is required (found ...)` | Wrong Node version. | Install Node 24 (the project supports `>=24 <25`). |
| `No Chrome, Edge or Chromium found` | The browser is not in a standard path. | Set `CHROMIUM` to the browser executable and run again. |
| `EADDRINUSE` on port 8787 | Port already in use. | Run `PORT=8791 npm run serve`. |
| Empty map, status "Source unavailable" | No network, or the source did not answer with HTTP 200. | Check the network, wait, press "Update data". The app shows the error and keeps the saved copy if one exists. |
| `NOT RUN` in a live check | The machine did not get a readable HTTP 200 response. | It is not a pass and not proof of a source failure. Retry later. |
| INGV refresh slowed down or HTTP 429 | INGV limits requests per IP; the app waits at least 60 seconds and keeps the saved copy. | Wait; do not press "Update data" repeatedly. |
| Service worker or geolocation does not work | Opened from `file://` or plain HTTP on a non-local host. | Serve on `http://127.0.0.1:8787/` or HTTPS. |
| Old page after an update | The new service worker is waiting. | Reload the page once. The app shows "A new version is available" with a reload button; it never reloads on its own. |
| `git push` rejected with `GH007` | The commit email is a private GitHub email. | Use a noreply email or add the email to the GitHub account. |
| Vercel CLI `Error: fetch failed` during upload | Temporary network error. | Run the deploy command again. |

## Static deployment (Vercel or any host)

```sh
npm ci
npm test
npm run build
```

Publish the contents of `dist/` at the root of the site. No Node runtime is needed. Host requirements:

- HTTPS for service worker, PWA install and geolocation;
- `index.html` as the initial document; the app uses hash routing;
- MIME `text/javascript` for `.mjs` and `.js`, `text/css` for `.css`, `application/manifest+json` for `.webmanifest`;
- no environment variables, no secrets, no database.

The repository is ready for Vercel: `vercel.json` sets the build command, the output directory `dist`, cache headers, the CSP header and the rewrites `/it`, `/en`, `/ar`, `/about`, `/cos-e`. Deploy with the Vercel CLI:

```sh
npx vercel deploy --prod --yes
```

The build generates `manifest.json` with path, bytes and SHA-256 of every file. Two builds of the same sources produce the same manifest.

## Service worker and cache

`public/sw.js` contains `CACHE` and `SHELL`. To update the shell:

1. add or remove files in `SHELL`;
2. increment the `CACHE` suffix;
3. run `npm run build`;
4. publish `dist/` and reload once.

The cache is `earthguard-shell-v<version>`. `SKIP_WAITING` is sent only after the user clicks the reload button. If a cache is damaged, the worker deletes it and rebuilds the shell on the next visit.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) first. The short version:

1. Run `npm run setup` (or `npm ci` and `node --test tests/*.test.mjs`).
2. Add a module under `public/` and its offline test under `tests/`. Keep catalogues separate and never invent a value.
3. Put every new visible string in `public/i18n.mjs` for Italian, English and Arabic.
4. Before a pull request run `npm run ci`, `npm run verify` and `npm run build`.
5. Say what you measured and what you could not check.

Security problems: [SECURITY.md](SECURITY.md). Behaviour: [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Licence

EARTHGUARD is open source under the MIT licence. Full text: [LICENSE](LICENSE). Copyright (c) 2026 Nottra. The code may be used, modified and redistributed with attribution. `package.json` declares `"license": "MIT"`.

Seismic data are not MIT. USGS, INGV and EMSC keep their own terms and require attribution. Sources, licences, links and query limits are in [CREDITS.md](CREDITS.md), with the full notice in [NOTICE](NOTICE); the app shows the same content on its sources page. Base cartography is Natural Earth.

## Known limits

- No prediction, shaking, damage or safety estimate for a place.
- No public alert, no email or emergency push, no backend.
- Windows are those declared by the sources. An empty list does not mean no activity.
- INGV and EMSC do not declare review state in the format used; the field stays "not declared".
- Advisory comparison thresholds (120 s, 150 km, magnitude difference 1.0) are provisional and not scientifically validated.
- `localStorage` can be cleared by the browser; notifications can be denied or delayed.
- No external WCAG certification or test with real screen readers was done. Automated checks are described in [docs/architecture.md](docs/architecture.md) and [reports/earthguard-finale.md](reports/earthguard-finale.md).

## Documentation

- [Architecture and data flow](docs/architecture.md)
- [Methodology aligned to the public page](docs/methodology.md)
- [Final measured report (Italian)](reports/earthguard-finale.md)
- [Data credits and licences](CREDITS.md)
- [Notice: sources, licences, trademarks](NOTICE)
- [Public methodology page](public/methodology.html)
- [Public sources page](public/fonti.html)
