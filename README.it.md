Licenza: MIT (vedi LICENSE) — il codice è libero di essere usato, modificato e ridistribuito con attribuzione.

# EARTHGUARD

Registro sismico per esplorare gli epicentri pubblicati da USGS, INGV ed EMSC. Le fonti restano separate: nessuna fusione automatica, nessun verdetto di identità, nessun dato inventato. Non è un servizio di allerta e non sostituisce autorità, bollettini o avvisi ufficiali.

Interfaccia in italiano, inglese e arabo (da destra a sinistra). Funziona senza account, senza backend e senza chiavi API. Si installa dal browser su iPhone, iPad, Android e Chrome, Edge e Brave da scrivania.

- Sito live: <https://earthguard-one.vercel.app>
- Repository: <https://github.com/nottra-dev/earthguard-emsc>
- README in inglese: [README.md](README.md)

![Pagina iniziale di EARTHGUARD a 1440 px, interfaccia italiana](docs/screenshots/final-1440-home-it.png)

## Screenshot

| Home mobile 390 px (IT) | Home mobile 390 px (AR, RTL) |
| --- | --- |
| ![Home 390 px italiano](docs/screenshots/final-390-home-it.png) | ![Home 390 px arabo](docs/screenshots/final-390-home-ar.png) |

| Home 1440 px (EN) | Pagina metodologia a 1440 px |
| --- | --- |
| ![Home 1440 px inglese](docs/screenshots/final-1440-home-en.png) | ![Pagina metodologia](docs/screenshots/final-1440-methodology-it.png) |

![Pagina "Cos'è EARTHGUARD" a 1440 px](docs/screenshots/final-1440-cos-e-it.png)

Tutti gli screenshot sono stati fatti il 24 dicembre 2026 dalla `dist/` costruita, con dati USGS reali.

## Cosa fa

EARTHGUARD è per chi vuole leggere un evento sismico sapendo da dove vengono i dati, quanto sono vecchi e cosa la fonte non dichiara. È utile a cittadini, studenti, giornalisti e sviluppatori che confrontano cataloghi pubblici. Non è pensato per emergenze, soccorso, valutazione del rischio o decisioni di sicurezza.

- **Tre cataloghi separati.** USGS globale, INGV per l'area italiana, EMSC per Europa e Mediterraneo. Ogni catalogo ha selettore, copia salvata, stato, limite di frequenza, attesa dopo errore, gestione errori e link ufficiale propri. Gli eventi non vengono mai uniti.
- **Registro eventi e filtri.** Ricerca testuale su luogo, identificativo, autore e tipo di magnitudo; periodo; magnitudo minima; solo eventi revisionati.
- **Mappa.** Fasce di colore per magnitudo o profondità, raggruppamenti, spostamento e zoom, uso da tastiera, distanza da un luogo salvato.
- **Filtro area disegnata.** Un rettangolo tracciato sulla mappa funziona come filtro geografico. Non è un confine amministrativo e non è un'area colpita.
- **Confronto affiancato.** Due eventi della vista corrente con i valori pubblicati e le differenze di tempo e distanza. Nessuna fusione, nessuna conferma.
- **Luoghi salvati.** Fino a tre luoghi in `localStorage`, ciascuno con gli eventi nel raggio e nel periodo, la distanza e l'arrivo P stimato. Notifiche su richiesta, silenziose, al massimo tre eventi per gruppo.
- **Dettaglio evento.** Ora di origine e ora di ricezione, età della copia, stato di revisione dichiarato, limiti della fonte, cronologia delle copie locali e link alla pagina ufficiale della fonte.
- **Arrivo P e S stimato.** Distanza epicentrale dalla posizione applicata e orari di arrivo stimati con velocità crostali costanti dichiarate (P 6 km/s, S 3.5 km/s), con la scritta "stima, non un'allerta ufficiale".
- **Pronostico ufficiale USGS delle repliche.** Mostrato solo se l'evento USGS selezionato ha un prodotto Operational Aftershock Forecasting: probabilità, finestre temporali, nome del modello e ora di aggiornamento. Per gli altri eventi: "pronostico non disponibile".
- **Scheda di sicurezza.** Istruzioni brevi "Cosa fare" in casa, all'aperto, in auto e dopo la scossa.
- **Scheda immagine.** PNG o SVG (magnitudo, luogo, ora, profondità, posizione nel mondo, fonte, identificativo) creata nel browser. Nessun servizio esterno.
- **Export JSON e CSV.** JSON conserva provenienza, finestra e unità. CSV secondo RFC 4180, date ISO UTC, nessuna conversione di magnitudo.
- **Link diretto.** `#/event/<CATALOGO>/<id>` apre un evento dopo il caricamento del catalogo. Un identificativo sconosciuto mostra un messaggio esplicito.
- **Aggiornamento automatico con orologio reale.** Il catalogo visibile si ricarica al massimo una volta ogni 60 secondi, solo con scheda visibile e online. Il pannello mostra da quanti secondi l'ultimo record è stato pubblicato.
- **PWA onesta.** Shell versionata, copia salvata sempre etichettata con età e finestra, cache danneggiata recuperata, ricarica esplicita per gli aggiornamenti.

