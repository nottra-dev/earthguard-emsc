# Release 1.1.0

Data: 2026-12-08. Build statica, nessun deploy eseguito.

## Cosa aggiunge

1. **Ricerca nel registro** (`public/search.mjs`): testo normalizzato su luogo, identificativo, autore, tipo di magnitudo e catalogo. Debounce di 120 ms, nessuna richiesta di rete.
2. **Filtro per area disegnata** (`public/area.mjs`): rettangolo WGS84 tracciato con pointer events, clamp ai limiti del mondo, conversione mappa/WGS84, rettangolo visibile in `#selection`, pulsanti Disegna/Rimuovi e stato testuale.
3. **Confronto affiancato** (`public/compare.mjs`): due eventi della vista, valori originali, distanza epicentrale e differenza temporale. Nessuna fusione e nessun verdetto di identità.
4. **Cronologia di un luogo** (`public/history.mjs`): eventi nel raggio e nel periodo scelto, grafico SVG magnitudo/tempo, tabella con eventi senza magnitudo esclusi solo dal grafico.
5. **Export CSV** (`public/export.mjs`): RFC 4180, quoting, date ISO UTC, valori mancanti vuoti, nome file con catalogo e data.
6. **Deep link** `#/event/<CATALOGO>/<id>`: parsing validato, caricamento del catalogo prima della selezione, gestione `hashchange` e messaggio per identificativi assenti.
7. **UI e accessibilità**: ricerca e area nella barra filtri, target da 44 px, focus 2 px con offset 2 px, motion 180 ms, `prefers-reduced-motion`, token tipografici, contrasto dei bordi portato a 3:1, layout verificato a 360, 768, 1024 e 1440 px senza overflow.
8. **Tooling di verifica**: `tools/check-links.mjs`, `tools/check-contrast.mjs`, `tools/a11y-audit.mjs`, devDependency `axe-core` e `lighthouse`, script `check:links`, `audit:contrast`, `audit:a11y`.
9. **Formatter in cache**: `Intl.NumberFormat`, `Intl.DateTimeFormat` e `Intl.RelativeTimeFormat` riutilizzati. Il service worker si registra dopo il caricamento della pagina.
10. **Service worker v9**: shell estesa con i nuovi moduli e `LICENSE.txt`; aggiornamento sempre esplicito.

## Funzioni della 1.0 mantenute

- USGS, INGV ed EMSC separati, con cache, stato, throttle, backoff e link ufficiali.
- Pannello fonte/incertezza, timeline delle revisioni, advisory tra cataloghi.
- Watchlist locale, notifiche opt-in, mappa a bande, unità, fusi orari, RTL, tema chiaro/scuro.
- Permalink e JSON, pagina di metodologia trilingue, PWA con copia salvata etichettata.

## Verifica eseguita

- `npm test`: 143 unit test passati, più benchmark e controlli di release.
- `npm run verify`: suite browser con Edge; app-e2e copre ricerca, area, confronto, cronologia, CSV e deep link.
- `npm run lint`: 64 file controllati, 0 errori.
- `npm run check:csp`: 2 pagine, 3 origini catalogo.
- `npm run check:links`: 78 riferimenti locali, 0 rotti.
- `npm run audit:contrast`: tutti i rapporti passano; testo minimo 5.54:1, bordi UI minimi 3.04:1.
- `npm run audit:a11y`: 0 violazioni WCAG A/AA con axe-core su home e metodologia.
- Lighthouse mobile: home 96/100/100/100, metodologia 100/100/100/100. Home LCP 0.8 s, CLS 0, TBT 210 ms; metodologia LCP 1.7 s, CLS 0, TBT 0 ms. La misura Performance della home varia tra le esecuzioni (96-100); l'ultima è 96.
- Budget: 53.7 KiB JavaScript gzip, 3.4 KiB CSS gzip.
- `npm run build` due volte: stesso SHA-256 del manifest, `6d654a1f699d71cbf5117966ea202b76d0064923657c7a7375dcfb182aa1152c`.
- Screenshot: `docs/screenshots/home-360.png`, `docs/screenshots/home-1440.png`.

## Limiti

- Nessuna richiesta alle API pubbliche nel gate di release. I controlli live restano comandi espliciti e possono restituire `NOT RUN`.
- Nessuna certificazione WCAG esterna e nessun test con lettore di schermo reale.
- Nessun deploy o pubblicazione eseguita.
- Le soglie del confronto advisory restano euristiche provvisorie.
- La pubblicazione GitHub non è riuscita in questa sessione: l'API ha risposto `401 Bad credentials`. Il repository pubblico non è quindi disponibile a un URL verificato.
