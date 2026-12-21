# Piazzamento lavoratori — modello `giochi/raccolto`

**Cos'è**: a turno mandi un lavoratore in un luogo e ne prendi l'effetto; i luoghi occupati sono chiusi agli altri. Esempi: Everdell, Raiders of the North Sea, Lords of Waterdeep, Agricola, Stone Age.

## Come lo fa Dire Wolf (Everdell, Raiders)
Tabellone comune al centro con i luoghi e i posti liberi visibili; la tua plancia in basso (risorse, lavoratori a casa, carte giocate); gli avversari in riquadri compatti apribili; i lavoratori volano dalla plancia al luogo; le risorse guadagnate compaiono con "+2". Il motore fa tutto questo da solo con le zone `luoghi` e `plancia`.

## Stato
- `luoghi`: `[{nome, premio, costo, posti, pezzi: [...], testo, colore}]` — `pezzi` sono i lavoratori piazzati (`{"forma": "meeple", "giocatore": g}`).
- `plance[g]`: `{risorse: {...}, carte: [...], pezzi: [lavoratori a casa], punti}`. Tieni nello stato direttamente il formato della zona: niente conversioni in `vista`.
- Stagioni/round e chi ha già "chiuso".

## Mosse
`{"zona": "luoghi", "indice": i}` per ogni luogo libero e pagabile; carte da costruire `{"zona": "prato", "indice": j}`; "Chiudi la stagione" quando i lavoratori sono finiti (Everdell) o richiama obbligatorio (Raiders: piazza e poi riprendi da un altro luogo = mossa in due passi `da`/`a`).

## Varianti
- **Accumulo** (Agricola): i luoghi aumentano il premio a ogni round finché qualcuno li prende → vedi `giochi/dispensa`.
- **Luoghi esclusivi o condivisi**: `posti` 1 o più.
- **Lavoratori diversi** (colori/forme con poteri): `pezzi` con campi propri; il luogo controlla `tipo`.

## Errori tipici
Lavoratori che non tornano a fine round; giocatore senza mosse quando ha ancora lavoratori ma tutti i luoghi sono pieni (aggiungi sempre una mossa di riserva); premi applicati prima di pagare il costo.
