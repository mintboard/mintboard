# Leggere un regolamento — dal file allo schema del gioco digitale (R9, 2026-11-29)

> Per il co-designer e per il motore (M18). Come si legge un regolamento (PDF, Word, Google Doc) **spendendo pochi token**, come si riempie uno **schema fisso**, come si traducono i termini del regolamento nei **componenti che il motore ha già** e come le ambiguità diventano **al massimo 5 domande**. Provata su Sea Salt & Paper, Splendor e Ticket to Ride: risultati in `digital/ricerca/regolamenti/`.

## Le sezioni dello schema (id stabili)

Sono i chip del passo "Capisco" dell'import (D9). Gli id non cambiano: il motore e l'interfaccia li leggono così.

| id | Chip | Cosa contiene | Forma |
|---|---|---|---|
| `gioco` | Il gioco | nome, autori, editore, anno, giocatori, età, durata, fonte | oggetto |
| `componenti` | Componenti | ogni pezzo con la quantità e l'id del catalogo | lista |
| `preparazione` | Preparazione | i passi del setup, anche le varianti per numero di giocatori | regole |
| `turno` | Turno | l'ordine dei passi di un turno e chi comincia | regole |
| `azioni` | Azioni | le scelte del giocatore con le condizioni e l'effetto | regole |
| `fine` | Fine | quando finisce il round e la partita | regole |
| `punteggio` | Punteggio | come si fanno i punti, chi vince, gli spareggi | regole |
| `eccezioni` | Eccezioni | casi limite, divieti, "importante", "nota" | regole |
| `carte` | Carte | l'elenco delle carte in `carte.csv` e da dove viene | file |

Fuori dai chip, nello stesso file: `motore` (le scelte del catalogo e le approssimazioni), `domande` (massimo 5), `conteggio` (il rapporto), `costo` (i token).

## 1. Estrazione economica

**Il modello non legge mai il file intero come immagine.** Il testo si estrae in locale, si pulisce, e le immagini si guardano solo per riempire un buco preciso.

### Passo 1 · Dal file al testo (in locale, zero token)

