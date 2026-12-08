# EARTHGUARD FIX-r2 — Rapporto tecnico

Data: 2026-12-07
Base: EARTHGUARD-FIX-r1 (produzione invariata, race fix r1 conservato)
Scopo: correggere harness LIVE-02 INGV (transport undefined) senza toccare la logica di produzione.

## 1. Origine INGV: prova reale fornita dall'utente
- Node diretto: HTTP 200, content-type text/plain;charset=UTF-8, bytes 5291, record reali 48295522 (Santa Sofia ML 2.7, 2026-12-07T16:54:11) e 48295442.
- curl con Origin http://127.0.0.1: HTTP 200 OK, Access-Control-Allow-Origin: *, X-Cache-Status: HIT, 5 eventi reali (48295522, 48295442, 48293692, 48290962, 48290212).
- Proxy: WinHTTP diretto, ProxyEnable 0x0, nessun ProxyServer. DNS: webservices.ingv.it -> webservices.ms.ingv.it -> 93.63.207.206.
- Conclusione tecnica: origine raggiungibile, CORS aperto (*), nessun proxy env/sistema bloccante. Il NOT RUN non era guasto INGV.

## 2. Causa del NOT RUN in Chromium
File: tests/ingv-e2e.mjs, funzione open(target,config)
Vecchio codice:
if ((await js('location.origin'))===new URL(root).origin) { preset localStorage catalog=INGV }
await Page.navigate(root)
Al primo avvio live il browser è su about:blank (origin null), quindi il preset veniva saltato. L'app partiva con default USGS (public/app.mjs: catalog=get('catalog')==='INGV'?'INGV':'USGS'), chiedeva USGS, mentre il blocco live cercava solo calls.filter(src==='INGV'). Risultato: LIVE transport undefined, app=fresh.
USGS LIVE passava solo perché USGS è il default e mascherava il difetto. Stesso anti-pattern in tests/usgs-e2e.mjs.
Se fosse rete/CORS/proxy/INGV guasto si vedrebbe http o error valorizzato, non undefined.

## 3. Correzione FIX-r2 (solo test, produzione invariata)
- tests/ingv-e2e.mjs open(): navigate -> attendi origin app + #status -> localStorage.clear + lang=en + catalog=INGV + seeds -> reload -> settle.
- tests/usgs-e2e.mjs open(): stesso pattern deterministico (navigate -> set -> reload -> settle).
- Nessuna modifica a public/app.mjs, public/ingv.mjs, public/match.mjs, adapter o UI.
- Abort cross-catalogo resta intenzionalmente non usato (come r1): una risposta background non deve essere scartata, solo isolata per store.

## 4. Verifiche eseguite in sandbox (offline, riproducibili)
- node --check ingv-e2e.mjs: OK; usgs-e2e.mjs: OK
- node --test 7 suite: 59 pass, 0 fail (domain, match, verdict, race-isolation, benchmark.test, emsc, ingv)
- node tests/benchmark.mjs: 12/12 invarianti PASS, 9/9 coppie EventID dirette, 0 FP, 0 FN sul campione incluso
- node tests/benchmark-live.mjs: NOT RUN (fetch failed in sandbox, atteso)
- Browser live non eseguibili in sandbox (nessun Chromium leggibile); LIVE-01/LIVE-02/EMSC-LIVE da rieseguire su Windows.

## 5. Rischi e limiti
- Doppia navigazione nei test sintetici: accettabile, Fetch.enable intercetta entrambe; suite offline lo provano (59/59).
- localStorage.clear() nei test cancella solo profilo temporaneo mkdtemp, non dati utente.
- Nessuna validazione scientifica generale dichiarata: benchmark n=9 coppie dirette, Ridgecrest n=5 candidati. Finestre 120s/150km non validate per uso generale.
- Nessuna pubblicazione/deployment eseguiti.
