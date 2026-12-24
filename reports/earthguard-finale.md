# EARTHGUARD - rapporto finale (24 dicembre 2026)

Versione 1.2.0. Sito live: <https://earthguard-one.vercel.app>. Repo pubblico: <https://github.com/nottra-dev/earthguard-emsc>.

## 1. Push GitHub - fatto

- 24 dicembre 2026: Ahsen ha aggiornato il token (ora con accesso al repo). Primo `git push --force origin main`: rifiutato da GitHub con `GH007: Your push would publish a private email address` (email `cshop0784@gmail.com` presente nei commit).
- Tutte le email dei commit sono state riscritte con `git filter-branch` in `203438295+nottra-dev@users.noreply.github.com`. I vecchi hash `b8edade`, `7148897`, `aaeba61`, `b90a8ae`, `2a0f598`, `d1e6d14` sono diventati la catena che finisce in `415bd2d`. `git config user.email` locale impostato a noreply.
- Con l'approvazione di Ahsen, `git push --force origin main` ha sovrascritto il commit `Initial commit` (solo `README.md`) del remoto.
- Verifica: `git ls-remote origin refs/heads/main` = `415bd2d11f86e5df66ef2e457dc95e0d90027ab3`, uguale a `HEAD` locale al momento del push. Il commit finale di questo report e dei file README e' stato poi pushato sopra; `git ls-remote` e' stato ricontrollato dopo il push finale.
- Il token non e' stato scritto in nessun log ne' in questo report.

### Storico tentativi (prima del token con accesso al repo)

- Primo tentativo: file `C:\Users\anelk\Desktop\nottra-github-token.txt` vuoto (0 byte).
- Secondo tentativo: `remote: Repository not found` (repo non ancora creato o non visibile al token).
- Terzo tentativo (repo creato, pubblico): `remote: Permission to nottra-dev/earthguard-emsc.git denied to nottra-dev`, HTTP 403; `POST /repos/.../git/refs` → `HTTP 403 Resource not accessible by personal access token`. Token in sola lettura.

## 2. `npm run setup` su cartella pulita - PASS

- Nuovo runner `tools/setup.mjs`, script `"setup": "node tools/setup.mjs"` in `package.json`. Cinque passi, si ferma al primo errore:
  1. `npm ci`
  2. `npm run build`
  3. `npm run ci` (lint, CSP, link, test unitari, benchmark)
  4. `npm run verify` (suite browser)
  5. `npm run audit:a11y` (axe)
- Controlla Node 24 e trova da solo Chrome, Edge o Chromium (oppure usa `CHROMIUM`). Stampa `PASS`/`FAIL` per ogni passo e una riga di esito finale.
- Niente Docker, niente database, niente variabili d'ambiente. I test browser non usano piu' Python: `tests/browser.mjs`, `tests/app-e2e.mjs` e `tests/ingv-e2e.mjs` avviano `node tools/serve.mjs public` su una porta libera. Servono solo Node 24 e un browser Chromium.
- Prova 1 su copia pulita (senza `node_modules`, `dist`, `logs`, `.git`, `.vercel`): PASS in 197,0 s, ma con un `DeprecationWarning` Node (`shell: true` con array di argomenti). Corretto passando una sola stringa di comando.
- Prova 2 su copia pulita con lo script corretto (`logs/setup-clean.log`): tutti e 5 i passi PASS, `Setup PASSED: dependencies installed, build, ci, verify and axe passed in 186.2 s.`, `SETUP_EXIT=0`, zero warning.
- Le copie temporanee sono state cancellate.

## 3. Giro completo di verifica

- `npm run ci`: 184 test unitari passati, 0 falliti; 12 invarianti benchmark passati; lint, CSP e link OK.
- `npm run verify`:
  - `tests/usgs-e2e.mjs`: 16/16.
  - `tests/ingv-e2e.mjs`: 17/17.
  - `tests/features-e2e.mjs`: 8/8 (cambio lingua AR/EN e `dir`, limite 3 luoghi salvati, pronostico ufficiale, P/S).
  - `tests/visibility-e2e.mjs`: 3/3 (nessuna richiesta in tab nascosta).
  - `tests/race-browser.mjs`: 0 difetti.
  - `tests/app-e2e.mjs`: 16 PASS.
  - `tests/install-banner-e2e.mjs`: 4/4.
  - `tests/layout-e2e.mjs`: passato. 390x844, 820x1180, 360x800, 320x800, 1440x900, it e ar: scroll orizzontale +0 px, bersagli piccoli 0, testi tagliati 0, `dir` ltr/rtl corretti. 320x800 zoom 200% it e ar: scroll +0 px, tagliati 0. 320/768/1440 it/en/ar: `scrollWidth == clientWidth` e `dir` corretto.
