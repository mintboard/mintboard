# Prese (trick taking) — modello `giochi/briscola`

**Cos'è**: ognuno gioca una carta a turno in una "presa"; vince la presa la carta più forte secondo seme di uscita, briscola/atout, valore. Esempi: Briscola, Scopa (prese per somma), Tressette, The Crew (cooperativo), Wizard (scommesse sulle prese).

## Stato
- `mani`: array per giocatore; `in_tavola`: le carte della presa in corso con chi le ha giocate; `prese`: carte vinte per giocatore; `mazzo`; `briscola` (o atout); `primo` della presa.
- Per The Crew-like: `missioni` (carte obiettivo assegnate), `comunicazioni`; per giochi a scommessa: `scommesse[g]`.

## Mosse
- Una carta della propria mano: `{"zona": "mano", "indice": i}`. **Obbligo di rispondere al seme** (Tressette, The Crew): filtra in `mosse()` le carte legali, non controllare dopo.
- Scommessa/dichiarazione: bottoni `{"testo": "Punto 2 prese", "scommessa": 2}`, una per valore.
- Quando la presa è completa, `applica` la assegna e imposta `stato.evento = {n, testo: "X prende", zona: "tavola", carte: [...]}`: il tavolo la mostra 1,4 secondi prima di sgombrare.

## Tavolo
`mano` (io e altri), `fila` per la presa in corso, `carta` per la briscola, `mazzo`, `pila` per le prese. Per 4 giocatori in coppia: metti il compagno di fronte (mano altri) e i punti di squadra in `punteggi`.

## Informazione nascosta e AI
- `vista(g)` copre le mani altrui (`copri(stato, g, "mani")`); `determinizza` rimescola mani altrui + mazzo tra loro (vedi Briscola). Senza `determinizza` l'AI bara.
- Nei cooperativi (The Crew) `punteggi` è uguale per tutti e `valuta` = missioni compiute: l'AI collabora da sola.

## Errori tipici
Dimenticare chi apre la presa dopo (di solito chi l'ha vinta); contare i punti delle carte e non delle prese (o viceversa); pescare a fine presa nell'ordine sbagliato (prima chi ha preso).
