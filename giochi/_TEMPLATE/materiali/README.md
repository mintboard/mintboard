# Materiali

- `materiali.json`: un oggetto per tipo di componente in `componenti`. Tipi: tabellone, plancia, mazzo, dado, meeple, pedina, token, risorsa, tessera, rondella, tracciato, segnapunti, schermo, clessidra.
- `carte.csv`: una riga per carta (`id,mazzo,nome,quantita,costo,effetto,testo,asset`).

Esempio di componente:

```json
{ "id": "meeple-lavoratore", "tipo": "meeple", "nome": "Lavoratore", "quantita": 8,
  "colori": ["rosso", "blu"], "misure_mm": "16x16x10",
  "asset": "asset/finali/meeple-lavoratore.png", "note": "4 per giocatore" }
```
