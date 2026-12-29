# Carte che si pagano, risorse, bersagli

Si aggiunge a `guida-carte.md`.

- `risorse`: `{"legna": 2, "oro": 0}`, tutte quelle del gioco con la quantità iniziale di ognuno. `rendita`: quello che si riceve a inizio turno. `incasso`: quello che dà l'azione `incassa`.
- Costi: `"costo": {"legna": 2}` sulla carta in `mazzo.carte`, oppure `costi`: `{"fuoco": {"legna": 1}, "fuoco 4": {"legna": 5}}` per seme, valore o carta («seme valore»). Si paga giocando la carta; con `compra_fila` si paga comprandola e poi si gioca pagando di nuovo: se nel gioco si paga una volta sola, usa `pesca_fila` + `gioca`.
- `sconti`: `{"Catasta": {"legna": 1}}`: la carta davanti a te vale quella risorsa a ogni pagamento, senza consumarsi.
- Azioni nuove di `turno`: `incassa`, `compra_fila`. `"volte": "libere"` = quante volte si vuole (non con `incassa`, `passa`, `pesca_fila`).
- Effetti nuovi di `poteri`: `{"prendi": {"legna": 2}}`, `{"colpisce": 3}` (gli altri perdono 3 punti), `{"scarti": 1}` (scarti tu, a scelta). Con `"da": "scelto"` il giocatore sceglie a chi: `{"ruba": 1, "da": "scelto"}`, `{"scartano": 1, "da": "scelto"}`, `{"colpisce": 3, "da": "scelto"}`.
- `punti` nuovi: `{"risorsa": "legna", "ogni": 3, "punti": 1}`, `{"carta": "Torre", "punti": 4}`, `{"valore": 7, "punti": 2}`.
- `fine`: aggiungi `"fine_giro": true` se tutti devono aver giocato lo stesso numero di turni. `{"punti": -20}` = quando qualcuno scende a −20.

`NON BASTA` se servono: scambi tra giocatori, vita ed eliminazione, scegliere quale carta rubare o distruggere, attaccare una carta, risposte nel turno degli altri, poteri che durano, costi diversi da risorse.
