# EARTHGUARD - rapporto finale (23 dicembre 2026)

Build: versione 1.2.0 (2026-12-12), `dist` minificata. Commit locale: `b8edade`.

## 1. Push GitHub - bloccato (token in sola lettura)

- 24 dicembre 2026, tentativo dopo la creazione del repo `nottra-dev/earthguard-emsc`:
  - Il repository esiste: pubblico, branch `main` con un solo commit `f8bce28 Initial commit` (file `README.md`), storia non collegata a quella locale.
  - L'API con il token vede il repo e i permessi dell'utente `nottra-dev` come `admin` e `push`.
  - `git push origin main` con il token: `remote: Permission to nottra-dev/earthguard-emsc.git denied to nottra-dev.` e `fatal: unable to access 'https://github.com/nottra-dev/earthguard-emsc.git/': The requested URL returned error: 403` (exit 128). Stesso errore con nome utente `x-access-token` e con `nottra-dev`.
  - Prova di scrittura via API (`POST /repos/nottra-dev/earthguard-emsc/git/refs`): `HTTP 403`, body `{"message":"Resource not accessible by personal access token"}`. Il token e un personal access token in sola lettura sul contenuto: non puo fare push.
- Il push non e stato eseguito. I commit `b8edade`, `7148897`, `aaeba61`, `b90a8ae`, `2a0f598` restano solo in locale.
- Dopo un token con permesso di scrittura serve anche scegliere tra: (a) `git push --force origin main` (sovrascrive il commit `Initial commit` con solo `README.md` del remoto) oppure (b) unire `origin/main` nella `main` locale (storia non collegata, conflitto su `README.md`).

### Storico tentativi precedenti

- Remoto `origin` configurato: `https://github.com/nottra-dev/earthguard-emsc.git` (fetch e push).
- 24 dicembre 2026, primo tentativo: il file `C:\Users\anelk\Desktop\nottra-github-token.txt` era vuoto (0 byte).
- 24 dicembre 2026, secondo tentativo: il file contiene un token (93 caratteri). Il token e valido: l'API GitHub risponde con l'utente `nottra-dev`. Il token non e stato scritto in nessun log.
- Push eseguito con il token:
  - `remote: Repository not found.`
  - `fatal: repository 'https://github.com/nottra-dev/earthguard-emsc.git' not found`
  - exit code 128.
- Controlli API con lo stesso token:
  - `GET /repos/nottra-dev/earthguard-emsc`: `HTTP 404 Not Found`.
  - Repository accessibili dal token (`GET /user/repos`): 19, nessuno chiamato `earthguard-emsc`.
  - `https://api.github.com/repos/nottra-dev/earthguard-emsc` senza token: `HTTP 404` (il repository non e pubblico).
- 24 dicembre 2026, tentativo di creare il repository con lo stesso token:
  - Ricerca tra i 19 repository accessibili (nome e descrizione): nessun repo EARTHGUARD/EMSC con un altro nome.
  - `POST /orgs/nottra-dev/repos` con `{"name":"earthguard-emsc","private":true,"description":"EARTHGUARD/EMSC site"}`: `HTTP 404 Not Found`, body `{"message":"Not Found"}`. `GET /orgs/nottra-dev` risponde 404 e `GET /user/orgs` elenca 0 organizzazioni: `nottra-dev` e l'account utente del token, non un'organizzazione.
  - `POST /user/repos` con lo stesso body (stesso nome `nottra-dev/earthguard-emsc`): `HTTP 403`, body `{"message":"Resource not accessible by personal access token"}`. Il token non ha il permesso per creare repository.
- Conclusione: il repository `nottra-dev/earthguard-emsc` non esiste e il token non puo crearlo. Il push non e stato eseguito.
- I commit `b8edade`, `7148897` e `aaeba61` restano solo in locale.

## 2. Lighthouse `/ar` mobile - 98 non stabile a 100

5 run con Lighthouse 13.7.0, Edge, emulazione mobile (CPU 4x, 4G). JSON in `logs/lh-ar-run-1..5.json`.

