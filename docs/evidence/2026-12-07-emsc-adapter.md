# 2026-12-07 EMSC adapter r1 (implemented, unit-tested, NOT wired into the UI)

> Historical evidence. Superseded by release 1.0.0 (2026-12-08): the adapter is now wired into the UI with its own selector, cache, status and CSP entry. See [release notes](../release-r1.md).

Scope authorized: EMSC Adapter r1. `public/emsc.mjs` exists and is tested;
`app.mjs` and `index.html` do not import it. USGS and INGV behavior is
unchanged (hashes verified before and after; see phase-log entry).

## 1. Terms re-verified today (read via browser, this run)

- Terms (https://www.seismicportal.eu/terms.html): "Datasets and products
downloaded from our data services are provided under the Creative Commons
Attribution 4.0 International (CC BY 4.0) license, which permits reuse,
including commercial use, as long as there is attribution." Credit form:
`Credit: EMSC-CSEM SeismicPortal, https://www.seismicportal.eu` (academic
variant or `Credit: EMSC-CSEM, https://www.emsc-csem.org` also accepted).
- Excluded from CC BY 4.0: "The website itself (including its design, text,
software and layout), the data services, and the internal databases as such
are not covered by the CC BY 4.0 license." Mirroring or bulk-copying "requires
prior written permission".
- Service page (https://www.seismicportal.eu/fdsn-wsevent.html): "The data
provided by this service is distributed under [CC BY 4.0]." Max 20000 events
per request; EPOS-integrated.
- Disclaimer (mandatory): informational only, may be incomplete/delayed/
inaccurate, no warranties, consult authorities for critical decisions.

Adapter compliance: one bounded catalog request per refresh (7 days, M>=4,
max 200, JSON), direct browser retrieval, no mirror, no bulk copy, no stored
catalog, per-event links to official event pages, CC BY 4.0 credit constants
in `public/emsc.mjs`, entry in THIRD_PARTY.md.

## 2. Bounded query design

`emscQuery()` builds:
`starttime/endtime` (7-day window) + `minmag=4` + `orderby=time` +
`format=json` + `nodata=204` + `limit=201` (LIMIT+1 detects truncation).
Deliberately absent: `eventtype` (the EMSC endpoint rejects that parameter
with HTTP 400; filtering is client-side by `evtype`), `includeallorigins`
and `includearrivals` (keeps responses small; origins review is out of scope
for adapter r1).

## 3. Observed field mapping (live samples, this run)

Collection query (`limit=2&format=json&minmag=4`) returns a
FeatureCollection; each feature carries `id`/`properties.unid`
(`YYYYMMDD_NNNNNNN`), `source_id` (numeric EMSC id), `source_catalog`
(`EMSC-RTS`), `lastupdate` (ISO with microseconds), `time` (ISO origin),
`lat`, `lon`, `depth` (positive km), `evtype` (ISF code), `auth`, `mag`,
`magtype`, `flynn_region`; geometry is `Point [lon, lat, -depth]`.
Samples: `20261207_0000223` (M4.2 mb, KNDC, KYRGYZSTAN, depth 1.9 vs
geometry -1.9) and `20261207_0000152` (M5.0 mw, EMSC, ATACAMA CHILE).
Single-event queries (`eventid=...`) return a bare `Feature`, NOT a
FeatureCollection: the adapter parses collection responses only and a
single-Feature envelope is rejected as unrecognized (documented, tested
implicitly by the envelope check; detail lookup is future work).

`evtype` policy: `ke` (known earthquake) and `se` (suspected earthquake)
per the ISF/GSE2 code table (e.g. ObsPy GSE2 mapping), plus the literal
`earthquake`, are accepted. Other present codes (explosions, rock bursts,
etc.) are counted as `skipped`. A missing code is `invalid`: the record
cannot be verified as an earthquake.

## 4. Parser decisions (no invented data)

- Identity: `(EMSC, unid)`; internal id `EMSC:{unid}`; `source_id` and
`source_catalog` preserved as `emscId`/`catalog` provenance fields.
- Depth ONLY from `properties.depth`. The negated geometry value is never
used as a source; a dedicated test pins positive 1.9 against geometry -1.9.
- Missing magnitude, type, depth or `lastupdate` stay `null` (unknown).
- Duplicate `unid` in one response: counted and removed (conservative, same
as INGV), never silently overwritten.
- Non-200 HTTP throws with `status` and `Retry-After`; malformed JSON throws
`TypeError`; aborts/timeouts propagate without fabricating a catalogue state.
- Event link: `https://www.seismicportal.eu/eventdetails.html?unid={unid}`
(shape from the official EMSC use-case tutorial); null when the unid is malformed.

## 5. Tests (this run, sandbox)

- `tests/emsc.test.mjs`: 10/10 pass (query bounds, provenance, negated-depth
pin, missing-as-unknown, corrupt/duplicate/non-quake handling, envelope
rejection, truncation, HTTP/rate-limit/malformed-JSON/abort paths, per-identity
revision tracking via `match.mjs`). No network, no clock.
- `tests/emsc-live.mjs`: one bounded live request with strict schema
re-validation; exit 2 NOT RUN in the sandbox (no external network: `fetch
failed`), which exercises the not-run path without claiming a pass. Awaiting
a Windows run with EMSC reachability for the real-data verdict.

## 6. Known limits

- Cross-origin browser readability from the final origin is NOT verified;
LIVE-03 rendering verification requires UI wiring (separately authorized)
plus a machine that reaches the service.
- Wiring the adapter into the UI also requires a CSP update for
`www.seismicportal.eu` (same fix class as the INGV `connect-src` defect).
- `lastupdate` is the provider revision marker; provider revision semantics
differ per source and stay labelled as such (see catalog-comparison.md).
- No city geocoding, no jurisdiction routing, no push, no history beyond the
bounded window. An empty window is not absence of seismicity.
