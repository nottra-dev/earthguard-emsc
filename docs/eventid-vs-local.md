# EMSC EventID service vs local advisory matcher (observed 2026-12-07)

Question: how does the official EMSC EventID association service compare
with `public/match.mjs`? Answer from documentation plus two live,
minimal, targeted conversions. No bulk queries were made.

## 1. How EventID works (from its Swagger UI + spec PDF)

- Endpoint: `GET https://www.seismicportal.eu/eventid/api/convert` with
`source_id`, `source_catalog` (UNID|EMSC|INGV|USGS|GFZ|ISC), `out_catalog`
(same + `all`), `format` (json|text). License: CC BY 4.0. Built under EPOS
(Horizon 2020 grant 676564). Only institutes with FDSN-event services are
covered; mappings are computed dynamically, always current.
- Step 1 collects candidates in a time/distance range around the source
event: defaults `collect_dtime=60` s, `collect_dloc=1.5` degrees.
- Step 2 scores a misfit `dloc/misfit_dloc + dt/misfit_dtime + dmag/misfit_dmag`
(defaults `misfit_dloc=105` km, `mistfit_dtime=13` s [sic, parameter name as
served], `misfit_dmag=0.8`), plus a count `m2` of conditions `X < 1.2*misfit_X`.
The associated event minimizes misfit with `m2 >= 2`. `preferred_only=true`
(default) returns the best per catalog; `false` returns all candidates.
- Tested parameter set: events with magnitude above 4.5. Below that,
association "may become problematic" (spec). Availability is not
guaranteed: it depends on live third-party FDSN services.
- Note: the misfit uses the magnitude difference without checking magnitude
*type* families.

## 2. Observed results (live, this run)

Case A, small event: `source_id=aka2026yfjeat&source_catalog=USGS&
out_catalog=all` (the event from our LIVE-01 pass) returned HTTP 200 with
ONLY the USGS record itself (misfit 0.0). No UNID/EMSC/GFZ/ISC mapping.
Consistent with the documented M>=4.5 tested range: small events get no
cross-institution mapping.

Case B, M5 event: `source_id=20261207_0000152&source_catalog=UNID&
out_catalog=all` returned HTTP 200 with four mappings: UNID self (0.0),
EMSC `2100971` (0.0), USGS `us6000ug9m` (misfit 0.0628), GFZ `gfz2026yezw`
(0.0175). No INGV mapping for this Chile event.

Both sides of the Case B pair were then read individually (single-event
FDSN queries, one record each):

| field | EMSC 20261207_0000152 | USGS us6000ug9m |
|---|---|---|
| origin time | 2026-12-07T13:12:15.250Z | 2026-12-07T13:12:14.683Z (dt 0.567 s) |
| epicentre | -25.8292, -69.0006 | -25.8565, -68.8516 (15.2 km apart) |
| depth | 109.7 km | 106.647 km |
| magnitude | 5.0 mw | 5 mww |
| author/state | EMSC, lastupdate 15:21:04Z | reviewed, updated 15:26:46Z |

## 3. What the local matcher says about the same pair

`candidatePairs([emsc],[usgs])`: 1 pair, 0 skipped. `scorePair`: base 0.947
(dt 0.6 s of 120 s, dist 15.2 km of 150 km), `magState: incomparable`
(`mw` vs `mww`), tier `possible`. `confirmationStatus`: `confirmed: false`.

So on the one pair both systems judged: EventID associates (misfit 0.0628),
local says `possible` with machine-checkable reasons. The tier gap comes
entirely from one rule: local compares magnitudes ONLY when types match
after lowercasing, while EventID scores the numeric difference (0.0 here)
regardless of type family. Neither is wrong; they answer different
questions (association service vs advisory transparency), and the local
rule is deliberately the more conservative one.

## 4. Differences at a glance

| aspect | EventID (official) | local `match.mjs` (advisory) |
|---|---|---|
| input | one id; server queries institutes live | two frozen snapshots, client-side |
| candidacy | 60 s + 1.5 deg around source | 120 s + 150 km (hypothesis, unvalidated) |
| scoring | misfit sum + m2>=2 rule | normalized time/dist base + magnitude gate |
| magnitude types | ignored in dmag | must match or tier caps at `possible` |
| small events | often no mapping (observed) | still pairs inside windows (heuristic) |
| determinism | changes as catalogs revise | fully deterministic on frozen input |
| dependency | live third-party FDSN uptime | none (pure functions, no network) |
| verdict | association + misfit | candidate tier + reasons, never confirmation |

## 5. Limits and validation protocol (proposed, not built)

- Two conversions do not validate either system; Case B is an existence
proof that the local windows contain a real EventID association, nothing more.
- Fair benchmark: freeze N>=50 EventID `preferred_only=false` conversions
for M>=4.5 events with USGS+EMSC coverage; run local pairing on the same
frozen snapshots; report precision/recall/F1 of tiers against EventID
preferred mappings, pairing rate, tier distribution, and magnitude-type
mismatch rate. Re-run after any window/threshold change.
- `discrepancies()` currently renders provider revision markers as raw
millisecond stamps; a future UI view must format them as ISO dates.
- Never present an EventID association or a local pair as independent
confirmation: shared station data and shared processing chains mean two
catalogue rows can echo one observation.
