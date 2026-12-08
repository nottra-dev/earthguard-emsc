# EARTHGUARD | LOTTO 0 parziale

Copia di sviluppo separata da FINAL-STRESS-r1. Non è un rilascio, non abilita i verdetti nella UI e non costituisce validazione scientifica.

## Modifiche

- R3/R7: `assessSearch` calcola i candidati dalla stessa risposta per cui è presentata la prova di copertura. `no-match` è un esito direzionale, non il risultato di un punteggio basso. La copertura deve dimostrare freschezza, ambito pertinente, esaurimento, compatibilità dei filtri e assenza di scarti. `204` e `404` sono vuoti solo se previsti dal profilo dell’endpoint; per un vuoto servono comunque tutte le altre prove. Il gate EMSC respinge cap sopra 200 e non presume che 200 risultati siano completi.
- R2: `verdictForPair` accetta `official-match` solo con prova di una risposta diretta di rete collegata all’azione attiva, agli ID qualificati e allo snapshot della coppia. Controlla URL, decoder, tempi, misfit, conflitti e invalidazione. Chiavi e booleani legacy non sono prove. La prova EventID valida o conflittuale fornita al valutatore direzionale impedisce un `no-match` contraddittorio.
- Aggiunti sette test per i due gate; rimossi dal set di regressione gli attesi basati su booleani o solo punteggio. Le fixture storiche sono invariate. I nuovi input di prova sono sintetici.

## Confine di fiducia e non verificato

- Nessun profilo live viene attivato e non è stato aggiunto un client di rete. I valutatori richiedono osservazioni attendibili dell’adapter, non attestazioni ricevute dal browser come input utente o campi arbitrari del feed. Restano da provare, per ogni endpoint reale, esaustività, filtri, ambito, paginazione, freschezza e ritardo di pubblicazione. Il valutatore parziale supporta uno snapshot singolo e, in caso di area che attraversa l’antimeridiano, richiede conservativamente longitudine globale. La prova non sostiene completezza fisica dei cataloghi.
- Restano da verificare dal vivo schema e URL serviti da EventID, dominio del misfit, timeout e durata massima, CSP/CORS, e la gestione nell’adapter degli annullamenti, delle revoche e delle revisioni. I valori temporali e del misfit nei test non sono soglie approvate. L’adapter EMSC legacy non è cambiato e chiede ancora 201 risultati; le sue risposte non sono automaticamente utilizzabili come prova per questo gate. Nessuna autorizzazione al live è implicita.
- Non modificati: `likely-match` legacy, calibrazione scientifica, magnitudo, dipendenze, revisioni e disegno del benchmark esteso. Non usare i verdetti legacy come evidenza di identificazione scientifica. Restano da verificare il rilascio nelle cinque lingue, arabo RTL su dispositivi reali, accessibilità, offline, licenze e prestazioni.

## Riproduzione locale

Con Node.js 24, dalla radice della copia:

1. `node --test tests/*.test.mjs` (66/66, compresi i sette nuovi test).
2. `node --test tests/final-stress-r1.mjs` (16/16, parte dei controlli è statica).
3. `node tests/benchmark.mjs` (12/12 invarianti; nove mapping diretti, non una validazione scientifica).

I log di questa consegna sono in `logs/lotto0-parziale/`. Gli altri log e rapporti sono storico della baseline. Non sono stati eseguiti test live né prove su dispositivi reali.
