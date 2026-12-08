# FIX-r2 — Comandi Windows CMD esatti (no PowerShell, no simulazioni)

Cartella: C:\Users\anelk\Downloads\EARTHGUARD-FIX-r2\earthguard
Edge: C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe (verificato, 5.379.952 byte, v158.0.4370.61)
Node: v24.22.1, Python 3.15.1

## 0. Scompattare FIX-r2 (CMD, non PowerShell)
```cmd
cd /d C:\Users\anelk\Downloads
tar -xf EARTHGUARD-FIX-r2.zip
cd /d C:\Users\anelk\Downloads\EARTHGUARD-FIX-r2\earthguard
node --version
python --version
dir "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
```
Se tar non disponibile, scompatta con Esplora risorse in EARTHGUARD-FIX-r2.

## 1. LIVE-01 USGS
```cmd
cd /d C:\Users\anelk\Downloads\EARTHGUARD-FIX-r2\earthguard
node tests\usgs-e2e.mjs --live-only
```
Atteso: PASS NET-01, LIVE transport {"http":200}, PASS LIVE-01, TOTAL failed=0

## 2. LIVE-02 INGV (fix-r2)
```cmd
cd /d C:\Users\anelk\Downloads\EARTHGUARD-FIX-r2\earthguard
set "CHROMIUM=C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
node -e "console.log(process.env.CHROMIUM)"
node tests\ingv-e2e.mjs --live-only
```
Atteso dopo fix: PASS NET-02, LIVE transport {"http":200}, PASS LIVE-02, TOTAL failed=0 not-run=0
Se vedi ancora transport undefined, incolla tutto l'output: significa che il preset non è stato applicato (profilo bloccato).
Se vedi http 400/503 o error net::..., è risposta origine/rete reale, non harness.

## 3. EMSC-LIVE
```cmd
cd /d C:\Users\anelk\Downloads\EARTHGUARD-FIX-r2\earthguard
node tests\emsc-live.mjs
```
Atteso: LIVE transport {"http":200}, events=200, PASS EMSC-LIVE

## 4. Suite offline (senza rete, prova che nulla si è rotto)
```cmd
cd /d C:\Users\anelk\Downloads\EARTHGUARD-FIX-r2\earthguard
node --test tests\domain.test.mjs tests\match.test.mjs tests\verdict.test.mjs tests\race-isolation.test.mjs tests\benchmark.test.mjs tests\emsc.test.mjs tests\ingv.test.mjs
node tests\benchmark.mjs
```
Atteso: 59 pass 0 fail, 12/12 benchmark PASS

## Note CMD vs PowerShell
- In CMD usa set "CHROMIUM=...", non $env:CHROMIUM (quello è PowerShell).
- Expand-Archive, Test-Path sono PowerShell, in CMD danno "non riconosciuto": normale.
- In curl.exe interattivo usa %3A singolo; %%3A serve solo nei file .bat.