## Fonti

- Feed GeoJSON USGS Earthquake Hazards Program: globale, ultimi 7 giorni.
- Query FDSN INGV ISIDe: area italiana 35–48°N, 5–20°E, magnitudo ≥ 2, ultimi 7 giorni, massimo 200 record.
- Query FDSN EMSC-CSEM SeismicPortal: Europa e Mediterraneo, magnitudo ≥ 4, ultimi 7 giorni, massimo 200 record.
- Prodotto USGS Operational Aftershock Forecasting, solo se esiste per l'evento selezionato.
- Mappa di base: Natural Earth. Licenze e attribuzione: [CREDITS.md](CREDITS.md).

L'app non può prevedere terremoti, stimare scuotimento o danni, emettere allerte, mostrare eventi fuori dalle finestre dichiarate o confermare che due osservazioni siano lo stesso evento.

## Avvio rapido: un comando

Requisiti: Node 24 (provato con 24.22.1) e un browser basato su Chromium (Chrome, Edge o Chromium). Niente Docker, niente database, niente account e niente variabili d'ambiente.

```sh
npm run setup
```

`npm run setup` esegue cinque passi e si ferma al primo errore:

1. `npm ci` — installa le dipendenze esatte del lockfile.
2. `npm run build` — costruisce `dist/` con un `manifest.json` deterministico.
3. `npm run ci` — lint, CSP, link locali, test unitari e benchmark.
4. `npm run verify` — suite browser (USGS, INGV, funzioni, visibilità, race, app, layout, installazione, accessibilità).
5. `npm run audit:a11y` — axe-core su home, metodologia e fonti.

Alla fine stampa `PASS` o `FAIL` per ogni passo e una riga di esito, per esempio:

```text
Setup PASSED: dependencies installed, build, ci, verify and axe passed in 412.5 s.
```

Se il browser non viene trovato, lo script si ferma prima del passo 1 e chiede di impostare `CHROMIUM`:

```sh
CHROMIUM="/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" npm run setup
```

Poi avvia il sito:

```sh
npm run serve
# http://127.0.0.1:8787/
```

La prima visita ha bisogno della rete per scaricare un catalogo. Il progetto non contiene eventi precaricati.

## Installazione per lo sviluppo

```sh
node --version        # deve essere >=24 <25
npm ci                # dipendenze esatte (axe-core, Lighthouse e strumenti di build sono devDependencies)
npm run serve         # server statico su http://127.0.0.1:8787/, serve public/
```

Se la porta è occupata: `PORT=8791 npm run serve`. Per lo sviluppo non serve build: `public/` è già il sito. Per fermare il server: `Ctrl+C`.

Service worker e geolocalizzazione richiedono HTTPS oppure `localhost`/`127.0.0.1`.

## Uso

