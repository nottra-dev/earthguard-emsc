# EARTHGUARD - rapporto finale

## Cosa è stato sistemato
- HTML servito per `/`, `/en`, `/ar` dichiara `lang` e `dir` iniziali.
- Overflow orizzontale eliminato a 320/360/390/768/820/1440 px e zoom 200%.
- Footer con `contact@nottra.is-a.dev` e "Parte dell'ecosistema Nottra" in it/en/ar.
- `cos-e.html` esteso ad arabo con RTL vero.
- Cronologia luogo: conteggi 24h/7g, distanza, grafico, media e mediana magnitudo, trend settimanale (media magnitudo per settimana, dato storico), stima P/S con formula.
- Titoli accordion tradotti con `data-i`; frase del footer corretta in it/en/ar.
- Cartellino duplicato `USGS` rimosso; onboarding con testo segnaposto rimosso.
- Dialog onboarding con nome accessibile.
- Build minifica JavaScript e CSS.
- Contrasto del pulsante attivo e del link secondario corretto.
- Refresh CSS: gerarchia, indicatori accordion, animazione pannelli solo `transform`/`opacity` con `prefers-reduced-motion`.
- Prestazioni: feed USGS letto come testo e salvato senza riserializzare 1,27 MB; scrittura cache e registro revisioni spostate in task separati; opzioni dei due menu "Confronta eventi" create solo a pannello aperto; formattatori Intl creati durante l'attesa del feed; render iniziale e render dopo il feed in task distinti.
- `recordSnapshot` limita le nuove voci a `MAX_EVENTS` (240): prima ne creava una per ogni evento del feed (circa 1770) e le scartava subito dopo.

## Lighthouse (mobile / desktop)
22 dicembre 2026, build minificata servita da `127.0.0.1:8819` (la stessa `dist` pubblicata su Vercel).
JSON completi in `docs/earthguard/lh-*-{mobile,desktop}.json`.

| Pagina | Mobile (perf/a11y/bp/SEO) | TBT | FCP | SI | Desktop (perf/a11y/bp/SEO) | TBT |
|---|---|---|---|---|---|---|
| `/` | 100/100/100/100 | 7 ms | 907 ms | 907 ms | 100/100/100/100 | 0 ms |
| `/en` | 100/100/100/100 | 89 ms | 920 ms | 1020 ms | 100/100/100/100 | 0 ms |
| `/ar` | 98/100/100/100 | 152 ms | 1140 ms | 1140 ms | 100/100/100/100 | 0 ms |
| `/cos-e` | 100/100/100/100 | 0 ms | 905 ms | 905 ms | 100/100/100/100 | 0 ms |

Ordine voci: prestazioni, accessibilità, best practice, SEO. CLS: 0,031 su `/` mobile, 0 altrove.

### Valore sotto 100: `/ar` mobile, prestazioni 98
Causa tecnica misurata nel trace: TBT 152 ms. Il task più lungo dura 330 ms ed è il primo style/layout/paint della pagina con testo arabo RTL; il render dopo il download del feed aggiunge due task da 129 ms e 76 ms. Con CPU rallentata 4x e rete 4G simulata questi task superano la soglia di 50 ms.
La misura varia con il carico della macchina di prova: `/ar` mobile ha dato 99 (TBT 144 ms), 98 (TBT 152 ms) e in un run 72 per un singolo blocco di 2,1 s al primo paint (macchina condivisa con altri processi). Desktop `/ar` è 100 con TBT 0.

## Numeri misurati
- `npm run ci`: 184 test unitari passati, 0 falliti; 12 invarianti benchmark passati; lint, CSP e link passati.
- `tests/app-e2e.mjs`: 16 controlli PASS, nessun errore runtime.
- `tests/layout-e2e.mjs`: passato; scroll orizzontale 0 px a 320/360/390/768/820/1440 px e zoom 200%, 0 testi tagliati.
- axe: 0 violazioni WCAG A/AA su `/`, `/methodology.html`, `/fonti.html`.
- Deploy produzione: `https://earthguard-one.vercel.app` (deployment `earthguard-pl1il3bdm-axsenxzcs-projects.vercel.app`, alias assegnato).
- Codici HTTP live: `/` 200, `/en` 200, `/ar` 200, `/cos-e` 200.
- Footer live: `contact@nottra.is-a.dev` e riga ecosistema in it/en/ar; `/ar` con `dir="rtl"`; `/cos-e` risponde 200 anche via rewrite `/about`.

## Cosa resta
- `/ar` mobile: decidere se accettare 98 o ridurre ancora il primo layout della pagina araba (per esempio alleggerendo il contenuto sopra la piega in RTL).
- Telefono reale e lettore di schermo: non misurato.
- Push su GitHub: bloccato dal token scaduto; commit locale pronto.
- Deploy automatici da git: restano disabilitati; pubblicazione fatta con Vercel CLI.

## Limiti
- Dati dipendenti dalle fonti pubbliche; possono essere incompleti o in ritardo.
- La misura Lighthouse dipende dal carico della macchina di prova; i valori sono quelli dei JSON salvati.
- Nessun deploy sui social; nessun sito cliente toccato.