| Formato | Come | Note |
|---|---|---|
| PDF con testo | `pdftotext -layout file.pdf -` (poppler: c'è già in Git for Windows, `mingw64/bin`) oppure PyMuPDF `page.get_text()` | `-layout` tiene le colonne e le tabelle allineate; senza, le frasi escono più pulite. Il carattere `\f` separa le pagine |
| PDF scansionato | testo vuoto o sotto 200 caratteri per pagina | serve OCR: è il solo caso in cui si passano le pagine intere come immagini, e lo si dice al designer prima |
| Word `.docx` | è uno zip: `word/document.xml`, testo nei `<w:t>`, paragrafi `<w:p>`, tabelle `<w:tbl>` | stili `Heading1..3` = i titoli delle sezioni, gratis |
| LibreOffice `.odt` | zip: `content.xml` | come Word |
| Google Doc | export `…/export?format=txt` (o `md`) dal connettore Drive | in `md` i titoli restano `#` |
| Testo o Markdown | così com'è | |

### Passo 2 · Pulizia (zero token)

Si tolgono, prima di dare il testo al modello:

- racconto d'ambientazione in apertura (Ticket to Ride: 1 paragrafo su 4 pagine);
- crediti, biografie degli autori, ringraziamenti, note legali, codici QR e pubblicità (Splendor: **più di un quarto del testo** sono le biografie);
- avanzi delle illustrazioni: righe di soli numeri o etichette (`x 8`, `5 pts`, `PLAYER 1 = 7 pts`). **Non si buttano**: si contano. Tante righe così = conteggi stampati nelle immagini (vedi passo 4).

Risultato misurato: −9% (Sea Salt & Paper), −21% (Ticket to Ride), −30% (Splendor). Lo script di prova che pulisce e divide nei chip con le parole chiave qui sotto è `digital/ricerca/regolamenti/pulisci.mjs` (40 righe, Node, nessuna dipendenza): base per M18. Per i ritagli: `ritaglia.py` nella stessa cartella.

### Passo 3 · Indice delle sezioni e lettura

1. Si cercano i titoli: righe brevi in MAIUSCOLO o in grassetto, o i titoli Word/Markdown. Ogni titolo va a un chip con la tabella delle parole chiave qui sotto.
2. **Sotto i 6.000 token puliti si legge tutto in una volta**: costa meno di più chiamate, e i regolamenti di carte e quelli familiari stanno quasi sempre lì (i 3 di prova: 1.700-2.500 token).
3. **Sopra i 6.000 token si legge a sezioni**, nell'ordine dei chip, e si salta ciò che non serve (varianti avanzate, esempi lunghi, modalità solitario se non richiesta). Si legge l'appendice delle carte solo per scrivere `carte.csv`.

| Chip | Parole chiave dei titoli (EN · IT · FR · DE) |
|---|---|
| `componenti` | components, contents, material · componenti, contenuto · matériel · Spielmaterial |
| `preparazione` | setup, game setup, preparation · preparazione · mise en place · Spielaufbau, Vorbereitung |
| `turno` | game turn, playing, gameplay, on your turn, overview · turno, svolgimento · tour de jeu · Spielablauf |
| `azioni` | actions, the X action, card effects, abilities · azioni, effetti · actions · Aktionen |
| `fine` | end of the game, game end, end of the round · fine della partita, fine del round · fin de partie · Spielende |
| `punteggio` | scoring, victory, winning, final scoring · punteggio, vittoria · décompte · Wertung |
| `eccezioni` | important, note, clarifications, FAQ, special case · importante, nota, chiarimenti · précisions · Hinweis |
| `carte` | card details, card list, appendix, glossary · dettaglio delle carte, appendice · détail des cartes · Kartenübersicht |

### Passo 4 · Immagini solo dove c'è un buco

Un'immagine si guarda **solo** quando il testo segnala un buco, e si ritaglia **solo quella zona** (PyMuPDF: `page.search_for("titolo")` → rettangolo → `get_pixmap(dpi=90-110, clip=…)`). Costo di un'immagine ≈ larghezza × altezza ÷ 750 token.

| Segnale nel testo | Cosa manca | Cosa si ritaglia |
|---|---|---|
| titolo di tabella senza numeri dopo ("Route Length / Points Scored" e poi niente) | una tabella disegnata | la tabella: **84 token** in Ticket to Ride, contro ~1.500 della pagina |
| righe `x 9`, `x 5` sparse | le quantità di ogni tipo di carta | i riquadri con le quantità: **150 token** ciascuno in Sea Salt & Paper |
| "see illustration", "as shown", "Example" senza testo | un esempio di setup o di mossa | di solito niente: l'esempio ripete una regola già scritta |
| "the board", "the map" senza elenco di città o spazi | il tabellone | **non** si legge dall'immagine: si usa un tabellone del catalogo o si chiede (vedi `carte`) |

Le pagine intere a 40 dpi (~180-250 token) servono solo per capire la disposizione del tavolo: dove stanno mazzi, file, plance.

### Passo 5 · Le carte (spesso non sono nel regolamento)

L'elenco delle carte di solito è **sulle carte**, non nel libretto: Splendor (90 carte e 10 nobili), i 30 biglietti e la mappa di Ticket to Ride, i colori delle carte di Sea Salt & Paper. Ordine delle fonti:

1. appendice o "card details" del regolamento → `origine: regolamento`;
2. le quantità nelle immagini del regolamento (passo 4) → `origine: immagini`;
3. un elenco o le foto delle carte dal designer (i prototipi hanno quasi sempre un foglio o un CSV) → `origine: designer`;
4. un mazzo **generato** con le regole del gioco (stessi tipi, quantità, fasce di costo e di punti) → `origine: generate`, ed è un'approssimazione nel rapporto;
5. solo se cambia il gioco e non c'è un modo ragionevole di generarlo → una domanda.

## 2. Lo schema di estrazione

Un solo file, `estrazione.json`, con le sezioni qui sopra; le carte a parte in `carte.csv`. Ogni **regola** è una riga:

```json
{"id": "A2", "testo": "Prendi 2 gemme dello stesso colore se nella banca ce ne sono almeno 4.", "stato": "capita", "fonte": "p.3 Game rules"}
```

- `id`: lettera del chip + numero (`P` preparazione, `T` turno, `A` azioni, `F` fine, `S` punteggio, `E` eccezioni). Una regola = un'unica cosa da programmare; se la frase ne contiene due, sono due righe.
- `testo`: in italiano, all'imperativo o all'indicativo, con i **nomi del gioco** (il nome originale può restare).
- `stato`:

| stato | Quando | Nel rapporto |
|---|---|---|
| `capita` | chiara, si programma così com'è | "cosa ho capito" |
| `approssimata` | si programma con un componente o un aiuto vicino, o con una scelta predefinita; ha la coppia in `motore.approssimazioni` | "cosa ho approssimato" |
| `domanda` | ambigua e cambia il gioco: diventa una delle 5 domande | "cosa ti chiedo" |
| `manca` | il regolamento non lo dice e non si può ricavare | "cosa manca" |

- `fonte`: pagina e titolo, per poterla ritrovare.

`componenti`: `{"id", "nome", "quantita", "tipo": carta | gettone | pezzo | tabellone | plancia | dado | tessera | aiuto, "dettagli", "motore": "<famiglia>/<id>"}`.

`carte` (in `estrazione.json`): `{"file": "carte.csv", "righe": n, "origine": "...", "colonne": [...]}`. `carte.csv`: una riga per carta (anche le copie), prima colonna `id`, poi `tipo`, `nome`, i campi del gioco (`colore`, `punti`, `costo_*`…) e `origine` per riga se le fonti sono miste.

`motore`: `{"modello": "modelli/<id>", "guida": "generi/<file>.md", "tema": "temi/<id>", "zone": [...], "aiuti": [...], "approssimazioni": [{"originale", "id", "perche"}]}`.

`conteggio`: `{"capite", "approssimate", "domande", "mancano", "totale"}`. Il rapporto scrive "**regole capite: capite + approssimate su totale**" e poi il dettaglio.

`costo`: `{"testo_estratto", "testo_pulito", "immagini", "uscita", "totale", "pdf_intero"}` in token (vedi sotto come si misurano).

## 3. Dai termini del regolamento ai componenti del motore

Riferimenti nella forma `<famiglia>/<id>`. Le famiglie: `carte` (stili delle carte), `mazzi`, `tabelloni`, `tavoli`, `pezzi`, `plance`, `dadi` (catalogo in `digital/componenti/catalogo.md`, `mazzi/mazzi.json`, `tabelloni/tabelloni.json`), `temi` (`digital/temi/temi.json`), `modelli` (`digital/modelli.json`), `zone` (tipi di zona di `aspetto.json`), `aiuti` (funzioni di `nucleo/regole.gd`), `generi` (`digital/generi/`).

### Carte e mazzi

| Nel regolamento | Nel motore | Note |
|---|---|---|
| deck, draw pile · mazzo | `zone/mazzo` + `aiuti/mescola`, `aiuti/pesca` | mai `shuffle()`: sempre con `rng` |
| discard pile · scarti | `zone/pila` | più pile = più zone |
| hand · mano | `zone/mano` + `aiuti/copri` nella vista | le mani degli altri coperte |
| face-up row, market, river · fila scoperta, mercato | `zone/fila` | a livelli (Splendor): una fila e un mazzo per livello |
| cards played in front of you, tableau · carte davanti a sé | `zone/colonne` (per colore) o `zone/fila` | `colonne` quando conta il colore |
| card with number and suit · carte numerate | `carte/numerata` + un mazzo di `mazzi/` | |
| card with one big picture and points · carta-figura | `carte/minimale` | Sea Salt & Paper: `mezza_icona` per le coppie |
| card with cost, picture, effect · carta-effetto | `carte/classica`, `carte/progetto`, `carte/dominion`, `carte/fazioni` | |
| destination, objective, mission · obiettivo segreto | `carte/biglietto` + `aiuti/copri` | |
| tile (square) · tessera | `carte/minimale` | approssimazione: manca la tessera quadrata (nobili di Splendor) |
| hand limit · limite di mano | regola in `applica` | |

### Pezzi e risorse

| Nel regolamento | Nel motore |
|---|---|
| token, chip, gem · gettone, gemma | `pezzi/gemma` (col colore), `pezzi/disco` |
| gold, coin, money · oro, monete | `pezzi/lingotto`, oppure un numero in `zone/risorse` |
| bank, supply · banca, riserva | `zone/risorse` |
| player's resources · risorse del giocatore | `zone/plancia` (risorse) |
| meeple, worker · lavoratore | `pezzi/meeple_classico`, `pezzi/meeple_lavoratore` |
| train car · vagone | `pezzi/vagone` |
| cube, disc, cylinder · cubetto, disco | `pezzi/cubo`, `pezzi/disco`, `pezzi/cilindro` |
| scoring marker, score track · segnapunti | `tavoli/percorso` (tracciato) o nessuno: i punti nel riepilogo |
| dice · dadi | `zone/dadi` + `aiuti/tira`, `aiuti/lancia`; N dadi uguali in un colpo: `aiuti/tira_dadi` (`stato.dadi = tira_dadi(rng, 2, 6)`); per dadi fisici con una rotazione nello stato, `aiuti/faccia_in_alto(facce, rotazione)` e `aiuti/solido_del_dado(facce)` (d2/d3 su cubo, d100 su d10) |

### Tabelloni e plance

| Nel regolamento | Nel motore |
|---|---|
| map with cities and routes · città e tratte | `tavoli/rete_citta` (`zone/mappa`), `tabelloni/linee-del-nuovo-continente` |
| world map · mappa del mondo | `tavoli/mondo` |
| territories, regions, areas · territori | `tavoli/territori` + `generi/mappe-equilibrate.md` |
| hex tiles · esagoni | `tavoli/esagoni`, `tavoli/esagoni_catan` (incroci e lati) |
| grid, square board · griglia | `tavoli/griglia` |
| track, path, spaces in a row · percorso | `tavoli/percorso`, `tavoli/corsa`, `tavoli/anello` |
| action spaces, locations · luoghi d'azione | `tavoli/luoghi`, `zone/caselle` (M13) |
| tiles that grow the map · tessere da posare | `tavoli/mappa_crescente` |
| player board · plancia | `tavoli/plancia` e gli stili `plance/…` |
| market with rising prices · mercato a prezzi | `tavoli/mercati` |
| factory displays · espositori | `tavoli/espositori` |

### Regole e aiuti

| Nel regolamento | Nel motore |
|---|---|
| everyone chooses secretly, then reveal · scelta segreta | `aiuti/apri_segreta`, `scegli_segreto`, `chiudi_segreta` |
| out of turn, "at any time", in response · risposta fuori turno | `aiuti/apri_finestra`, `mosse_finestra`, `passa_finestra`, `chiudi_finestra` |
| hidden roles, traitor · ruoli segreti | `aiuti/assegna_ruoli` + `chi_vede()` |
| pay the cost, discounts · pagare un costo | `aiuti/puo_pagare` |
| no turns, real time · tempo reale | `info().tempo_reale` + `generi/tempo-reale.md` |
| take another turn · altro turno | regola in `di_turno` (lo stato tiene chi muove) |
| first player, start player token, turn order · primo giocatore, segnalino del primo giocatore, ordine di turno | M32: `inizia_ordine` all'inizio (chi comincia), `nuovo_round(stato, modo, dati)` a ogni round con modo `orario`, `passa_sinistra`, `tracciato` (wake-up track, Viticulture), `punteggio` (chi è indietro prima), `passaggio` (chi passa prima), `offerta` (asta per l'ordine); `avanza_ordine` per il prossimo della fila; `ultimo_del_giro` per "tutti lo stesso numero di turni". In `estrazione.json` scrivi in `turno` chi comincia e come cambia l'ordine; se il regolamento non lo dice è una domanda |
| everyone gets the same number of turns · stesso numero di turni | `ultimo_del_giro(stato, g)` sullo stato `iniziale` |
| last round, everyone plays one more turn · ultimo giro | regola in `applica`/`finita` |
| tie breaker · spareggio | `vincitore()` |
| take N, keep at least M · pesca e tieni | due mosse: pesca, poi "tieni" una per volta + "basta" |
| steal a random card · ruba a caso | `rng` + `aiuti/copri` (chi ruba vede solo la carta presa) |
| longest path, connected · percorso più lungo, collegate | visita del grafo in `regole.gd` (modello `modelli/binari`) |

