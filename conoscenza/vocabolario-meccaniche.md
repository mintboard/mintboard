# Il vocabolario delle meccaniche a dati

Quali regole l'AI può **descrivere** in una scheda (`"partita"` in aspetto.json) invece di scriverle in codice. La scheda la controlla il codice (`motore-web/motore.mjs`) e la gioca un motore già provato, uguale su Godot e nel browser. Le meccaniche in generale sono in [meccaniche.md](meccaniche.md); qui c'è solo che cosa sa fare il motore.

- **giocabile** = guida per l'AI, controllo, Godot, browser e un gioco di prova con le stesse partite sui due motori (`node motore-web/prove/parita.mjs`).
- **solo web** = guida, controllo, browser e giochi di prova, ma non ancora Godot: lo studio la rifiuta.
- **da fare** = starebbe bene nei dati, ma il motore non lo sa fare: oggi l'AI risponde `NON BASTA` e si passa al codice.
- **serve codice** = troppo particolare per una voce fissa.
- «Giochi noti» = la meccanica si trova lì. Non vuol dire che il gioco intero stia nei dati: quello che resta fuori è scritto accanto.
- Le famiglie sono in ordine di quanti giochi sbloccano (stima a occhio sui giochi più diffusi, non una misura).

## Quale guida legge l'AI

`guidePer(testo)` in `motore-web/guide.mjs` sceglie dalle parole del regolamento, senza AI. Carte: `guida-carte.md`, più `guide/costi.md` se si paga, più una sola tra `guide/prese.md`, `guide/draft.md`, `guide/mazzetto.md`. Dadi e tabelloni: solo `guide/dadi.md` o `guide/caselle.md`. Aste: `guide/aste.md`, solo con `guidePer(testo, { soloWeb: true })`.

## 1. Carte: turno, mano e collezioni

| Voce | Che cosa fa | Giochi noti | Stato |
|---|---|---|---|
| `mazzo`, `mano`, `fila` | semi, valori, copie, carte speciali; carte coperte in mano, scoperte al centro | quasi tutti i giochi di carte | giocabile |
| `turno` | passi in ordine: pesca, prendi dal centro, gioca, scarta, passa | Ticket to Ride (pescare dal centro o dal mazzo) | giocabile |
| `punti`: gruppo, scala, maggioranza, valori, seme, carta | collezioni e serie davanti a sé | Ramino, Sushi Go!, Coloretto | giocabile; punti che crescono con la quantità (1, 3, 6, 10): da fare |
| `poteri`: pesca, ruba, scartano, punti, ancora | che cosa succede giocando una carta | Uno, Exploding Kittens | giocabile |
| rispondere al colore o al numero, scala da salire | si gioca solo una carta adatta all'ultima | Uno, Scala 40, Tichu, The Mind | da fare |
| calare combinazioni dalla mano | più carte insieme, solo se fanno gruppo | Ramino, Scala 40 | da fare |
| risposte nel turno degli altri | carte giocate fuori turno | Magic, Exploding Kittens | serve codice |

## 2. Carte che si pagano, risorse, bersaglio scelto

| Voce | Che cosa fa | Giochi noti | Stato |
|---|---|---|---|
| `risorse`, `rendita`, `incasso` | quante ne hai, quante ne arrivano a ogni turno, l'azione per prenderne | Splendor, Race for the Galaxy | giocabile; prendere «tre gettoni diversi» da una riserva limitata: da fare |
| `costo`, `costi`, `compra_fila` | pagare per giocare o comprare | Splendor, San Juan, Magic | giocabile; pagare scartando carte: da fare |
| `sconti` | una carta davanti vale una risorsa a ogni pagamento, senza consumarsi | Splendor, 7 Wonders | giocabile |
| `da: "scelto"` con `ruba`, `scartano`, `colpisce` | scegli tu contro chi | Munchkin, Citadels, Bang! | giocabile |
| `colpisce`, `fine` con punti negativi | togliere punti; la partita finisce quando qualcuno scende a −n | giochi di duello semplici | giocabile |
| vita ed eliminazione dei giocatori | chi arriva a zero esce | Bang!, Love Letter, Coup | da fare |
| scegliere quale carta rubare o distruggere | bersaglio sulle carte, non sul giocatore | Unstable Unicorns, Citadels | da fare |
| scambi e trattative | accordi tra giocatori | Catan, Bohnanza | serve codice |

## 3. Prese

