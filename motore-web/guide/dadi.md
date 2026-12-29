# Giochi di soli dadi

Basta questa guida. `"partita": {"tipo": "carte", "nome", "descrizione", "regole_brevi", "giocatori": [min, max], "dadi": {…}, "fine": […]}`: il tipo resta `"carte"`, ma **niente** mazzo, turno, punti. `dadi`: `quanti` (1-8), `facce` (6 se manca), e **una** di queste due forme.

**Scheda di combinazioni**: si tira fino a `lanci` volte tenendo i dadi che si vuole, poi si segna una casella ancora vuota. Finisce quando le schede sono piene.
- `scheda`: `[{"nome": "Uni", "faccia": 1}, …]`. Ogni casella ha una condizione e i punti: `faccia` (somma di quella faccia, senza `punti`), `uguali: 3`, `gruppi: [3,2]`, `scala: 4` (numeri di fila), nessuna condizione = qualsiasi dado. `punti`: un numero o `"somma"` (tutti i dadi).
- `premio`: `{"prime": 6, "almeno": 63, "punti": 35}`: se le prime 6 caselle fanno almeno 63.

**Tenta la sorte** (`sorte`): si tira finché si vuole, chi si ferma tiene i punti del turno, chi sbaglia li perde.
- `{"perde": [1]}`: si sommano i dadi, se esce una di quelle facce si perde il turno. Oppure
- `{"vale": [{"faccia": 1, "punti": 100}, {"uguali": 3, "punti": [1000,200,300,400,500,600]}, {"scala": 6, "punti": 1500}]}`: dopo ogni tiro si mette da parte almeno un dado che vale e si ritirano gli altri; se niente vale si perde. Usati tutti, si ritirano tutti. `punti` in elenco = uno per faccia.
- `minimo`: punti che servono per fermarsi.
- `fine`: `[{"punti": 100, "fine_giro": true}]` oppure `[{"round": n}]`.

`NON BASTA` se servono: dadi con simboli diversi da numeri, dadi di tipo diverso insieme, dadi che muovono pedine (vedi `caselle.md`), scommesse o bluff sui dadi nascosti, punteggi che sbloccano altre caselle.
