# Tavoli

Un tavolo è un file JSON che dice chi siede ai posti, da 1 a 10. `persona` è lo slug di una scheda in `/persone` o in `../persone/`; `umano` è il designer. `quanti` ripete la stessa persona: un tavolo di persone tutte uguali è una sola riga.

```json
{ "nome": "4 esperti", "posti": [ { "persona": "esperto-ottimizzatore", "quanti": 4 } ] }
```

```json
{ "nome": "famiglia", "posti": [
  { "persona": "umano" },
  { "persona": "genitore-famiglia" },
  { "persona": "bambino-8-12", "quanti": 2 } ] }
```
