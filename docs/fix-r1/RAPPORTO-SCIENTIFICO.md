# EARTHGUARD FIX-r1 — Rapporto scientifico

Nessuna superiorità dichiarata. Nessun test interno equivale a validazione scientifica. Campioni piccoli, limiti sotto.

## 1. I quattro candidati errati di Ridgecrest

Dati: `tests/ridgecrest-r1.json` (USGS ComCat, 2 risposte HTTP 200 lette il 2026-12-07; subset trascritto, non mirror). Sequenza 2019-07-06 03:17–03:21 UTC entro 50 km da 35.7695,-117.5993:

- `ci38457511` M7.1 mw (mainshock) — unico vero abbinamento con `us70004bn0` M7.1 mww (stesso evento fisico, codici agenzia diversi).
- `ci37222188` M4.33 mlr (+43.0s, 34.9 km), `ci37222196` M4.81 mlr (+48.1s, 23.6 km), `ci37222204` M4.33 mlr (+77.0s, 8.7 km), `ci37260300` M4.15 mlr (+86.2s, 26.6 km): 4 eventi distinti della sequenza.

Con finestre 120s/150km il matcher propone 5 coppie per 1 evento `us`: precisione candidate 0.20, recall 1.0, F1 0.33. Tutte e 5 risultano `tier=possible` per `magState=incomparable` (mww vs mw/mlr): il vecchio tier non distingueva il vero dal vicino. Stringere tempo/distanza avrebbe solo nascosto il problema generale delle sequenze.

## 2. Cosa è cambiato (senza toccare soglie)

`public/match.mjs` invariato su `candidatePairs`/`scorePair` (BM-09/BM-10 bloccati). Aggiunto strato verdetti, 5 esiti richiesti:

- `official-match`, `likely-match`, `ambiguous`, `no-match`, `insufficient-data` (`VERDICTS`).
- `observationKind(a,b)`: `revision` (stessa fonte+ID), `independent-observation`, `insufficient-data` (tempo/coordinate mancanti).
- `verdictForPair(scored,{multiplicity,eventIdMatch})`:
  - EventID esterno vero → `official-match` (identità via cross-reference autorevole; `confirmationStatus` resta sempre `false`: la coppia non è conferma indipendente).
  - `unlikely` → `no-match`.
  - `likely-same` + molteplicità 1 + mag `consistent` → `likely-match`, altrimenti `ambiguous`.
  - `possible` → `ambiguous` (informazioni insufficienti per fondere membri distinti di una sequenza).
- `assessCandidates(rows, eventIdKeys)`: calcola molteplicità per record, allega verdetto, non fonde né scarta righe.
- `revisionTimeline(versions)`: catena `trackRevision` con `prevAcquired`/`nextAcquired` preservati; lacune restano lacune, mai inventate.

## 3. Risultati prima/dopo (stessi dati)

Congelato reale (`tests/data/benchmark-real.json`, n=9 diretti + 1 transitivo escluso):

- Prima: 7 `likely-same`, 2 `possible`, 0 FP candidate, ma 2 veri confinati a `possible` per tipi mag incomparabili.
- Dopo (`assessCandidates` con chiavi EventID dirette): 9 `official-match`, 0 `likely-match`, 0 `ambiguous`. Le 2 coppie `possible` diventano `official-match` solo grazie alla cross-reference esterna, non per punteggio: identità e punteggio restano separati.

Ridgecrest densa (1 `us` × 5 `ci`):

- Senza EventID: 0 `likely-match`, 5 `ambiguous`, 0 `official-match`. Nessuna fusione automatica; i 4 eventi distinti non sono più confondibili con il mainshock.
- Con chiave EventID del mainshock: 1 `official-match` + 4 `ambiguous`.
- `confirmationStatus` sempre `false` su tutte le righe (conferma solo da evidenza stazionale o bollettino autorevole).

Magnitudo: matrice 7 casi invariata (`consistent`, `incomparable`×4, `divergent`, `unknown`). Tipi diversi non sono mai confrontati numericamente.

Revisioni (10 versioni ComCat `ci38457511`, 9 transizioni): riprodotte 9/9 con `trackRevision`/`revisionTimeline`; 2 transizioni solo-`updated`. Non dimostrano acquisizione automatica EARTHGUARD: sono transizioni documentate, non pipeline live verificata.

Metriche dichiarate con denominatori: congelato n=9 diretti (precision 1.0, recall 1.0 su candidate; `likely` recall 0.78 per disegno conservativo); Ridgecrest n=5 candidate per 1 verità (precision 0.20 candidate, 0 `likely-match` dopo). Ground truth: mappature EventID preferite, non verità infallibile (transitivo E8<>U8 flaggato).

## 4. Limiti ancora aperti

- Campioni piccoli e locali (Golfo di Aden, Tirreno, Ridgecrest). Finestre 120s/150km non validate per uso generale.
- Nessuna incertezza epicentrale quantitativa nelle fonti usate: `ambiguous` è conservativo, non una probabilità calibrata.
- Revisioni live non verificate end-to-end (acquisizione+conservazione automatiche). Marcatori `unchanged` non provano revisioni reali.
- Dipendenze tra fonti (es. autore NEIC lato EMSC, duplicato esatto dt=0/km=0) flaggate, mai usate come conferma.
- Validazione indipendente assente: servono benchmark esterni, sequenze aggiuntive, tipi mag e record incompleti su scala maggiore prima di qualsiasi claim di superiorità o validazione.
