# Controllo del territorio — modello `giochi/trono`

**Cos'è**: si piazzano o muovono unità in regioni; chi ha la maggioranza prende punti o controllo. Esempi: The King is Dead, El Grande, Small World, Risk, Catan (insediamenti).

## Stato
`regioni[i]` = elenco dei giocatori presenti (o `{giocatore: n}`), `riserva[g]`, valore delle regioni, eventuali adiacenze (`ADIACENTI = {0: [1, 3], ...}`).

## Mosse
Piazzare `{"zona": "regioni", "indice": i}`; muovere `da`/`a` tra regioni adiacenti (attenzione: se la stessa regione è sia meta di un piazzamento sia sorgente di un movimento, separa le due cose in fasi o usa un bottone per il movimento); azioni speciali (scacciare, conquistare) come bottoni con i dati.

## Mappe
- Regioni astratte: zona `luoghi` (ogni regione è una tessera con i pezzi dentro).
- Mappa vera con confini: `mappa` (nodi = regioni, tratte = confini) o `esagoni` con `colori` per i territori.
- Catan: `esagoni` con `incroci` (case/città) e `lati` (strade); i nomi degli incroci e dei lati li danno `incroci_esagono(q, r)`, `lati_esagono(q, r)`, `estremi(lato)`, `incroci_vicini(incrocio)`, `esagoni_di(incrocio)` in `nucleo/regole.gd`.

## Punteggio
Maggioranza con parità: decidi la regola (divisione, nessuno, chi è arrivato prima) e scrivila nel regolamento. Funzione `punteggi` che ricalcola tutto dallo stato.

## Errori tipici
Regioni piene e giocatori con pezzi in riserva ma nessuna mossa (serve "Passa" e una condizione di fine); maggioranze calcolate solo a fine partita quando il gioco le conta a ogni round.