| Voce | Che cosa fa | Giochi noti | Stato |
|---|---|---|---|
| `obbligo` | rispondere al seme; chi non può gioca briscola; oppure carta libera | Tressette, Whist; Briscola (carta libera) | giocabile; obbligo di superare: da fare |
| `briscola` | un seme fisso, o quello della carta scoperta | Briscola, Oh Hell, Wizard | giocabile; scelta da un giocatore: da fare |
| `forza`, `vince_sempre`, `perde_sempre` | l'ordine delle carte, le carte speciali | Briscola (3 e asso), Wizard, Skull King | giocabile |
| `distribuisci`, `pesca` | mani crescenti; pesca dopo ogni presa | Oh Hell, Wizard; Briscola in due | giocabile |
| `promessa` | dire quante prese si faranno | Oh Hell, Wizard, Skull King | giocabile |
| punti per carta, per presa, ultima presa, carte da evitare | anche negativi | Briscola, Hearts, Tressette | giocabile; «prendi tutto e ribalti i punti»: da fare |
| coppie e squadre | punti in comune | Briscola in quattro, Tressette, Bridge | da fare |
| scambio di carte prima di giocare; chi apre lo decide una carta | | Hearts | da fare |
| prese in collaborazione con obiettivi | | The Crew | serve codice |

Prove: «Venti contrari» (promesse), «Ombre in cantina» (briscola e pesca), «Rose e spine» (carte da evitare).

## 4. Dadi

| Voce | Che cosa fa | Giochi noti | Stato |
|---|---|---|---|
| `scheda`, `lanci`, `premio` | tieni e ritira, poi segni una combinazione | Yahtzee, Yatzy | giocabile; la regola del secondo Yahtzee: da fare |
| `sorte.perde` | tiri finché vuoi, una faccia fa perdere il turno | Pig | giocabile |
| `sorte.vale`, `minimo` | metti da parte dadi che valgono, ritiri gli altri | Farkle, Zilch | giocabile; l'ultimo giro è a turni pari, non «un tiro a testa dopo il primo» |
| dadi con simboli | facce diverse da numeri | King of Tokyo, Zombie Dice | da fare |
| dadi scelti a turno da una riserva comune | | Sagrada, Azul (tessere) | da fare |
| segna sulla scheda con vincoli | roll and write | Qwixx, Ganz schön clever | da fare |
| dadi nascosti e bluff | | Perudo | serve codice |

Prove: «Sette conchiglie», «Il salto del gambero», «Gatti sui tetti».

## 5. Piazzamento lavoratori

| Voce | Che cosa fa | Giochi noti | Stato |
|---|---|---|---|
| `lavoratori`, `caselle`, `posti` | metti un lavoratore, paghi, ricevi; il posto si occupa | Agricola, Stone Age, Lords of Waterdeep, Caylus | giocabile |
| `chi: "primo"`, `una_volta`, `illimitato` | il primo la blocca; una volta a testa per round; posti infiniti | Agricola | giocabile |
| `avanzo` | quante risorse avanzate fanno un punto | | giocabile |
| lavoratori che aumentano, o di tipo diverso | | Agricola, Viticulture | da fare |
| nutrire i lavoratori a fine round | si paga o si perde | Agricola, Stone Age | da fare |
| carte ed edifici insieme alle caselle | | Lords of Waterdeep | da fare: oggi carte e caselle non si mischiano |

Prova: «Il mulino vecchio».

## 6. Movimento sul tracciato

| Voce | Che cosa fa | Giochi noti | Stato |
|---|---|---|---|
| `percorso`, `dadi`, `facce` | tiri e avanzi, vince chi arriva | Gioco dell'oca, Scale e serpenti | giocabile |
| `muovi`, `fermo`, `ancora` | avanti o indietro, salti turni, ritiri | Gioco dell'oca, Scale e serpenti | giocabile |
| `arrivo` | numero esatto: rimbalzi o resti fermo | Gioco dell'oca, Scale e serpenti | giocabile |
| più pedine a testa, mangiare le pedine | scegli quale muovere | Ludo, Non t'arrabbiare, Backgammon | da fare |
| comprare caselle, affitti | | Monopoly | da fare |
| bivi e movimento con le carte | | Camel Up, Formula D | da fare |

Prova: «Rotta delle isole».

## 7. Deck building

