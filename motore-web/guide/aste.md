# Giochi di aste

Si aggiunge a `guida-carte.md` (nome, giocatori, mazzo, punti, pareggio sono gli stessi). Con `asta` il turno è già quello: si scoprono le carte in vendita, si offre, chi vince paga e le tiene davanti a sé; i soldi spesi spariscono. **Non si scrivono** `turno`, `mano`, `fila`, `costo`.

- `risorse`: con che cosa si paga, `{"monete": 15}` (al massimo 40). `rendita`: quanto arriva a tutti prima di ogni asta, se c'è.
- `asta`:
  - `tipo`: `"rilancio"` (a turno si rilancia o si passa, chi passa è fuori), `"segreta"` (tutti offrono di nascosto e si scopre insieme; a parità vince chi viene prima da chi apre), `"giro"` (una sola offerta a testa, ogni volta più alta, oppure si passa).
  - `moneta`: il nome della risorsa con cui si offre.
  - `lotto`: quante carte si vendono insieme (1 se manca, al massimo 5).
  - `minimo`: l'offerta più bassa (1 se manca).
  - `apre`: `"turno"` (se manca: apre il successivo a ogni asta) o `"vincitore"`.
- Se nessuno offre, le carte si scartano.
- `poteri`, quando la carta si vince, solo: `{"punti": n}`, `{"prendi": {"monete": 2}}`, `{"colpisce": n}` (gli altri perdono n punti; con `"da": "prossimo"` solo quello dopo).
- `punti`: sulle carte vinte; per i soldi avanzati `{"risorsa": "monete", "ogni": 3, "punti": 1}`.
- `fine`: `[{"round": 12}]` = dodici aste, `{"davanti": n}`, `{"mazzo_vuoto": true}`, `{"punti": n}`. Finisce comunque quando il mazzo non basta per un'altra asta.

Esempio: `{"tipo":"carte","nome":"…","giocatori":[2,5],"risorse":{"monete":15},"asta":{"tipo":"rilancio","moneta":"monete"},"mazzo":{"semi":{"Ambra":"#D9A62E","Giada":"#4C9A5B"},"valori":[1,2,3,4,5]},"fine":[{"mazzo_vuoto":true}],"punti":[{"valori":true},{"risorsa":"monete","ogni":3,"punti":1}]}`

`NON BASTA` se servono: chi vende incassa i soldi, pagano anche i perdenti, offerte fatte con carte, carte che valgono meno di zero da evitare, aste al ribasso, scambio di carte tra giocatori.