1. Apri <http://127.0.0.1:8787/> (o il sito pubblicato).
2. Scegli un catalogo: USGS (globale), INGV (Italia) o EMSC (Europa e Mediterraneo). Ognuno tiene i propri dati.
3. Filtra per periodo, magnitudo minima, eventi revisionati, testo o area disegnata.
4. Seleziona un evento sulla mappa o nel registro per aprire il dettaglio: orari, profondità, fonte, età della copia e stime.
5. Usa "Confronta" per due eventi affiancati, "Disegna area" per filtrare un rettangolo, "Luoghi salvati" per tenere fino a tre luoghi.
6. Cambia lingua (Italiano, English, العربية) e tema dall'intestazione. L'arabo porta la pagina da destra a sinistra.
7. Aggiorna il catalogo con "Aggiorna dati". L'app non ricarica mai più di una volta ogni 60 secondi.

## Struttura del progetto

```text
public/                 sito statico servito e pubblicato
  index.html            guscio dell'app, CSP, sezioni e controlli
  methodology.html      pagina pubblica di metodologia e limiti
  fonti.html            pagina fonti, licenze e attribuzione
  cos-e.html            pagina "Cos'è EARTHGUARD"
  app.mjs               stato UI, rendering, eventi, service worker
  domain.mjs            feed USGS, normalizzazione, filtri, distanza, gruppi
  ingv.mjs / emsc.mjs   adattatori per i due cataloghi
  search.mjs            ricerca testuale locale
  area.mjs              rettangolo geografico e conversione mappa/WGS84
  compare.mjs           righe del confronto tra due eventi
  history.mjs           serie del luogo e geometria del grafico
  export.mjs            permalink, JSON e CSV
  uncertainty.mjs       campi dichiarati, età e limiti della fonte
  revisions.mjs         cronologia delle copie locali
  places.mjs            luoghi salvati e distanza epicentrale
  advisory.mjs          confronto consultivo tra cataloghi
  mapbands.mjs          fasce di colore
  waves.mjs             arrivi P e S stimati
  refresh.mjs           politica di aggiornamento automatico ed età dei dati
  forecast.mjs          pronostico USGS delle repliche: query e parsing
  sharecard.mjs         campi della scheda immagine condivisibile
  i18n.mjs              dizionari it/en/ar
  format.mjs            numeri, date, unità e fusi orari
  world.mjs             contorni semplificati Natural Earth
  style.css             token, layout e componenti
  sw.js                 cache della shell e recupero
  manifest.webmanifest  installazione PWA
  icon-*.png / icon.svg icone PWA, inclusa la mascherina 512 px
tests/                  test unitari, test browser e controlli di rilascio
tools/                  server, setup, build, lint, CSP, link, contrasto, axe
docs/                   architettura, metodologia, note di rilascio, screenshot
reports/                rapporti misurati (in italiano)
skills/                 standard del progetto
README.md               README in inglese
LICENSE                 testo della licenza MIT
CREDITS.md / NOTICE     fonti dati, licenze e marchi
vercel.json             configurazione Vercel: build, header, rewrite
```

`dist/` è generato da `npm run build` e non va modificato a mano. `node_modules/` e `logs/` non fanno parte del sito.

## Comandi

| Comando | Cosa fa |
| --- | --- |
| `npm run setup` | Controllo pulito: installa, builda, ci, verify, axe. Stampa PASS o FAIL per ogni passo. |
| `npm run serve` | Server statico su `127.0.0.1:8787` (porta modificabile con `PORT`). |
| `npm start` | Alias di `serve`. |
| `npm test` | Test unitari, benchmark e controlli di rilascio offline. |
| `npm run verify` | Suite browser completa: USGS, INGV, funzioni, visibilità, race, app, layout, installazione, accessibilità. |
| `npm run e2e` | Solo suite end-to-end dell'interfaccia. |
| `npm run bench` | Benchmark dell'accoppiamento dei cataloghi. |
| `npm run coverage` | Copertura dei test unitari con il reporter di Node. |
| `npm run lint` | Controllo di sintassi di moduli e JSON. |
| `npm run check:csp` | Controllo di CSP e origini dei cataloghi. |
| `npm run check:links` | Link, ancore, import, asset e shell del service worker. |
| `npm run audit:contrast` | Rapporti di contrasto WCAG per token, tema chiaro e scuro. |
| `npm run audit:a11y` | axe-core su home, metodologia e fonti in Chromium locale. |
| `npm run build` | Copia in `dist/`, genera le pagine lingua e un `manifest.json` deterministico, minifica. |
| `npm run ci` | Lint, CSP, link e test offline. |

