# EARTHGUARD - rapporto finale

## Cosa è stato sistemato
- HTML servito per `/`, `/en`, `/ar` dichiara `lang` e `dir` iniziali.
- Overflow orizzontale eliminato a 320/360/390/768/820/1440 px e zoom 200%.
- Footer con `contact@nottra.is-a.dev` e "Parte dell'ecosistema Nottra" in it/en/ar.
- `cos-e.html` esteso ad arabo con RTL vero.
- Cronologia luogo: conteggi 24h/7g, distanza, grafico, media e mediana magnitudo, stima P/S con formula.
- Dialog onboarding con nome accessibile.
- Build minifica JavaScript e CSS.
- Contrasto del pulsante attivo e del link secondario corretto.

## Lighthouse (mobile / desktop)
Tutte le voci a 100.

| Pagina | Mobile | Desktop |
|---|---|---|
| `/` | 100/100/100/100 | 100/100/100/100 |
| `/en` | 100/100/100/100 | 100/100/100/100 |
| `/ar` | 100/100/100/100 | 100/100/100/100 |
| `/cos-e` | 100/100/100/100 | 100/100/100/100 |

Ordine voci: prestazioni, accessibilità, best practice, SEO.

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
- Decidere se aggiungere il trend settimanale alla cronologia del luogo.

## Limiti
- Dati dipendenti dalle fonti pubbliche; possono essere incompleti o in ritardo.
- Nessun deploy sui social; nessun sito cliente toccato.
EOF