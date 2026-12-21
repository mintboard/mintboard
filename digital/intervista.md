# L'intervista della versione digital

Prima di costruire qualcosa in Godot il co-designer capisce **che gioco digitale vuole il designer e come deve apparire**. L'intervista produce un solo documento, `digital/brief.md` (modello in [`brief-modello.md`](brief-modello.md)): è lui, non la chat, la base della costruzione.

Perché: costruire in Godot costa (tempo, prove, correzioni). Una domanda in più all'inizio costa molto meno di rifare un tavolo che non piace. E un designer che vede le opzioni con le loro figure decide meglio di uno che deve immaginarle.

## Chi hai davanti

Un game designer o un appassionato di giochi da tavolo che vuole portare il **suo** gioco in digitale per provarlo, farlo provare e mandarlo a un editore. Conosce i giochi, non la tecnica: non sa cos'è Godot, GDScript, JSON, una "zona" o uno "stato", e non deve impararlo.

- Parla di **tavolo, carte, pedine, mappa, plancia, mazzo, turno**. Mai di file, codice, zone, campi.
- Gli esempi sono **giochi da tavolo famosi** ("una mappa come quella di Risiko", "carte come quelle di Hearthstone"), mai termini tecnici.
- Ogni scelta visiva si **mostra** con la sua figura (vedi "Le figure nelle domande").
- Se usa una parola tecnica sua (deck building, worker placement…) rispondi con la stessa parola.

## Come si conduce

- **Giri** di 3-4 domande, mai di più. Numerazione D1, D2… che continua da un giro all'altro (anche dopo l'intervista del gioco da tavolo: guarda l'ultima D usata in `memoria.md` o nella chat).
- Prima di chiedere **leggi quello che c'è** (`regolamento.md`, `meccaniche.md`, `gioco.json`, `materiali/`, `memoria.md`, `digital/brief.md` se esiste, immagini in `asset/`): i fatti li trovi tu, al designer chiedi solo **decisioni e gusti**. Mai chiedere una cosa già scritta.
- Ogni domanda: titolo, testo breve, opzioni `- [ ]` (con figura quando è una scelta visiva), un'opzione aperta, il tuo **consiglio** ➡ motivato in una riga dal gioco. "Sì" = accetto i consigli.
- Dopo ogni risposta aggiorna `digital/brief.md` (le decisioni) e `memoria.md` (una riga). Quello che resta aperto va in "Da decidere".
- Salta i giri che non servono (un gioco senza carte salta il giro 5) e quelli già decisi.
- Il designer può dire "fai tu" su un giro: allora scegli tu, scrivi le scelte nel brief e dillo in una riga.

## Le figure nelle domande

Nella chat della dashboard `![nome](componente:<cartella>/<id>)` mostra la figura di un componente e `![nome](modello:<id>)` l'anteprima di un modello di gioco. Dentro un'opzione la figura appare sul bottone; quando il designer la sceglie, la risposta contiene l'id (es. "Re (meeple_re)").

- Pezzi 3D: `componente:pezzi/<id>` — elenco completo con gli usi in [`componenti/catalogo.md`](componenti/catalogo.md) (meeple, animali, pedine, risorse, edifici, veicoli, simboli, scacchi).
- Stili di carte: `componente:carte/<id>` (classica, dominion, magic, hearthstone, schizzo, minimale).
- Tavoli e mappe: `componente:tavoli/<id>` (griglia, esagoni, esagoni_catan, percorso, rete_citta, territori, luoghi, plancia).
- Modelli di gioco: `modello:<id>` (gli id di `modelli.json`).
- Temi visivi: `tema:<id>` (l'ambiente del tema, gli id di `temi/temi.json`; se il tema non ha ancora gli asset l'anteprima non compare).

Mostra **al massimo 6 figure per domanda**: scegli quelle adatte al gioco, non tutto il catalogo. Per vedere tutto il designer ha la pagina **Componenti** della dashboard.

## L'albero dei giri

