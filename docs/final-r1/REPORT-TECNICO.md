# EARTHGUARD — FINAL-STRESS-r1 · Rapporto tecnico

Baseline: EARTHGUARD-FIX-r2 (produzione identica, sha256 verificato). Nessuna modifica a `public/*`. Solo aggiunto `tests/final-stress-r1.mjs` + `docs/final-r1/` + `logs/final-r1/`.

## Verdetti live (reali, Windows, eseguiti da Najak Sum su FIX-r2)
- LIVE-01 USGS: PASS, `{"http":200}`, id `aka2026yfmnwl` IT+EN.
- LIVE-02 INGV Edge x86: PASS, `{"http":200}`, `app=fresh`.
- EMSC-LIVE: PASS, `{"http":200}`, events=200 invalid=0 skipped=0 duplicates=0, unid `20261207_0000223`.
Questi tre restano il riferimento reale. Non vengono ri-dichiarati qui senza riesecuzione.

## Benchmark-live (sandbox, questa run)
- `node tests/benchmark-live.mjs` → NOT RUN, exit 2, `fetch failed`. Non è PASS né FAIL. La sandbox non ha rete leggibile.
- `node tests/emsc-live.mjs` → NOT RUN, exit 2, stesso motivo.
- Da eseguire su Windows (vedi WINDOWS-FINAL.md). Non si dichiara drift né stabilità live da questa run.

## Regressioni offline (reali, eseguite qui, tutte PASS)
- domain.test: 9/9 PASS
- match.test: 12/12 PASS
- benchmark.test: 9/9 PASS
- verdict.test: 8/8 PASS
- race-isolation.test: 5/5 PASS
- emsc.test: 10/10 PASS
- ingv.test: 6/6 PASS
- final-stress-r1: 16/16 PASS (4 FROZEN-REAL, 8 SYNTHETIC, 4 STATIC)
- benchmark.mjs: 12/12 invarianti PASS, BENCHMARK-JSON precision=1 recall=1 f1=1 su n=9 direct, fp=0 fn=0
Totale offline: 75 test Node + 12 invarianti, 0 fail.

## Stress edge cases (SYNTHETIC, mai presentati come reali)
- Orari/coordinate mancanti → skipped, mai paired. PASS.
- Mag/depth mancanti → cap a possible, mai likely-same. PASS.
- Duplicati USGS stesso originalId → tenuto il più recente. PASS.
- INGV corrotto/duplicato/non-terremoto → invalid/duplicates/skipped contati, id 10 rimosso, id 11 tenuto. PASS.
- EMSC envelope errato → throw, nessun stato inventato; abort → timeout. PASS.
- Feed obsoleto (windowEnd precedente al salvato) → regola di rigetto presente in app.mjs. PASS statico + logica speculare testata.
- Sequenza ravvicinata Ridgecrest (5 eventi in 120s/150km) → 4 candidati dal mainshock, 0 likely-match senza EventID, tutti ambiguous. PASS.
- Conferma indipendente mai da sola coppia. PASS.

## Offline / stabilità / accessibilità / mobile (STATIC + limiti)
- Offline shell: sw.js versionato `earthguard-shell-v4`, SHELL completa, fallback navigate → index.html. STATIC PASS. Test browser reale offline: NOT RUN (richiede Edge manuale).
- Stabilità: `storeFor(target)`, `seq!==mySeq`, `Feed is older than saved data`, `lastError`, `AbortSignal.timeout` presenti. Race-isolation 5/5 PASS. Rapid switch INGV/USGS/EMSC isolato.
- Accessibilità baseline statica: `lang=it`, skip link, `role=status`, label, `:focus-visible`, target 44px. STATIC PASS. Screen-reader manuale e audit WCAG 2.2 AA completo: NOT RUN.
- Mobile baseline statica: viewport, `@media(min-width:750px)`, `touch-action`, container `max-width:1360px` (non fixed). STATIC PASS. Real-device (Android/iOS, touch, install): NOT RUN.

## Problemi aperti e priorità
1. P0 — benchmark-live da rieseguire su Windows (unico live mancante qui). Senza di esso, nessuna dichiarazione di drift.
2. P1 — screen-reader manuale (NVDA/VoiceOver) + tastiera sola. STATIC non basta per WCAG 2.2 AA.
3. P1 — real-device mobile + offline reale (aereo + reload) con Edge/Chrome.
4. P2 — campione benchmark n=9: finestre 120s/150km non validate in generale. Non allargare/restringere senza nuovo ground truth.
5. P2 — EMSC non collegato alla UI (scelta architetturale, richiede autorizzazione + CSP). Non presentarlo come catalogo UI.

## Garanzie rispettate
- Produzione FIX-r2 intatta (diff identico). Nessun deploy/pubblicazione. Nessun servizio a pagamento. Licenze in LICENSE/THIRD_PARTY.md. Nessun dato inventato: sintetici marcati SYNTHETIC, frozen-real attribuito con link per record.
