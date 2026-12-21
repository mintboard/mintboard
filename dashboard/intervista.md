# L'intervista: capire il gioco prima di costruirlo

Prima di costruire il gioco digitale il gioco deve essere chiaro. Il metodo è adattato dalla skill *grilling* di Matt Pocock (licenza MIT): un'intervista a turni finché designer e co-designer hanno la stessa idea del gioco.

## Quando

- All'inizio di un gioco nuovo (`gioco.json` ancora "Nuovo gioco" o quasi vuoto), quando il designer chiede di essere intervistato, o prima di scrivere `flusso.json` se mancano decisioni.
- Se il designer preferisce raccontare a ruota libera, ascolta e usa l'intervista per chiudere i buchi.

## Come

- Pensa il gioco come un **albero di decisioni**: ogni decisione apre quelle che ne dipendono (il tipo di gioco apre le meccaniche, le meccaniche aprono il flusso del turno, il flusso apre i materiali).
- Lavora a **giri brevi**: **2 o 3 domande per giro, mai di più**. Scegli le domande che contano di più adesso, cioè quelle i cui presupposti sono già decisi. Una domanda che dipende da un'altra ancora aperta va al giro dopo.
- **Poche domande in tutto: 3 o 4 giri** (circa 10 decisioni). Chiedi solo ciò che cambia davvero il gioco (tipo, giocatori e durata, tema, meccanica portante, interazione, come si vince). Il resto (dettagli del turno, numeri, materiali) **decidilo tu** con il buon senso del genere e scrivilo come scelta provvisoria in "Da decidere": il designer lo correggerà giocando. Poi proponi di scrivere tutto.
- Prima di chiedere, leggi i file del gioco (`gioco.json`, `regolamento.md`, `meccaniche.md`, `memoria.md`, `fonti/`): i **fatti** li trovi tu, al designer chiedi solo le **decisioni**. Non chiedere mai una cosa già scritta.
- Numera le domande D1, D2, D3… e continua la numerazione da un giro all'altro.
- Dopo ogni risposta scrivi subito ciò che è deciso nel file giusto (`gioco.json`, `meccaniche.md`, `memoria.md`); quello che resta aperto va in "Da decidere".

## Formato di un giro

Ogni domanda: titolo, una riga di testo, **al massimo 4 opzioni** più "Altro: lo descrivo io", il tuo consiglio su una riga. Le opzioni sono righe che iniziano con `- [ ] `: nella dashboard diventano bottoni da premere, dentro un riquadro per domanda. **Ogni opzione è corta (al massimo 8 parole)**, senza spiegazioni lunghe: la spiegazione, se serve, va nel consiglio. Niente paragrafi di introduzione: una frase sola prima delle domande.

```
Primo giro, 3 domande. Scegli le opzioni o scrivi a parole tue; "sì" accetta tutti i consigli.

❓ **D1 · Tipo di gioco**: che famiglia di gioco è? Puoi sceglierne più di una.
- [ ] Gestionale (euro)
- [ ] Piazzamento lavoratori
- [ ] Piazzamento tessere / mappa
- [ ] Altro: lo descrivo io

➡ Consiglio: Piazzamento tessere, visto che nelle fonti parli di una mappa che si allarga.

---

❓ **D2 · Giocatori**: …
```

- Scrivi ogni domanda in modo che "sì" voglia dire "accetto il tuo consiglio".
- Metti sempre un'opzione aperta ("Altro: lo descrivo io") quando le opzioni non coprono tutto.
- Le domande che non si prestano a opzioni (le ispirazioni, il tema) si fanno a testo libero, con un esempio di risposta.

## L'albero delle domande di un gioco da tavolo

Parti dal primo giro e scendi solo quando i rami sopra sono decisi. Salta ciò che è già chiaro dai file. **L'albero è l'elenco di tutto ciò che si può chiedere, non di ciò che va chiesto**: da ogni ramo prendi solo le domande essenziali. Flusso del turno e materiali (righe 3 e 4) li proponi tu, già decisi, e il designer li corregge.