### Temi e modelli

- Il **tema** si sceglie dall'ambientazione del regolamento, il più vicino tra i `temi/`: Rinascimento e mercanti → `temi/rinascimento`; treni e Nord America → `temi/western`; mare e carta → `temi/pastello-carino`. Se non c'è niente di vicino si propone un tema su misura (`conoscenza/tema-su-misura.md`).
- Il **modello** è il gioco d'esempio dello stesso genere da cui `regole.gd` parte: `modelli/gemmario` (Splendor), `modelli/binari` (Ticket to Ride), `modelli/carovane` (collezione con mani nascoste). Tutti in `digital/modelli.json`.

## 4. Le domande al designer: al massimo 5

1. Diventa domanda solo una regola `domanda`: ambigua **e** capace di cambiare la partita. Il resto si approssima e finisce nel rapporto.
2. Ogni domanda ha 2-4 opzioni e una **predefinita**: se il designer salta, il gioco si costruisce lo stesso.
3. Si ordinano per peso: prima ciò che cambia come si vince, poi le azioni, poi i casi limite.
4. Se sono più di 5, le ultime diventano approssimazioni con la predefinita, e il rapporto lo dice.
5. Mai chiedere ciò che il regolamento dice già, né l'aspetto (colori, immagini): quello si sceglie dal catalogo e si cambia dopo.

