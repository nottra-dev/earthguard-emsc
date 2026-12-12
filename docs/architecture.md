# Architettura

EARTHGUARD è un sito statico composto da moduli ES nativi. Non c'è un server applicativo, un database o una fase di build obbligatoria: `public/` è il sito, `dist/` è una copia pubblicabile con manifest deterministico.

## Flusso dei dati

```text
USGS GeoJSON ─┐
INGV ISIDe ───┼─> adattatore ─> normalizzazione ─> snapshot in memoria
EMSC FDSN ────┘                                      │
                                                     ├─> localStorage (copia per catalogo)
                                                     ├─> filtri: tempo, magnitudo, luogo, testo, area, revisione
                                                     ├─> registro + scheda
                                                     ├─> mappa SVG (cluster, bande, rettangolo)
                                                     └─> confronto, cronologia, export
```

Ogni catalogo ha uno store separato. Uno snapshot contiene gli eventi normalizzati, la finestra dichiarata dalla fonte, il momento di acquisizione, il conteggio degli scarti e lo stato della richiesta. I cataloghi non vengono fusi in nessun punto.

## Moduli

| Modulo | Responsabilità |
| --- | --- |
| `domain.mjs` | Feed USGS, normalizzazione, filtro temporale e geografico, distanza, cluster, ordine. |
| `ingv.mjs` | Query ISIDe limitata all'area italiana e parsing del formato testuale. |
| `emsc.mjs` | Query FDSN, parsing GeoJSON e filtro dei tipi di evento. |
| `app.mjs` | Stato UI, rendering, eventi DOM, mappa, watchlist, service worker. |
| `search.mjs` | Normalizzazione del testo e ricerca su campi pubblicati. |
| `area.mjs` | Rettangolo WGS84, clamp, contenimento, conversione mappa/WGS84. |
| `compare.mjs` | Valori affiancati e differenze tra due eventi. |
| `history.mjs` | Eventi nel raggio, statistiche e geometria del grafico magnitudo/tempo. |
| `export.mjs` | Permalink validati, JSON con provenienza, CSV RFC 4180. |
| `uncertainty.mjs` | Campi dichiarati, età, limiti e stato di revisione. |
| `revisions.mjs` | Timeline delle copie locali conservate. |
| `places.mjs` | Watchlist, validazione, distanza epicentrale. |
| `advisory.mjs` | Confronto tra cataloghi con soglie provvisorie. |
| `waves.mjs` | Stima del tempo di arrivo delle onde P e S con velocità costanti dichiarate (P 6 km/s, S 3,5 km/s). |
| `refresh.mjs` | Politica di aggiornamento automatico (60 s) e calcolo dell'età del dato reale. |
| `forecast.mjs` | Previsione ufficiale di repliche USGS: query `producttype=oaf` e parsing di `forecast.json`. |
| `sharecard.mjs` | Campi dichiarati della scheda immagine; nessun valore inventato. |
| `mapbands.mjs` | Bande di colore per magnitudo e profondità. |
| `format.mjs` | Numeri, date, unità, fusi orari e formatter in cache. |
| `i18n.mjs` | Dizionari it/en/ar e direzione RTL. |
| `sw.js` | Cache della shell, aggiornamento esplicito, recupero. |

Le funzioni di dominio sono pure e testabili da Node. `app.mjs` è l'unico modulo che tocca il DOM.

## Aggiornamento automatico e previsione di repliche

Il catalogo visibile viene richiesto al massimo una volta ogni 60 secondi, solo con scheda visibile e browser online; il pannello mostra da quanti secondi esiste il dato più recente della fonte. Una scheda nascosta mette in pausa il ciclo e la pagina lo dichiara.

La previsione di repliche usa due richieste reali, entrambe sull'host `earthquake.usgs.gov` già ammesso dalla CSP:

1. `GET /fdsnws/event/1/query?eventid=<id>&format=geojson&producttype=oaf` dice se esiste un prodotto ufficiale e dove sono i file (CORS `*`).
2. `GET /realtime/product/oaf/...` reindirizza alla copia PDL e risponde con `Access-Control-Allow-Origin: *`; il percorso diretto `/product/...` non ha CORS, quindi non viene usato dal browser.

Solo gli eventi del catalogo USGS possono avere il prodotto. Per INGV, EMSC e per gli eventi senza prodotto l'app scrive "previsione non disponibile" e non stima nulla. Verifica live del 2026-12-12: 5 eventi in ComCat con prodotto `oaf`, due previsioni lette con probabilità reali.

## Perché nessuna fusione automatica

