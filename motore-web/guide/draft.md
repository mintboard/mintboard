# Giochi di draft (scegli e passa)

Si aggiunge a `guida-carte.md`. Tutti scelgono in segreto una carta della mano, si scoprono insieme e restano davanti a chi le ha scelte; le mani passano. **Non si scrivono** `turno`, `fila`.

- `mano`: le carte a testa di ogni mano. Il mazzo deve bastare per tutte le mani: mano × giocatori × round.
- `draft`: `passa` `"sinistra"` | `"destra"` | `"alterna"` (cambia a ogni mano); `resto`: quante carte in fondo alla mano si scartano (0 se si prendono tutte); `azzera`: `true` se a fine mano si segnano i punti e le carte davanti si tolgono.
- `poteri`, quando la carta si scopre, solo: `{"punti": n}`, `{"prendi": {"monete": 2}}`, `{"colpisce": n}` (gli altri perdono n punti; con `"da": "prossimo"` solo quello dopo).
- Se le carte si pagano: `risorse`, `costo`, `sconti` di `costi.md`; `scarto_rende` `{"monete": 3}` è quello che si riceve scartando la carta invece di tenerla. `rendita` si riceve a ogni mano.
- `fine`: `[{"round": 3}]` = tre mani.

Esempio: `"mano":8,"draft":{"passa":"alterna","azzera":true},"fine":[{"round":3}],"punti":[{"gruppo":"uguali","quanti":2,"punti":5},{"maggioranza":"More","punti":6}]`

`NON BASTA` se servono: due carte scelte per volta, un draft che prepara la mano di un altro gioco, punti che crescono con il numero di carte (1, 3, 6, 10…), confronti con i soli vicini.
