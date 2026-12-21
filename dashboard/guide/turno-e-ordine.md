# Primo giocatore e ordine di turno (M32)

Se il gioco ha un primo giocatore o un ordine che cambia, non scriverlo a mano: usa le funzioni del nucleo e il motore disegna da solo il segnalino "1 · Primo giocatore" sul pannello di chi lo tiene, e lo fa scivolare quando passa.
- In `setup`: `inizia_ordine(stato, primo)` (chi comincia; resta in `stato.iniziale` per pareggi e "tutti lo stesso numero di turni").
- A ogni round: `nuovo_round(stato, modo, dati)` con `orario`, `passa_sinistra`, `tracciato` ({"posizioni": [per giocatore], "verso": 1}), `punteggio` ({"punti"}), `passaggio` ({"passati"}), `offerta` ({"offerte"}). Con `"segnalino": false` cambia solo l'ordine.
- Dopo ogni mossa: `avanza_ordine(stato)` dà il turno al prossimo della fila e torna false a fine round.
- Esempi: `giochi/fiera` (il segnalino passa a sinistra) e `giochi/vendemmia` (ordine dal tracciato del risveglio).
