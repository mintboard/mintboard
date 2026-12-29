# Deck building (ognuno costruisce il suo mazzo)

Si aggiunge a `guida-carte.md` e a `costi.md`. Ognuno parte con un mazzetto, a ogni turno ha `mano` carte, le gioca, compra; a fine turno tutto va negli scarti e si ripesca, rimescolando gli scarti quando serve. Le carte comprate vanno negli scarti.

- `mazzetto`: `{"carte": [{"nome": "Brezza", "copie": 7}, …]}`, il mazzo di partenza di ognuno.
- `mazzo.carte`: le carte in vendita, con `costo` e `copie`. In vendita sono: `"mercato": true` = una pila scoperta per ogni nome (al massimo 10 nomi); oppure `"fila": 5` = le prime 5 del mazzo, rimpiazzate.
- `risorse`: quelle del turno, che ripartono da questi numeri a ogni turno: `{"soffi": 0}`. Se si gioca una sola azione per turno: `"azioni": 1` e sulle carte azione `"per_giocare": {"azioni": 1}`. Se si compra una sola carta: `"acquisti": 1`.
- `poteri`: che cosa dà ogni carta quando si gioca, per nome: `[{"prendi": {"soffi": 2}}]`, `[{"pesca": 2}, {"prendi": {"azioni": 1}}]`, `{"elimina": n}` (togli fino a n carte dalla mano, per sempre), `{"scarti": n}`. Una carta senza poteri non si gioca: dà solo punti.
- `turno`: `[{"scegli": ["gioca"], "volte": "libere"}, {"scegli": ["compra_mercato"], "volte": "libere"}]` (`compra_fila` con la fila); un passo solo con tutte e due se si può mischiare.
- `fine`: `{"pila": "Castello"}` (finita quella pila), `{"pile_vuote": 3}`, `{"round": n}`, con la fila anche `{"mazzo_vuoto": true}`.
- `punti`: su tutte le carte del proprio mazzo, `{"valori": true}`. Le carte che non danno punti hanno `valore` 0.

Esempio, con ogni voce al suo posto (`mano`, `mercato` e `risorse` accanto a `mazzo`, non dentro): `"mano":5,"mercato":true,"risorse":{"soffi":0,"acquisti":1},"mazzetto":{"carte":[{"nome":"Brezza","copie":7}]},"mazzo":{"carte":[{"nome":"Castello","costo":{"soffi":8},"copie":8,"valore":6}]},"fine":[{"pila":"Castello"}]`

`NON BASTA` se servono: carte che restano in gioco tra un turno e l'altro, reazioni nel turno degli altri, un tabellone, combattimento con punti vita, carte guardate o scelte dal mazzo.
