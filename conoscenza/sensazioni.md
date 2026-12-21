# Dalla sensazione alla meccanica

> Per il co-designer. Spesso il designer non parte da una meccanica ma da una sensazione: "voglio che i giocatori si sentano furtivi". Questa scheda traduce la sensazione in meccaniche concrete. Le meccaniche sono gli id dei template: la scheda completa è in `../meccaniche/<id>/guida.md`. Una sensazione forte nasce quasi sempre da 2-3 meccaniche insieme, non da una sola.

## Come si usa

1. Chiedi la sensazione con parole del giocatore: "Come vuoi che si senta chi gioca? A metà partita? Alla fine?".
2. Trova la riga qui sotto. Se le sensazioni sono due, cerca le meccaniche che compaiono in entrambe.
3. Proponi **2-3 strade diverse**, ognuna con una meccanica portante, un gioco d'esempio e il prezzo da pagare (il rischio).
4. Se la sensazione deve **cambiare durante la partita** (prima calma, poi tensione), proponi una struttura a fasi o a ere (`variable-phase-order`, `events`, `finale-ending`).

## La tabella

| Sensazione | Cosa prova il giocatore | Meccaniche portanti | Giochi d'esempio | Prezzo da pagare |
|---|---|---|---|---|
| Furtività, agire di nascosto | Gli altri non sanno cosa sto facendo finché non è troppo tardi | `simultaneous-action-selection`, `hidden-movement`, `hidden-roles`, `secret-unit-deployment`, `order-counters` | Scotland Yard, Letters from Whitechapel, Stratego, Diplomacy | serve un modo pulito per tenere segreto e poi rivelare; in digitale è facile, al tavolo servono schermi o carte coperte |
| Inganno e bluff | Mento, e devo capire chi mente | `betting-and-bluffing`, `hidden-roles`, `traitor-game`, `secret-unit-deployment` | Coup, Skull, The Resistance, Sheriff of Nottingham | funziona solo se mentire conviene e a volte viene scoperto; male con chi non ama il conflitto |
| Tensione crescente | Ogni turno la situazione peggiora | `events`, `push-your-luck`, `elapsed-real-time-ending`, `sudden-death-ending`, `algorithmic-resolution` | Pandemic, Flash Point, Spirit Island, Quacks | la curva va tarata: troppo presto frustra, troppo tardi annoia |
| Scoperta ed esplorazione | Non so cosa c'è oltre: lo scopro giocando | `map-addition`, `modular-board`, `narrative-choice-paragraph`, `scenario-mission-campaign-game` | Mage Knight, Dorfromantik, Robinson Crusoe, Gloomhaven | serve tanto contenuto; rigiocabilità da controllare |
| Crescita e costruzione | Il mio motore diventa sempre più forte | `tags`, `chaining`, `tech-trees-tech-tracks`, `income`, `deck-bag-and-pool-building` | Wingspan, Everdell, Terraforming Mars, Dominion | rischio di "solitario in parallelo": poca interazione |
| Efficienza e ottimizzazione | Ho trovato la mossa perfetta | `worker-placement`, `action-points`, `resource-queue`, `grid-coverage` | Agricola, A Feast for Odin, Lisboa | paralisi da analisi; partite lunghe |
| Corsa contro il tempo | Devo fare in fretta | `real-time`, `action-timer`, `race`, `turn-order-time-track` | Magic Maze, Galaxy Trucker, Captain Sonar | esclude chi gioca lento; serve un ritmo chiaro |
| Caos e risate | Succede di tutto, ridiamo | `take-that`, `player-judge`, `acting`, `drawing`, `hot-potato` | Exploding Kittens, Dixit, Telestrations | poca strategia; partite corte o stancano |
| Potere e dominio | Conquisto e controllo | `area-majority-influence`, `area-movement`, `king-of-the-hill`, `variable-player-powers` | Root, Blood Rage, Risk, Kemet | il leader va frenato (`catch-the-leader`), altrimenti chi è indietro si annoia |
| Sopravvivenza e assedio | Resistiamo, ma per quanto? | `cooperative-game`, `events`, `solo-solitaire-game`, `algorithmic-resolution` | Dead of Winter, Robinson Crusoe, Spirit Island | serve un avversario automatico credibile e leggibile |
| Scarsità | Non basta mai niente, ogni scelta pesa | `worker-placement`, `closed-economy-auction`, `loans`, `open-drafting` | Agricola, Brass, Power Grid | punizioni dure: tara le risorse minime |
| Rischio e azzardo | Rischio tutto per il colpo grosso | `push-your-luck`, `bids-as-wagers`, `dice-rolling`, `critical-hits-and-failures` | Quacks, Can't Stop, King of Tokyo | la fortuna può pesare più della bravura |
| Deduzione | Ricostruisco la verità dagli indizi | `deduction`, `induction`, `questions-and-answers`, `memory` | Cluedo, Cryptid, Mysterium | serve un sistema di indizi che non si rompa con un errore |
| Immersione nella storia | Vivo un racconto | `storytelling`, `narrative-choice-paragraph`, `legacy-game`, `role-playing` | Sleeping Gods, Arkham Horror LCG, Pandemic Legacy | tanto testo; poca rigiocabilità |
| Sintonia e intesa | Ci capiamo senza parlare | `communication-limits`, `targeted-clues`, `cooperative-game` | The Crew, Hanabi, The Mind, Codenames | rischio del giocatore "leader" che decide per tutti: limitare la comunicazione |
| Rivalità diretta | Io contro di te, faccia a faccia | `take-that`, `lane-battler`, `card-play-conflict-resolution`, `tug-of-war` | Twilight Struggle, Summoner Wars, Star Realms | meglio in 2; in 4 nasce il "tutti contro il primo" |
| Tradimento | Il mio alleato potrebbe essere il nemico | `traitor-game`, `semi-cooperative-game`, `hidden-roles` | Battlestar Galactica, Dead of Winter, Shadows over Camelot | serve far vincere anche il traditore abbastanza spesso |
| Calma e armonia | Un puzzle rilassante e bello | `tile-placement`, `pattern-building`, `set-collection`, `grid-coverage` | Azul, Cascadia, Calico, Dorfromantik | poca tensione: serve un obiettivo chiaro di punteggio |
| Colpi di scena | La partita si ribalta | `events`, `finale-ending`, `once-per-game-abilities`, `interrupts` | Cosmic Encounter, Libertalia, Citadels | la sorpresa non deve sembrare ingiusta |
| Abilità fisica | Mani, riflessi, equilibrio | `flicking`, `stacking-and-balancing`, `physical-removal`, `speed-matching` | Crokinole, Jenga, Dobble | in digitale va ripensata (mira, tempismo) |
| Identità e asimmetria | Sono diverso da tutti gli altri | `variable-player-powers`, `roles-with-asymmetric-information` | Root, Vast, Cosmic Encounter | bilanciamento difficile; serve un tutorial per ruolo |
| Adattamento | Il piano salta, improvviso | `variable-set-up`, `events`, `open-drafting`, `multi-use-cards` | Race for the Galaxy, Innovation, Res Arcana | può sembrare caotico: dare sempre qualche scelta buona |
| Trattativa | Convinco, prometto, scambio | `negotiation`, `trading`, `bribery`, `alliances` | Catan, Cosmic Encounter, Sidereal Confluence | dipende molto dal gruppo; serve un limite di tempo |

## Esempi di traduzione

- **"Voglio che si sentano furtivi, che giochino di nascosto."** Tre strade:
  1. tutti scelgono l'azione di nascosto e la rivelano insieme (`simultaneous-action-selection`, come Citadels);
  2. un giocatore si muove nascosto sulla mappa, gli altri lo cercano (`hidden-movement`, come Scotland Yard);
  3. ognuno ha un ruolo segreto (`hidden-roles`, come The Resistance).
  Poi chiedi: "segreto per tutta la partita o solo fino alla rivelazione?".
- **"Prima costruiscono in pace, poi arriva la guerra."** Una partita a ere: le prime ere fanno crescere il motore (`tags`, `income`), l'ultima porta il conflitto (`area-majority-influence`, `finale-ending`). Come Inis o Blood Rage.
- **"Si devono sentire una squadra, ma alla fine vince uno."** Vedi `interazione.md`, riga "semi-cooperativo".