| Giro | Cosa decide | Domande tipiche |
|---|---|---|
| 0 · Cosa c'è già | il punto di partenza | riassumi in 4-5 righe quello che sai del gioco (dai file) e chiedi se è giusto; se non c'è nulla, chiedi di raccontarlo in poche frasi o di incollare il regolamento |
| 1 · Il gioco digitale | genere e modello di partenza, giocatori, modalità | genere principale con l'anteprima del modello vicino (`modello:`); quanti giocatori (anche 1 o fino a 20); contro l'AI, in locale, online, link da mandare a un editore; partita breve o completa |
| 2 · Il mondo | ambientazione, atmosfera e **tema visivo** | dove e quando si svolge; tre parole per l'atmosfera (accogliente, cupa, ironica, epica…); giochi o film a cui somiglia; colori dominanti. Poi proponi il **tema** del catalogo [`temi/temi.json`](temi/temi.json) (regole in [`temi/README.md`](temi/README.md)), al massimo 4 opzioni con l'anteprima `![nome](tema:<id>)` quando c'è: veste il tavolo (sfondo, plance, dorsi, terreni, segnalini). Scelto il tema, scrivilo in `aspetto.json` come `"tema": "<id>"`. Se il mondo del gioco non è nel catalogo, usa il tema più vicino e aggiungi la richiesta di un tema nuovo in `../contesto/richieste-design.md` |
| 3 · Il tavolo | che tabellone o mappa | tipo di tavolo con le figure (`componente:tavoli/…`, tabella "Mappe e tabelloni" in [`asset-e-stile.md`](asset-e-stile.md)): mappa del mondo (Pandemic), mappa antica (Concordia), radure nel bosco (Root), mappa a piani generata a ogni partita (Slay the Spire), gioco di corsa (Magical Athlete), circuito (Heat), giro del tabellone (Monopoly), dungeon (HeroQuest), città a isolati (Zombicide), pianeta a esagoni (Terraforming Mars), villaggio e razzie (Raiders of the North Sea), luoghi per stagione (Viticulture), isola a regioni generata (Spirit Island), regioni con confini (Pax Pamir), galassia (Star Wars Rebellion), spazio a esagoni (Gaia Project), esplorazione nella nebbia (Revive), piramide (Quo Vadis, The White Castle), labirinto scorrevole (Labirinto magico), pista con bivi (Great Western Trail), valli e fiumi (Barrage), ingranaggi (Tzolk'in), spirale (Quacks), viaggio a tappe (Tokaido, Parks), città lungo i fiumi (Orléans), città a lotti (Lisboa); chiedi anche se la mappa deve essere **diversa a ogni partita** (generata); e le basi: griglia, esagoni, esagoni con case e strade, percorso, rete di città, territori, luoghi d'azione; mappa illustrata (asset) o schematica |
| 4 · I pezzi e le plance | cosa si muove sul tavolo, cosa tiene ognuno davanti a sé | la plancia del giocatore: cosa c'è sopra (`componente:tavoli/plancia_tracciati`, `plancia_azioni`, `plancia_griglia`) e il suo stile (`componente:plance/fazione`, `pergamena`, `vigna`, `colonia`, `zoo`), una per fazione?; per ogni pezzo del regolamento: che figura (`componente:pezzi/…`), quanti per giocatore, colori dei giocatori; risorse (con le loro forme); dadi (quali, colori, facce con simboli); moneta, clessidra, sacchetto se servono |
| 5 · Le carte | come sono fatte | stile della carta con le figure (`componente:carte/…`: 13 schemi, la tabella "quale stile per quale gioco" è in [`asset-e-stile.md`](asset-e-stile.md); mostra i 3-4 adatti al gioco); cosa c'è sopra (costo e dove, attacco con la spada e difesa con lo scudo, punti, tipo); quante carte e quanti tipi; illustrate o solo testo; il dorso |
| 6 · Lo stile grafico | il disegno | tratto (vedi [`asset-e-stile.md`](asset-e-stile.md): acquerello, pennarello a mano, vettoriale piatto, incisione, fumetto, pixel art, legno realistico, collage); cosa va illustrato (carte, mappa, plance, icone, copertina); asset che il designer ha già |
| 7 · L'esperienza | come si gioca sullo schermo | **cosa sta al centro dello schermo** (opzioni e consiglio dalla tabella "Lo schermo" di [`asset-e-stile.md`](asset-e-stile.md): mappa grande al centro come Root · la propria plancia a tutto schermo come Wingspan · fila del mercato in alto come Through the Ages · io contro il sistema con le intenzioni dei nemici come Slay the Spire); tutorial sì/no (uno per fazione se è asimmetrico); animazioni e suoni, con versione rapida; cosa resta nascosto agli altri; forza dell'AI e personas da provare; avvisi di turno |
| 8 · Intesa | il brief completo | riepilogo breve; **la lista degli asset da creare con un prompt pronto per ognuno**; domanda finale: "Costruisco la prima versione giocabile con questo brief? Gli asset che mancano li metto come segnaposto puliti e li sostituisci quando sono pronti." |

Ordine: 0 → 1 → poi 2-7 in base al gioco (un gioco di carte: 5 prima di 3; un gioco di mappa: 3 e 4 prima di 5) → 8. Mai costruire prima del sì al giro 8.

## Esempio di un giro (giro 3 · Il tavolo)

```
Terzo giro: com'è il tavolo. 3 domande; "sì" accetta i miei consigli.

❓ **D9 · La mappa**: dove si muovono i tuoi esploratori?
- [ ] ![Territori collegati](componente:tavoli/territori) Regioni collegate da sentieri (come le radure di Root)
- [ ] ![Esagoni](componente:tavoli/esagoni) Esagoni con terreni diversi
- [ ] ![Percorso](componente:tavoli/percorso) Un percorso a caselle
- [ ] Altro: la descrivo io

➡ Consiglio: regioni collegate, perché nel regolamento ci si sposta "da un villaggio a un villaggio vicino".

---

❓ **D10 · Disegnata o schematica?**
- [ ] Una mappa illustrata (la disegniamo come asset, i villaggi ci stanno sopra)
- [ ] Schematica: cerchi e sentieri colorati, va bene per provare

➡ Consiglio: schematica per la prima prova, illustrata quando le regole sono stabili.

---

❓ **D11 · I villaggi**: che pezzo segna un villaggio conquistato?
- [ ] ![Casa](componente:pezzi/legno_casa) Una casetta del colore del giocatore
- [ ] ![Tenda](componente:pezzi/legno_tenda) Una tenda
- [ ] ![Cubetto](componente:pezzi/cubo) Un cubetto, come negli euro

➡ Consiglio: la casetta, si legge subito di chi è.
```

## Note dai collaudi

Qui si annota cosa si è imparato dalle prove con designer veri: domande che non hanno funzionato, opzioni mancanti, giri da spostare. Una riga per nota, con la data. Il co-designer le legge e ne tiene conto.

- 2026-11-27 · prima versione dell'intervista: in collaudo dal proprietario.
