# EARTHGUARD - rapporto finale

## Cosa è stato sistemato
- HTML servito per `/`, `/en`, `/ar` dichiara `lang` e `dir` iniziali.
- Overflow orizzontale eliminato a 320/360/390/768/820/1440 px e zoom 200%.
- Footer con `contact@nottra.is-a.dev` e "Parte dell'ecosistema Nottra" in it/en/ar.
- `cos-e.html` esteso ad arabo con RTL vero.
- Cronologia luogo: conteggi 24h/7g, distanza, grafico, media e mediana magnitudo, stima P/S con formula.
- Dialog onboarding con nome accessibile.

## Lighthouse mobile (prima -> dopo)
- Performance: 94 -> 98
- Accessibilità: 97 -> 100
- Best practices: 100 -> 100
- SEO: 100 -> 100
- Motivo del 98: TBT 180 ms e JavaScript non minificato (audit Lighthouse).

## Numeri misurati
- `npm test`: 184 passati, 0 falliti.
- Browser verify: tutti passati.
- Layout: 0 px scroll a 320/360/390/768/820/1440 px e zoom 200%.
- axe: 0 violazioni su `/`, `/methodology.html`, `/fonti.html`.
- Contrasto: tutti i pair passano.
- Peso HTML `/`: 18532 byte.
- Codici HTTP: `/`, `/en`, `/ar`, `/cos-e` = 200.

## Cosa resta
- Telefono reale e lettore di schermo: non misurato.
- Portare performance a 100 richiede minificazione JS e riduzione del lavoro nel thread principale.
- Decidere se estendere `cos-e.html` e la cronologia con trend settimanale.

## Limiti
- Dati dipendenti dalle fonti pubbliche; possono essere incompleti o in ritardo.
- Nessun deploy sui social; nessun sito cliente toccato.
EOF