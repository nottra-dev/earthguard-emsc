Licenza: MIT (vedi LICENSE) — il codice e' libero di essere usato, modificato e ridistribuito con attribuzione.

# EARTHGUARD

Registro sismico statico per consultare gli epicentri pubblicati da USGS, INGV e EMSC. Le fonti restano separate: nessuna fusione automatica, nessun verdetto di identità, nessun dato inventato. Non è un servizio di allerta e non sostituisce autorità, bollettini o allerte ufficiali.

Release 1.1.0 (2026-12-08). Interfaccia in italiano, inglese e arabo con RTL. Funziona senza account, senza backend e senza chiavi API.

![Home a 1440 px](docs/screenshots/home-1440.png)

![Home a 360 px](docs/screenshots/home-360.png)

## Cosa fa e per chi

EARTHGUARD è pensato per chi vuole leggere un evento sismico sapendo da dove arriva il dato, quanto è vecchio e cosa la fonte non dichiara. È utile a cittadini, studenti, giornalisti e sviluppatori che confrontano cataloghi pubblici. Non è destinato a emergenze, soccorso, valutazione di rischio o decisioni di sicurezza.

Funzioni operative:

- **Tre cataloghi separati.** USGS globale, INGV per l'area italiana, EMSC per Europa e Mediterraneo. Ogni catalogo ha selettore, snapshot, stato, throttling, backoff, errore e link ufficiale propri.
- **Ricerca nel registro.** Testo su luogo, identificativo, autore, tipo di magnitudo e catalogo. La ricerca è locale e non invia query a un server.
- **Filtro per area disegnata.** Si attiva con "Disegna area" e si traccia un rettangolo sulla mappa. È un filtro geografico, non un confine amministrativo e non l'area degli effetti.
- **Confronto affiancato.** Due eventi della vista corrente, valori pubblicati e differenze di tempo e distanza. Nessuna fusione, nessuna conferma.
- **Cronologia di un luogo salvato.** Eventi nel raggio del luogo e nel periodo scelto, con grafico SVG magnitudo/tempo costruito dai dati già scaricati. Gli eventi senza magnitudo restano nella tabella e non entrano nel grafico.
- **Export JSON e CSV.** Il JSON conserva provenienza, finestra e unità. Il CSV segue RFC 4180, usa date ISO UTC e non converte le magnitudo.
- **Deep link.** `#/event/<CATALOGO>/<id>` apre un evento dopo aver caricato il catalogo; il formato viene validato e un identificativo sconosciuto produce un messaggio esplicito.
- **Incertezza e revisioni.** Ora di origine distinta dall'ora di ricezione, età della copia, stato di revisione dichiarato, limiti della fonte e timeline delle copie locali.
- **Mappa leggibile.** Bande per magnitudo o profondità, gruppi, pan e zoom, tastiera, rettangolo di selezione e distanza da un luogo salvato.
- **Watchlist locale.** Luoghi, raggio e soglia in `localStorage`; notifiche opt-in, silenziose, al massimo tre eventi per lotto.
- **PWA onesta.** Shell versionata, copia salvata sempre etichettata con età e finestra, cache danneggiata recuperata, aggiornamento con ricarica esplicita.

## Installazione passo-passo

Prerequisiti: Node 24 (testato con 24.22.1), npm e un browser moderno. Non servono database, account o variabili d'ambiente.

```sh
# 1. Dalla cartella del progetto
node --version        # deve essere >=24 <25

# 2. Dipendenze riproducibili (axe-core e Lighthouse sono solo devDependency)
npm ci

# 3. Server statico locale
npm run serve
```

Il server ascolta su `http://127.0.0.1:8787/` e serve `public/`. Se la porta è occupata:

```sh
PORT=8791 npm run serve
# http://127.0.0.1:8791/
```

La prima visita richiede accesso alla rete per scaricare il catalogo selezionato. Il progetto non contiene eventi precompilati. Con il service worker attivo una visita offline mostra una copia locale etichettata. Service worker e geolocalizzazione richiedono HTTPS oppure `localhost`/`127.0.0.1`.

Per fermare il server usare `Ctrl+C`. Non serve una build per lo sviluppo: `public/` è già il sito.

## Struttura delle cartelle

```text
public/                 sito statico servito e pubblicato
  index.html            shell dell'app, CSP, sezioni e controlli
  methodology.html      pagina pubblica di metodologia e limiti
  app.mjs               stato UI, rendering, eventi, service worker
  domain.mjs            feed USGS, normalizzazione, filtri, distanza, cluster
  ingv.mjs / emsc.mjs   adattatori dei due cataloghi
  search.mjs            ricerca testuale locale
  area.mjs              rettangolo geografico e conversione mappa/WGS84
  compare.mjs           righe del confronto tra due eventi
  history.mjs           serie di un luogo e geometria del grafico
  export.mjs            permalink, JSON e CSV
  uncertainty.mjs       campi dichiarati, età e limiti della fonte
  revisions.mjs         timeline delle copie locali
  places.mjs            watchlist e distanza epicentrale
  advisory.mjs          confronto advisory tra cataloghi
  mapbands.mjs          bande di colore
  i18n.mjs              dizionari it/en/ar
  format.mjs            numeri, date, unità e fusi orari
  world.mjs             contorni Natural Earth semplificati
  style.css             token, layout e componenti
  sw.js                 cache della shell e recupero
  manifest.webmanifest  installazione PWA
tests/                  unit test, browser test e gate di release
tools/                  server, build, lint, CSP, link, contrasto, axe
docs/                   architettura, metodologia, release notes, screenshot
skills/                 standard di progetto
```