- `npm run audit:a11y`: axe 0 violazioni WCAG A/AA su `/`, `/methodology.html`, `/fonti.html`.
- `npm run build`: OK, 56 file in `dist/`, 29 asset minificati.
- `npm run coverage` (`logs/coverage-final.log`, 24 dicembre 2026): 184 test passati; 96,15% righe, 86,57% rami, 93,36% funzioni.
- Link: `npm run check:links` 0 link locali rotti (incluso nel `ci`).
- Console: i test browser controllano `no uncaught JavaScript error` in ogni suite (`pass_app_e2e`, funzioni, INGV, USGS): 0 errori.

## 4. Lighthouse su tutte le pagine (24 dicembre 2026)

Lighthouse 13.7.0, Edge headless, `dist/` servito su `127.0.0.1:8819`. Mobile = emulazione mobile predefinita; desktop = `--preset=desktop`. Accessibilita', Best Practices e SEO: 100 in ogni run e su ogni pagina. JSON in `logs/lh-quiet-*.json` e `logs/lh-final-*.json`.

| Pagina | Modo | Run | Prestazioni | FCP | LCP | TBT | CLS |
|---|---|---|---|---|---|---|---|
| `/` (IT) | mobile | 3: 95, 100, 100 | mediana 100 | 0,9-1,0 s | 0,9-1,0 s | 270 / 30 / 0 ms | 0,031 |
| `/` (IT) | desktop | 1 | 100 | 0,2 s | 0,2 s | 0 ms | 0,024 |
| `/en` | mobile | 3: 86, 100, 100 | mediana 100 | 0,9-1,2 s | 0,9-1,2 s | 550 / 0 / 0 ms | 0 |
| `/en` | desktop | 1 | 100 | 0,3 s | 0,3 s | 0 ms | 0,005 |
| `/ar` | mobile | 4: 97, 100, 100, 100 | mediana 100 | 0,9-1,1 s | 0,9-1,1 s | 190 / 20 / 10 / 40 ms | 0 |
| `/ar` | desktop | 1 | 100 | 0,3 s | 0,3 s | 10 ms | 0,005 |
| `/cos-e.html` | mobile | 1 | 100 | 0,9 s | 0,9 s | 0 ms | 0 |
| `/cos-e.html` | desktop | 1 | 100 | 0,3 s | 0,3 s | 0 ms | 0 |
| `/methodology.html` | mobile | 1 | 100 | 0,9 s | 1,7 s | 0 ms | 0,026 |
| `/methodology.html` | desktop | 1 | 100 | 0,2 s | 0,2 s | 0 ms | 0,024 |
| `/fonti.html` | mobile | 1 | 100 | 0,9 s | 1,7 s | 0 ms | 0 |
| `/fonti.html` | desktop | 1 | 100 | 0,2 s | 0,4 s | 0 ms | 0 |

- Tutti i valori rispettano lo standard Nottra: CLS < 0,05 (massimo 0,031) e LCP < 2,5 s (massimo 1,7 s).
- Le prestazioni mobile dipendono dal TBT, cioe' dal download e dalla lettura del feed reale sul thread principale. I run con TBT sotto circa 200 ms prendono 100. I due run bassi di oggi (`/` 95 con TBT 270 ms, `/en` 86 con TBT 550 ms) sono download lenti del feed; i run successivi sulla stessa pagina hanno dato 100.
- Nota di misura: un primo giro di Lighthouse e' stato eseguito mentre girava la suite di test sulla stessa macchina. In quel giro `/ar` ha dato prestazioni 77 desktop e 93 mobile con CLS 0,631 e 0,155, e `/` mobile 100 con CLS 0,031, `/en` mobile 99. Il giro pulito (macchina senza altri processi) ha dato i valori in tabella: `/ar` desktop 100 con CLS 0,005, `/ar` mobile 100, 100, 100, 97 con CLS 0. Il CLS anomalo era contesa di CPU, non un difetto della pagina.
- `/ar` mobile, storico: 5 run del 23 dicembre (`logs/lh-ar-run-1..5.json`): 83, 98, 100, 100, 99; mediana 99. Il 24 dicembre: 97, 100, 100, 100; mediana 100. Decisione di Ahsen: accettare `/ar` mobile tra 98 e 100 (mediana 99), nessun refactor RTL e nessun Web Worker.

