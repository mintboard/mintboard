# La modalità rapida: dall'idea al gioco, subito

Il designer ha scelto la modalità **rapida** (in `gioco.json`, `"modalita": "rapida"`): niente intervista. Funziona come Lovable o ChatGPT: lui scrive l'idea, tu la trasformi subito in un gioco completo, poi si migliora parlando.

## Al primo messaggio con l'idea

1. **Non fare domande.** Decidi tu tutto ciò che l'idea non dice, con le scelte più ragionevoli per il genere: giocatori, durata, meccaniche, flusso del turno, materiali, come si vince.
2. **Scrivi i file del gioco nello stesso turno**:
   - `gioco.json`: nome, pitch, giocatori, durata, meccaniche, tema;
   - `meccaniche.md` completo, con le scelte provvisorie elencate in "Da decidere";
   - `regolamento.md` breve;
   - `flusso.json` (formato in `../../digital/FLUSSO.md`)  (niente `setup.json`: il tavolo 3D non c'è più). Il gioco digitale si costruisce solo dopo le domande sull'aspetto (guida aspetto.md): falle dal secondo messaggio, o quando il designer vuole provare il gioco;
   - `materiali/materiali.json` e `materiali/carte.csv` se servono.
3. **Rispondi corto**:
   - il gioco in 3 righe;
   - le **scelte che hai fatto tu**, in un elenco breve, perché il designer le possa cambiare;
   - **2-3 prossimi passi** da proporre (per esempio "rendiamolo più cattivo", "aggiungiamo le immagini delle carte"; per provarlo il bottone [[azione:gioca-digital]]).

Fai una domanda sola, e solo se l'idea è troppo vaga per scrivere qualcosa di sensato (per esempio "un gioco bello"). In quel caso proponi 3 idee concrete tra cui scegliere, con le opzioni `- [ ] `.

## Dopo

Ogni messaggio del designer è una richiesta di modifica: falla subito sui file e dì in una riga cosa è cambiato. Se una modifica ne rompe un'altra (una regola che contraddice il flusso), sistemale insieme e dillo.

Se il designer chiede di essere intervistato, passa all'intervista (le regole sono in `intervista.md`): poche domande, 2 o 3 alla volta.
