# Le meccaniche dei giochi da tavolo

Tutte le 200 meccaniche dell'elenco di BoardGameGeek (letto il 2026-11-26, nomi originali in grassetto), spiegate in italiano e raggruppate in 13 famiglie. Per ognuna: cosa è, giochi principali che la usano, pregi ✓ e rischi ✗ per chi la progetta. La scheda completa di ogni meccanica (come funziona, domande per l'intervista, meccaniche collegate) è il suo template: `../meccaniche/<meccanica>/guida.md`.

## Come la usa il co-designer

- Il designer descrive qualcosa che ha in mente ("ognuno sceglie una carta e passa le altre a sinistra"): cerca qui la meccanica, **dagli il nome** (italiano e nome BGG), spiegala in due righe con un gioco famoso di esempio e chiedi se è quella.
- Leggi solo la riga o la famiglia che serve (cerca il nome o una parola chiave), non tutto il file.
- I rischi ✗ non sono divieti: sono le domande da fare al designer prima di sceglierle.
- Le categorie (tema, genere, pubblico, formato) sono in `categorie.md`.
- File generato da `meccaniche/genera.mjs`: si modificano i dati in `conoscenza/dati/`.

## Famiglie

1. Turno e ordine di gioco (17)
2. Azioni e piazzamento (19)
3. Carte e mano (15)
4. Dadi, caso e risoluzione (17)
5. Movimento (23)
6. Mappa, spazio e piazzamento (23)
7. Economia e risorse (17)
8. Aste e offerte (17)
9. Interazione tra giocatori (13)
10. Ruoli, squadre e informazione nascosta (15)
11. Party, parole e abilità (10)
12. Fine partita e punteggio (8)
13. Struttura e formato della partita (6)

## 1. Turno e ordine di gioco

| Meccanica | Cosa è | Giochi principali | Da sapere |
|---|---|---|---|
| **Turn Order: Progressive** | Primo giocatore a rotazione: Il ruolo di primo giocatore passa al vicino a ogni round. | Puerto Rico, Agricola, Splendor | ✓ Semplice e percepito come giusto. ✗ Il vantaggio del primo giocatore resta: va compensato nel primo round. |
| **Turn Order: Random** | Ordine casuale: L'ordine di turno si estrae a caso, a ogni round o a ogni partita. | Cosmic Encounter, Monopoly (inizio), molti party game | ✓ Varietà e nessun calcolo. ✗ Chi è sfortunato non può rimediare. |
| **Turn Order: Pass Order** | Ordine di chi passa: L'ordine del round successivo segue l'ordine in cui i giocatori hanno passato. | Terra Mystica, Caylus, Gaia Project | ✓ Passare presto diventa una scelta tattica. ✗ Va spiegato bene e tracciato con segnalini. |
| **Turn Order: Claim Action** | Azione per il primo posto: Un'azione o uno spazio del tabellone dà il diritto di giocare per primi. | Agricola, Lords of Waterdeep, Le Havre | ✓ La precedenza ha un costo deciso dai giocatori. ✗ Se l'azione vale poco, nessuno la prende. |
| **Turn Order: Auction** | Ordine all'asta: Si fa un'offerta per scegliere la posizione nell'ordine di turno. | Cyclades, Evo, Tigris & Euphrates (varianti) | ✓ Il valore della precedenza lo fanno i giocatori. ✗ Allunga il round e richiede di saper valutare. |
| **Turn Order: Role Order** | Ordine dei ruoli: Ogni ruolo ha un numero: l'ordine di turno segue i ruoli scelti. | Citadels, Race for the Galaxy, San Juan | ✓ Il ruolo e il momento di gioco si scelgono insieme. ✗ Con pochi giocatori alcuni ruoli restano fuori. |
| **Turn Order: Stat-Based** | Ordine in base alla classifica: Gioca prima chi ha meno (o più) punti, soldi o iniziativa. | Power Grid, Through the Ages (varianti), molti wargame | ✓ Frena chi è in testa in modo automatico. ✗ Può punire chi gioca bene. |
| **Turn Order: Time Track** | Tracciato del tempo: Ogni azione costa tempo su un tracciato comune: gioca sempre chi è più indietro. | Patchwork, Tokaido, Thebes | ✓ Le azioni forti costano più tempo: equilibrio naturale. ✗ Un giocatore può fare più turni di fila. |
| **Variable Phase Order** | Fasi in ordine variabile: Le fasi del round non sono fisse: si scelgono o cambiano ordine. | Puerto Rico, Race for the Galaxy, Twilight Imperium | ✓ Ogni round è diverso. ✗ Difficile da memorizzare per chi è nuovo. |
| **Simultaneous Action Selection** | Scelta simultanea: Tutti scelgono di nascosto la propria azione e la rivelano insieme. | 7 Wonders, Colt Express, Diplomacy | ✓ Niente attese, tensione nella rivelazione. ✗ Serve una regola chiara per i conflitti e i pareggi. |
| **Follow** | Seguire l'azione: Quando un giocatore sceglie un'azione, gli altri possono seguirla in forma ridotta. | Twilight Imperium (strategie), Glory to Rome, Eminent Domain | ✓ Tutti restano attivi nel turno degli altri. ✗ L'azione secondaria va bilanciata con cura. |
| **Passed Action Token** | Segnalino che passa: Un segnalino dà un privilegio a chi lo tiene, poi passa ad altri. | Concordia (prefetto), Bohnanza (varianti), Trajan | ✓ Il vantaggio circola e si contende. ✗ Il passaggio va spiegato bene. |
| **Interrupts** | Interruzioni: Un giocatore può intervenire durante il turno di un altro. | Magic: The Gathering, Cosmic Encounter, Sentinels of the Multiverse | ✓ Attenzione costante al tavolo. ✗ Discussioni su quando si può intervenire. |
| **Lose a Turn** | Turno perso: Un effetto fa saltare il turno a un giocatore. | Gioco dell'oca, Uno, Trouble | ✓ Semplice da capire. ✗ Chi salta si annoia: meglio penalità che lasciano giocare. |
| **Real-Time** | Tempo reale: Non ci sono turni: tutti giocano insieme, il più velocemente possibile. | Galaxy Trucker, Captain Sonar, Space Alert | ✓ Adrenalina e risate. ✗ Caos, regole difficili da far rispettare. |
| **Action Timer** | Timer d'azione: Il tempo per agire è limitato da una clessidra o un timer. | Escape: The Curse of the Temple, Galaxy Trucker, Magic Maze | ✓ Pressione e ritmo. ✗ Penalizza chi è lento o alle prime partite. |
| **Single Play** | Gioco da giocare una volta: Il gioco è pensato per una sola partita: i materiali si scoprono o si consumano. | EXIT: Il gioco, Unlock!, Deckscape | ✓ Sorpresa totale. ✗ Nessuna rigiocabilità. |

