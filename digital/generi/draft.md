# Draft — modello `giochi/carovane`

**Cos'è**: scegli una carta da un gruppo e passi il resto. Esempi: 7 Wonders, Sushi Go, 7 Wonders Duel (draft a piramide), It's a Wonderful World.

## Varianti
- **Draft a passaggio** (7 Wonders): mani che girano; scelta simultanea resa sequenziale (ognuno sceglie in ordine con le mani altrui coperte, poi le mani passano).
- **Draft aperto** (Duel, Azul): carte scoperte al centro; a turno se ne prende una. La piramide di Duel = `griglia` o `luoghi` con carte coperte che si scoprono quando le liberi (`coperta: true` nella vista).

## Stato
`mani[g]`, `scelte` del giro, `carovane[g]`/tableau, `round` e verso di passaggio (alterna sinistra/destra).

## Mosse
`{"zona": "mano", "indice": i}` = tieni quella carta. Azioni alternative (scartare per soldi, costruire una meraviglia): bottoni o due passi `da` (carta) / `a` (dove usarla).

## Tavolo
`mano` io e altri (coperte), `plancia` con le `carte` scelte (il tableau), `contatore` del round.

## AI
`determinizza` è obbligatorio: l'AI non conosce le mani degli altri, le immagina rimescolando le carte ignote (vedi Carovane). `valuta` con i set a metà strada (premia le coppie, non solo i set completi).

## Errori tipici
Passare le mani nel verso sbagliato; il mazzo che non basta per tutti i giocatori al massimo; carte che si possono scegliere due volte.
