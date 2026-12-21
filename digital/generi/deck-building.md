# Deck building — modello `giochi/bottega`

**Cos'è**: ognuno ha un mazzo personale che migliora durante la partita comprando carte da un mercato comune. Esempi: Dominion, Star Realms, Clank!, Dune Imperium (con piazzamento).

## Stato
Per ogni giocatore `mazzi[g]`, `mani[g]`, `scarti[g]`, `giocate[g]` (in gioco questo turno). Comuni: `mercato` (pile `{nome, n}` o una fila che si rimpiazza dal mazzo mercato), contatori del turno (`monete`, `azioni`, `acquisti`).

## Il ciclo (da non sbagliare)
1. Pesca 5 (se il mazzo finisce: gli scarti si mescolano con `mescola(..., rng)` e diventano il mazzo).
2. Fase azioni: `{"zona": "mano", "indice": i}` per le carte azione; ogni carta applica il suo effetto (dizionario `azione: {carte, monete, azioni, acquisti}` — dati, non codice, finché basta).
3. Fase acquisto: `{"zona": "mercato", "indice": i}` per ogni carta pagabile.
4. "Fine turno": mano + giocate negli scarti, pesca la nuova mano. Le monete si **calcolano** (tesori in mano + bonus − spese), non si accumulano a mano.

## Tavolo
Mercato come `fila` con `scala` < 1 (molte carte), `mano` io, `fila` "in gioco", `mazzo` con il numero (dato da `vista`: `mio_mazzo`), `pila` scarti, `contatore` monete/acquisti. Effetti con bersaglio (scarta, elimina una carta): due passi `da`/`a` o una fase dedicata.

## AI
Con i punti solo nelle terre l'AI non capisce che comprare Oro è buono: `valuta` deve sommare punti e "forza del mazzo" (monete medie per carta), come in Bottega. `determinizza` rimescola i mazzi (l'ordine non si conosce).

## Errori tipici
Mescolare con `shuffle()` (non deterministico); dimenticare `n` sulle pile; fine partita mai raggiunta se nessuno compra le carte che la fanno scattare (aggiungi un limite di turni).
