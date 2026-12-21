# Tempo reale e senza turni — modello `giochi/sintonia`

**Cos'è**: non ci sono turni, chiunque può agire quando vuole; conta il tempismo. Esempi: The Mind, Space Alert (a fasi), Galaxy Trucker (costruzione), Captain Sonar.

## Varianti
- **Silenzio e intesa** (The Mind): una sola azione possibile (giocare una carta), tutto sta nel *quando*. Niente chat: in digitale si toglie e si mostra solo chi sta per giocare.
- **Corsa contro il tempo** (Galaxy Trucker, Space Alert): tutti agiscono insieme finché scade la clessidra (zona `clessidra`), poi si risolve a fasi.
- **Squadre simultanee** (Captain Sonar): ogni ruolo ha le sue mosse sempre disponibili; serve un'interfaccia separata per ruolo.

## Come si dice al motore
- `info()` con `"tempo_reale": true`.
- `mosse(stato, g)` restituisce le mosse di **ogni** giocatore in ogni momento (non solo di chi "è di turno").
- `applica` legge chi ha mosso da `mossa._g` (lo aggiunge il motore).
- `attesa_ia(stato, g, mossa)` → secondi che un giocatore AI aspetta prima di fare quella mossa: è la "sensazione del tempo" dell'AI (in Sintonia: più è lontana la carta dall'ultima giocata, più aspetta). Se nel frattempo qualcun altro muove, l'AI ci ripensa.
- `di_turno` serve solo all'AI per le partite simulate: restituisci il giocatore più probabile (chi ha la carta più bassa).

## Stato
`mani[g]`, `tavola` (le carte giocate in ordine), `livello`, `vite`, `stelle`, `proposta` (l'azione di gruppo in corso), `finita`, `vinto`.

## Tavolo
`mano_indizi` o `mano` (le proprie carte; quelle degli altri coperte), `fila` con l'ultima carta giocata, `riepilogo` con livello, vite e stelle sempre visibili, `effetti` per la proposta di gruppo in corso.

## Azioni di gruppo
Un'azione che richiede l'accordo di tutti (la stella di Sintonia): una mossa "proponi" che crea `stato.proposta`, poi una mossa "d'accordo"/"no" per ognuno; quando tutti sono d'accordo si applica. Mostra la proposta in `effetti(stato, g)`.

## AI
L'AI non può "sentire il tempo" degli umani: lo simula con `attesa_ia`. Nelle partite simulate (`test/simula.gd`) i tempi non contano e l'ordine lo decide `di_turno`: il simulatore misura gli errori di regole, **non** la difficoltà reale del gioco con persone.

## Collaudo
2026-11-27: `simula.gd -- --gioco sintonia --partite 20` → zero errori, 26 partite finite, nessuna vinta dalla squadra di AI (l'AI simulata gioca senza tempi). Da rivedere `di_turno`/`attesa_ia` se si vuole un'AI che a volte vince.

## Errori tipici
Mosse che diventano illegali mentre l'altro le sta per fare (il motore rifiuta le mosse non più legali); partite che non finiscono se nessuno agisce (limite di mosse o di tempo); informazioni nascoste: la `vista` copre le carte degli altri.


**Risposte fuori turno** (Nope, Mancato!): non serve un gioco tutto in tempo reale; una finestra di risposta del nucleo (`apri_finestra`, M12) basta, e nel prototipo si gioca senza turni solo per quei secondi.
