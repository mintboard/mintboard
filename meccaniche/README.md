# Template: le meccaniche dei giochi da tavolo

Un template per ognuna delle 200 meccaniche di BoardGameGeek. Ogni scheda è la pagina wiki della meccanica: cos'è, come funziona, giochi principali che la usano, pregi e rischi, domande per l'intervista, meccaniche collegate. Niente peso, numero di giocatori o durata: quelli li decide il gioco. Da una scheda si può far nascere un gioco (dashboard → Template); 20 schede hanno anche un avvio pronto per il tavolo (`flusso.json` e `setup.json`).

Si rigenerano con `node meccaniche/genera.mjs` a partire da `conoscenza/dati/`. Illustrazioni in `meccaniche/_illustrazioni/`.

## Turno e ordine di gioco

- [Primo giocatore a rotazione](turn-order-progressive/guida.md) · Turn Order: Progressive
- [Ordine casuale](turn-order-random/guida.md) · Turn Order: Random
- [Ordine di chi passa](turn-order-pass-order/guida.md) · Turn Order: Pass Order
- [Azione per il primo posto](turn-order-claim-action/guida.md) · Turn Order: Claim Action
- [Ordine all'asta](turn-order-auction/guida.md) · Turn Order: Auction
- [Ordine dei ruoli](turn-order-role-order/guida.md) · Turn Order: Role Order
- [Ordine in base alla classifica](turn-order-stat-based/guida.md) · Turn Order: Stat-Based
- [Tracciato del tempo](turn-order-time-track/guida.md) · Turn Order: Time Track
- [Fasi in ordine variabile](variable-phase-order/guida.md) · Variable Phase Order
- [Scelta simultanea](simultaneous-action-selection/guida.md) · Simultaneous Action Selection
- [Seguire l'azione](follow/guida.md) · Follow
- [Segnalino che passa](passed-action-token/guida.md) · Passed Action Token
- [Interruzioni](interrupts/guida.md) · Interrupts
- [Turno perso](lose-a-turn/guida.md) · Lose a Turn
- [Tempo reale](real-time/guida.md) · Real-Time
- [Timer d'azione](action-timer/guida.md) · Action Timer
- [Gioco da giocare una volta](single-play/guida.md) · Single Play

## Azioni e piazzamento

- [Piazzamento lavoratori](worker-placement/guida.md) · Worker Placement · avvio pronto
- [Lavoratori di tipi diversi](worker-placement-different-worker-types/guida.md) · Worker Placement, Different Worker Types
- [Dadi come lavoratori](worker-placement-with-dice-workers/guida.md) · Worker Placement with Dice Workers
- [Punti azione](action-points/guida.md) · Action Points
- [Scelta delle azioni](action-drafting/guida.md) · Action Drafting
- [Coda di azioni](action-queue/guida.md) · Action Queue
- [Recupero delle azioni](action-retrieval/guida.md) · Action Retrieval
- [Azioni che scadono](expiring-actions/guida.md) · Expiring Actions
- [Azione o evento](action-event/guida.md) · Action / Event
- [Carte comando](command-cards/guida.md) · Command Cards
- [Segnalini ordine](order-counters/guida.md) · Order Counters
- [Rondella](rondel/guida.md) · Rondel
- [Poteri diversi](variable-player-powers/guida.md) · Variable Player Powers
- [Abilità una volta a partita](once-per-game-abilities/guida.md) · Once-Per-Game Abilities
- [Segnalino vantaggio](advantage-token/guida.md) · Advantage Token
- [Impegno delle forze](force-commitment/guida.md) · Force Commitment
- [Etichette](tags/guida.md) · Tags
- [Catene di effetti](chaining/guida.md) · Chaining
- [Colpo finale](kill-steal/guida.md) · Kill Steal

## Carte e mano

- [Gestione della mano](hand-management/guida.md) · Hand Management
- [Costruzione del mazzo o del sacchetto](deck-bag-and-pool-building/guida.md) · Deck, Bag, and Pool Building · avvio pronto
- [Costruzione del mazzo prima della partita](deck-construction/guida.md) · Deck Construction
- [Draft chiuso](closed-drafting/guida.md) · Closed Drafting · avvio pronto
- [Draft aperto](open-drafting/guida.md) · Open Drafting
- [Carte a più usi](multi-use-cards/guida.md) · Multi-Use Cards
- [Conflitti risolti con le carte](card-play-conflict-resolution/guida.md) · Card Play Conflict Resolution · avvio pronto
- [Guidato dalle carte di campagna](campaign-battle-card-driven/guida.md) · Campaign / Battle Card Driven
- [Calare combinazioni e allargare pile](melding-and-splaying/guida.md) · Melding and Splaying
- [Scalata](ladder-climbing/guida.md) · Ladder Climbing
- [Prese](trick-taking/guida.md) · Trick-taking · avvio pronto
- [Attraversare il mazzo](move-through-deck/guida.md) · Move Through Deck
- [Sovrapposizione](layering/guida.md) · Layering
- [Patata bollente](hot-potato/guida.md) · Hot Potato
- [Abbinamento](matching/guida.md) · Matching

## Dadi, caso e risoluzione

- [Lancio di dadi](dice-rolling/guida.md) · Dice Rolling
- [Dadi con simboli](die-icon-resolution/guida.md) · Die Icon Resolution
- [Ritirare e bloccare](re-rolling-and-locking/guida.md) · Re-rolling and Locking
- [Colpi critici](critical-hits-and-failures/guida.md) · Critical Hits and Failures
- [Produzione casuale](random-production/guida.md) · Random Production
- [Estrazione di segnalini](chit-pull-system/guida.md) · Chit-Pull System · avvio pronto
- [Torre dei cubetti](cube-tower/guida.md) · Cube Tower
- [Tabella dei risultati](ratio-combat-results-table/guida.md) · Ratio / Combat Results Table
- [Prova di abilità](stat-check-resolution/guida.md) · Stat Check Resolution
- [Risoluzione automatica](algorithmic-resolution/guida.md) · Algorithmic Resolution
- [Mappa secondaria](minimap-resolution/guida.md) · Minimap Resolution
- [Tentare la fortuna](push-your-luck/guida.md) · Push Your Luck · avvio pronto
- [Scommesse e bluff](betting-and-bluffing/guida.md) · Betting and Bluffing
- [Preferenze dei giocatori](bias/guida.md) · Bias
- [Dadi diversi per muovere](different-dice-movement/guida.md) · Different Dice Movement
- [Tira e muovi](roll-spin-and-move/guida.md) · Roll / Spin and Move
- [Tombola](bingo/guida.md) · Bingo

## Movimento

- [Movimento tra aree](area-movement/guida.md) · Area Movement
- [Impulsi per area](area-impulse/guida.md) · Area-Impulse
- [Movimento su griglia](grid-movement/guida.md) · Grid Movement
- [Griglia quadrata](square-grid/guida.md) · Square Grid
- [Griglia esagonale](hexagon-grid/guida.md) · Hexagon Grid
- [Movimento tra punti](point-to-point-movement/guida.md) · Point to Point Movement
- [Movimento su percorso](track-movement/guida.md) · Track Movement
- [Punti movimento](movement-points/guida.md) · Movement Points
- [Sagome di movimento](movement-template/guida.md) · Movement Template
- [Movimento a misura](measurement-movement/guida.md) · Measurement Movement
- [Muovere più unità](moving-multiple-units/guida.md) · Moving Multiple Units
- [Movimento a impulsi](impulse-movement/guida.md) · Impulse Movement
- [Movimento a schema](pattern-movement/guida.md) · Pattern Movement
- [Movimento programmato](programmed-movement/guida.md) · Programmed Movement
- [Movimento relativo](relative-movement/guida.md) · Relative Movement
- [Risorse per muoversi](resource-to-move/guida.md) · Resource to Move
- [Movimento in tre dimensioni](three-dimensional-movement/guida.md) · Three Dimensional Movement
- [Movimento nascosto](hidden-movement/guida.md) · Hidden Movement
- [Scivolare e spingere](slide-push/guida.md) · Slide / Push
- [Orientamento](facing/guida.md) · Facing
- [Linea di vista](line-of-sight/guida.md) · Line of Sight
- [Zona di controllo](zone-of-control/guida.md) · Zone of Control
- [Colpi con le dita](flicking/guida.md) · Flicking

## Mappa, spazio e piazzamento

- [Piazzamento di tessere](tile-placement/guida.md) · Tile Placement · avvio pronto
- [Tabellone modulare](modular-board/guida.md) · Modular Board
- [Mappa che cresce](map-addition/guida.md) · Map Addition
- [Mappa che si riduce](map-reduction/guida.md) · Map Reduction
- [Mappa che si deforma](map-deformation/guida.md) · Map Deformation
- [Più mappe](multiple-maps/guida.md) · Multiple Maps
- [Pezzi come mappa](pieces-as-map/guida.md) · Pieces as Map
- [Copertura della griglia](grid-coverage/guida.md) · Grid Coverage
- [Recinzione](enclosure/guida.md) · Enclosure
- [Collegamenti](connections/guida.md) · Connections
- [Reti e rotte](network-and-route-building/guida.md) · Network and Route Building · avvio pronto
- [Binari col pastello](crayon-rail-system/guida.md) · Crayon Rail System
- [Disegnare linee](line-drawing/guida.md) · Line Drawing
- [Costruire schemi](pattern-building/guida.md) · Pattern Building · avvio pronto
- [Riconoscere schemi](pattern-recognition/guida.md) · Pattern Recognition
- [Maggioranza nelle aree](area-majority-influence/guida.md) · Area Majority / Influence · avvio pronto
- [Re della collina](king-of-the-hill/guida.md) · King of the Hill
- [Cattura per accerchiamento](static-capture/guida.md) · Static Capture
- [Schieramento segreto](secret-unit-deployment/guida.md) · Secret Unit Deployment
- [Solo i vicini](neighbor-scope/guida.md) · Neighbor Scope
- [Mancala](mancala/guida.md) · Mancala
- [Impilare in equilibrio](stacking-and-balancing/guida.md) · Stacking and Balancing
- [Rimozione fisica](physical-removal/guida.md) · Physical Removal

## Economia e risorse

- [Rendita](income/guida.md) · Income
- [Crescita automatica](automatic-resource-growth/guida.md) · Automatic Resource Growth
- [Valore delle scelte scartate](increase-value-of-unchosen-resources/guida.md) · Increase Value of Unchosen Resources
- [Mercato](market/guida.md) · Market
- [Scambi](trading/guida.md) · Trading · avvio pronto
- [Speculazione sulle merci](commodity-speculation/guida.md) · Commodity Speculation
- [Azioni di compagnie](stock-holding/guida.md) · Stock Holding
- [Investimento](investment/guida.md) · Investment
- [Prestiti](loans/guida.md) · Loans
- [Contratti](contracts/guida.md) · Contracts
- [Raccogli e consegna](pick-up-and-deliver/guida.md) · Pick-up and Deliver
- [Acquisto differito](delayed-purchase/guida.md) · Delayed Purchase
- [Proprietà](ownership/guida.md) · Ownership
- [Coda di risorse](resource-queue/guida.md) · Resource Queue
- [Alberi tecnologici](tech-trees-tech-tracks/guida.md) · Tech Trees / Tech Tracks · avvio pronto
- [Punti come moneta](victory-points-as-a-resource/guida.md) · Victory Points as a Resource
- [Collezione di set](set-collection/guida.md) · Set Collection

## Aste e offerte

- [Aste](auction-bidding/guida.md) · Auction / Bidding · avvio pronto
- [Asta all'inglese](auction-english/guida.md) · Auction: English
- [Asta olandese](auction-dutch/guida.md) · Auction: Dutch
- [Asta olandese con priorità](auction-dutch-priority/guida.md) · Auction: Dutch Priority
- [Offerta segreta](auction-sealed-bid/guida.md) · Auction: Sealed Bid
- [Asta a un giro](auction-once-around/guida.md) · Auction: Once Around
- [Asta su posizioni fisse](auction-fixed-placement/guida.md) · Auction: Fixed Placement
- [Asta a più lotti](auction-multiple-lot/guida.md) · Auction: Multiple Lot
- [Rilancio a giro fino al passo](auction-turn-order-until-pass/guida.md) · Auction: Turn Order Until Pass
- [Asta di abilità](auction-dexterity/guida.md) · Auction: Dexterity
- [Compensazione dell'asta](auction-compensation/guida.md) · Auction Compensation
- [Asta a economia chiusa](closed-economy-auction/guida.md) · Closed Economy Auction
- [Offerte vincolate](constrained-bidding/guida.md) · Constrained Bidding
- [Offerte come scommesse](bids-as-wagers/guida.md) · Bids As Wagers
- [Dichiarazione delle prese](predictive-bid/guida.md) · Predictive Bid
- [Offerta per l'ordine di scelta](selection-order-bid/guida.md) · Selection Order Bid
- [Io divido, tu scegli](i-cut-you-choose/guida.md) · I Cut, You Choose

## Interazione tra giocatori

- [Attacchi diretti](take-that/guida.md) · Take That
- [Eliminazione](player-elimination/guida.md) · Player Elimination
- [Freno al leader](catch-the-leader/guida.md) · Catch the Leader
- [Alleanze](alliances/guida.md) · Alliances
- [Trattativa](negotiation/guida.md) · Negotiation
- [Corruzione](bribery/guida.md) · Bribery
- [Dilemma del prigioniero](prisoner-s-dilemma/guida.md) · Prisoner's Dilemma
- [Tiro alla fune](tug-of-war/guida.md) · Tug of War
- [Morra cinese](rock-paper-scissors/guida.md) · Rock-Paper-Scissors
- [Votazioni](voting/guida.md) · Voting
- [Giudice di turno](player-judge/guida.md) · Player Judge
- [Battaglia nelle corsie](lane-battler/guida.md) · Lane Battler
- [Handicap](handicaps/guida.md) · Handicaps

## Ruoli, squadre e informazione nascosta

- [Gioco cooperativo](cooperative-game/guida.md) · Cooperative Game · avvio pronto
- [Semi-cooperativo](semi-cooperative-game/guida.md) · Semi-Cooperative Game
- [A squadre](team-based-game/guida.md) · Team-Based Game
- [Solitario](solo-solitaire-game/guida.md) · Solo / Solitaire Game
- [Ruoli nascosti](hidden-roles/guida.md) · Hidden Roles · avvio pronto
- [Traditore](traitor-game/guida.md) · Traitor Game
- [Ruoli con informazioni diverse](roles-with-asymmetric-information/guida.md) · Roles with Asymmetric Information
- [Comunicazione limitata](communication-limits/guida.md) · Communication Limits
- [Indizi mirati](targeted-clues/guida.md) · Targeted Clues
- [Punti nascosti](hidden-victory-points/guida.md) · Hidden Victory Points
- [Deduzione](deduction/guida.md) · Deduction
- [Induzione](induction/guida.md) · Induction
- [Memoria](memory/guida.md) · Memory
- [Domande e risposte](questions-and-answers/guida.md) · Questions and Answers
- [Visuale limitata](visual-restriction/guida.md) · Visual Restriction

## Party, parole e abilità

- [Recitazione](acting/guida.md) · Acting
- [Disegno](drawing/guida.md) · Drawing
- [Canto](singing/guida.md) · Singing
- [Parole e lettere](spelling/guida.md) · Spelling
- [Racconto](storytelling/guida.md) · Storytelling · avvio pronto
- [Gioco di ruolo](role-playing/guida.md) · Role Playing
- [Scelte narrative](narrative-choice-paragraph/guida.md) · Narrative Choice / Paragraph
- [Abbinamento veloce](speed-matching/guida.md) · Speed Matching
- [Carta e matita](paper-and-pencil/guida.md) · Paper-and-Pencil · avvio pronto
- [Ordinamento](ordering/guida.md) · Ordering

## Fine partita e punteggio

- [Corsa](race/guida.md) · Race · avvio pronto
- [Bonus di fine partita](end-game-bonuses/guida.md) · End Game Bonuses
- [Finale speciale](finale-ending/guida.md) · Finale Ending
- [Fine improvvisa](sudden-death-ending/guida.md) · Sudden Death Ending
- [Fine a tempo](elapsed-real-time-ending/guida.md) · Elapsed Real Time Ending
- [Conta il più basso](highest-lowest-scoring/guida.md) · Highest-Lowest Scoring
- [Mani che si sommano](score-and-reset-game/guida.md) · Score-and-Reset Game
- [Un solo perdente](single-loser-game/guida.md) · Single Loser Game

## Struttura e formato della partita

- [Preparazione variabile](variable-set-up/guida.md) · Variable Set-up
- [Eventi](events/guida.md) · Events
- [Scenari e campagna](scenario-mission-campaign-game/guida.md) · Scenario / Mission / Campaign Game · avvio pronto
- [Legacy](legacy-game/guida.md) · Legacy Game
- [Simulazione](simulation/guida.md) · Simulation
- [Ritiro](retirement/guida.md) · Retirement