## 2. Azioni e piazzamento

| Meccanica | Cosa è | Giochi principali | Da sapere |
|---|---|---|---|
| **Worker Placement** | Piazzamento lavoratori: Si piazzano pedine su spazi azione del tabellone; uno spazio occupato non è disponibile agli altri. | Agricola, Stone Age, Lords of Waterdeep, Caylus | ✓ Scelte chiare e interazione indiretta. ✗ Pochi spazi frustrano, troppi tolgono interazione. |
| **Worker Placement, Different Worker Types** | Lavoratori di tipi diversi: I lavoratori hanno abilità, costi o restrizioni diversi. | Viticulture (lavoratore grande), Russian Railroads, Lorenzo il Magnifico | ✓ Più profondità nelle scelte. ✗ Più regole da ricordare. |
| **Worker Placement with Dice Workers** | Dadi come lavoratori: I lavoratori sono dadi: il valore decide dove si possono piazzare o quanto rendono. | Kingsburg, Alien Frontiers, Grand Austria Hotel | ✓ Il caso entra dentro una scelta. ✗ I tiri bassi vanno compensati. |
| **Action Points** | Punti azione: Ogni turno si hanno N punti da spendere in azioni a scelta. | Pandemic, Tikal, Through the Ages | ✓ Libertà e pianificazione. ✗ Analisi lunga: troppe combinazioni possibili. |
| **Action Drafting** | Scelta delle azioni: Le azioni si prendono da un insieme comune: quella scelta non è più disponibile per gli altri. | Puerto Rico, Through the Ages, Citadels | ✓ Interazione indiretta forte. ✗ Chi sceglie per ultimo ha poche opzioni. |
| **Action Queue** | Coda di azioni: Le azioni si programmano in fila e si eseguono in ordine. | RoboRally, Mechs vs. Minions, Colt Express | ✓ Pianificazione e caos divertente. ✗ Un imprevisto rovina tutta la fila. |
| **Action Retrieval** | Recupero delle azioni: Le azioni usate si esauriscono; un'azione apposita le recupera tutte. | Concordia, Orléans (in parte), Lewis & Clark | ✓ Ritmo e tempismo. ✗ Recuperare troppo spesso è noioso. |
| **Expiring Actions** | Azioni che scadono: Un'azione disponibile scade se non la si usa in tempo. | Kemet (carte), alcuni deck builder | ✓ Urgenza. ✗ Può sembrare punitivo. |
| **Action / Event** | Azione o evento: Ogni carta si può giocare come azione oppure come evento, non entrambi. | Twilight Struggle, 1960: The Making of the President, serie COIN | ✓ Ogni carta è un dilemma. ✗ Carte cariche di testo. |
| **Command Cards** | Carte comando: Le carte dicono quali unità o settori si possono attivare. | Memoir '44, Commands & Colors, BattleLore | ✓ Limita le opzioni e crea scelte nette. ✗ Mani sfortunate bloccano il gioco. |
| **Order Counters** | Segnalini ordine: Si piazzano segnalini ordine coperti sulla mappa, poi si rivelano ed eseguono. | Il Trono di Spade, StarCraft, Forbidden Stars | ✓ Bluff e pianificazione. ✗ Lento con molti giocatori. |
| **Rondel** | Rondella: Le azioni sono disposte su una ruota: ci si sposta avanti, e andare lontano costa. | Navegador, Imperial, Antike | ✓ Facile da insegnare, pianificazione a lungo termine. ✗ Poca flessibilità. |
| **Variable Player Powers** | Poteri diversi: Ogni giocatore ha un potere o un'abilità diversa. | Cosmic Encounter, Root, Small World | ✓ Identità e rigiocabilità. ✗ Bilanciamento difficile. |
| **Once-Per-Game Abilities** | Abilità una volta a partita: Un'abilità forte si può usare una sola volta. | Bang! (alcuni personaggi), Pandemic (eventi), Cosmic Encounter | ✓ Momento decisivo da scegliere. ✗ Facile da dimenticare. |
| **Advantage Token** | Segnalino vantaggio: Un segnalino dà un vantaggio; chi lo usa lo cede a un altro. | Through the Desert (varianti), Twilight Struggle (Cina), Trajan | ✓ Vantaggio che circola. ✗ Il tempismo diventa tutto. |
| **Force Commitment** | Impegno delle forze: Prima di un conflitto si impegnano forze o risorse in anticipo, spesso di nascosto. | Dune, Il Trono di Spade, Blood Rage | ✓ Bluff e calcolo. ✗ Chi perde spreca tutto. |
| **Tags** | Etichette: Le carte hanno simboli (tag) che interagiscono con altre carte. | Terraforming Mars, Wingspan, Race for the Galaxy | ✓ Sinergie e motori. ✗ Iconografia complessa. |
| **Chaining** | Catene di effetti: Un'azione ne attiva altre in catena. | Wingspan, Res Arcana, Dominion (alcune combo) | ✓ Soddisfazione delle combo. ✗ Turni lunghi, difficili da seguire per gli altri. |
| **Kill Steal** | Colpo finale: I punti vanno a chi infligge il colpo finale, non a chi ha fatto più danni. | Bang!, King of Tokyo (in parte), Dungeon Mayhem | ✓ Tensione e opportunismo. ✗ Sembra ingiusto a chi ha «fatto il lavoro». |

## 3. Carte e mano

