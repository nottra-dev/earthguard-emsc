# Catalogue comparison strategy (design + advisory module, no merging)

Status: `public/match.mjs` is implemented, unit-tested and wired into the UI as an advisory comparison (release 1.0.0), never as a merge. Historical note: before 1.0.0 it was NOT wired into
the UI. Catalogues stay separate. No record is merged, hidden or rewritten.

## 1. Identity

- A record is identified by `(source, originalId)`: USGS event id, INGV
  EventID, EMSC `unid`. Internal ids are namespaced (`INGV:9001`) so two
  catalogues can never collide silently.
- Same-source pairs are never formed. Records with missing time or
  coordinates are skipped and counted (`skippedMissing`), never matched
  and never read as absence of activity.

## 2. Candidate pairing (heuristic, to be validated)

- Windows (defaults in `DEFAULT_WINDOWS`, echoed in every result):
  |origin-time delta| <= 120 s and epicentral separation <= 150 km.
- Rationale: origin times and epicentres for the same earthquake differ
  across agencies because of different station sets, velocity models and
  location procedures; the windows are intentionally wide for candidacy
  and narrow for confidence (see scoring). They are proposed values, not
  measured error bounds.
- Output ordering is fully deterministic (dt, distance, ids) so runs and
  reviewers reproduce identical lists.

## 3. Scoring tiers (advisory only)

- `scorePair` combines normalized time and distance proximity (base score).
- Magnitude is compared ONLY when both values exist and types match after
  lowercasing (ML == ML; mw vs ML is `incomparable`). Missing, divergent
  (|delta| > 1.0) or incomparable magnitudes cap the tier at `possible`.
- Depth is reported, never decisive.
- Tiers: `likely-same` (base >= 0.75 with consistent magnitude),
  `possible` (base >= 0.4 or any magnitude caveat), `unlikely` (below).
- Every score carries machine-checkable `reasons` with the numbers.

## 4. Revisions

- `trackRevision(prev, next)` requires the same `(source, originalId)` and
  lists changed fields with from/to values; unknown-on-both-sides is not a
  change; identical snapshots return null.
- Acquisition time is provenance metadata, not event data: it never counts
  as a revision. Provider revision fields differ per source (USGS
  `updated`, EMSC `lastupdate`, INGV undeclared in the text format) and
  stay labelled as such.

## 5. Discrepancies

- `discrepancies(a, b)` renders side-by-side rows (time, epicentre,
  depth, magnitude, author, revision state) with both values, both sources
  and a comparability note. No winner is ever picked silently.

## 6. Confirmation policy (hard rule)

- A catalogue pair is a candidate match, NOT an independent confirmation.
  `confirmationStatus()` always returns `confirmed: false` with the
  rationale. Confirmation requires station-level evidence or an
  authoritative bulletin reference, which no catalogue pairing provides.

## 7. Verification plan

- Unit: `tests/match.test.mjs` (12 tests) covers pairing, exact time
  boundary, distance margins, determinism, tiers, magnitude
  comparability, revisions, discrepancies, the confirmation rule and
  tallies. No clock, no network.
- Benchmark (built 2026-12-07, see `docs/benchmark.md`): frozen real sample
  (8 EMSC + 9 USGS + 6 INGV) with 9 direct EventID mappings as reference
  plus 1 transitive and 6 negatives. Offline runner `tests/benchmark.mjs`
  (12/12 invariants) and `tests/benchmark.test.mjs` (9 regression tests):
  pair-level precision/recall/F1 1.0 on n=9, tiers 7 likely-same + 3
  possible, 0 false pairs at production windows, wide-window over-pairing
  locked as a limit (BM-09), incomplete/revision probes green, live drift
  via `tests/benchmark-live.mjs` (5 targeted requests). Small sample:
  windows not validated for general use.
- UI comparison views (not built) must show both records, both sources,
  both timestamps and the tier reasons; merging views require a separate
  authorization.

## 8. Limits

- Windows and tier cutoffs are unvalidated heuristics; aftershock
  sequences will produce near-duplicate candidates that only ground-truth
  evaluation can calibrate.
- EMSC field mapping is verified on two sampled records plus the FDSN
  spec, and `public/emsc.mjs` ships with a dedicated negated-depth parser
  test (see `docs/evidence/2026-12-07-emsc-adapter.md`). The single-Feature
  envelope of detail queries is intentionally not parsed.
