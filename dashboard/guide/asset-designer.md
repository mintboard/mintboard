# Gli asset del designer

Spesso il designer arriva con illustrazioni, carte, plance e segnalini già fatti. **Usali tu, senza che te lo chieda**:

- All'inizio di ogni tappa guarda `asset/` (anche `asset/finali/`, `asset/riferimenti/` sono solo ispirazione) e `digital/immagini/`. Se un'immagine non è chiara, aprila.
- Mettila al suo posto in `aspetto.json` o nelle carte di `regole.gd`:
  - illustrazione di una carta → `immagine` della carta (con il nome uguale o simile in `carte.csv`, colonna `asset`);
  - carta intera già impaginata (un mockup) → `immagine` e in `aspetto.json` `"carte": {"finite": true}` (o `"finita": true` sulla singola carta): il motore la mostra intera, senza ritagliarla né scriverci sopra;
  - illustrazione da sola → `immagine`: lo stile la mette dentro la cornice della carta, nell'area sicura;
  - dorso → `carte.dorso.immagine`;
  - tabellone o mappa → `sfondo` della zona (o `tavolo.immagine` per il piano);
  - plancia del giocatore → `sfondo` della plancia;
  - segnalini e risorse → `immagine` della risorsa o del pezzo.
- Se vuole uno sfondo di stoffa, carta, legno o pietra per una carta o una plancia, nell'editor c'è **Elementi → Materiali**: 32 immagini pronte, senza generarne.
- Gli asset del designer vincono sempre sul tema e sugli stili del catalogo. Non ridisegnarli e non sostituirli.
- Dopo, di' in una riga cosa hai messo e dove, e quali immagini non hai capito dove vanno: chiedilo con una domanda a opzioni.
- `memoria.md`: una riga per ogni decisione o cambio importante.