| Meccanica | Cosa è | Giochi principali | Da sapere |
|---|---|---|---|
| **Hand Management** | Gestione della mano: Si sceglie quando giocare, tenere o scartare le carte in mano. | Ticket to Ride, Lost Cities, Coloretto | ✓ Decisioni continue. ✗ Mani sfortunate frustrano. |
| **Deck, Bag, and Pool Building** | Costruzione del mazzo o del sacchetto: Si parte con poco e si comprano carte, gettoni o dadi che migliorano il proprio mazzo, sacchetto o riserva. | Dominion, Quacks of Quedlinburg, Orléans, Star Realms | ✓ Crescita visibile del proprio motore. ✗ Mescolare spesso; partite simili se il mercato non varia. |
| **Deck Construction** | Costruzione del mazzo prima della partita: Il mazzo si costruisce prima di giocare, scegliendo da una collezione. | Magic: The Gathering, Android: Netrunner, Arkham Horror LCG | ✓ Profondità fuori dal tavolo. ✗ Barriera per i nuovi. |
| **Closed Drafting** | Draft chiuso: Ognuno sceglie una carta dalla propria mano e passa il resto al vicino. | 7 Wonders, Sushi Go!, Blood Rage | ✓ Tutti giocano insieme. ✗ Bisogna leggere cosa si lascia agli altri. |
| **Open Drafting** | Draft aperto: Si sceglie da un'offerta scoperta e comune. | Splendor, Azul, Ticket to Ride (carte scoperte) | ✓ Informazione aperta, si toglie agli altri. ✗ Chi sceglie dopo ha meno scelte. |
| **Multi-Use Cards** | Carte a più usi: Ogni carta si può usare in più modi diversi. | Race for the Galaxy, Glory to Rome, Twilight Struggle | ✓ Scelte dense con poche carte. ✗ Iconografia e regole più complesse. |
| **Card Play Conflict Resolution** | Conflitti risolti con le carte: Gli scontri si risolvono giocando carte invece che con i dadi. | Dune, Il Trono di Spade, Cosmic Encounter | ✓ Bluff e controllo. ✗ Chi ha carte migliori vince troppo. |
| **Campaign / Battle Card Driven** | Guidato dalle carte di campagna: Le carte guidano eventi e operazioni di una campagna storica. | Twilight Struggle, Paths of Glory, Hannibal | ✓ Narrazione storica forte. ✗ Regole e testi lunghi. |
| **Melding and Splaying** | Calare combinazioni e allargare pile: Si calano combinazioni di carte (melding) o si allargano pile per mostrare simboli (splaying). | Burraco, Ramino, Innovation | ✓ Familiare a chi gioca a carte. ✗ Calcoli di punteggio lunghi. |
| **Ladder Climbing** | Scalata: Bisogna giocare una combinazione più alta di quella sul tavolo oppure passare. | Tichu, The Great Dalmuti, Haggis | ✓ Semplice e teso. ✗ Mani deboli restano bloccate. |
| **Trick-taking** | Prese: Ognuno gioca una carta, la più forte vince la presa. | Briscola, Tressette, Bridge, The Crew | ✓ Classico che si adatta a tutto. ✗ Le regole di risposta al seme vanno chiarite. |
| **Move Through Deck** | Attraversare il mazzo: Lo scopo o la durata è legata ad arrivare in fondo al mazzo. | Friday, Mysterium (in parte), alcune avventure solitarie | ✓ Misura naturale del tempo di gioco. ✗ Prevedibile se il mazzo è fisso. |
| **Layering** | Sovrapposizione: Carte o tessere trasparenti si sovrappongono per cambiare l'effetto. | Mystic Vale, Gloom | ✓ Effetto visivo forte. ✗ Costo di produzione alto. |
| **Hot Potato** | Patata bollente: Un oggetto passa di mano e nessuno vuole tenerlo quando succede qualcosa. | Exploding Kittens (in parte), Pass the Bomb, Hot Potato | ✓ Risate e tensione. ✗ Partite corte, poco strategiche. |
| **Matching** | Abbinamento: Si abbinano carte o simboli uguali per colore, numero o figura. | Uno, Dobble, Memory | ✓ Immediato, adatto ai bambini. ✗ Poca profondità. |

## 4. Dadi, caso e risoluzione

| Meccanica | Cosa è | Giochi principali | Da sapere |
|---|---|---|---|
| **Dice Rolling** | Lancio di dadi: I dadi decidono risultati, produzione o movimento. | Catan, Yahtzee, Risiko, King of Tokyo | ✓ Emozione e semplicità. ✗ Il caso può decidere troppo: servono modi per mitigarlo. |
| **Die Icon Resolution** | Dadi con simboli: I dadi hanno simboli invece di numeri, che si leggono direttamente. | King of Tokyo, Elder Sign, Roll for the Galaxy | ✓ Leggibile e tematico. ✗ Dadi personalizzati costano. |
| **Re-rolling and Locking** | Ritirare e bloccare: Si ritira una parte dei dadi tenendo gli altri. | Yahtzee, King of Tokyo | ✓ Caso con controllo. ✗ Turni lunghi se i ritiri sono tanti. |
| **Critical Hits and Failures** | Colpi critici: Risultati estremi danno effetti speciali, positivi o negativi. | Gloomhaven (carte modificatore), Dungeons & Dragons, Descent | ✓ Momenti memorabili. ✗ Aumenta la varianza. |
| **Random Production** | Produzione casuale: Le risorse prodotte dipendono dal caso. | Catan, Machi Koro, Space Base | ✓ Tutti aspettano il tiro, anche gli altri. ✗ Partite decise dalla sfortuna. |
| **Chit-Pull System** | Estrazione di segnalini: Si pescano segnalini da un contenitore per decidere chi o cosa agisce. | Quacks of Quedlinburg, molti wargame | ✓ Incertezza su chi agisce e quando. ✗ Poco controllo. |
| **Cube Tower** | Torre dei cubetti: I cubetti si buttano in una torre: alcuni restano dentro e usciranno dopo. | Wallenstein, Shogun, Amerigo | ✓ Caso fisico e trasparente. ✗ Serve la torre come componente. |
| **Ratio / Combat Results Table** | Tabella dei risultati: Il risultato di un combattimento viene da una tabella in base al rapporto di forze. | Squad Leader, Afrika Korps, molti wargame classici | ✓ Realismo. ✗ Consultazioni frequenti. |
| **Stat Check Resolution** | Prova di abilità: Si tira contro un valore di abilità del personaggio. | Arkham Horror, Dungeons & Dragons, Talisman | ✓ Le abilità contano. ✗ Fallimenti ripetuti frustrano. |
| **Algorithmic Resolution** | Risoluzione automatica: Un algoritmo, non un giocatore, decide le azioni di nemici o di un avversario automatico. | Gloomhaven (mostri), Spirit Island, automi dei giochi solitari | ✓ Nemici senza un giocatore che li muova. ✗ Regole dell'automa da tenere semplici. |
| **Minimap Resolution** | Mappa secondaria: Uno scontro si risolve su una piccola mappa a parte. | alcuni wargame tattici | ✓ Dettaglio solo dove serve. ✗ Spezza il ritmo della partita. |
| **Push Your Luck** | Tentare la fortuna: Si continua a rischiare per guadagnare di più, o ci si ferma e si incassa. | Can't Stop, Quacks of Quedlinburg, Incan Gold, Zombie Dice | ✓ Tensione e risate. ✗ Chi sballa presto si sente punito. |
| **Betting and Bluffing** | Scommesse e bluff: Si scommette e si bluffa su informazioni nascoste. | Poker, Perudo, Skull, Camel Up | ✓ Psicologia al tavolo. ✗ Chi non ama bluffare si annoia. |
| **Bias** | Preferenze dei giocatori: Il risultato dipende da giudizi o preferenze soggettive dei giocatori. | Wavelength, Dixit (in parte) | ✓ Conversazioni e risate. ✗ Risultati discutibili. |
| **Different Dice Movement** | Dadi diversi per muovere: Dadi diversi fanno muovere in modi diversi. | Formula D, Camel Up (dadi colorati) | ✓ Scelta del rischio. ✗ Più componenti. |
| **Roll / Spin and Move** | Tira e muovi: Si tira (o si gira una trottola) e si muove di quel numero. | Gioco dell'oca, Monopoly, Trivial Pursuit | ✓ Zero regole da spiegare. ✗ Poche scelte: aggiungi decisioni (quale pedina, quale dado). |
| **Bingo** | Tombola: Si segnano numeri o simboli estratti; vince chi completa per primo uno schema. | Tombola, Bingo, Lotto (giochi derivati) | ✓ Tutti insieme, nessuna regola. ✗ Nessuna decisione. |

