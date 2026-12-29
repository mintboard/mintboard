# Tabellone a caselle: lavoratori e percorso

Basta questa guida. Si scrivono `"partita"` e, accanto, `"caselle"`. Niente coordinate: il tavolo le dispone da solo.

**Piazzamento lavoratori**: `{"tipo": "lavoratori", "nome", "descrizione", "regole_brevi", "giocatori": [2,5], "lavoratori": 3, "round": 5, "risorse": {"grano": 1, "monete": 0}, "avanzo": 0}`. A turno si mette un lavoratore su una casella libera, si paga e si riceve; finiti i lavoratori di tutti tornano a casa e il primo giocatore cambia. `lavoratori`: a testa. `avanzo`: ogni quante risorse avanzate un punto a fine partita, 0 = nessuno.
- `caselle`: `{"id": "forno", "nome": "Forno", "azione": {"paga": {"farina": 2}, "prendi": {"monete": 1}, "punti": 5}, "posti": 2}`. `punti` sono quelli che si guadagnano: «paghi 3 legno, 4 punti» è `{"paga": {"legno": 3}, "punti": 4}` (negativi = si perdono). `illimitato: true` = posti infiniti; `una_volta: true` = una volta a testa per round. Almeno una casella non deve far pagare.

**Percorso** (gara con i dadi): `{"tipo": "percorso", "nome", "descrizione", "regole_brevi", "giocatori": [2,6], "lunghezza": 40, "dadi": 2, "arrivo": "rimbalza"}`. Si tirano i dadi, si avanza, la casella d'arrivo fa la sua azione. Vince chi arriva per primo in fondo. `facce`: 6 se manca. `arrivo`: senza la voce chi supera il traguardo vince; `"rimbalza"` = torna indietro dei passi in più; `"fermo"` = resta dov'è.
- `caselle`: **solo quelle speciali**, `{"ordine": 7, "nome": "Ponte", "azione": {"muovi": 4}}`. Azioni: `muovi` (anche negativo: scale e serpenti), `fermo: n` (salta n turni), `ancora: true` (ritira). L'ultima casella non ha azione.

`NON BASTA` se servono: lavoratori di tipo diverso o che aumentano, edifici che si costruiscono, carte insieme alle caselle, comprare terreni o pagare affitti, più pedine a testa, mangiare le pedine, bivi, scelte sul movimento, mappe e territori.
