# Giochi di prese

Si aggiunge a `guida-carte.md` (nome, giocatori, mazzo, punti, pareggio sono gli stessi). Con `prese` il turno è già quello: chi apre gioca una carta, gli altri rispondono, chi vince apre la presa dopo. **Non si scrivono** `turno`, `poteri`, `fila`.

- `mazzo`: ogni carta con il suo `valore`. Le carte che danno punti diversi dalla loro forza: `forza` qui sotto e `{"valore": 1, "punti": 11}` in `punti`.
- `prese`:
  - `obbligo`: `"seme"` (si risponde al seme se si può), `"seme_poi_briscola"` (chi non può deve giocare briscola), `"nessuno"`.
  - `briscola`: il nome di un seme, oppure `"scoperta"` (una carta girata dopo aver distribuito). Senza briscola, togli la voce.
  - `forza`: i valori dal più debole al più forte, se non è l'ordine dei numeri: `[2,4,5,6,7,8,9,10,3,1]`.
  - `vince_sempre`, `perde_sempre`: nomi di carte speciali senza seme, `["Mago"]`, `["Giullare"]`.
  - `distribuisci`: `"tutte"`, oppure le carte a testa mano per mano, `[1,2,3,4]`: finito l'elenco finisce la partita. Se ogni mano è uguale, basta `mano`.
  - `pesca`: `true` se dopo ogni presa si pesca una carta (con `mano`). Le carte devono dividersi in parti uguali tra i giocatori.
  - `promessa`: `{"giusta": 20, "per_presa": 10, "scarto": -10, "ultimo_vincolato": true}`: ognuno dice quante prese farà; punti se indovina, per presa fatta, per ogni presa di differenza. `ultimo_vincolato`: l'ultimo non può far tornare i conti.
- `punti`, sulle carte vinte a fine mano: valgono tutte le voci di `guida-carte.md`, anche negative (`{"seme": "Cuori", "punti": -1}` = un punto in meno per ogni Cuori raccolto), e in più `{"prese": 1}` (per presa), `{"ultima_presa": 10}`, `{"carta": "Dama nera", "punti": -13}`, `{"valore": 1, "punti": 11}`.
- `fine`: `{"round": n}` = n mani, `{"punti": n}` a fine mano; negativo = qualcuno scende fin lì.

Esempio: `{"tipo":"carte","nome":"…","giocatori":[2,2],"mazzo":{"semi":{"Lumi":"#D9A62E","Gatti":"#8257A8"},"valori":[1,2,3,4,5]},"mano":3,"prese":{"obbligo":"nessuno","briscola":"scoperta","forza":[2,4,5,3,1],"pesca":true},"fine":[{"round":1}],"punti":[{"valore":1,"punti":11},{"valore":3,"punti":10}]}`

`NON BASTA` se servono: squadre o coppie, scambio di carte prima di giocare, obbligo di superare, briscola scelta da un giocatore, chi apre deciso da una carta, prese che valgono al contrario solo in certe mani.