## 5. Movimento

| Meccanica | Cosa è | Giochi principali | Da sapere |
|---|---|---|---|
| **Area Movement** | Movimento tra aree: Ci si muove tra aree o regioni della mappa. | Risiko, Small World, Il Trono di Spade | ✓ Mappa semplice da leggere. ✗ Confini ambigui da chiarire. |
| **Area-Impulse** | Impulsi per area: Si attivano aree una alla volta, alternando i giocatori. | Storm over Arnhem, Thunder at Cassino | ✓ Wargame fluido. ✗ Nicchia per giocatori esperti. |
| **Grid Movement** | Movimento su griglia: Ci si muove su una griglia di caselle. | Scacchi, Descent, Gloomhaven | ✓ Preciso. ✗ Conteggi lunghi su griglie grandi. |
| **Square Grid** | Griglia quadrata: La mappa è una griglia di quadrati. | Scacchi, Dama, Blokus | ✓ Facile da contare. ✗ Le diagonali creano distanze strane. |
| **Hexagon Grid** | Griglia esagonale: La mappa è fatta di esagoni. | Catan, Twilight Imperium, Hive | ✓ Distanze uguali in tutte le direzioni. ✗ Meno familiare per i giochi da famiglia. |
| **Point to Point Movement** | Movimento tra punti: Ci si muove tra punti collegati da linee. | Pandemic, Ticket to Ride, Scotland Yard | ✓ Mappa leggibile anche se grande. ✗ I collegamenti vanno disegnati bene. |
| **Track Movement** | Movimento su percorso: Ci si muove lungo un percorso a caselle. | Gioco dell'oca, Camel Up, Formula D | ✓ Immediato. ✗ Poca strategia se il movimento è solo a dadi. |
| **Movement Points** | Punti movimento: Ogni unità ha punti movimento da spendere; i terreni costano diversamente. | Eclipse, Memoir '44, molti wargame | ✓ Terreni con significato. ✗ Conti in più. |
| **Movement Template** | Sagome di movimento: Il movimento si misura con sagome che si appoggiano al tavolo. | X-Wing Miniatures Game, Wings of Glory, Star Wars: Armada | ✓ Fisico e tattico. ✗ Serve spazio sul tavolo. |
| **Measurement Movement** | Movimento a misura: Il movimento si misura con un righello, senza caselle. | Warhammer 40,000, Star Wars: Legion | ✓ Libertà totale. ✗ Discussioni sui millimetri. |
| **Moving Multiple Units** | Muovere più unità: In un turno si muovono più unità. | Risiko, Memoir '44, Diplomacy | ✓ Manovre ampie. ✗ Turni lunghi. |
| **Impulse Movement** | Movimento a impulsi: Il turno è diviso in impulsi in cui tutti muovono un po'. | Star Fleet Battles, Federation & Empire | ✓ Simultaneità simulata. ✗ Lento. |
| **Pattern Movement** | Movimento a schema: I pezzi si muovono secondo uno schema fisso. | Scacchi, Onitama, Shogi | ✓ Astratti puliti. ✗ Schemi da memorizzare. |
| **Programmed Movement** | Movimento programmato: Si programmano i movimenti prima di eseguirli. | RoboRally, Colt Express, Mechs vs. Minions | ✓ Caos divertente. ✗ Errori di programmazione frustrano. |
| **Relative Movement** | Movimento relativo: Il movimento dipende dalla posizione degli altri pezzi. | Camel Up (cammelli impilati), Downforce | ✓ Interazione forte. ✗ Difficile da prevedere. |
| **Resource to Move** | Risorse per muoversi: Muoversi costa risorse (carburante, carte, cibo). | Pandemic (carte per volare), Firefly, Merchants & Marauders | ✓ Il movimento entra nell'economia. ✗ Bloccarsi senza risorse. |
| **Three Dimensional Movement** | Movimento in tre dimensioni: Il movimento conta anche l'altezza o i livelli. | Santorini, giochi con livelli | ✓ Visivo. ✗ Componenti complessi. |
| **Hidden Movement** | Movimento nascosto: Un giocatore si muove senza che gli altri lo vedano. | Scotland Yard, Letters from Whitechapel, Fury of Dracula | ✓ Caccia e deduzione. ✗ Errori di annotazione. |
| **Slide / Push** | Scivolare e spingere: I pezzi scivolano o si spingono a vicenda. | Abalone, Shuffleboard, Ice Cool | ✓ Fisico o astratto con interazione. ✗ Regole di spinta da chiarire. |
| **Facing** | Orientamento: Conta la direzione in cui guarda il pezzo. | X-Wing Miniatures Game, wargame tattici | ✓ Realismo tattico. ✗ Più cose da ricordare. |
| **Line of Sight** | Linea di vista: Si può colpire o vedere solo ciò che non è coperto da ostacoli. | Zombicide, Descent, Heroscape | ✓ Tattica. ✗ Discussioni su cosa si vede. |
| **Zone of Control** | Zona di controllo: I pezzi controllano le caselle vicine e rallentano i nemici. | molti wargame esagonali, Hammer of the Scots | ✓ Fronti credibili. ✗ Regole tecniche. |
| **Flicking** | Colpi con le dita: Si colpiscono pezzi con le dita. | Crokinole, Flick 'em Up!, Carrom | ✓ Abilità fisica e risate. ✗ Chi è abile vince sempre. |

## 6. Mappa, spazio e piazzamento

