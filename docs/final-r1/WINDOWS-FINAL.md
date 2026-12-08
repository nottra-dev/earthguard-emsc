# Windows — comandi finali (CMD, FIX-r2 o FINAL-STRESS-r1 scompattato)

## Benchmark-live (5 richieste mirate, nessun bulk)
```cmd
cd /d C:\Users\anelk\Downloads\EARTHGUARD-FINAL-STRESS-r1\earthguard
node tests\benchmark-live.mjs
```
Atteso se riesce: 3 righe `LIVE eventid ...`, 2 righe `LIVE emsc-revision` / `LIVE usgs-revision` con `unchanged` o `OBSERVED-REVISION`, poi `PASS BENCHMARK-LIVE`. `NOT RUN` exit 2 = nessuna risposta leggibile, non è pass.

## Riesecuzione live già verificata (conferma dopo final)
```cmd
cd /d C:\Users\anelk\Downloads\EARTHGUARD-FINAL-STRESS-r1\earthguard
node tests\usgs-e2e.mjs --live-only
set "CHROMIUM=C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
node tests\ingv-e2e.mjs --live-only
node tests\emsc-live.mjs
```

## Offline + stress (zero rete)
```cmd
cd /d C:\Users\anelk\Downloads\EARTHGUARD-FINAL-STRESS-r1\earthguard
node --test tests\domain.test.mjs tests\match.test.mjs tests\benchmark.test.mjs tests\verdict.test.mjs tests\race-isolation.test.mjs tests\emsc.test.mjs tests\ingv.test.mjs tests\final-stress-r1.mjs
node tests\benchmark.mjs
```

## Offline reale manuale
```cmd
python -m http.server 8099 --bind 127.0.0.1 --directory public
```
Apri `http://127.0.0.1:8099`, seleziona USGS, ricarica, poi DevTools → Application → Service Workers → Offline → ricarica. Atteso: shell leggibile + stato cached/stale, mai dati presentati come freschi.