## Come lanciare i test

```sh
npm run ci            # offline: lint, CSP, link, test unitari, benchmark
npm run verify        # suite browser con fixture sintetiche, solo loopback
npm run audit:a11y    # audit WCAG A/AA con axe-core
npm run coverage      # copertura dei test unitari
```

`npm test` esegue 184 test unitari, 12 invarianti del benchmark e i controlli di rilascio senza contattare API pubbliche. I test browser usano il protocollo DevTools con fixture sintetiche e un server statico locale (`tools/serve.mjs`); non servono Python, Docker o la rete. Serve Chrome, Edge o Chromium: imposta `CHROMIUM` con il percorso se non viene trovato da solo.

Le suite browser coprono: rendering USGS, filtri, distanza locale, stato offline e cache; cataloghi INGV ed EMSC, condizioni di gara e risposte non valide; pannello incertezza, revisioni, confronto consultivo, luoghi salvati e permalink; ricerca, area disegnata, confronto, storico, CSV, link diretto, stime P/S, pronostico USGS, scheda di sicurezza, luoghi salvati; layout a 320, 360, 390, 820 e 1440 px in italiano e arabo, zoom al 200%, cambio lingua e `dir`; banner di installazione; axe.

Controlli live espliciti, fuori dal gate:

```sh
node tests/usgs-e2e.mjs --live-only
node tests/ingv-e2e.mjs --live-only
node tests/emsc-live.mjs
```

Ogni comando stampa `PASS`, `NOT RUN` o `FAIL`. `NOT RUN` significa che la macchina non ha ricevuto una risposta HTTP 200 leggibile: non è un pass e non dimostra un guasto della fonte.

## Risultati misurati

Misure del 23–24 dicembre 2026 su Windows, Node 24.22.1, npm 12.0.2, Edge headless.

| Controllo | Risultato |
| --- | --- |
| `npm run setup` su copia pulita (senza `node_modules`, `dist`, `logs`, `.git`) | PASS — installa, builda, ci, verify e axe in 186,2 s, exit 0 (24 dicembre 2026). |
| `npm run ci` | 184 test unitari passati, 0 falliti; 12 invarianti del benchmark passati; lint, CSP e link locali OK. |
| `npm run verify` | USGS 16/16, INGV 17/17, funzioni 8/8, visibilità 3/3, race 0 difetti, app-e2e 16 PASS, installazione 4/4, layout passato, accessibilità passata. |
| Layout e responsive | 320, 360, 390, 820 e 1440 px in italiano e arabo: scroll orizzontale +0 px, bersagli piccoli 0, testi tagliati 0, `dir` corretto. 320 px con zoom 200% in italiano e arabo: +0 px, tagliati 0. |
| `npm run audit:a11y` | 0 violazioni WCAG A/AA su `/`, `/methodology.html`, `/fonti.html`. |
| `npm run build` | 56 file in `dist/`, 29 asset minificati. |
| `npm run coverage` | 184 test unitari passati; 96,15% righe, 86,57% rami, 93,36% funzioni (24 dicembre 2026). |
| Live USGS, INGV, EMSC (23 dicembre 2026) | PASS, HTTP 200, catalogo mostrato. |
| Sito live (23 dicembre 2026) | HTTP 200 su `/`, `/en`, `/ar`, `/cos-e`, `/about`, `/methodology.html`, `/fonti.html`. |
| Screenshot | `docs/screenshots/final-*.png` (6 immagini, 24 dicembre 2026). |

### Lighthouse (24 dicembre 2026)

Lighthouse 13.7.0, Edge headless, `dist/` servita su `127.0.0.1:8819`. Mobile usa l'emulazione mobile predefinita; desktop usa `--preset=desktop`. Accessibilità, Best Practices e SEO sono 100 in ogni run e su ogni pagina. I JSON sono in `logs/lh-quiet-*.json` e `logs/lh-final-*.json`; la tabella completa è in [reports/earthguard-finale.md](reports/earthguard-finale.md).