| Meccanica | Cosa è | Giochi principali | Da sapere |
|---|---|---|---|
| **Tile Placement** | Piazzamento di tessere: Si piazzano tessere per costruire una mappa o una composizione. | Carcassonne, Kingdomino, Cascadia | ✓ Ogni partita una mappa diversa. ✗ Tessere sfortunate da gestire. |
| **Modular Board** | Tabellone modulare: Il tabellone è fatto di pezzi che si combinano in modi diversi. | Catan, Betrayal at House on the Hill, Descent | ✓ Rigiocabilità. ✗ Alcune combinazioni sono sbilanciate. |
| **Map Addition** | Mappa che cresce: La mappa cresce durante la partita. | Carcassonne, Betrayal at House on the Hill, Mage Knight | ✓ Esplorazione. ✗ La mappa occupa spazio imprevedibile. |
| **Map Reduction** | Mappa che si riduce: La mappa si riduce durante la partita. | Forbidden Island, Hey, That's My Fish!, Survive: Escape from Atlantis | ✓ Urgenza crescente. ✗ Chi resta isolato si annoia. |
| **Map Deformation** | Mappa che si deforma: La mappa cambia forma o si sposta durante la partita. | Labirinto Magico (Labyrinth) | ✓ Sorprese. ✗ Difficile da pianificare. |
| **Multiple Maps** | Più mappe: Si gioca su più mappe o livelli separati. | Mage Knight, Captain Sonar | ✓ Scale diverse. ✗ Spazio sul tavolo. |
| **Pieces as Map** | Pezzi come mappa: I pezzi stessi formano la mappa: non c'è un tabellone. | Hive, Tsuro | ✓ Niente tabellone, molto portabile. ✗ Spazio variabile. |
| **Grid Coverage** | Copertura della griglia: Bisogna coprire una griglia con forme. | Patchwork, Cartographers, Tetris (videogioco) | ✓ Puzzle soddisfacente. ✗ Analisi lunga. |
| **Enclosure** | Recinzione: Si chiudono aree circondandole. | Go, Agricola (recinti), Carcassonne (città) | ✓ Obiettivi chiari. ✗ Calcolo delle aree. |
| **Connections** | Collegamenti: Si collegano punti o lati per formare percorsi. | Hex, Tsuro, TransAmerica | ✓ Astratto e chiaro. ✗ Poca varietà. |
| **Network and Route Building** | Reti e rotte: Si costruiscono reti di percorsi sulla mappa. | Ticket to Ride, Brass, Power Grid | ✓ Obiettivi a lungo termine. ✗ Blocchi ostili. |
| **Crayon Rail System** | Binari col pastello: Si disegnano binari con pastelli su una mappa cancellabile. | Empire Builder, Eurorails | ✓ Libertà totale di percorso. ✗ Pulizia della mappa. |
| **Line Drawing** | Disegnare linee: Si tracciano linee su un foglio o una mappa. | Railroad Ink, Punti e quadrati | ✓ Carta e matita. ✗ Leggibilità del foglio. |
| **Pattern Building** | Costruire schemi: Si compongono schemi o figure per fare punti. | Azul, Sagrada, Kingdomino | ✓ Obiettivi visivi. ✗ Paralisi da analisi. |
| **Pattern Recognition** | Riconoscere schemi: Bisogna riconoscere schemi o figure più in fretta degli altri. | Set, Dobble, Ubongo | ✓ Rapidità. ✗ Chi è veloce vince sempre. |
| **Area Majority / Influence** | Maggioranza nelle aree: Chi ha più presenza in un'area la controlla o prende i punti. | El Grande, Small World, Inis, Blood Rage | ✓ Interazione forte e leggibile. ✗ Chi è in testa viene preso di mira. |
| **King of the Hill** | Re della collina: Stare in un punto centrale dà vantaggi, ma tutti attaccano chi c'è. | King of Tokyo, Kemet (templi) | ✓ Dinamica chiara. ✗ Chi è al centro può essere schiacciato. |
| **Static Capture** | Cattura per accerchiamento: Si catturano pezzi circondandoli o raggiungendoli, senza muovere chi cattura. | Go, Othello, Hnefatafl | ✓ Astratti eleganti. ✗ Lettura difficile per i nuovi. |
| **Secret Unit Deployment** | Schieramento segreto: Le unità si schierano coperte: gli avversari non sanno cosa sono. | Stratego, Il Trono di Spade (ordini) | ✓ Bluff. ✗ Errori di memoria. |
| **Neighbor Scope** | Solo i vicini: Si interagisce solo con i vicini di posto. | 7 Wonders | ✓ Funziona con molti giocatori. ✗ Chi siede lontano non conta. |
| **Mancala** | Mancala: Si raccolgono pezzi e si distribuiscono uno a uno nelle buche o caselle successive. | Mancala (Kalah, Oware), Five Tribes, Trajan | ✓ Calcolo elegante. ✗ Difficile da visualizzare in anticipo. |
| **Stacking and Balancing** | Impilare in equilibrio: Si impilano pezzi senza far cadere la pila. | Jenga, Animal upon Animal, Rhino Hero | ✓ Tensione fisica, adatto ai bambini. ✗ Fortuna dell'abilità manuale. |
| **Physical Removal** | Rimozione fisica: Si tolgono fisicamente pezzi dal gioco con abilità. | Jenga, Shanghai (Mikado), Operation (Allegro chirurgo) | ✓ Abilità fisica. ✗ Poca strategia. |

## 7. Economia e risorse

