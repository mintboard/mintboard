# Giochi di carte solo con i dati

Un gioco di carte senza regole.gd: solo `"partita": {"tipo": "carte", …}` in aspetto.json. Il motore lo gioca da solo.

- `nome`, `descrizione`, `regole_brevi` (3-5 righe separate da \n), `giocatori`: `[min, max]`.
- `mazzo`: `semi` `{"perla": "#8FB8DE"}` (nome e colore esadecimale, sempre: se il regolamento non lo dice, sceglilo adatto al tema e ben distinto dagli altri), `valori` `[1,2,3]`, `copie` di ogni carta. Carte speciali o senza seme **dentro `mazzo`**: `"mazzo": {"semi": …, "valori": …, "copie": 2, "carte": [{"nome": "Ape", "seme": "salvia", "valore": 0, "copie": 4, "testo": "…"}]}`.
- `mano`: carte iniziali a testa. `fila`: carte scoperte al centro, rimpiazzate dal mazzo quando si prendono.
- `turno`: i passi in ordine, `[{"scegli": ["pesca_fila", "pesca_mazzo"], "volte": 1}, …]`. Azioni: `pesca_mazzo`, `pesca_fila`, `gioca` (davanti a sé), `scarta`, `passa`. In un passo se ne fa una sola, a scelta. Un passo impossibile si salta.
- `poteri`: quando si gioca una carta, per nome della carta, seme o valore: `{"faro": [{"pesca": 1}]}`. Effetti: `{"pesca": n}`, `{"ruba": n, "da": "piu_carte"|"prossimo"|"tutti"}` (a caso dalla mano), `{"scartano": n}` (tutti gli altri, a caso), `{"punti": n}`, `{"ancora": true}` (un altro turno).
- `fine`: basta una condizione, controllata a fine turno: `{"mazzo_vuoto": true}`, `{"davanti": n}` (qualcuno ha n carte davanti), `{"round": n}`, `{"punti": n}`.
- `punti`: si sommano, sulle carte davanti a sé: `{"valori": true}`, `{"seme": "perla", "punti": 2}` (per carta), `{"gruppo": "semi_diversi"|"stesso_seme"|"stesso_valore"|"uguali", "quanti": n, "punti": p}` (per ogni gruppo), `{"scala": n, "punti": p}` (n valori di fila dello stesso seme), `{"maggioranza": "perla", "punti": p}`, `{"mano": -1}` (per carta rimasta in mano).
- `pareggio`: `["meno_mano", "piu_davanti"]`, in ordine. Se resta pari, è pareggio.

Usa solo queste voci: una voce inventata viene rifiutata. Se il gioco chiede altro (aste; e, quando qui non c'è anche la loro guida, prese, draft, mazzo personale, carte che si pagano, bersagli scelti dal giocatore), **non approssimare**: rispondi solo `NON BASTA: <che cosa manca>`.
