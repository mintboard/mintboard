# Illustrazioni dei template

Qui stanno le illustrazioni proprie dei 200 template. Sostituiscono le icone prese da BoardGameGeek (`immagine.url` in `template/<id>/template.json`).

Lo stile segue `DESIGN.md`: un pittogramma bianco su fondo inchiostro `#0B0B0C`, con un solo dettaglio cobalto `#8FA6FF`.
I prompt per Gemini e il metodo sono nel brain: `18-esperimenti/Reiner_dev/prompt-illustrazioni-template.md`.

La dashboard non legge questa cartella: il nome comincia con `_`, quindi non rispetta lo `SLUG` di `server.mjs`.

## Le cartelle

| Cartella | Cosa contiene | Chi la riempie |
|---|---|---|
| `fogli/` | I fogli approvati così come escono da Gemini. Ogni foglio ha 8 riquadri, 4 colonne × 2 righe. | Il proprietario, a mano. |
| `ritagli/` | Un'illustrazione per template, ritagliata dal foglio. | Lo script di ritaglio (sessione del motore, vedi `contesto/richieste-design.md`), non a mano. |
| `fogli.json` | Quali template ci sono in ogni foglio, nell'ordine dei riquadri: da sinistra a destra, prima riga e poi seconda. | Generato dai `template.json`. Non modificarlo a mano. |

## Come si chiamano i file

- **Fogli:** `fogli/template-NN.png`, con due cifre da `01` a `25`. Esempi: `template-01.png`, `template-17.png`. Il numero è quello del foglio nel documento dei prompt.
- Salva solo la versione approvata. Se rifai un foglio, sovrascrivi il file con lo stesso nome. Non usare suffissi come `-v2` o `-finale`.
- Usa il formato PNG, alla massima risoluzione che Gemini scarica.
- Il foglio `template-01.png` è anche il riferimento di stile. Allegalo a ogni prompt dal foglio 02 in poi.
- **Ritagli:** `ritagli/<id>.png`, dove `<id>` è l'id del template, cioè il nome della sua cartella in `template/`. Esempi: `worker-placement.png`, `dice-rolling.png`.

## Per le altre sessioni

- Un template ha la sua illustrazione quando esiste `ritagli/<id>.png`.
- Il collegamento alla scheda si fa nel campo `immagine` di `template/<id>/template.json`. Va sostituito l'URL di BoardGameGeek con il percorso locale. Questo passo lo fa la sessione del motore, insieme allo script di ritaglio (richiesta 1 in `contesto/richieste-design.md`).
- Non modificare `fogli/`: sono gli originali.

## Ritagliare e collegare

1. `godot --headless -s template/_illustrazioni/ritaglia.gd`: scrive `ritagli/<id>.png` da ogni foglio; si ferma con errore se un foglio non ha 8 riquadri.
2. `node template/genera.mjs`: collega ogni template che ha il suo ritaglio (`immagine.url` = `/template-img/<id>.png`, servito dalla dashboard).

`genera.mjs` cancella le cartelle di `template/` che non sono template, ma non tocca quelle che cominciano con `_`. Prima del 2026-11-28 non era così: questa cartella è stata cancellata per errore una volta, e i fogli vanno tenuti anche fuori da qui (non sono in git).