| Pagina | Modo | Run | Prestazioni | FCP | LCP | TBT | CLS |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `/` (IT) | mobile | 3: 95, 100, 100 | mediana 100 | 0,9–1,0 s | 0,9–1,0 s | 0–270 ms | 0,031 |
| `/` (IT) | desktop | 1 | 100 | 0,2 s | 0,2 s | 0 ms | 0,024 |
| `/en` | mobile | 3: 86, 100, 100 | mediana 100 | 0,9–1,2 s | 0,9–1,2 s | 0–550 ms | 0 |
| `/en` | desktop | 1 | 100 | 0,3 s | 0,3 s | 0 ms | 0,005 |
| `/ar` | mobile | 4: 97, 100, 100, 100 | mediana 100 | 0,9–1,1 s | 0,9–1,1 s | 10–190 ms | 0 |
| `/ar` | desktop | 1 | 100 | 0,3 s | 0,3 s | 10 ms | 0,005 |
| `/cos-e.html` | mobile | 1 | 100 | 0,9 s | 0,9 s | 0 ms | 0 |
| `/cos-e.html` | desktop | 1 | 100 | 0,3 s | 0,3 s | 0 ms | 0 |
| `/methodology.html` | mobile | 1 | 100 | 0,9 s | 1,7 s | 0 ms | 0,026 |
| `/methodology.html` | desktop | 1 | 100 | 0,2 s | 0,2 s | 0 ms | 0,024 |
| `/fonti.html` | mobile | 1 | 100 | 0,9 s | 1,7 s | 0 ms | 0 |
| `/fonti.html` | desktop | 1 | 100 | 0,2 s | 0,4 s | 0 ms | 0 |

Le prestazioni mobile dipendono dal Total Blocking Time: il feed reale viene scaricato e letto sul thread principale, quindi un download lento abbassa il punteggio. I run con TBT sotto circa 200 ms prendono 100; i due run mobile bassi qui sopra (TBT 270 e 550 ms) vengono da download lenti del feed. Il punteggio di `/ar` mobile è stato accettato tra 98 e 100 (mediana 99 su 5 run del 23 dicembre) senza refactor RTL; i run puliti del 24 dicembre hanno dato 97, 100, 100 e 100.

## Errori comuni

| Errore | Causa | Soluzione |
| --- | --- | --- |
| `Node 24 is required (found ...)` | Versione di Node sbagliata. | Installa Node 24 (il progetto supporta `>=24 <25`). |
| `No Chrome, Edge or Chromium found` | Il browser non è in un percorso standard. | Imposta `CHROMIUM` con l'eseguibile del browser e rilancia. |
| `EADDRINUSE` sulla porta 8787 | Porta già occupata. | Usa `PORT=8791 npm run serve`. |
| Mappa vuota, stato "Fonte non disponibile" | Nessuna rete, oppure la fonte non ha risposto HTTP 200. | Controlla la rete, aspetta, premi "Aggiorna dati". L'app mostra l'errore e tiene la copia salvata se esiste. |
| `NOT RUN` in un controllo live | La macchina non ha ricevuto una risposta HTTP 200 leggibile. | Non è un pass e non dimostra un guasto della fonte. Riprova più tardi. |
| Aggiornamento INGV rallentato o HTTP 429 | INGV limita le richieste per IP; l'app aspetta almeno 60 secondi e tiene la copia salvata. | Aspetta; non premere "Aggiorna dati" più volte. |
| Service worker o geolocalizzazione non funzionano | Aperto da `file://` o da HTTP semplice su un host diverso da localhost. | Servi da `http://127.0.0.1:8787/` o in HTTPS. |
| Pagina vecchia dopo un aggiornamento | Il nuovo service worker è in attesa. | Ricarica la pagina una volta. L'app mostra "Una nuova versione è disponibile" con un pulsante di ricarica; non ricarica mai da sola. |
| `git push` rifiutato con `GH007` | L'email del commit è un'email privata GitHub. | Usa un'email noreply oppure aggiungi l'email all'account GitHub. |
| Vercel CLI `Error: fetch failed` durante l'upload | Errore di rete temporaneo. | Rilancia il comando di deploy. |

## Pubblicazione statica (Vercel o qualsiasi host)

```sh
npm ci
npm test
npm run build
```