```json
{"id": "D1", "chip": "carte", "domanda": "Il regolamento non dà l'elenco delle 90 carte. Come faccio?", "opzioni": ["Genero un mazzo equilibrato con le stesse regole", "Carico io l'elenco o le foto"], "predefinita": 0}
```

## Il rapporto (per l'interfaccia dell'import)

Tre blocchi, nell'ordine:

- **Ho capito** `capite + approssimate` regole su `totale`, chip per chip.
- **Ho approssimato** ogni coppia `originale → id`, con il perché in mezza riga. Esempio: "Tessera nobile → `carte/minimale` (manca la tessera quadrata)".
- **Manca** le regole `manca` e le carte generate.

Poi le domande e "Gioca".

## Costo misurato sui 3 regolamenti

Token stimati come caratteri ÷ 3,5 per il testo inglese e ÷ 3,2 per l'italiano scritto in uscita (in locale non c'è il contatore del modello: M18 registra quelli veri). Immagini: larghezza × altezza ÷ 750. "PDF intero" = il file passato al modello come documento, che conta il testo più circa 1.600 token di immagine per pagina.

| Gioco | Pagine | Testo estratto | Testo pulito | Immagini | Uscita: schema | Uscita: carte.csv | **Totale** | PDF intero (solo lettura) | Regole capite | Domande |
|---|---|---|---|---|---|---|---|---|---|---|
| Sea Salt & Paper | 1 (doppia) | 1.851 | 1.683 | 305 (2 ritagli) | 2.739 | 915 (58 righe) | **5.642** | ~3.450 | 35 su 35 (2 approssimate) | 1 |
| Splendor | 4 | 2.725 | 1.907 | 0 | 2.466 | 1.300 (100 righe) | **5.673** | ~9.125 | 26 su 26 (2 approssimate) | 1 |
| Ticket to Ride | 4 | 3.143 | 2.497 | 84 (1 ritaglio) | 2.701 | 1.025 (110 righe) | **6.307** | ~9.543 | 22 su 24 (1 approssimata, 2 domande) | 2 |

