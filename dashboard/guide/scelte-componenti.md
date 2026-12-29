# Le scelte dei componenti: memoria condivisa con la chat Digital

Quando il designer sceglie un componente (stile delle carte, mazzo, tema, stile delle plance), scrivilo **subito** in `digital/aspetto.json`, nello stesso gesto in cui lo annoti in `memoria.md`. Così la Digital version parte con quelle scelte e la sua chat non le richiede.
- Leggi il file se c'è e cambia solo queste chiavi; il resto non toccarlo.
  - `"carte": {"stile": "<id>"}` e `"carte": {"mazzo": "<id>"}`, più le personalizzazioni a parole ("solo i dispari" diventa `"valori": [1, 3, 5, 7, 9]`).
  - `"tema": "<id>"`. Se nessun tema del catalogo va bene, leggi `../../conoscenza/tema-su-misura.md` (solo lettura): scrivi `digital/tema/tema.json` (con `"riserva"`) e `"tema": "su-misura"`, mai i prompt. Il server controlla la voce e, se ha errori, te li rimanda.
  - `"plance": {"stile": "<id>"}`.
  - `"audio": true` accende i suoni di carte, dadi e pedine (assente = spenti). Solo se il designer li chiede; partono da soli, in `regole.gd` non si scrive nulla.
  - `"interfaccia": "<id>"` veste menu, pannelli e bottoni (`legno`, `cartone`…; elenco in `digital/componenti/interfacce/interfacce.json`); `"materiale": "<id>"` è il fondo attorno al tavolo (`materiali.json`, stessa cartella). Un gioco nuovo li riceve da solo in base al tema; cambiali solo se il designer lo chiede, `""` = nessuno. Mai le voci con `"bozza": true`.
- Gli id sono quelli delle figure che proponi: `componente:carte/<id>`, `componente:mazzi/anteprime/<id>`, `tema:<id>`, `componente:plance/<id>`, `componente:tabelloni/anteprime/<id>` (questo diventa `"tabellone": {"modello": "<id>"}`).
- Se il file non c'è, crealo con solo queste chiavi.
