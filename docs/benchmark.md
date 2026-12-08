# Benchmark reale del confronto USGS + INGV + EMSC (frozen sample, 2026-12-07)

Offline runner: `node tests/benchmark.mjs` (12 invariants, exit 0/1).
Regression: `tests/benchmark.test.mjs` (9 tests, part of `node --test`).
Live drift: `node tests/benchmark-live.mjs` (5 targeted requests; exit 2 without network).
Dataset: `tests/data/benchmark-real.json` (23 records, 16 KB, per-record source links).

Neither reference is infallible: EventID mappings are the comparison
reference, not truth; the local tiers are advisory candidates, not verdicts.

## 1. Dataset and ground truth

- 8 EMSC + 9 USGS + 6 INGV records, frozen 2026-12-07T18:35:00Z from 18
  bounded/single-record requests (no mirror, no bulk copy; queries listed
  in the dataset `meta`). Licenses: EMSC CC BY 4.0, USGS public domain,
  INGV ISIDe CC BY 4.0; attribution in `THIRD_PARTY.md`.
- Direct ground truth: 9 EventID preferred mappings (7 EMSC↔USGS M>=4.5 +
  INGV↔EMSC and INGV↔USGS for the 2026-11-11 Tirreno M4.4). Misfits
  0.0–0.1959, stored per pair.
- Transitive check: EMSC↔USGS for the Tirreno event via the shared INGV
  query (not directly queried; evaluated separately, never as direct truth).
- Negatives: USGS `aka2026yfjeat` (M2.1, EventID self-only: true
  negative) + 5 INGV M<=2.7 events (below EventID's M>=4.5 tested range,
  not queried: out-of-scope negatives by window isolation).

## 2. Metrics (production windows 120 s / 150 km)

| metric | value |
|---|---|
| direct TP / FP / FN | 9 / 0 / 0 |
| precision / recall / F1 (pair level) | 1.0 / 1.0 / 1.0 |
| transitive pair found | 1/1 (tier possible) |
| tiers on 10 found pairs | 7 likely-same, 3 possible, 0 unlikely |
| likely-same recall on direct truth | 7/9 (2 real pairs capped at possible) |
| skippedMissing on real records | 0 |
| negative pairs | 0 (aka + 5 small INGV) |
| confirmation flags | 0 everywhere (hard rule holds) |

Small-sample warning: n=9 direct pairs. These numbers describe the frozen
sample; they do not validate the windows for general use.

## 3. Per-pair deltas (true pairs only)

| pair | dt | dist | mag | depth delta |
|---|---|---|---|---|
| EMSC 0000195 <> USGS us6000ugi5 (Gulf of Aden) | 0.0 s | 0 km | 4.5 mb = 4.5 mb | 0 km |
| EMSC 0000179 <> USGS us6000ugd1 (Gulf of Aden) | 0.2 s | 13.5 km | 4.5 = 4.5 | 0 km |
| EMSC 0000082 <> USGS us6000ug86 (Hokkaido) | 0.5 s | 11 km | 4.5 = 4.5 | 3 km |
| INGV 47900072 <> USGS us7000txgq (Tirreno) | 0.5 s | 9.8 km | Mw vs mww: incomparable | 1.8 km |
| INGV 47900072 <> EMSC 20261111_0000056 (Tirreno) | 0.6 s | 6.8 km | 4.4 Mw vs 4.6 mw: delta 0.2 | 1.5 km |
| EMSC 0000152 <> USGS us6000ug9m (Chile) | 0.6 s | 15.2 km | mw vs mww: incomparable | 3.1 km |
| EMSC 0000134 <> USGS us6000ug9d (Vanuatu) | 1.6 s | 16.1 km | 4.9 = 4.9 | 27 km |
| EMSC 0000190 <> USGS us6000ugpu (Gulf of Aden) | 3.0 s | 1.5 km | 4.8 vs 4.7: delta 0.1 | 5 km |
| EMSC 0000148 <> USGS us6000ug9i (Mindanao) | 5.6 s | 16.4 km | 4.6 = 4.6 | 55 km |

