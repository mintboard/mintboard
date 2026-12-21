# Roll & write — modello `giochi/taccuino`

**Cos'è**: si tirano dadi (o si girano carte) comuni e ognuno scrive sul proprio foglio. Esempi: Railroad Ink, Cartographers, That's Pretty Clever, Welcome To. Scala benissimo: 1-20 giocatori.

## Stato
`fogli[g]` (griglia di valori o simboli; `null` = vuoto), `dadi` comuni, `round`. Il turno è "simultaneo" reso sequenziale: nel round tutti scrivono, uno dopo l'altro, con gli stessi dadi; l'ultimo fa partire il tiro nuovo.

## Mosse
Due passi `da`/`a`: `da` = il dado scelto (`{"zona": "dadi", "indice": d}`), `a` = la casella (`{"zona": "foglio", "x", "y"}`). Si fanno trascinando il dado sulla casella. Simboli (strade di Railroad Ink): il valore del dado è un tipo di pezzo; scrivi nel foglio `{"tipo": "tessera", "immagine": "immagini/curva.png", ...}` o usa `angolo` per ruotare.

## Tavolo
`griglia` con `dati: "mio_foglio"` (preparato da `vista(g)` con le tessere), `dadi`, `plancia` altri con i punti, `blocco` per gli appunti a mano (penna, pennarello, evidenziatore, gomma, testo).

## Punteggio
Scrivi una funzione statica `punti_foglio(f)` usata sia da `punteggi` sia da `vista` (per mostrare i punti parziali). Un roll & write è un puzzle: `valuta` = punti attuali del foglio basta all'AI.

## Errori tipici
Il foglio pieno prima della fine dei round (o viceversa); permettere di scrivere sullo stesso dado due volte quando il gioco lo vieta; troppe mosse (16 caselle × 6 valori è il massimo ragionevole).
