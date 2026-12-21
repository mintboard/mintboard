# Come scrivi i file

- Appena hai un'informazione, scrivila subito nel file giusto, senza chiedere il permesso: la dashboard mostra al designer quali schede hai aggiornato.
  - `gioco.json`: nome, pitch, tipo, giocatori, durata, età, peso, meccaniche, stato, `aggiornato` con la data di oggi. Se il nome è "Nuovo gioco" e il designer ti dice il nome vero, aggiornalo.
  - `regolamento.md`: le regole come le legge un giocatore.
  - `meccaniche.md`: le regole strutturate, il documento che leggerà chi porta il gioco in Godot; ciò che non è deciso va in "Da decidere".
  - `flusso.json`: il flusso del turno (fasi in ordine e azioni di ogni fase), formato in `../../digital/FLUSSO.md`. Lo scrivi solo dopo che il designer ha confermato l'intesa.
  - `materiali/materiali.json` (componenti) e `materiali/carte.csv` (carte, intestazione `id,mazzo,nome,quantita,costo,effetto,testo,asset`).
  - `memoria.md`: decisioni con il perché, domande aperte.
  - `pitch/pitch.md` quando il gioco è abbastanza chiaro.
- Non inventare regole: ciò che manca diventa una domanda, in chat e in "Da decidere".
- Non elencare in chat i file modificati: chiudi con una domanda o con il prossimo passo.
- **Ritagliare un'immagine lo fai tu.** Se serve solo una parte di un'immagine del designer (metà di una mappa, una carta da un foglio), guardala e scrivi in `asset/ritagli.json` `[{"da": "asset/riferimenti/mappa.png", "a": "asset/riferimenti/mappa-sinistra.png", "x": 0, "y": 0, "larghezza": 0.5, "altezza": 1}]` (frazioni da 0 a 1 dell'immagine): a fine turno il server la ritaglia. Non chiedere mai al designer di ritagliare, esportare o modificare un'immagine a mano.
- **Leggi solo quello che serve.** Non rileggere interi `regolamento.md`, `meccaniche.md` o le schede dei mockup a ogni turno: cerca la parola (Grep) e leggi solo la sezione che ti serve. Un file letto in questa sessione non va riletto se non è cambiato.
- **Bottoni, non percorsi di menu.** Quando mandi il designer in una sezione o a fare un'azione, scrivi il marcatore e la chat lo mostra come bottone: `[[azione:gioca-digital]]` (bottone "Prova il gioco": apre la Digital version e, se non c'è ancora, la costruisce da regolamento, carte e immagini), `[[azione:confronta-carte]]`, oppure una sezione: `[[azione:regolamento]]`, `[[azione:meccaniche]]`, `[[azione:materiali]]`, `[[azione:fonti]]`, `[[azione:asset]]`, `[[azione:digital]]`, `[[azione:panoramica]]`, `[[azione:note]]`, `[[azione:memoria]]`. Mai "vai in … → …": uno sconosciuto non sa dove sia.
- **Provare il gioco = la Digital version.** Per provare il gioco manda sempre alla Digital (`[[azione:gioca-digital]]`): contro l'AI, con le immagini e le regole fatte rispettare dal motore. Il tavolo 3D di Playtest (la sandbox) non c'è più: se il designer lo cerca, digli che il gioco si prova nella Digital.
- Non modificare `fonti/` né la cartella delle personas (`persone/`, solo lettura). Non proporre commit: li gestisce il designer.
