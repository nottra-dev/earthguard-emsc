# EARTHGUARD - rapporto finale

## Cosa è stato sistemato
- HTML servito per `/`, `/en`, `/ar` ora dichiara `lang` e `dir` nella marcatura iniziale.
- Overflow orizzontale eliminato a 320, 360, 390, 768, 820, 1440 px e con zoom 200%.
- Footer aggiornato con `contact@nottra.is-a.dev` e riga "Parte dell'ecosistema Nottra" in it/en/ar.
- CSS reso responsive per tabelle, moduli, brand, controlli e install banner.
- Verifica fonti live: USGS 200, INGV 200, EMSC 200.

## Numeri misurati
- Test unitari: 183 passati, 0 falliti (`npm test`).
- Browser verify: tutti i test selezionati passati.
- Layout: scroll +0 px a 320/360/390/768/820/1440 px e zoom 200%.
- Contrasto: tutti i pair passano; minimo testo 5.54:1.
- axe: 0 violazioni su `/`, `/methodology.html`, `/fonti.html`.
- Peso HTML: 18532 byte per `/`.
- Codici HTTP produzione precedente: `/` 200, `/en` 200, `/ar` 200.

## Cosa resta da fare
- Verifica su telefono reale: touch, zoom OS, offline vero.
- Completare navigazione Tab manuale con lettore di schermo.
- Estendere `cos-e.html` ad arabo se richiesto.

## Limiti
- Nessun deploy eseguito in questo turno (richiesta utente).
- Telefono reale e Tab completo: non misurato.
- I dati dipendono dalle fonti pubbliche e possono essere incompleti o in ritardo.
EOF