---
name: nottra-standard
description: Standard di qualita' per ogni progetto Nottra (siti, portfolio, app). Usare prima di scrivere UI o copy, e prima di dichiarare un lavoro finito. Copre apertura open source, licenza MIT, UI/UX moderno, performance, motion, accessibilita', scrittura senza AI slop e verifica reale.
---

# Nottra standard

Un progetto si considera finito solo quando passa tutte le sezioni qui sotto con output reale.
Nessuna funzione dichiarata senza un test, un comando o un URL che la dimostri.

## 0. Open source e licenza

- Ogni repo e' **pubblico** e **MIT**, tranne `websitebuilder` (resta privato, nessuna licenza open source).
- In ogni repo: file `LICENSE` con testo MIT completo, anno 2026, titolare `Nottra`, e la riga in cima al README:
  `Licenza: MIT (vedi LICENSE) — il codice e' libero di essere usato, modificato e ridistribuito con attribuzione.`
- Nel README una sezione **Licenza** che dice esplicitamente che il progetto e' open source e sotto MIT.
- `package.json` (o equivalente) con `"license": "MIT"`. Nelle pagine del sito, il footer puo' linkare la licenza.
- Dati e asset di terzi NON diventano MIT: vanno elencati in `CREDITS.md` con fonte, licenza e link
  (es. feed EMSC/USGS). Il codice e' MIT, i dati restano dei loro proprietari.
- Se un repo e' privato o senza licenza quando non dovrebbe, correggilo e riporta il comando usato.

## 1. UI/UX

- Griglia di spaziatura a 4/8 px, tipografia con scala fissa (max 5 misure), una sola famiglia + peso variabile.
- Gerarchia visiva chiara: un solo H1, un solo accento di colore per vista, nessun testo su immagine senza velo.
- Stati completi per ogni elemento interattivo: default, hover, focus-visible, active, disabled, loading, errore, vuoto.
- Focus visibile sempre (outline 2px, offset 2px), target >= 44x44 px, skip link in cima.
- Contrasto testo >= 4.5:1 (3:1 per testo grande), anche su hover e su sfondi colorati.
- Niente effetto "template AI": zero gradienti arcobaleno decorativi, zero glassmorphism gratuito, zero blob,
  zero illustrazioni stock intercambiabili, zero card tutte identiche ripetute a griglia senza motivo.
  Ogni scelta visiva deve avere una ragione legata al contenuto.
- Layout responsive a 360 / 768 / 1024 / 1440: nessun overflow orizzontale, nessun testo tagliato,
  nessun elemento che si sovrappone. Verificare con screenshot reali, non a occhio.
- Dark mode solo se progettata davvero (token dedicati), mai invertita a forza.

## 2. Velocita' e fluidita'

- Obiettivo Lighthouse mobile: Performance >= 95, A11y >= 95, Best Practices >= 95, SEO >= 95 su home
  e su una pagina interna. Riporta i punteggi reali, non stimati.
- Budget: JS iniziale <= 100 KB gzip, CSS <= 40 KB gzip, nessuna libreria UI per animazioni.
- Font self-hosted, `font-display: swap`, preload solo del font critico, subset se possibile.
- Immagini con `width`/`height` espliciti, `loading="lazy"` sotto la piega, AVIF/WebP, mai sopra 200 KB.
- Animazioni solo su `transform` e `opacity`, 150-250 ms, easing coerente, nessun layout shift.
- `prefers-reduced-motion: reduce` rispettato ovunque (nessuna animazione, nessun parallax).
- CLS < 0.05, LCP < 2.5 s su 4G simulato. Verifica con Lighthouse/Chrome reale e riporta i numeri.

## 3. Scrittura senza AI slop

Vale per UI, README, case study, meta description, email del form.

- Vietate: delve, leverage, robust, cutting-edge, seamless, empower, elevate, streamline, harness,
  "in today's world", "it's worth noting", "at the end of the day", "game changer", "unlock".
- Niente contrasti finti ("Non e' X. E' Y."), niente "ecco il punto", niente "quello che nessuno ti dice".
- Niente due punti drammatici per rivelare una parola, niente frasi-finali a effetto.
- Niente em dash come ritmo di default: in copy breve, zero.
- Un'emoji in un titolo: mai. Grassetti sparsi a meta' frase: no.
- Ogni frase deve poter stare solo su questo progetto: se puo' essere copiata su un altro sito, e' riempitivo.
- Numeri concreti e verificabili. Zero statistiche inventate, zero "migliora del 300%" senza misura.
- Frasi attive, verbi diretti, niente "svolge un ruolo fondamentale".
- Prima di consegnare: rileggi il testo e cancella tutto cio' che non aggiunge un fatto, un esempio o un giudizio.

## 4. Contenuto reale, zero finzioni

- Nessuna voce "in arrivo", nessun pulsante che non fa nulla, nessun contatore finto.
- Se una funzione non e' pronta: non mostrarla. Se un limite esiste, dichiaralo sulla pagina.
- Prezzi, tempi, risultati: solo se misurati o forniti. Altrimenti si scrive "dato non disponibile".

## 5. Verifica prima di dire "finito" (obbligatoria)

Esegui e incolla l'output reale:
1. `npm ci && npm test && npm run build` (o equivalenti) — tutto verde.
2. Crawl di tutti gli URL del sito: 0 non-200, 0 redirect inattesi, 0 link 404, 0 riferimenti a host vecchi.
3. axe (o equivalente) su home + pagina interna + form: 0 violazioni serious/critical.
4. Lighthouse mobile: punteggi come da sezione 2.
5. Screenshot a 360 e 1440 px allegati o citati come file generati.
6. Form: invio reale riuscito, errore di validazione accessibile, honeypot, doppio invio bloccato.
7. `grep` per i termini vietati della sezione 3 nei file di contenuto: 0 risultati.
8. Licenza presente, repo pubblico, `license: MIT` verificato.
Se uno dei punti fallisce, non chiudere il lavoro: correggi e ripeti.
Nel messaggio finale dichiara esplicitamente: cosa e' finito, i numeri misurati, e cosa (se qualcosa) resta e perche'.
