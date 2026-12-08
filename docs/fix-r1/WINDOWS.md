# Windows — esecuzione FIX-r1

Requisiti: Windows 10/11, Node.js 22+ (`node --version`), Chromium o Chrome per i test browser. Nessun servizio a pagamento.

```powershell
Expand-Archive EARTHGUARD-FIX-r1.zip -DestinationPath .\earthguard-fix-r1
cd .\earthguard-fix-r1\earthguard
node --test tests\domain.test.mjs tests\match.test.mjs tests\benchmark.test.mjs tests\emsc.test.mjs tests\ingv.test.mjs
node tests\benchmark.mjs
node --test tests\verdict.test.mjs tests\race-isolation.test.mjs
node tests\usgs-e2e.mjs
node tests\ingv-e2e.mjs
$env:EG_NO_SANDBOX="1"
node tests\race-browser.mjs .\public
node tests\browser.mjs .\public
# Live (richiedono rete; non compromettere le fonti: query limitate già incluse)
node tests\emsc-live.mjs
node tests\benchmark-live.mjs
node tests\usgs-e2e.mjs
```

Esiti live attesi: `PASS ...`, `NOT RUN ...` (rete bloccata) o `FAIL ...` con dettagli. Non dichiarare pass non eseguiti. Conservare output in `logs/`.

Avvio UI locale (sola lettura fonti live dal browser):

```powershell
npx serve .\public
# aprire http://localhost:3000, cambiare catalogo USGS/INGV, verificare stato, cache e offline
```

Non pubblicare, non fare deployment senza autorizzazione.
