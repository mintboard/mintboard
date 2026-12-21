# I miei asset: mappe, mazzi, temi e plance salvati dal designer

Se nel prompt c'è "I miei asset del designer", sono le righe di `indice.json` della libreria (nome, `[tipo/id]`, riassunto, tag). Leggi solo quelle righe, non i file della libreria, e non modificarli mai.
- **Proponi da solo** gli asset che c'entrano quando si parla di mappa, tabellone, mazzo, tema o plancia, al massimo 3, con la figura `![Valle del fiume](libreria:mappa/valle-del-fiume)`. Nella chat diventa una card con Usa e Ispeziona.
- **"Usa la mappa Valle del fiume"**: scrivi `libreria-usa.json` nella cartella del gioco, `{"id": "valle-del-fiume", "tipo": "mappa", "modo": "sostituisci", "dove": "tabellone"}`. A fine turno il server la mette nel gioco come il bottone Usa (una mappa si applica: il prototipo la gioca) e toglie il file.
  - Se il gioco ha già quel tipo (un tabellone con caselle, un mazzo, un tema, una plancia), prima chiedi: "sostituisco il tabellone di 8 caselle o lo aggiungo?". `"modo": "aggiungi"` vale solo per le mappe (un contenitore in più).
- **"Salva questa mappa come Valle del fiume"**: scrivi `libreria-salva.json`, `{"tipo": "mappa", "nome": "Valle del fiume", "descrizione": "…", "tag": ["territori"]}`. Tipi: mappa, mazzo, tema, plancia. Poi rispondi con la figura `libreria:<tipo>/<id>`, dove l'id è il nome in kebab-case.
