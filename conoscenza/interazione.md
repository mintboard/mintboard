# Interazione tra i giocatori

> Per il co-designer. Come stanno i giocatori fra loro: contro, insieme, a metà. È una delle prime scelte del gioco perché cambia tutto il resto: meccaniche, informazione, condizione di vittoria. Le meccaniche sono gli id dei template (`../meccaniche/<id>/guida.md`).

## Le modalità

| Modalità | Com'è | Meccaniche tipiche | Giochi d'esempio | Rischio | Domanda da fare |
|---|---|---|---|---|---|
| Competitivo diretto | Ci si attacca, si ruba, si blocca | `take-that`, `area-majority-influence`, `card-play-conflict-resolution` | Root, Risk, Twilight Struggle | chi resta indietro si sente bersagliato | "Quanto possono farsi male?" |
| Competitivo indiretto | Si gareggia per le stesse risorse, senza attaccarsi | `worker-placement`, `open-drafting`, `race` | Agricola, Wingspan, Splendor | "solitario in parallelo" se le risorse comuni sono poche | "Cosa si contendono i giocatori?" |
| Cooperativo puro | Tutti contro il gioco: si vince o si perde insieme | `cooperative-game`, `algorithmic-resolution`, `events` | Pandemic, Spirit Island, The Crew | il giocatore più esperto decide per tutti | "Cosa impedisce a uno di comandare?" (spesso `communication-limits` o informazione nascosta) |
| Cooperativo con traditore | Insieme, ma uno o più giocatori sabotano in segreto | `traitor-game`, `hidden-roles` | Battlestar Galactica, Shadows over Camelot | il traditore scoperto subito si annoia | "Quando si rivela il traditore?" |
| Semi-cooperativo | Si collabora per non perdere tutti, ma alla fine vince uno | `semi-cooperative-game`, `hidden-victory-points` | Dead of Winter, Nemesis, Archipelago | conviene lasciar perdere tutti se si è ultimi | "Cosa succede se il gioco vince: perdono tutti?" |
| A squadre | Due o più squadre; dentro la squadra si coopera | `team-based-game`, `communication-limits`, `targeted-clues` | Codenames, Captain Sonar, Tichu | serve un numero di giocatori pari o flessibile | "Le squadre sono fisse o cambiano?" |
| Uno contro tutti | Un giocatore forte contro una squadra | `roles-with-asymmetric-information`, `hidden-movement`, `variable-player-powers` | Scotland Yard, Descent, Fury of Dracula | il ruolo solitario è pesante: serve aiutarlo | "Chi fa il ruolo da solo, e come lo si sceglie?" |
| Alleanze temporanee | Patti che nascono e si rompono durante la partita | `alliances`, `negotiation`, `bribery` | Diplomacy, Cosmic Encounter, Game of Thrones | il tradimento può rovinare il clima del tavolo | "I patti sono vincolanti o solo parole?" |
| Contro il sistema in solitario | Un giocatore contro il gioco | `solo-solitaire-game`, `algorithmic-resolution` | Mage Knight, Spirit Island, Arkham Horror LCG | l'avversario automatico deve essere leggibile | "Il solitario è una modalità o il cuore del gioco?" |

## Interazione che cambia durante la partita

Il designer può volere che il rapporto fra i giocatori **cambi**. Strutture possibili:

- **A fasi.** Prima si coopera, poi si compete: un obiettivo comune sblocca la seconda metà, in cui vince uno. Si costruisce con fasi o ere (`variable-phase-order`, `finale-ending`).
- **Per obiettivo.** Alcuni obiettivi sono comuni, altri individuali e segreti (`hidden-victory-points`, `end-game-bonuses`). Ognuno pesa quanto aiutare gli altri.
- **Ruoli che ruotano.** A ogni round un giocatore diventa avversario, giudice o capo (`player-judge`, `turn-order-role-order`). Esempi: Dixit, Citadels.
- **Alleanze dichiarate a ogni round.** Ci si schiera prima di un conflitto (`alliances`, `force-commitment`). Esempio: Cosmic Encounter.
- **Squadre che si rimescolano.** Le squadre cambiano a ogni mano o round (`team-based-game`). Esempi: Tichu a coppie variabili, giochi di prese a chiamata.

## Come chiederlo

1. Domanda base: "I giocatori giocano **uno contro l'altro, insieme, o un po' tutti e due**?". Opzioni con le figure: competitivo, cooperativo, semi-cooperativo, a squadre, uno contro tutti.
2. Se la risposta è "un po' tutti e due": chiedi **quando** si coopera e **quando** si compete, e proponi una delle strutture qui sopra.
3. Controlla che l'interazione sia coerente con la sensazione (`sensazioni.md`) e con l'informazione nascosta: un cooperativo senza informazione nascosta ha bisogno di un'altra difesa contro il giocatore che comanda.