| Run | Prestazioni | TBT | FCP | Speed Index | CLS | Accessibilità | Best practice | SEO |
|---|---|---|---|---|---|---|---|---|
| 1 | 83 | 686 ms | 969 ms | 1277 ms | 0,000 | 100 | 100 | 100 |
| 2 | 98 | 170 ms | 954 ms | 1156 ms | 0,000 | 100 | 100 | 100 |
| 3 | 100 | 56 ms | 1069 ms | 1104 ms | 0,000 | 100 | 100 | 100 |
| 4 | 100 | 54 ms | 929 ms | 1000 ms | 0,000 | 100 | 100 | 100 |
| 5 | 99 | 106 ms | 903 ms | 990 ms | 0,000 | 100 | 100 | 100 |

- Mediana: 99. Due run su 5 raggiungono 100 (TBT 54-56 ms, sotto la soglia di 50 ms di "buono" più il margine).
- Baseline precedente (3 run, `logs/lh-base-1..3.json`): 70, 100, 99.
- **Cosa lo blocca**: il punteggio dipende dal TBT (Total Blocking Time), cioè dalla somma dei task sopra 50 ms sul thread principale. Nel trace:
  - primo layout/paint della pagina araba RTL: circa 150-200 ms di lavoro del thread (task lungo attorno a 850 ms dall'avvio);
  - download reale del feed USGS (200, circa 153 KB, 280-400 ms di rete);
  - parsing/normalizzazione del feed nel main thread: circa 55-75 ms;
  - render degli eventi: circa 50 ms.
- Con il carico variabile di questa macchina condivisa, il TBT oscilla tra ~54 ms (100) e ~170 ms (98). Il run 1 (TBT 686 ms) è un'anomalia di carico: task da 445/213/208 ms non riproducibili.
- Nessuna modifica al codice applicativo fatta in questo giro: non c'è una modifica semplice e sicura che porti a 100 stabile senza toccare features o RTL.
- **Decisione di Ahsen (24 dicembre 2026): accettare `/ar` mobile tra 98 e 100 (mediana 99). Nessun refactor RTL e nessun Web Worker; il codice resta come sta.**

## 3. Giro finale di verifica

Comando: `CHROMIUM=<Edge> npm run ci` (exit 0) e `CHROMIUM=<Edge> npm run verify` (exit 0, `logs/verify-final.log`, `logs/ci-final.log`).

- `npm run ci`: 184 test unitari passati, 0 falliti; 12 invarianti benchmark passati; lint, CSP, link OK.
- `tests/usgs-e2e.mjs`: 16/16.
- `tests/ingv-e2e.mjs`: 17/17.
- `tests/features-e2e.mjs`: 8/8 (cambio lingua AR/EN e `dir`, limite 3 luoghi salvati, avviso, pronostico ufficiale, P/S).
- `tests/visibility-e2e.mjs`: 3/3 (nessuna richiesta in tab nascosta per 63 s).
- `tests/race-browser.mjs`: 0 difetti (`"defects": []`).
- `tests/app-e2e.mjs`: 16 PASS.
- `tests/install-banner-e2e.mjs`: 4/4.
- `tests/layout-e2e.mjs`: passato.
  - 390x844, 820x1180, 360x800, 320x800, 1440x900, it e ar: scroll orizzontale +0 px, bersagli piccoli 0, testi tagliati 0; `dir` ltr/rtl corretti.
  - 320x800 zoom 200% it e ar: scroll +0 px, tagliati 0.
  - 320/768/1440 it/en/ar: `scrollWidth == clientWidth` e `dir` corretto.
- `npm run audit:a11y`: axe 0 violazioni WCAG A/AA su `/`, `/methodology.html`, `/fonti.html` (`logs/a11y-final.log`).
- `npm run build`: OK, 56 file in `dist`, 29 asset minificati (`logs/build-final.log`).
- Fix di test in questo giro (solo attese, nessuna logica applicativa):
  - `tests/usgs-e2e.mjs`: attesa del ridisegno mappa dopo il filtro magnitudo minima (UI-03).
  - `tests/race-browser.mjs`: attesa dello snapshot prima di leggere lo stato.
  - `tests/features-e2e.mjs`: attese dopo cambio lingua e modifiche ai luoghi salvati.

## 4. Lingue e footer (HTML costruito e live)

- `dist/it.html`: `Parte dell'ecosistema Nottra`, `lang="it"`, email presente.
- `dist/en.html`: `Part of the Nottra ecosystem`, `lang="en"`, email presente.
- `dist/ar.html`: `dir="rtl"`, `lang="ar"`, `جزء من نظام Nottra`, email presente.
- `dist/cos-e.html`: email presente, `lang="it"`.
- Live `https://earthguard-one.vercel.app/ar`: `dir="rtl"`, `جزء من نظام Nottra`, `contact@nottra.is-a.dev`.
- Live `https://earthguard-one.vercel.app/en`: `Part of the Nottra ecosystem`, `contact@nottra.is-a.dev`.
- Email footer: `contact@nottra.is-a.dev`.

## 5. Deploy Vercel e verifica live

- Primo tentativo: fallito durante l'upload con `Error: fetch failed` (`logs/vercel-deploy.log`).
- Secondo tentativo: OK (`logs/vercel-deploy2.log`).
  - Deployment: `https://earthguard-gad5rgwov-axsenxzcs-projects.vercel.app`
  - Alias produzione: `https://earthguard-one.vercel.app`
  - Build sul server: 56 file, versione 1.2.0.
- Codici HTTP live (23 dicembre 2026):

| Percorso | Codice |
|---|---|
| `/` | 200 |
| `/en` | 200 |
| `/ar` | 200 |
| `/cos-e` | 200 |
| `/about` | 200 |
| `/methodology.html` | 200 |
| `/fonti.html` | 200 |

## 6. Screenshot (in `docs/earthguard/`)

| File | Dimensioni | Contenuto |
|---|---|---|
| `finale-phone-390-ar.png` | 390x844 | `/ar`, RTL corretto; mostra "جار تحميل البيانات..." (feed in caricamento) |
| `finale-phone-390-cos-e.png` | 390x844 | `/cos-e.html` locale, italiano |
| `finale-tablet-768-en.png` | 768x1024 | `/en`, inglese, feed in caricamento |
| `finale-desktop-1440-it.png` | 1440x900 | `/`, italiano, feed caricato, 261 eventi |

## 7. Cosa manca / cosa serve da Ahsen

1. **Token GitHub con permesso di scrittura**: il token attuale legge il repo ma non scrive (`HTTP 403 Resource not accessible by personal access token`). Serve un token con Contents = Read and write su `nottra-dev/earthguard-emsc` (o un classic token con scope `repo`). Poi ripetere il push di `main` (commit `b8edade`, `7148897`, `aaeba61`, `b90a8ae`, `2a0f598`).
2. **Storia del remoto**: `origin/main` ha `Initial commit` con solo `README.md`, senza storia in comune con la `main` locale. Scegliere se sovrascriverlo con `--force` o unirlo.
3. **Test su telefono reale e lettore di schermo**: non misurato. Serve un dispositivo reale (iOS/Android) e un test con VoiceOver o TalkBack.
4. **`/ar` mobile**: deciso da Ahsen di accettare 98-100 (mediana 99); nessuna azione.

## 8. Non misurato

- Telefono reale, tablet reale, lettore di schermo: non misurato.
- Lighthouse `/ar` desktop e altre pagine in questo giro: non rimisurati (valori del 22 dicembre in `reports/earthguard.md`: `/` 100, `/en` 100, `/ar` desktop 100, `/cos-e` 100).

## Limiti

- I dati dipendono dalle fonti pubbliche (USGS, INGV, EMSC) e possono essere incompleti o in ritardo.
- La misura Lighthouse dipende dal carico della macchina di prova; i valori sono quelli dei JSON salvati.
- Nessun deploy da git: deploy manuale con Vercel CLI.