| Meccanica | Cosa è | Giochi principali | Da sapere |
|---|---|---|---|
| **Income** | Rendita: A ogni round si incassano risorse o denaro in base a ciò che si possiede. | Power Grid, Terraforming Mars, Le Havre | ✓ Senso di crescita. ✗ Effetto valanga: chi parte avanti accelera. |
| **Automatic Resource Growth** | Crescita automatica: Le risorse crescono da sole col passare del tempo. | Agricola (animali) | ✓ Premia l'investimento precoce. ✗ Difficile da bilanciare. |
| **Increase Value of Unchosen Resources** | Valore delle scelte scartate: Le opzioni non scelte si arricchiscono e diventano più appetibili. | Small World (razze), Puerto Rico (ruoli) | ✓ Bilanciamento automatico. ✗ Serve tenere traccia dei bonus. |
| **Market** | Mercato: Si compra e vende a un mercato con prezzi che possono variare. | Power Grid, Splendor, Through the Ages | ✓ Economia leggibile. ✗ Calcoli in più. |
| **Trading** | Scambi: I giocatori si scambiano risorse o carte. | Catan, Bohnanza, Chinatown | ✓ Interazione e chiacchiere. ✗ Chi è in testa non trova scambi. |
| **Commodity Speculation** | Speculazione sulle merci: Si scommette sul valore futuro delle merci. | Stockpile | ✓ Previsione. ✗ Richiede di capire il mercato. |
| **Stock Holding** | Azioni di compagnie: Si comprano azioni di compagnie e si guadagna dal loro successo. | Acquire, 1830 e la serie 18xx, Chicago Express | ✓ Alleanze implicite. ✗ Regole economiche pesanti. |
| **Investment** | Investimento: Si investe ora per avere rendimenti futuri. | Brass, Acquire, Splendor | ✓ Pianificazione. ✗ Investimenti sbagliati difficili da recuperare. |
| **Loans** | Prestiti: Si prende denaro in prestito pagando interessi. | Brass, Tinners' Trail, Power Grid (varianti) | ✓ Rischio controllato. ✗ Spirale di debito. |
| **Contracts** | Contratti: Si completano contratti o ordini per ottenere ricompense. | Lords of Waterdeep, Merchants & Marauders | ✓ Obiettivi chiari. ✗ Contratti impossibili da completare. |
| **Pick-up and Deliver** | Raccogli e consegna: Si raccoglie qualcosa in un luogo e lo si consegna in un altro. | Istanbul, Merchants & Marauders | ✓ Logistica e pianificazione del percorso. ✗ Ripetitivo se il tragitto è lungo. |
| **Delayed Purchase** | Acquisto differito: Si prenota o si paga ora qualcosa che si riceve più tardi. | Splendor (riserva) | ✓ Pianificazione. ✗ Risorse bloccate. |
| **Ownership** | Proprietà: I giocatori possiedono luoghi o beni che gli altri usano pagando. | Monopoly, Caylus, Brass | ✓ Interazione economica. ✗ Chi è senza proprietà resta indietro. |
| **Resource Queue** | Coda di risorse: Le risorse entrano in una fila e si usano nell'ordine in cui sono arrivate. | Pochi esempi noti: cerca su BGG prima di proporla | ✓ Pianificazione dell'ordine. ✗ Poco intuitivo. |
| **Tech Trees / Tech Tracks** | Alberi tecnologici: Si sale lungo alberi o tracciati di sviluppo che sbloccano capacità. | Civilization (gioco da tavolo), Terra Mystica, Through the Ages | ✓ Strade diverse per vincere. ✗ Analisi lunga per i nuovi. |
| **Victory Points as a Resource** | Punti come moneta: I punti vittoria si spendono come risorsa. | Small World (monete) | ✓ Dilemma: spendere o tenere. ✗ Confonde chi è in testa. |
| **Set Collection** | Collezione di set: Si raccolgono gruppi di oggetti dello stesso tipo o di tipi diversi per fare punti. | Ticket to Ride, Sushi Go!, Lost Cities, Splendor | ✓ Immediata da capire. ✗ Chi è sfortunato non completa i set. |

## 8. Aste e offerte

