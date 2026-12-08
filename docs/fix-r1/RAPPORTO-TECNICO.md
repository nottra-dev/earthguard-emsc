# EARTHGUARD FIX-r1 — Rapporto tecnico

Base: `EARTHGUARD-BENCHMARK-r1` (integro, non sovrascritto). Nuovo ZIP separato. Nessuna pubblicazione, nessun deployment.

## 1. Race condition — causa precisa

File: `public/app.mjs`, funzione `load()`.

- `const s = S()` catturava lo store del catalogo attivo, ma dopo `await` il codice rileggeva il globale mutabile `catalog` e `S()`.
- Percorso successo: `put(catalog===...)` scriveva la risposta USGS nella chiave persistente INGV (`snapshot.ingv`) quando l'utente cambiava catalogo durante il fetch. Lo snapshot in memoria andava nello store corretto, la cache persistente no: contaminazione della cache.
- Percorso errore: `catch` usava `S()` (nuovo catalogo), quindi un 503 USGS marcava `error` il catalogo INGV ancora in `loading` e non registrava l'errore su USGS.
- `finally` usava `S()` (nuovo catalogo): azzerava `busy` dello store sbagliato. Lo store originale restava `busy=true` (blocco futuri refresh), il nuovo perdeva il flag mentre la sua richiesta era ancora in corso.
- `scoped=null` globale cancellava la selezione anche per aggiornamenti in background.

Riprodotto due volte in Chromium headless prima della correzione (difetti: wrong persistent cache ownership, USGS failure changed pending INGV visible status, USGS failure not reflected in its own status).

## 2. Soluzione architetturale

Nuova funzione `loadCatalog(target=catalog)` in `public/app.mjs`:

- Ogni store ha `seq`, `lastError` propri; `snapshot`, `state`, `busy`, `nextRequest`, `failures` restano indipendenti per catalogo. Nulla è fuso tra fonti.
- La richiesta cattura `target` e `mySeq=++store.seq` prima di `await`. Dopo `await` tutto usa `store`/`target`, mai `catalog`/`S()` per l'ownership.
- Scrittura persistente con `cacheKeyFor(target)`: USGS→`snapshot`, INGV→`snapshot.ingv`. Una risposta tardiva aggiorna solo il proprio store e la propria chiave.
- Se `store.seq!==mySeq` la risposta è superata per lo stesso catalogo e viene ignorata (`stale`), senza toccare snapshot, errori o `busy` altrui.
- `scoped=null` e `render()` solo se `target===catalog` (catalogo visibile). Un completamento in background non tocca le righe visibili.
- Errori reali preservati in `store.lastError`, con `state='error'` solo sul catalogo che ha fallito. Nessun errore nascosto. Finestra più vecchia rifiutata (`Feed is older than saved data`), come prima.
- AbortController: valutato e **non usato per abort cross-catalogo** (avrebbe scartato un refresh valido in background). I timeout di rete restano via `AbortSignal.timeout(12000)` negli adapter. L'anti-stale è via `seq`, più sicuro del cancel per questo caso.
- EMSC: adapter invariato e **non cablato nella UI** (richiede autorizzazione separata + CSP per seismicportal.eu). La logica `storeFor()` supporta già chiavi future senza reintrodurre il bug.

## 3. Test di regressione

Eseguiti in sandbox il 2026-12-07 (log in `logs/fix-r1/`):

- Unità precedenti: 46/46 superati (`domain`, `match`, `benchmark`, `emsc`, `ingv`).
- Benchmark offline `tests/benchmark.mjs`: 12/12 invarianti superati, inclusi BM-09 (sensibilità finestra larga bloccata) e BM-10 (probe incompleti).
- USGS e2e: 15/15. INGV e2e: 16/16. Browser UI/offline: 7/7.
- Race browser reale (`tests/race-browser.mjs`, Chromium): `defects: []`, exit 0. Prima: 3 difetti. Copre entrambi gli scenari richiesti (successo tardivo, 503) + ritorno al catalogo originale.
- Nuovi `tests/verdict.test.mjs` + `tests/race-isolation.test.mjs`: 13/13. Coprono: USGS→INGV con deferred, 503 isolato, concorrenti USGS+INGV+EMSC a livello logico, timeout senza blocco, rapid retry dedupato mentre `busy`, finestra più vecchia rifiutata.
- Live (`emsc-live`, `benchmark-live`): `NOT RUN` in sandbox (`fetch failed`, exit 2). Non sono pass né fail. Da rieseguire su Windows con rete.

## 4. Rischi della modifica

- Basso: `load()` ora delega a `loadCatalog(catalog)`; chiamanti invariati (`catalog change`, `refresh`, `setInterval`).
- `storeFor()` crea store lazy per chiavi future: se un giorno si aggiunge EMSC alla UI serviranno selettore, CSP, attribuzione e test dedicati, non solo lo store.
- `seq` cresce di 1 per avvio: nessun overflow pratico; `busy` si azzera solo se `seq` è ancora corrente.
- Nessun cambio a finestre, soglie, adapter, licenze, service worker, grafica.

## 5. Criteri per dichiarare il problema risolto

1. `tests/race-browser.mjs` su build finale: `defects: []`, exit 0, due scenari + ritorno.
2. `race-isolation`: cache USGS/INGV con ID corretti dopo completamento incrociato; errore 503 solo sullo store che ha fallito; `busy=false` su entrambi alla fine.
3. Suite precedenti invariate: 46 unità, 12 benchmark, 15 USGS, 16 INGV, 7 browser.
4. Live USGS/INGV/EMSC rieseguiti su Windows con rete (istruzioni in `docs/fix-r1/WINDOWS.md`); esiti registrati come PASS/NOT RUN/FAIL senza dichiarare pass non eseguiti.
5. Nessuna regressione su `BM-09`/`BM-10` (finestre e probe bloccati).

Tutti i criteri 1-3 e 5 sono soddisfatti in questa consegna. Il criterio 4 resta aperto (ambiente sandbox senza rete leggibile).
