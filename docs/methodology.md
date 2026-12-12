# Metodologia e limiti

Questa pagina descrive il comportamento di EARTHGUARD. La versione pubblica è in `public/methodology.html` ed è disponibile in italiano, inglese e arabo. Il contenuto è lo stesso; qui è riportato in forma documentale.

## Cosa fa e cosa non fa

EARTHGUARD mostra epicentri e campi dichiarati da cataloghi pubblici, con provenienza e limiti. Non prevede terremoti, non stima la probabilità di un evento, non calcola scuotimento, danni o sicurezza di un luogo e non sostituisce autorità, bollettini o allerte ufficiali.

Un elenco vuoto non significa assenza di attività: la fonte può non aver ancora pubblicato un evento, oppure l'evento può cadere fuori dalla finestra o dal filtro scelto.

## Cataloghi e finestre

Le fonti sono tenute separate. Ogni scheda mostra catalogo, link ufficiale, ora di origine e ora di ricezione. Le finestre sono quelle dichiarate dalle fonti, non una copertura globale continua.

| Fonte | Finestra e limiti | Stato di revisione |
| --- | --- | --- |
| USGS | Feed globale settimanale, completezza variabile per area e magnitudo. | Dichiarato quando presente. |
| INGV ISIDe | Area italiana 35–48°N, 5–20°E; magnitudo minima 2; ultimi 7 giorni; massimo 200 record. | Non dichiarato nel formato semplificato. |
| EMSC SeismicPortal | 7 giorni; magnitudo minima 4; massimo 200 record; area europea e mediterranea. | Non dichiarato; `lastupdate` è l'ultimo aggiornamento. |

Se la fonte raggiunge il limite di record, la lista è segnalata come incompleta.

## Nessuna fusione automatica

Due osservazioni vicine non vengono mai unite. Il confronto tra cataloghi è advisory: mostra un possibile candidato con le finestre usate (120 secondi, 150 km, differenza di magnitudo 1.0) e le differenze di tempo, distanza e magnitudo. Le soglie sono provvisorie e non sono una validazione scientifica.

"Stesso evento possibile" è un'ipotesi da verificare su bollettini o dati strumentali ufficiali. Una coppia di cataloghi non è una conferma indipendente.

## Incertezza e provenienza

Per ogni evento l'app distingue:

- ora di origine, secondo la fonte;
- ora di ricezione, quando il browser ha scaricato il dato;
- età della copia conservata;
- stato `reviewed`/`preliminary` solo se la fonte lo dichiara;
- finestra della fonte e troncamento;
- campi non dichiarati, lasciati come "non indicato".

Una copia più vecchia della soglia diventa "feed in ritardo" e non viene presentata come fresca.

## Revisioni osservate

Quando una nuova copia dello stesso evento differisce dalla precedente, l'app registra le modifiche in una timeline. Le copie sono conservate solo sul dispositivo, per un massimo di 240 eventi, 8 passaggi per evento e 10 giorni. La timeline confronta copie locali, non lo storico ufficiale della fonte, e non inventa versioni mancanti.

## Ricerca, area, confronto e cronologia

- La ricerca è locale e considera luogo, identificativo, autore, tipo di magnitudo e catalogo.
- L'area è un rettangolo WGS84 disegnato sulla mappa. Non è un confine amministrativo né l'area degli effetti.
- Il confronto mostra due eventi affiancati con i valori pubblicati e la distanza epicentrale. Non assegna un vincitore e non dichiara un'identità.
- La cronologia di un luogo usa gli eventi nel raggio e nel periodo scelto, già scaricati dal catalogo attivo. Il grafico mostra solo eventi con magnitudo; gli altri restano nella tabella.

## Export

Il JSON conserva provenienza, finestra e unità. Il CSV segue RFC 4180, usa date ISO UTC, mantiene i valori mancanti vuoti e non converte le scale di magnitudo. Il nome del file include catalogo e data.

## Luoghi salvati, notifiche e privacy

I luoghi salvati restano in `localStorage`, senza account e senza sincronizzazione. Contengono nome, coordinate, raggio e soglia. Il filtro locale calcola solo la distanza epicentrale: non misura scuotimento o rischio.

"Nuovi dall'ultima visita" confronta gli eventi ricevuti con l'ultima visita registrata. La visita avanza solo fino all'evento più recente già ricevuto, così un evento in ritardo non viene nascosto. Le notifiche sono opt-in, silenziose, raggruppate al massimo in tre eventi per lotto e non sono un sistema di allerta pubblica.

## Offline e aggiornamenti

Il service worker conserva la shell statica e la serve offline. Una copia salvata è sempre etichettata con età e riferimento della finestra. Una cache danneggiata viene eliminata e ricostruita alla visita successiva. Una nuova versione si installa accanto alla precedente e richiede una ricarica esplicita.

## Accessibilità e lingue

L'interfaccia punta a WCAG 2.2 AA: skip link, regioni live, etichette esplicite, focus visibile 2 px con offset 2 px, controlli con target di almeno 44 px (i link dentro il testo seguono il flusso della riga), rispetto di `prefers-reduced-motion` e nessuno scorrimento orizzontale misurato da 280 a 1440 px di larghezza. Le lingue sono italiano, inglese e arabo con direzione RTL.

La verifica automatica con axe-core non sostituisce un test con lettori di schermo reali e dispositivi reali.

## Licenze e attribuzione

Il codice è MIT. I dati non sono MIT:

- USGS Earthquake Hazards Program: dati pubblici statunitensi, con possibili eccezioni di terze parti.
- INGV/ISIDe: CC BY 4.0, citazione ISIDe Working Group (2007).
- EMSC-CSEM SeismicPortal: CC BY 4.0 con attribuzione.
- Natural Earth: cartografia di base di pubblico dominio.

EARTHGUARD non è affiliato a USGS, INGV o EMSC. Dettagli e link in [CREDITS.md](../CREDITS.md).

## Fuori perimetro

Non sono operativi: previsione, allerte push di emergenza, scuotimento, danni, frane, incendi, alluvioni, storico oltre il feed e ricerca globale multi-disastro. Un backend e ulteriori cataloghi sono estensioni documentate, non funzioni attive in questa build.