## 5. README e documentazione

- `README.md` riscritto in inglese: cosa fa, screenshot reali, fonti, avvio rapido con `npm run setup`, installazione per sviluppo, uso, struttura del progetto, comandi, come lanciare i test, risultati misurati con tabella Lighthouse, errori comuni, deploy statico e Vercel, service worker, come contribuire, licenza MIT, limiti noti, documentazione. Riga licenza MIT in cima.
- `README.it.md` nuovo: versione italiana completa, riga di licenza in cima, link al README inglese.
- `CONTRIBUTING.md`: il setup locale ora usa `npm run setup`.
- Screenshot nuovi in `docs/screenshots/final-*.png` (6, fatti il 24 dicembre 2026 dalla `dist/` con feed reale caricato): home IT 1440, home IT 390, home AR 390, home EN 1440, cos-e 1440, metodologia 1440.
- Controllo termini vietati dello standard Nottra (`delve`, `leverage`, `robust`, `seamless`, `empower`, `harness`, ...) su `README.md` e `README.it.md`: 0 risultati.

## 6. Deploy Vercel e verifica live

- Deploy del 24 dicembre 2026 (`logs/vercel-deploy3.log`, `DEPLOY_EXIT=0`):
  - Deployment: `https://earthguard-ean0hk6bn-axsenxzcs-projects.vercel.app`
  - Alias produzione: `https://earthguard-one.vercel.app`
  - Build sul server: 56 file, versione 1.2.0.
- Codici HTTP live (24 dicembre 2026):

| Percorso | Codice |
|---|---|
| `/` | 200 |
| `/en` | 200 |
| `/ar` | 200 |
| `/cos-e` | 200 |
| `/about` | 200 |
| `/methodology.html` | 200 |
| `/fonti.html` | 200 |

- Controlli live: `/ar` ha `<html lang="ar" dir="rtl">`, footer `جزء من نظام Nottra` e email `contact@nottra.is-a.dev`; `/en` ha `<html lang="en">`, footer `Part of the Nottra ecosystem` e la stessa email; `/` ha header `Content-Security-Policy` con le tre origini dati.
- Deploy precedente (23 dicembre 2026): `https://earthguard-gad5rgwov-axsenxzcs-projects.vercel.app`, stesso alias. Il primo tentativo del 23 dicembre era fallito con `Error: fetch failed`.

## 7. Screenshot precedenti (in `docs/earthguard/`)

| File | Dimensioni | Contenuto |
|---|---|---|
| `finale-phone-390-ar.png` | 390x844 | `/ar`, RTL corretto; mostra il feed in caricamento |
| `finale-phone-390-cos-e.png` | 390x844 | `/cos-e.html` locale, italiano |
| `finale-tablet-768-en.png` | 768x1024 | `/en`, inglese, feed in caricamento |
| `finale-desktop-1440-it.png` | 1440x900 | `/`, italiano, feed caricato, 261 eventi |

## 8. Cosa manca / cosa serve da Ahsen

1. **Test su telefono reale e lettore di schermo**: non misurato. Serve un dispositivo reale (iOS/Android) e un test con VoiceOver o TalkBack. Nessun altro dato e' in attesa: token, push, repo, deploy e documentazione sono fatti.

## 9. Non misurato

- Telefono reale, tablet reale, lettore di schermo: non misurato.
- Prompt di installazione PWA reale e finestra installata senza barra del browser: non riproducibili headless (in headless `Page.getInstallabilityErrors` = `[]`).
- Lighthouse e' un test sintetico (Edge headless, throttle simulato): non e' una misura su rete mobile reale.

## Limiti

- I dati dipendono dalle fonti pubbliche (USGS, INGV, EMSC) e possono essere incompleti o in ritardo.
- La misura Lighthouse mobile dipende dal carico della macchina e dalla velocita' del feed: i valori sono quelli dei JSON salvati.
- Deploy manuale con Vercel CLI; il repo non e' collegato a Vercel per il deploy automatico da push.