Due cataloghi possono pubblicare lo stesso terremoto con identificativi, magnitudo e orari diversi. Una fusione automatica nasconderebbe quale fonte ha dichiarato cosa e introdurrebbe un'identità non verificata. EARTHGUARD mantiene le osservazioni separate e mostra un confronto advisory con le differenze. Le soglie (120 secondi, 150 km, differenza di magnitudo 1.0) sono etichette provvisorie, non una validazione scientifica. La conferma richiede bollettini o dati strumentali ufficiali.

## Stato e storage

| Chiave | Contenuto |
| --- | --- |
| `earthguard.1.snapshot` | Snapshot USGS: `{raw, time}` e stato della richiesta. |
| `earthguard.1.snapshot.ingv` | Snapshot INGV normalizzato. |
| `earthguard.1.snapshot.emsc` | Snapshot EMSC normalizzato. |
| `earthguard.1.revisions` | Copie precedenti, massimo 240 eventi, 8 passaggi, 10 giorni. |
| `earthguard.1.places` | Luoghi salvati, raggio, soglia e ultima visita. |
| `earthguard.1.notified` | Identificativi già notificati per luogo. |
| `earthguard.1.lang` | Lingua. |
| `earthguard.1.theme` | Tema. |
| `earthguard.1.units` | Unità di distanza. |
| `earthguard.1.timezone` | Fuso orario. |
| `earthguard.1.local` | Monitor locale. |
| `earthguard.1.catalog` | Catalogo attivo. |

Nessun dato personale viene inviato a un server. Le richieste ai cataloghi partono dal browser con `credentials: omit` e `referrerPolicy: no-referrer`.

## Sicurezza

- CSP nel meta tag: `default-src 'self'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`.
- `connect-src` elenca solo le tre origini dei cataloghi; `tools/check-csp.mjs` fallisce se compare un'origine non prevista.
- Nessuno script inline, nessuna CDN, nessun font esterno, nessuna tile remota.
- Identificativi e URL degli eventi sono validati prima di essere usati in un permalink o in un export.
- Il service worker non chiama `skipWaiting` da solo: l'aggiornamento richiede un'azione esplicita.

## Prestazioni

- Moduli ES separati, nessun bundle runtime e nessuna libreria UI.
- Formatter `Intl` memorizzati per lingua, fuso e cifre; senza cache venivano ricreati per ogni riga e per ogni punto della mappa.
- Service worker registrato dopo il caricamento della pagina, non necessario al primo rendering.
- Budget misurato: 53.7 KiB di JavaScript gzip per la shell iniziale e 3.8 KiB di CSS gzip (le regole `min-height` che riservano lo spazio aggiungono circa 0,4 KiB).
- Lighthouse mobile 13.7.0 su `dist/` in locale, mediana di 3 esecuzioni del 2026-12-12: home Performance 96, Accessibilità 100, Best Practices 100, SEO 100 (LCP 0.95 s, CLS 0.002, TBT 211 ms); metodologia Performance 100, Accessibilità 100, Best Practices 100, SEO 100 (LCP 1.81 s, CLS 0, TBT 30 ms).
- Stabilità visiva: il primo paint contiene già i testi italiani delle etichette e dell'introduzione, e i blocchi che ricevono testo dal catalogo (`#status`, `#source-times`, `#intro`, `#source-name`, `#list`) riservano l'altezza finale con `min-height`. L'avviso di pausa è un overlay `fixed`, quindi non spinge il contenuto. Senza queste riserve lo spostamento misurato era 0.242, con `main` che scendeva di 49 px e il pannello filtri di 24 px; ora è 0.002.
- Le immagini hanno `width`/`height` espliciti (icona 40×40) e la mappa ha `aspect-ratio: 2`; non ci sono font esterni, quindi non serve `font-display`.

## Test

- Unit test Node sui moduli puri, inclusi ricerca, area, confronto, cronologia, CSV e licenza.
- Browser test con fixture sintetiche e loopback; nessuna API pubblica nel gate.
- `tests/app-e2e.mjs` copre ricerca, area disegnata, confronto, cronologia, download CSV e deep link.
- `tools/check-links.mjs` controlla collegamenti, ancore, import, asset e shell del service worker.
- `tools/check-contrast.mjs` misura i token nei due temi.
- `tools/a11y-audit.mjs` esegue axe-core su home e metodologia con le API bloccate.
- `npm run build` produce un manifest ordinato con SHA-256; due build degli stessi sorgenti devono avere lo stesso hash.

## Limiti

Il progetto non ha backend, account, sincronizzazione, previsioni, stime di scuotimento o allerte. Le finestre e i campi disponibili dipendono dalle fonti. La cronologia locale non è uno storico ufficiale. I test automatici non sostituiscono una verifica con lettori di schermo e dispositivi reali.