`dist/` è generato da `npm run build` e non va modificato a mano. `node_modules/` e `logs/` non fanno parte del sito.

## Script

| Comando | Cosa fa |
| --- | --- |
| `npm run serve` | Server statico su `127.0.0.1:8787` (override con `PORT`). |
| `npm start` | Alias di `serve`. |
| `npm test` | Unit test, benchmark e controlli di release offline. |
| `npm run test:browser` | Suite browser con fixture sintetiche (alias di `verify`). |
| `npm run verify` | Gate browser completo: app, USGS, INGV, race e app-e2e. |
| `npm run e2e` | Solo la suite end-to-end dell'interfaccia. |
| `npm run bench` | Benchmark del matching tra cataloghi. |
| `npm run coverage` | Copertura dei unit test con il reporter di Node. |
| `npm run lint` | Controllo sintattico di moduli e JSON. |
| `npm run check:csp` | Verifica CSP e origini dei cataloghi. |
| `npm run check:links` | Link, ancore, import, asset e shell del service worker. |
| `npm run audit:contrast` | Rapporti di contrasto WCAG dei token, tema chiaro e scuro. |
| `npm run audit:a11y` | axe-core su home e metodologia in Chromium locale. |
| `npm run build` | Copia in `dist/` e genera `manifest.json` deterministico. |
| `npm run ci` | Lint, CSP, link e test offline. |

I test browser usano il protocollo DevTools con fixture sintetiche e solo loopback. Su Windows, se Chrome non è nel percorso:

```sh
CHROMIUM="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" npm run verify
```

## Test e copertura

`npm test` esegue i unit test, il benchmark e i controlli di release senza contattare le API pubbliche. I browser test aggiungono:

- rendering USGS, filtri, distanza locale, stato offline e cache;
- catalogo INGV, race condition e risposte non valide;
- EMSC, pannello incertezza, revisioni, advisory, watchlist e permalink;
- ricerca, area disegnata, confronto, cronologia, CSV e deep link in `tests/app-e2e.mjs`.

Copertura misurata con `npm run coverage`: 93.39% righe, 85.80% branch, 92.45% funzioni. La copertura non dimostra l'assenza di errori e non sostituisce un test con lettori di schermo reali.

Controlli live espliciti, fuori dal gate:

```sh
node tests/usgs-e2e.mjs --live-only
node tests/ingv-e2e.mjs --live-only
node tests/emsc-live.mjs
```

Ogni comando stampa `PASS`, `NOT RUN` o `FAIL`. `NOT RUN` significa che la macchina non ha ottenuto una risposta HTTP 200 leggibile: non è un pass e non prova un guasto della fonte.

## Verifica misurata

Misure eseguite il 2026-12-08 su Windows con Node 24.22.1 ed Edge headless.

| Controllo | Esito |
| --- | --- |
| `npm ci` | 0 vulnerabilità, lockfile riproducibile. |
| `npm test` | 143 unit test passati, 16 controlli final-stress, 12 invarianti benchmark. |
| `npm run verify` | Suite browser USGS, INGV, race e app-e2e passate. |
| `npm run coverage` | 93.39% righe, 85.80% branch, 92.45% funzioni. |
| `npm run lint` | 64 file, 0 errori. |
| `npm run check:csp` | 2 pagine, 3 origini catalogo. |
| `npm run check:links` | 78 riferimenti locali, 0 rotti. |
| `npm run audit:contrast` | Tutti i rapporti passano; testo minimo 5.54:1, bordi UI minimi 3.04:1. |
| `npm run audit:a11y` | 0 violazioni WCAG A/AA su home e metodologia. |
| Lighthouse mobile | Home 100/100/100/100; metodologia 100/100/100/100. |
| Metriche home | LCP 0.8 s, CLS 0, TBT 80 ms. |
| Metriche metodologia | LCP 1.7 s, CLS 0, TBT 0 ms. |
| Budget | 53.7 KiB JavaScript gzip, 3.4 KiB CSS gzip. |
| Build | 31 file; due esecuzioni con SHA-256 identico `9ae5dced48d07aee3761b60d42925d5d771547e694209fa1b74c97996fc81dd5`. |
| Screenshot | `docs/screenshots/home-360.png`, `docs/screenshots/home-1440.png`. |
| Live USGS e INGV | PASS con HTTP 200. |
| Live EMSC | NOT RUN: HTTP 500 dalla fonte, non un pass. |

## Service worker e cache

`public/sw.js` contiene `CACHE` e `SHELL`. Per aggiornare la shell:

1. aggiungere o rimuovere i file in `SHELL`;
2. incrementare il suffisso di `CACHE` (per esempio da `8` a `9`);
3. eseguire `npm run build`;
4. pubblicare `dist/` e ricaricare una volta.