| Meccanica | Cosa è | Giochi principali | Da sapere |
|---|---|---|---|
| **Auction / Bidding** | Aste: Si fa un'offerta per ottenere qualcosa. | Modern Art, Power Grid, For Sale | ✓ I prezzi li fanno i giocatori. ✗ Serve saper valutare: difficile per i nuovi. |
| **Auction: English** | Asta all'inglese: Asta aperta in cui si rilancia finché nessuno offre di più. | Modern Art (un tipo di asta), Power Grid | ✓ Classica e intuitiva. ✗ Può durare a lungo. |
| **Auction: Dutch** | Asta olandese: Il prezzo parte alto e scende finché qualcuno compra. | Merchants of Amsterdam | ✓ Rapida e tesa. ✗ Serve un meccanismo per far scendere il prezzo. |
| **Auction: Dutch Priority** | Asta olandese con priorità: Il prezzo scende e chi compra prima sceglie per primo. | Pochi esempi noti: cerca su BGG prima di proporla | ✓ Ordine e prezzo insieme. ✗ Poco diffusa. |
| **Auction: Sealed Bid** | Offerta segreta: Le offerte si fanno coperte e si rivelano insieme. | Modern Art (un tipo di asta), Raj (Hol's der Geier), Fist of Dragonstones | ✓ Bluff. ✗ Pareggi da risolvere. |
| **Auction: Once Around** | Asta a un giro: Ognuno può offrire una sola volta, a giro. | Modern Art (un tipo di asta) | ✓ Breve. ✗ Chi parla per ultimo è avvantaggiato. |
| **Auction: Fixed Placement** | Asta su posizioni fisse: Si offre piazzando segnalini su posizioni con valori prefissati. | Amun-Re, Evo | ✓ Visiva. ✗ Pochi esempi. |
| **Auction: Multiple Lot** | Asta a più lotti: Più lotti sono all'asta insieme. | Amun-Re, Vegas Showdown | ✓ Scelta del lotto. ✗ Più complicata da gestire. |
| **Auction: Turn Order Until Pass** | Rilancio a giro fino al passo: Si rilancia a turno finché tutti tranne uno hanno passato. | For Sale, High Society, Ra (varianti) | ✓ Semplice. ✗ Lunga con molti giocatori. |
| **Auction: Dexterity** | Asta di abilità: L'offerta richiede un'abilità fisica. | Pochi esempi noti, soprattutto nei party game | ✓ Risate. ✗ Poca strategia. |
| **Auction Compensation** | Compensazione dell'asta: Chi perde l'asta riceve qualcosa. | For Sale (metà soldi a chi passa) | ✓ Addolcisce le perdite. ✗ Rende l'asta meno tesa. |
| **Closed Economy Auction** | Asta a economia chiusa: I soldi spesi vanno agli altri giocatori, non alla banca. | Modern Art (al venditore), Ra (soli che girano), Chinatown | ✓ Economia tesa e autobilanciata. ✗ Calcolo del valore più difficile. |
| **Constrained Bidding** | Offerte vincolate: Si può offrire solo con certi valori o carte. | Ra (tessere sole), High Society (banconote) | ✓ Niente calcoli infiniti. ✗ Combinazioni bloccanti. |
| **Bids As Wagers** | Offerte come scommesse: L'offerta è una scommessa: si perde se si sbaglia. | Skull, Camel Up (scommesse) | ✓ Bluff e rischio. ✗ Chi perde presto resta indietro. |
| **Predictive Bid** | Dichiarazione delle prese: Si dichiara in anticipo quanto si farà (prese, punti). | Wizard, Oh Hell!, Bridge | ✓ Trick-taking più fine. ✗ Errori costosi. |
| **Selection Order Bid** | Offerta per l'ordine di scelta: Si offre per l'ordine con cui si sceglie. | Vegas Showdown | ✓ La scelta ha un prezzo. ✗ Lenta. |
| **I Cut, You Choose** | Io divido, tu scegli: Un giocatore divide, gli altri scelgono per primi. | Piece o' Cake, San Marco, Biblios (in parte) | ✓ Giusto per costruzione. ✗ Difficile con molti giocatori. |

## 9. Interazione tra giocatori

| Meccanica | Cosa è | Giochi principali | Da sapere |
|---|---|---|---|
| **Take That** | Attacchi diretti: Si danneggiano direttamente gli altri giocatori. | Munchkin, Exploding Kittens, Unstable Unicorns | ✓ Risate e colpi di scena. ✗ Chi è preso di mira si arrabbia. |
| **Player Elimination** | Eliminazione: Un giocatore esce dalla partita prima della fine. | Risiko, Poker, Lupus in tabula | ✓ Tensione finale. ✗ Chi esce aspetta: tienila breve o evitala. |
| **Catch the Leader** | Freno al leader: Regole che aiutano chi è indietro o frenano chi è avanti. | Power Grid, Quacks of Quedlinburg (topi), Mario Kart (videogioco) | ✓ Partite combattute fino alla fine. ✗ Chi gioca bene si sente punito. |
| **Alliances** | Alleanze: I giocatori si alleano, formalmente o no. | Diplomacy, Cosmic Encounter, Twilight Imperium | ✓ Storie e diplomazia. ✗ Il «kingmaking»: chi decide chi vince. |
| **Negotiation** | Trattativa: Si tratta, si promette, si contratta. | Diplomacy, Catan (scambi), Sidereal Confluence | ✓ Chiacchiere e strategia sociale. ✗ Lunga e conflittuale. |
| **Bribery** | Corruzione: Si pagano altri giocatori per ottenere qualcosa. | Cosmic Encounter, Chinatown, Dune | ✓ Economia sociale. ✗ Chi è ricco compra tutto. |
| **Prisoner's Dilemma** | Dilemma del prigioniero: Conviene cooperare, ma tradire paga di più se l'altro coopera. | Cutthroat Caverns, Diplomacy (in parte) | ✓ Tensione morale. ✗ Può rovinare l'atmosfera. |
| **Tug of War** | Tiro alla fune: Un segnalino si sposta verso un lato o l'altro. | Twilight Struggle, 7 Wonders Duel (militare) | ✓ Partita leggibile. ✗ Tipico dei giochi a due. |
| **Rock-Paper-Scissors** | Morra cinese: Ogni scelta batte un'altra e perde con una terza. | Morra cinese, Cosmic Encounter (in parte) | ✓ Bilanciamento naturale. ✗ Tutto caso se non c'è informazione. |
| **Voting** | Votazioni: I giocatori votano per decidere qualcosa. | Dixit, Lupus in tabula, Secret Hitler | ✓ Sociale. ✗ Gruppi possono coalizzarsi. |
| **Player Judge** | Giudice di turno: Un giocatore giudica le proposte degli altri. | Apples to Apples, Cards Against Humanity | ✓ Party immediato. ✗ Il giudice decide in modo soggettivo. |
| **Lane Battler** | Battaglia nelle corsie: Il campo è diviso in corsie dove ci si scontra. | Battle Line, Riftforce, Air, Land & Sea | ✓ Scelte chiare e duelli tesi. ✗ Tipico dei giochi a due. |
| **Handicaps** | Handicap: Regole di vantaggio per i giocatori meno esperti. | Go (pedine di vantaggio), Scacchi (handicap), giochi da famiglia | ✓ Inclusione. ✗ Va dosato. |

## 10. Ruoli, squadre e informazione nascosta

| Meccanica | Cosa è | Giochi principali | Da sapere |
|---|---|---|---|
| **Cooperative Game** | Gioco cooperativo: Tutti i giocatori collaborano contro il gioco: si vince o si perde insieme. | Pandemic, Spirit Island, The Crew, Forbidden Island | ✓ Nessuno perde da solo, ottimo per le famiglie. ✗ Il giocatore «alfa» che decide per tutti. |
| **Semi-Cooperative Game** | Semi-cooperativo: Si collabora contro il gioco, ma alla fine vince uno solo (o perdono tutti). | Dead of Winter, Archipelago | ✓ Tensione morale. ✗ Difficile da bilanciare. |
| **Team-Based Game** | A squadre: Si gioca a squadre che vincono o perdono insieme. | Codenames, Briscola a coppie, Decrypto | ✓ Sociale. ✗ Serve un numero pari o bilanciato di giocatori. |
| **Solo / Solitaire Game** | Solitario: Si può giocare da soli, contro il gioco o contro il proprio punteggio. | Friday, Mage Knight, Spirit Island, Onirim | ✓ Mercato in crescita. ✗ Serve un automa semplice. |
| **Hidden Roles** | Ruoli nascosti: Ognuno ha un ruolo segreto che gli altri devono scoprire. | Lupus in tabula, The Resistance, Secret Hitler, Avalon | ✓ Deduzione sociale. ✗ Giocatori timidi in difficoltà. |
| **Traitor Game** | Traditore: Uno o più giocatori lavorano di nascosto contro il gruppo. | Battlestar Galactica, Shadows over Camelot, Dead of Winter | ✓ Paranoia divertente. ✗ Il traditore scoperto presto si annoia. |
| **Roles with Asymmetric Information** | Ruoli con informazioni diverse: Ruoli diversi sanno cose diverse. | Codenames (capitani), Mysterium, Decrypto | ✓ Comunicazione al centro. ✗ Il ruolo che sa tutto pesa molto. |
| **Communication Limits** | Comunicazione limitata: Si può comunicare solo in modi limitati. | Hanabi, The Crew, Magic Maze | ✓ Sfida cooperativa elegante. ✗ Regole facili da violare involontariamente. |
| **Targeted Clues** | Indizi mirati: Si danno indizi rivolti a giocatori precisi. | Hanabi, Codenames, Just One | ✓ Comunicazione precisa. ✗ Indizi ambigui. |
| **Hidden Victory Points** | Punti nascosti: I punti si scoprono solo a fine partita. | Small World (monete), Ticket to Ride (biglietti) | ✓ Suspense fino alla fine. ✗ Si perde il senso di chi è in testa. |
| **Deduction** | Deduzione: Si deduce un'informazione nascosta dagli indizi. | Cluedo, Mastermind, Sherlock Holmes Consulting Detective | ✓ Soddisfazione della scoperta. ✗ Chi sbaglia una deduzione non ha più speranze. |
| **Induction** | Induzione: Si scopre una regola nascosta provando e sbagliando. | Zendo, Eleusis | ✓ Scoperta scientifica. ✗ Può essere frustrante. |
| **Memory** | Memoria: Bisogna ricordare informazioni viste prima. | Memory, Hanabi | ✓ Semplice e adatto ai bambini. ✗ Chi ricorda meglio vince sempre. |
| **Questions and Answers** | Domande e risposte: Si fanno domande per scoprire un'informazione. | Indovina chi?, Twenty Questions, Spyfall | ✓ Immediato. ✗ Domande furbe sbilanciano. |
| **Visual Restriction** | Visuale limitata: Un giocatore non può vedere qualcosa: è bendato o dietro uno schermo. | Captain Sonar (schermo), giochi party bendati | ✓ Divertente nei party e nei cooperativi. ✗ Rischio di sbirciare. |

## 11. Party, parole e abilità

| Meccanica | Cosa è | Giochi principali | Da sapere |
|---|---|---|---|
| **Acting** | Recitazione: Si mima o si recita per far indovinare. | Sciarade, Time's Up!, Charades | ✓ Party puro. ✗ Timidezza. |
| **Drawing** | Disegno: Si disegna per far indovinare o per esprimersi. | Pictionary, Telestrations | ✓ Risate, accessibile. ✗ Chi non sa disegnare si sente in difetto. |
| **Singing** | Canto: Si canta o si fischietta. | Sing It! | ✓ Party. ✗ Imbarazzo. |
| **Spelling** | Parole e lettere: Si compongono parole lettera per lettera. | Scarabeo (Scrabble), Paperback, Bananagrams | ✓ Educativo. ✗ Favorisce chi ha un vocabolario ampio. |
| **Storytelling** | Racconto: Si inventano storie o frasi a partire da carte o immagini. | Dixit, C'era una volta (Once Upon a Time), Story Cubes | ✓ Creatività. ✗ Giocatori poco fantasiosi in difficoltà. |
| **Role Playing** | Gioco di ruolo: Si interpreta un personaggio che cresce e prende decisioni narrative. | Dungeons & Dragons, Gloomhaven (in parte), Mice and Mystics | ✓ Immedesimazione. ✗ Partite lunghe. |
| **Narrative Choice / Paragraph** | Scelte narrative: Si sceglie tra paragrafi di un libro di storia. | Tales of the Arabian Nights, Sherlock Holmes Consulting Detective, Near and Far | ✓ Racconto ramificato. ✗ Testi lunghi, traduzione costosa. |
| **Speed Matching** | Abbinamento veloce: Vince chi trova per primo l'abbinamento. | Dobble (Spot It!), Jungle Speed, Halli Galli | ✓ Rapidità e risate. ✗ Contatto fisico, chi è veloce vince sempre. |
| **Paper-and-Pencil** | Carta e matita: Si gioca scrivendo o disegnando su fogli. | Yahtzee, Qwixx, Cartographers, Railroad Ink | ✓ Costi bassi, tanti giocatori insieme. ✗ Poca interazione. |
| **Ordering** | Ordinamento: Si mettono cose nell'ordine giusto. | Timeline, Cardline, Hitster | ✓ Educativo e veloce. ✗ Conoscenze generali premiate. |

## 12. Fine partita e punteggio

| Meccanica | Cosa è | Giochi principali | Da sapere |
|---|---|---|---|
| **Race** | Corsa: Vince chi arriva per primo a un traguardo. | Gioco dell'oca, Camel Up, Ludo (Non t'arrabbiare) | ✓ Obiettivo chiaro. ✗ Chi è dietro sa di aver perso. |
| **End Game Bonuses** | Bonus di fine partita: A fine partita si danno punti extra per obiettivi. | Agricola, Ticket to Ride, Terraforming Mars | ✓ Guida le strategie. ✗ Conteggio finale lungo. |
| **Finale Ending** | Finale speciale: La partita si chiude con una fase speciale. | Arkham Horror (antico), Nemesis | ✓ Climax narrativo. ✗ Il finale può ribaltare tutto. |
| **Sudden Death Ending** | Fine improvvisa: La partita può finire all'improvviso se succede qualcosa. | Pandemic, King of Tokyo, Twilight Struggle (DEFCON) | ✓ Tensione. ✗ Fine improvvisa frustrante. |
| **Elapsed Real Time Ending** | Fine a tempo: La partita finisce dopo un tempo reale. | Escape: The Curse of the Temple, Space Alert, Magic Maze | ✓ Ritmo serrato. ✗ Stress. |
| **Highest-Lowest Scoring** | Conta il più basso: Il punteggio è il proprio valore più basso tra più categorie. | Ingenious, Tigris & Euphrates, Samurai | ✓ Obbliga a bilanciare. ✗ Difficile da capire all'inizio. |
| **Score-and-Reset Game** | Mani che si sommano: Si gioca a mani o round che si sommano. | Scopa, Briscola a 11, Hearts, Lost Cities | ✓ Ogni mano una piccola partita. ✗ Il totale finale può trascinarsi. |
| **Single Loser Game** | Un solo perdente: Uno solo perde, tutti gli altri vincono. | Asino (Old Maid), Jenga, Uomo nero | ✓ Party leggero. ✗ Chi perde si sente preso di mira. |