Cosa dicono i numeri:

- La lettura costa poco: **1.700-2.600 token** tra testo pulito e ritagli. Il grosso è la **scrittura** dello schema (~2.500-2.700 token).
- Il PDF intero passato al modello costa da 2 a 5 volte la lettura economica (Splendor: 9.125 contro 1.907) e non dà di più: le tabelle disegnate si leggono meglio ritagliate. Fa eccezione un regolamento di una sola pagina con poche figure (Sea Salt & Paper), dove la differenza è piccola.
- Nelle prove `carte.csv` l'ha scritto uno script (tipi × quantità × fasce), quindi la colonna `carte.csv` non è stata spesa davvero: è quanto costerebbe al modello scriverlo riga per riga. Quando le carte si generano, va fatto sempre così.
- Rapporto delle tre prove: tutte le regole del testo sono capite o approssimate; mancano le carte stampate (Splendor, i biglietti di Ticket to Ride), i colori (Sea Salt & Paper) e il tabellone (Ticket to Ride), sempre per lo stesso motivo: **non sono nel regolamento**.

## Fonti dei regolamenti di prova

- Sea Salt & Paper (Bombyx, 2022): https://nastol.io/storage/games/files/sea_salt_paper/885833/SSAP_rulebook_EN-3.pdf
- Splendor (Space Cowboys, 2014): https://lot.ahml.info/Splendor.pdf (copia del regolamento inglese dell'editore)
- Ticket to Ride (Days of Wonder, 2024): https://cdn.svc.asmodee.net/production-daysofwonder/uploads/2024/07/7201-T2R-Rules-EN-20240423_LOWRES.pdf