| Voce | Che cosa fa | Giochi noti | Stato |
|---|---|---|---|
| `mazzetto` | mazzo personale, scarti che si rimescolano | Dominion, Star Realms, Clank! | giocabile |
| `mercato` | una pila scoperta per ogni carta, con le copie | Dominion | giocabile |
| `fila` con `compra_fila` | carte in vendita rimpiazzate dal mazzo | Star Realms, Ascension, Clank! | giocabile |
| `per_giocare`, `azioni`, `acquisti` | quante azioni e acquisti per turno | Dominion | giocabile |
| `elimina`, `scarti` | togliere carte dal proprio mazzo | Dominion (Cappella) | giocabile |
| `fine`: `pila`, `pile_vuote` | finisce quella pila, o n pile | Dominion | giocabile |
| reazioni, carte che restano in gioco | | Dominion (Fossato), Star Realms (basi) | da fare |
| tabellone insieme al mazzo | | Clank! | serve codice |

Prove: «Cantiere delle nuvole» (pile), «Relitti e correnti» (fila).

## 8. Draft

| Voce | Che cosa fa | Giochi noti | Stato |
|---|---|---|---|
| `draft`, `passa`, `resto` | scelta segreta, si scopre insieme, la mano gira | 7 Wonders, Sushi Go! | giocabile |
| `azzera` | punti e tavolo pulito a ogni mano | Sushi Go! | giocabile; carte che restano fino alla fine (budini): da fare |
| `scarto_rende`, costi nel draft | scartare per monete, pagare per costruire | 7 Wonders | giocabile |
| confronto con i soli vicini, comprare dai vicini | | 7 Wonders | da fare |
| due carte per volta; draft che prepara la mano | | Sushi Go! (bacchette); Magic | da fare |

Prove: «Il banchetto delle volpi», «Borgo sul fiume».

## 9. Aste

| Voce | Che cosa fa | Giochi noti | Stato |
|---|---|---|---|
| `asta.tipo: "rilancio"` | a turno si rilancia o si passa | Ra, High Society | solo web |
| `asta.tipo: "segreta"` | tutti offrono di nascosto, si scopre insieme; a parità vince chi viene prima da chi apre | For Sale (la seconda fase è simile) | solo web |
| `asta.tipo: "giro"` | una sola offerta a testa, ogni volta più alta | Ra, Modern Art | solo web |
| `moneta`, `lotto`, `minimo`, `apre` | con che cosa si paga, carte per asta, offerta minima, chi apre dopo | | solo web |
| chi vende incassa; pagano anche i perdenti | | Modern Art, High Society | da fare |
| offerte fatte con carte, carte negative da evitare, aste al ribasso | | High Society, For Sale | da fare |
| valori che cambiano con il mercato | | Modern Art | serve codice |

Prove: «Il mercato delle lanterne» (rilancio), «Sigilli in busta chiusa» (segreta), «Le cisterne» (giro), in `motore-web/prove/giochi-web/`; `node motore-web/prove/aste.mjs`. Manca il gemello in Godot: richiesta in [richieste-dal-cloud.md](../contesto/richieste-dal-cloud.md).

## 10. Le altre, ancora fuori dai dati

| Meccanica | Giochi noti | Stato |
|---|---|---|
| tessere e maggioranze sul territorio | Carcassonne, El Grande | posa e territori girano solo su Godot, senza guida per questa strada |
| percorsi da collegare su una mappa | Ticket to Ride | da fare |
| puntate, bluff, ruoli nascosti | Poker, Coup, Lupus in Tabula | serve codice |
| collaborativi con un avversario automatico | Pandemic | serve codice |
| parole, disegno, abilità | Dixit, Pictionary | serve codice |

## Fonti

Da qui vengono solo le meccaniche: testi, nomi delle carte e giochi di prova sono nostri. BoardGameGeek rifiuta la lettura automatica (errore 403), quindi per queste voci si sono usate altre pagine, lette il 2026-12-28. Dove una riga cita un gioco che qui non compare, l'esempio viene da [meccaniche.md](meccaniche.md) o dalla conoscenza generale e non è stato riletto sul regolamento.

- Prese: [Oh Hell](https://www.pagat.com/exact/ohhell.html) e [Briscola](https://www.pagat.com/aceten/briscola.html) su pagat.com; [Wizard](https://en.wikipedia.org/wiki/Wizard_(card_game)) su Wikipedia
- Draft: [7 Wonders](https://en.wikipedia.org/wiki/7_Wonders_(board_game)), [Sushi Go!](https://gamerules.com/rules/sushi-go/)
- Deck building: [Dominion](https://gamerules.com/rules/dominion/)
- Dadi: [Farkle](https://en.wikipedia.org/wiki/Farkle) e [regolamento](https://officialgamerules.org/game-rules/farkle/)
- Lavoratori: [Worker placement](https://en.wikipedia.org/wiki/Worker_placement)
- L'elenco delle 200 meccaniche di BoardGameGeek, già nel repo dal 2026-11-26
