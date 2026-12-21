# Rete di città — modello `giochi/binari`

**Cos'è**: si raccolgono carte (o risorse) per conquistare tratte tra città e collegare obiettivi. Esempi: Ticket to Ride, Brass (con industrie), Power Grid (con aste e centrali), Concordia (con commercio).

## Stato
`tratte` (per ogni tratta chi l'ha presa, −1 = libera), `mani[g]`, `scoperte` (le carte visibili da prendere), `mazzo`, `scarti`, `biglietti[g]` (obiettivi segreti `[città_a, città_b, punti]`), `vagoni[g]` (pezzi rimasti: è il timer della partita). Le città e le tratte sono costanti del gioco.

## Mosse
Tre scelte, una per turno: pescare dal mazzo, prendere una scoperta, conquistare una tratta (`{"zona": "mappa", "indice": t, "colore": c}`; una mossa per colore possibile sulle tratte grigie). Il pagamento si fa da solo: prima le carte del colore, poi i jolly.

## Tavolo
`mappa` con `dati` = `{"nodi": [{nome, x, y}], "tratte": [{da, a, lunghezza, colore, giocatore}]}` costruito nella `vista` (una tratta con `giocatore` mostra i vagoni del suo colore); `mazzo`, `fila` per le scoperte, `fila` con le carte stile `biglietto` (`citta`, `punti`) per i propri obiettivi, `mano`, `plancia` con vagoni e carte rimaste. Tratte con costi e città con posti: `rete_costi`.

## AI
`determinizza` obbligatorio: le mani e i biglietti degli altri sono segreti (si rimescolano con il mazzo e i biglietti non usati). `valuta` conta i punti delle tratte e i biglietti già collegati, e toglie metà dei punti di quelli ancora aperti: così l'AI si muove verso le sue città.

## Errori tipici
Il mazzo che finisce (rimescola gli scarti con l'`rng` del gioco, mai `shuffle()`); i punti dei biglietti mostrati durante la partita (li riveli solo alla fine); una partita che non finisce se nessuno conquista (limite di mosse); collegamenti contati con le tratte di un altro giocatore.

## Collaudo
2026-11-29: `simula.gd -- --gioco binari --partite 20` → zero errori, 26 partite finite, circa 31 mosse a partita, vittorie distribuite.
