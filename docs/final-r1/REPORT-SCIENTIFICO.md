# EARTHGUARD — FINAL-STRESS-r1 · Rapporto scientifico

Campione: `tests/data/benchmark-real.json`, 23 record (8 EMSC + 9 USGS + 6 INGV), 9 mapping diretti EventID (misfit 0.0–0.1959), 1 transitivo, 6 negativi. Finestre: 120s / 150km / mag-delta 1.0.

## Matching (FROZEN-REAL, offline, deterministico)
- 9/9 coppie dirette trovate, 0 FP, 0 FN. Precision=1, recall=1, F1=1 **sul solo n=9**. Non è validazione generale.
- Tier: 7 likely-same + 2 possible. I 2 possible sono costo documentato della regola di onestà sui tipi (mw/mww, Mw/mww incomparabili).
- Transitivo INGV↔EMSC↔USGS trovato come possible, mai come ground truth diretto.
- Negativi (aka + 5 INGV M≤2.7) non pairano con nulla.
- Deltas: dt mediana 0.6s max 5.6s; dist mediana 11km max 16.4km; mag-delta comparabile 7/9 max 0.2; depth max 55km su coppia vera (Mindanao). La profondità non veta, resta discrepanza esplicita.
- Duplicato esatto stessa origine (EMSC auth NEIC, dt=0/km=0) flaggato shared-origin, confirmation sempre false.
- Sensibilità 3600s sul cluster Golfo: 7 coppie, 4 FP, 2 FP likely-same. Finestra larga vietata (BM-09 bloccato).

## Verdetti a 5 esiti (senza cambiare soglie)
- official-match solo con EventID. likely-match solo se likely-same + multiplicity 1 + mag consistent.
- Ridgecrest: 5 candidati per 1 mainshock → 0 likely-match, 5 ambiguous senza EventID; 1 official + 4 ambiguous con EventID. Mai fusi.
- Fonti che condividono lo stesso evento non sono conferme indipendenti. `confirmationStatus` sempre false.

## Revisioni (10 versioni ComCat Ridgecrest, 9 transizioni)
- `trackRevision` rileva mag+updated, null se identico, rigetta identità diverse. `revisionTimeline` preserva acquired/updated, mai inventa versioni mancanti.
- Le 9 transizioni documentano evoluzione reale del prodotto d'origine. Non provano acquisizione automatica live da EARTHGUARD.
- Marcatori live `unchanged` non provano gestione revisioni. Serve benchmark-live su Windows.

## Magnitudo, profondità, coordinate, timestamp
- Tipi diversi (mb/Mw/ML/mww/mh/me/mlr) mai confrontati numericamente. Solo stesso tipo lowercased → delta.
- Profondità solo descrittiva. Coordinate con distanza epicentrale (antimeridiano incluso). Timestamp UTC, receipt vs provider distinti.
- Record incompleti → insufficient-data o ambiguous, mai forzati.

## Limiti dichiarati
- n=9 non valida finestre in generale. Nessuna accuratezza scientifica generale dichiarata. Nessuna superiorità vs altre piattaforme senza benchmark indipendenti. Feed interrotti/lenti/obsoleti provati in sintetico + logica; comportamento live va confermato su Windows. Dati mancanti/duplicati/sequenze: PASS sintetico, non prova di copertura reale.
