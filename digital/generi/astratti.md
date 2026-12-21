# Astratti — modelli `giochi/vetrate` e `giochi/corsa-esagoni`

**Cos'è**: informazione completa (o quasi), poca fortuna, regole di piazzamento o movimento. Esempi: Azul, Sagrada, Santorini, Hive, scacchi, Onitama.

## Due famiglie
1. **Draft e piazzamento** (Azul, Sagrada): un mercato comune (`pezzi` con `"da": "sacchetto"`), una griglia personale con vincoli (colore, adiacenze). Mossa `da` = pezzo del mercato, `a` = casella. Fine round quando il mercato si svuota.
2. **Movimento** (Santorini, Hive, corsa-esagoni): pezzi sul tabellone comune che si spostano. Mossa `da`/`a` tra caselle della `griglia` o degli `esagoni`; cattura = la meta è occupata da un avversario.

## Vincoli
Scrivi una funzione statica `puo(griglia, x, y, pezzo)` e usala in `mosse()`: genera solo mosse legali. Raggruppa le mosse equivalenti (due vetri dello stesso colore) per non esplodere di opzioni.

## Tavolo
`griglia` (colori alterni o `colori` per caselle speciali), `esagoni` (coordinate assiali), `pezzi`, `sacchetto`. I pezzi scivolano da soli quando cambiano casella.

## AI
Gli astratti sono dove l'AI Monte Carlo funziona meglio: `valuta` = differenza di punti (o di avanzamento). Per giochi a 2 metti un `valuta` che premi anche la posizione (centro, mobilità), non solo il risultato finale.

## Errori tipici
Partite che non finiscono (stallo, ripetizioni): limite di mosse; il primo giocatore troppo avvantaggiato: alterna chi inizia il round.
