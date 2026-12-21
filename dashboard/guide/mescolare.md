# Mischiare e rimettere una carta nel mazzo (M36.5)

- `mescola(mazzo, rng)` mescola con il caso della partita. La cima del mazzo è la fine dell'array (`pop_back()` pesca).
- `metti_nel_mazzo(mazzo, carta, posizione)` rimette una carta contando dalla cima (0 in cima, `mazzo.size()` in fondo).
- Quando il giocatore sceglie dove rimetterla (la carta pericolosa da rimettere nel mazzo), `mosse(...)` restituisce `mosse_posizione(mazzo, "Rimetti la carta")`: il giocatore vede un solo controllo con la posizione e Rimetti, l'AI sceglie la posizione come una mossa qualsiasi. Esempio: `giochi/miccia`.