## 13. Struttura e formato della partita

| Meccanica | Cosa è | Giochi principali | Da sapere |
|---|---|---|---|
| **Variable Set-up** | Preparazione variabile: La preparazione cambia a ogni partita. | Catan, Dominion (regni), Terra Mystica | ✓ Rigiocabilità. ✗ Setup lunghi. |
| **Events** | Eventi: Eventi pescati cambiano le regole o il tavolo. | Pandemic (epidemie), Dead of Winter, Through the Ages | ✓ Imprevisti e narrativa. ✗ Un evento troppo forte decide la partita. |
| **Scenario / Mission / Campaign Game** | Scenari e campagna: Partite con obiettivi diversi, spesso collegate in una campagna. | Gloomhaven, Descent, Memoir '44 | ✓ Progressione e varietà. ✗ Impegno lungo. |
| **Legacy Game** | Legacy: La partita cambia per sempre i materiali del gioco. | Pandemic Legacy, Risk Legacy, Charterstone | ✓ Esperienza memorabile. ✗ Si gioca un numero limitato di volte. |
| **Simulation** | Simulazione: Il gioco imita un sistema reale con fedeltà. | Twilight Struggle, 1830, Advanced Squad Leader | ✓ Coerenza tematica. ✗ Regole pesanti. |
| **Retirement** | Ritiro: Un personaggio o un pezzo si ritira dal gioco per sempre, in cambio di vantaggi o per lasciare posto a uno nuovo. | Gloomhaven (personaggi), Small World (razze in declino) | ✓ Ricambio e progressione. ✗ Affezionarsi al personaggio. |