La cache è `earthguard-shell-v<versione>`, con prefisso legato al percorso. Il nuovo worker si installa accanto al precedente e la pagina mostra "Nuova versione disponibile" con un pulsante di ricarica. `SKIP_WAITING` viene inviato solo dopo quel clic: nessun aggiornamento forza il reload durante la consultazione. Se una cache è danneggiata, il worker la elimina e ricostruisce la shell alla visita successiva.

## Watchlist, permessi e notifiche

I luoghi salvati stanno in `localStorage` con chiave `earthguard.1.places`. Contengono nome, coordinate, raggio e soglia di magnitudo. Non vengono inviati a un server e non sono sincronizzati tra dispositivi.

"Nuovi dall'ultima visita" avanza solo fino all'evento più recente già ricevuto, non all'ora corrente: un evento arrivato in ritardo non viene nascosto. Le notifiche sono opt-in, richiedono il permesso del browser e riguardano solo eventi sopra soglia nei luoghi salvati. Sono raggruppate, silenziose e non usano un tono di allerta. Se il permesso è negato, l'app resta utilizzabile e non simula notifiche.

## Deploy statico

```sh
npm ci
npm test
npm run build
```

Pubblicare il contenuto di `dist/` alla radice del sito. Non serve un runtime Node. Requisiti dell'host:

- HTTPS per service worker, installazione PWA e geolocalizzazione;
- `index.html` come documento iniziale; l'app usa hash routing, quindi non servono rewrite lato server;
- MIME `text/javascript` per `.mjs` e `.js`, `text/css` per `.css`, `application/manifest+json` per `.webmanifest`;
- nessuna variabile d'ambiente, nessun segreto, nessun database.

Gli header di sicurezza possono ripetere la CSP già presente nel meta tag. Il build genera `manifest.json` con percorso, byte e SHA-256 di ogni file. Due build degli stessi sorgenti producono lo stesso manifest.

## Aggiungere un catalogo

1. Creare `public/<catalogo>.mjs` con una funzione di fetch limitata alla finestra dichiarata dalla fonte.
2. Normalizzare i record nei campi usati dall'app: `id`, `source`, `originalId`, `name`, `mag`, `magType`, `depth`, `lat`, `lon`, `time`, `updated`, `acquired`, `status`, `url`.
3. Aggiungere il catalogo a `CATALOGUES` in `app.mjs`, al selettore in `index.html`, a `cacheKeyFor`, ai testi `i18n.mjs` in tutte e tre le lingue e ai test.
4. Aggiungere l'origine a `connect-src` nella CSP di `index.html` e a `EXPECTED` in `tools/check-csp.mjs`.
5. Aggiungere il modulo a `SHELL` in `sw.js` e incrementare `CACHE`.
6. Estendere l'allowlist di `export.mjs` per permalink ed export, senza accettare identificativi arbitrari.
7. Aggiungere fixture e un test browser dedicato. Aggiornare `CREDITS.md` con fonte, licenza, link e limiti della query.

Non fondere automaticamente i cataloghi. Un confronto resta advisory e mostra sempre i valori originali.

## Licenza

Il progetto è open source con licenza MIT. Il testo completo è in [LICENSE](LICENSE): Copyright (c) 2026 Nottra. Il codice può essere usato, modificato e ridistribuito con attribuzione. `package.json` dichiara `"license": "MIT"`.

I dati sismici non sono MIT. USGS, INGV e EMSC mantengono le proprie condizioni e richiedono attribuzione. Le fonti, le licenze, i link e i limiti delle query sono in [CREDITS.md](CREDITS.md). La cartografia di base è Natural Earth. Il footer dell'app linka la licenza del codice e le fonti.

## Limiti noti

- Nessuna previsione, probabilità, stima di scuotimento, danno o sicurezza di un luogo.
- Nessuna allerta pubblica, nessun invio email o push di emergenza, nessun backend.
- Le finestre sono quelle dichiarate dalle fonti. Un elenco vuoto non significa assenza di attività.
- INGV ed EMSC non dichiarano lo stato di revisione nel formato usato; il campo resta "non dichiarato".
- Le soglie del confronto advisory (120 s, 150 km, differenza di magnitudo 1.0) sono provvisorie e non validate scientificamente.
- La cronologia di un luogo dipende dai dati già scaricati e dal periodo scelto, non da uno storico completo.
- `localStorage` può essere cancellato dal browser; le notifiche possono essere negate o posticipate.
- I controlli live possono restituire `NOT RUN` se la rete o la fonte non rispondono.
- Non è stata eseguita una certificazione WCAG esterna né una prova con lettori di schermo reali. I controlli automatici sono descritti in [docs/architecture.md](docs/architecture.md).

## Documentazione

- [Architettura e flusso dati](docs/architecture.md)
- [Metodologia allineata alla pagina pubblica](docs/methodology.md)
- [Release 1.1.0](docs/release-r1.md)
- [Crediti e licenze dei dati](CREDITS.md)
- [Pagina pubblica di metodologia](public/methodology.html)