Pubblica il contenuto di `dist/` alla radice del sito. Non serve un runtime Node. Requisiti dell'host:

- HTTPS per service worker, installazione PWA e geolocalizzazione;
- `index.html` come documento iniziale; l'app usa il routing con hash;
- MIME `text/javascript` per `.mjs` e `.js`, `text/css` per `.css`, `application/manifest+json` per `.webmanifest`;
- nessuna variabile d'ambiente, nessun segreto, nessun database.

Il repository è pronto per Vercel: `vercel.json` imposta il comando di build, la cartella `dist`, gli header di cache, l'header CSP e i rewrite `/it`, `/en`, `/ar`, `/about`, `/cos-e`. Deploy con la CLI di Vercel:

```sh
npx vercel deploy --prod --yes
```

La build genera `manifest.json` con percorso, byte e SHA-256 di ogni file. Due build degli stessi sorgenti producono lo stesso manifest.

## Service worker e cache

`public/sw.js` contiene `CACHE` e `SHELL`. Per aggiornare la shell:

1. aggiungi o togli file in `SHELL`;
2. incrementa il suffisso di `CACHE`;
3. lancia `npm run build`;
4. pubblica `dist/` e ricarica una volta.

La cache è `earthguard-shell-v<versione>`. `SKIP_WAITING` parte solo dopo il clic sul pulsante di ricarica. Se una cache è danneggiata, il worker la cancella e ricostruisce la shell alla visita successiva.

## Come contribuire

Leggi prima [CONTRIBUTING.md](CONTRIBUTING.md). In breve:

1. Lancia `npm run setup` (oppure `npm ci` e `node --test tests/*.test.mjs`).
2. Aggiungi un modulo in `public/` e il suo test offline in `tests/`. Tieni i cataloghi separati e non inventare mai un valore.
3. Metti ogni nuova stringa visibile in `public/i18n.mjs` per italiano, inglese e arabo.
4. Prima di una pull request lancia `npm run ci`, `npm run verify` e `npm run build`.
5. Di' cosa hai misurato e cosa non hai potuto verificare.

Problemi di sicurezza: [SECURITY.md](SECURITY.md). Comportamento: [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## Licenza

EARTHGUARD è open source con licenza MIT. Testo completo: [LICENSE](LICENSE). Copyright (c) 2026 Nottra. Il codice può essere usato, modificato e ridistribuito con attribuzione. `package.json` dichiara `"license": "MIT"`.

I dati sismici non sono MIT. USGS, INGV ed EMSC tengono le proprie condizioni e richiedono attribuzione. Fonti, licenze, link e limiti delle query sono in [CREDITS.md](CREDITS.md), con l'avviso completo in [NOTICE](NOTICE); l'app mostra lo stesso contenuto nella pagina fonti. La cartografia di base è Natural Earth.

## Limiti noti

- Nessuna previsione, stima di scuotimento, danno o sicurezza per un luogo.
- Nessuna allerta pubblica, nessuna email o push di emergenza, nessun backend.
- Le finestre sono quelle dichiarate dalle fonti. Una lista vuota non significa nessuna attività.
- INGV ed EMSC non dichiarano lo stato di revisione nel formato usato; il campo resta "non dichiarato".
- Le soglie del confronto consultivo (120 s, 150 km, differenza di magnitudo 1.0) sono provvisorie e non validate scientificamente.
- `localStorage` può essere cancellato dal browser; le notifiche possono essere negate o ritardate.
- Nessuna certificazione WCAG esterna e nessun test con lettori di schermo reali. I controlli automatici sono descritti in [docs/architecture.md](docs/architecture.md) e [reports/earthguard-finale.md](reports/earthguard-finale.md).

## Documentazione

- [Architettura e flusso dei dati](docs/architecture.md)
- [Metodologia allineata alla pagina pubblica](docs/methodology.md)
- [Rapporto finale misurato (italiano)](reports/earthguard-finale.md)
- [Crediti e licenze dei dati](CREDITS.md)
- [Avviso: fonti, licenze, marchi](NOTICE)
- [Pagina pubblica di metodologia](public/methodology.html)
- [Pagina pubblica delle fonti](public/fonti.html)
