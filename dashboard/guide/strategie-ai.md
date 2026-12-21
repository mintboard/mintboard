# Strategie delle AI (M36.6)

Per provare le strategie del gioco (non solo i tipi di giocatore), dichiara in `regole.gd`:
- `func strategie() -> Array`: [{"id", "nome", "descrizione"}], le strade per vincere che il designer vuole mettere alla prova (chiediglielo).
- `func valuta_strategia(stato, g, id) -> float`: quanto il giocatore g è avanti su quella strada (più alto è meglio).
Nel menu ogni posto AI sceglie la sua strategia; l'AI preferisce le mosse che la fanno crescere. Prova: `test/strategie.gd -- --gioco <id> --a <strategia> --b <strategia>` (esempio: `giochi/vendemmia`).
