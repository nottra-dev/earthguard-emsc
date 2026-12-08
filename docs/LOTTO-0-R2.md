# EARTHGUARD: Lotto 0 r2

Build di sviluppo. Consulta i cataloghi USGS e INGV separatamente. Non è un servizio di allerta.

## Cosa cambia

- **Copie salvate:** validazione di metadati e record INGV, controllo degli identificativi e ricostruzione dei link ufficiali. USGS scarta copie malformate o prive di record utilizzabili se contenevano record non validi. Una copia scartata non viene presentata come catalogo vuoto. In modalità salvata o in ritardo, il filtro temporale usa la finestra del catalogo (generazione USGS o fine interrogazione INGV), non l'ora in cui la copia è stata ricevuta.
- **PWA:** la pagina e le risorse della shell provengono dalla stessa cache di versione quando il worker controlla la scheda e la cache è integra. Nessuna cache dei feed nel worker. Gli aggiornamenti attendono la chiusura delle schede della versione precedente. Le cache delle nuove versioni sono separate per percorso di installazione; la vecchia cache non strutturata per percorso non viene rimossa automaticamente.
- **Registro:** ordine per data o magnitudo pubblicata, con valori mancanti in fondo nell'ordine per magnitudo. L'impostazione è locale e non altera la mappa. La tastiera mantiene il focus sulla riga quando resta disponibile. Nessuna conversione tra scale di magnitudo.

## Verifica riproducibile

- Node 24: `node tests/verify.mjs`. Risultati: 75 test automatici, 16 controlli stress (alcuni statici), 12 invarianti del benchmark congelato.
- Chromium e Python: `node tests/verify.mjs --browser`. Risultati: smoke test desktop, viewport mobile 390 px e offline; 16 controlli USGS, 17 INGV e nessun difetto nella prova di concorrenza. I feed delle prove browser sono simulati. Il log `logs/r2/verify.txt` conserva i dettagli. `EG_NO_SANDBOX=1` è stato usato solo per Chromium nell'ambiente isolato della verifica, non è richiesto su un normale desktop.
- `node tests/usgs-e2e.mjs --live-only` e `node tests/ingv-e2e.mjs --live-only`: entrambi non verificati qui. Chromium non ha ottenuto HTTP 200 a causa del tunnel di rete. I log separati non attestano un guasto dei fornitori.

## Prima di un rilascio pubblico

Verificare i due feed reali da un browser senza il blocco di rete, provare un aggiornamento da r1 a r2 sul dominio finale, pubblicare `public/` come un'unica versione (incrementando la cache a ogni modifica della shell) e verificare dispositivi e accessibilità. Nessun verdetto di associazione, profilo EventID, EMSC nell'interfaccia, notifica o nuovo pericolo è stato attivato. Il benchmark non è una validazione scientifica o un confronto di superiorità con altre app.