Medians: dt 0.6 s, dist 11 km. Maxima: dt 5.6 s, dist 16.4 km (both far
inside the windows). Magnitude comparable in 7/9 (max delta 0.2); depth
spreads to 55 km on a true pair (Mindanao: EMSC 92 vs USGS 147 km) —
depth stays reported, never decisive, by design.

## 4. False pairs and ambiguity (point 2)

At production windows the frozen sample yields zero false pairs, including
inside the Gulf of Aden 3x3 cluster (events 18–49 min apart: the 120 s
window separates them while 150 km contains them).

Threshold risk is demonstrated, not assumed: re-running the same cluster
at 3600 s / 150 km yields 7 pairs (3 TP + 4 FP), of which 2 FP rate
`likely-same`. Widening the time window in sequences manufactures
confident false pairs. This behaviour is locked as invariant BM-09 so any
future window change must re-justify itself against it.

Multi-candidate rule holds: with several plausible candidates no certain
match is declared — tiers and reasons are reported per pair and
`confirmed` stays false.

## 5. Revisions (point 4)

Same-identity revision tracking is verified on a real-derived snapshot
(BM-11: mag+updated change detected; identical snapshots return null) and
cross-catalogue revision comparison is rejected (BM-12).

Live revision drift is covered by `tests/benchmark-live.mjs`: it re-reads
one EMSC `lastupdate` and one USGS `updated` marker and reports
`OBSERVED-REVISION` when fresh values differ from frozen ones. A fresh
revision is evidence the check works, not a failure.

## 6. Dependencies and non-independent confirmation (point 5)

- EMSC 0000195 carries `auth: NEIC` (the USGS processing chain) and
  matches USGS us6000ugi5 with dt=0.0 s and 0 km: a shared-origin echo,
  pair tier `likely-same`, EventID misfit 0.0. Both systems associate it;
  neither may call it independent confirmation.
- `confirmationStatus()` returns `confirmed: false` on all 10 found pairs
  (BM-07). Discrepancy rows show both values with both sources and no
  winner field (BM-08).

## 7. Incomplete and truncated catalogues (point 6)

Matcher-level probes (synthetic, labelled SYN): null time or null
coordinates are skipped and counted (2 skipped); null magnitude+depth
still pairs on time/space but caps at `possible` with `magState: unknown`
(BM-10). Parser-level truncation/empty/error behaviour is covered by the
existing adapter suites (USGS 15, INGV 16, EMSC 10 tests): bounded limits
(200/201), `truncated` flags, 204-empty vs failure, 429/503, malformed
bodies. No benchmark record was truncated; truncation is a tested parser
state, not a silent data loss.

## 8. Local matcher vs EMSC EventID (neither infallible)

Agreement: 9/9 direct EventID pairs found by the local matcher; 1/1
transitive pair found; 1/1 EventID true negative (aka) also unpaired
locally; 0 local pairs outside EventID mappings.

Systematic difference: 2/9 real pairs reach only `possible` locally
because `mw`/`Mw` vs `mww` are incomparable under the strict type rule,
while EventID scores the numeric delta (0.0 and 0.2) regardless of type
family. The local rule trades recall-at-likely (7/9) for explicit type
honesty; EventID trades type strictness for association completeness.
Both behaviours are documented with the numbers; neither is declared
correct in general.

EventID limits observed: small events get no mapping (aka self-only);
availability depends on live third-party FDSN services; misfit ignores
magnitude-type families. Local limits observed: windows unvalidated
beyond n=9; wide windows over-pair sequences (BM-09); dense
same-minute sequences untested.

## 9. Reproduction

```sh
node tests/benchmark.mjs          # offline, deterministic, exit 0/1
node --test tests/benchmark.test.mjs  # 9 regression tests
node tests/benchmark-live.mjs     # 5 targeted live requests; exit 0/1/2
```

Live re-verification needs only Node 24 and internet access to EMSC/USGS.
Rerun the frozen benchmark after any change to `match.mjs`, the windows,
or the tier cutoffs; if BM-09 drifts, update this document first.