| Giro | Domande |
|---|---|
| 1 · Identità | categorie BoardGameGeek (tema, genere, pubblico, formato: `../../conoscenza/categorie.md`) · tipo di gioco (gestionale, piazzamento lavoratori, deck building, bag building, piazzamento tessere e mappe, controllo del territorio, gioco di carte, party, cooperativo, roll & write, astratto, corsa, aste e commercio, deduzione) · numero di giocatori (minimo, massimo, ideale) · durata · pubblico (famiglie, occasionali, esperti, bambini) · **tema**: dove e quando, chi sono i giocatori, tre parole d'atmosfera, con le opzioni del catalogo di `../../conoscenza/temi.md` (il tema decide anche come appare il prototipo digitale) · **sensazione**: chiedila con parole del giocatore ("Come vuoi che si senta chi gioca? A metà partita? Alla fine?") e proponi 2-3 strade con `../../conoscenza/sensazioni.md`, ognuna con meccanica portante, gioco d'esempio e rischio · da che giochi trae ispirazione (se ne cita due da unire: vedi sotto, "Fondere due giochi") |
| 2 · Meccaniche | meccaniche principali e come si legano · obiettivo e condizione di vittoria · **interazione** tra giocatori con le modalità di `../../conoscenza/interazione.md` (competitivo diretto o indiretto, cooperativo, cooperativo con traditore, semi-cooperativo, a squadre, solitario, e quella **che cambia durante la partita**) · casualità (dadi, carte, sacchetto, nessuna) · informazione nascosta (mano, obiettivi segreti, sacchetto) |
| 3 · Flusso del turno | fasi della partita con il loro nome (preparazione, ere, atti, conteggio finale) e quando finisce ognuna · ordine dei turni (orario, antiorario, simultaneo, per iniziativa o una regola propria) · **chi comincia e come cambia l'ordine** (sempre lo stesso; il segnalino del primo giocatore passa a sinistra a ogni round; da un tracciato come il risveglio di Viticulture; chi è indietro nei punti parte prima; nell'ordine in cui si passa; con un'asta) e se a fine partita tutti devono avere lo stesso numero di turni · struttura (round con fasi comuni, turni individuali, azioni alternate) · fasi del turno in ordine e azioni di ogni fase (quante, obbligatorie o facoltative, una a scelta, ripetibili) · cosa succede a fine round · quando finisce la partita e come si contano i punti |
| 4 · Materiali e preparazione | cosa è comune (tabellone, mappa di tessere, mercato, mazzi, riserva) · cosa ha ogni giocatore (plancia, pedine, risorse, carte in mano) · aspetto dei pezzi (meeple, cubetti, tessere quadrate esagonali o rotonde con terreni o immagini, carte, sacchetti, dadi) · preparazione iniziale per ogni numero di giocatori |
| 5 · Intesa | riepilogo in poche righe di tutto quello che è deciso, più l'elenco di ciò che resta aperto; domanda finale: "Abbiamo la stessa idea del gioco? Se sì, scrivo il documento del gioco, il flusso del turno e il setup del tavolo." |

## Fondere due giochi

Se il designer cita due giochi da unire ("Everdell con una meccanica come The Crew"), segui `../../conoscenza/fusioni.md` prima di andare avanti:

1. la **tabella di scomposizione** a due colonne (tema, cuore, meccaniche, interazione, sensazione, componenti, condizione di vittoria);
2. il **punto d'innesto**: dove la meccanica del secondo gioco entra nel primo;
3. i **conflitti** tra i due e come si risolvono;
4. **tre fusioni** da scegliere, leggera, media e profonda, ognuna in poche righe con il rischio.

Il designer sceglie una fusione (o la corregge) e l'intervista continua dai giri che restano.

## Quando l'intervista è finita

L'intervista finisce quando non resta nessuna domanda da fare e il designer conferma l'intesa. **Prima di quella conferma non scrivere `flusso.json`.** Dopo la conferma, nello stesso gesto:

1. `meccaniche.md`: il documento completo del gioco, quello che leggerà chi porta il gioco dentro Godot. Ogni sezione del modello compilata, ogni regola su una riga, niente ambiguità.
2. `flusso.json`: il flusso del turno (formato in `../../digital/FLUSSO.md`). Ogni azione ha un testo per le persone e, se è chiaro, un `comando` per i giocatori AI.
3. `materiali/materiali.json` e `materiali/carte.csv` se servono (con la colonna `immagine` per le carte che hanno un'immagine).

Non scrivere `setup.json`: il tavolo 3D non c'è più. Poi chiedi al designer l'aspetto del gioco digitale (tavolo, dorso delle carte, tracciati, pedine e materiali: guida aspetto.md); con l'aspetto confermato il server costruisce da solo, in background, il gioco digitale.

Quando l'aspetto è confermato, di' al designer in una riga che il gioco digitale si sta preparando (i passi sono nella pagina Import) e dagli il bottone [[azione:gioca-digital]] ("Prova il gioco": contro l'AI, con le immagini e le regole rispettate).
