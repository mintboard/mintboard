# Asset e stile grafico della versione digital

Come aiutare il designer a decidere lo stile e a creare gli asset (immagini di carte, mappa, plance, icone) **prima** di costruire. Il risultato finisce nel brief: lo stile scelto e, per ogni asset, un prompt pronto da usare.

## Da dove arrivano gli asset

| Strada | Quando | Come entra nel gioco |
|---|---|---|
| Pezzi 3D del catalogo | meeple, pedine, risorse, edifici, veicoli: quasi sempre | già pronti (`componenti/catalogo.md`), colorati col colore del giocatore |
| Immagini generate con l'AI | illustrazioni di carte, mappa, plance, dorso, copertina | il designer le crea con il prompt del brief (pagina "Crea asset 2D" della dashboard o un generatore che preferisce) e le carica nella chat Digital → `digital/immagini/` |
| Disegni del designer | ha già illustrazioni, schizzi, foto del prototipo | li carica nella chat Digital o li mette in `asset/finali/` |
| Segnaposto puliti | prima prova, asset non ancora pronti | stili di carta e tavolo del motore, senza illustrazioni: si sostituiscono dopo senza toccare le regole |

Consiglio di metodo: **prima giocabile con i segnaposto, poi le illustrazioni**. Le regole cambiano durante il playtest; le illustrazioni rifatte costano.

## Gli stili di disegno (giro 6 dell'intervista)

Ogni stile ha un esempio di gioco da tavolo (per farlo capire al designer) e un **frammento di prompt** da mettere in tutti i prompt degli asset, sempre uguale, così le immagini sono coerenti tra loro.

| Stile | Come in | Frammento di prompt |
|---|---|---|
| Acquerello illustrato | Everdell, Wingspan | "illustrazione ad acquerello, contorni a inchiostro sottile, colori caldi e morbidi, carta leggermente texturizzata" |
| Vettoriale piatto | Root, Kingdomino | "illustrazione vettoriale piatta, forme semplici e arrotondate, colori pieni senza sfumature, contorni netti" |
| Pennarello, disegnato a mano | Pictionary, prototipi, party game | "disegno a pennarello su carta bianca, tratto spesso e irregolare, colori vivaci a campiture, aspetto fatto a mano" |
| Incisione antica | giochi storici, Tzolk'in, Concordia | "incisione su rame, tratteggio fine, toni seppia e ocra, stile carta geografica antica" |
| Fumetto | Munchkin, King of Tokyo | "stile fumetto, contorni neri spessi, colori saturi, espressioni esagerate" |
| Onirico | Dixit, Mysterium | "pittura onirica e surreale, colori pastello, atmosfera da sogno, dettagli simbolici" |
| Pixel art | giochi retrò | "pixel art 32x32 ingrandita, palette di 16 colori, nessuna sfumatura" |
| Legno e componenti reali | giochi astratti, euro minimal | "fotografia di componenti in legno su un tavolo, luce morbida dall'alto, sfondo neutro" |
| Collage di carta | giochi per famiglie | "collage di carta ritagliata, ombre leggere tra i livelli, texture di cartoncino" |

Chiedi anche **3 colori** di riferimento (in parole: "verde bosco, ocra, crema"): diventano la palette nel brief e nei prompt, e i colori del tavolo in `aspetto.json`.

## Cosa serve illustrare (e in che formato)

| Asset | Formato consigliato | Dove si usa nel gioco |
|---|---|---|
| Illustrazione di carta | 4:3 orizzontale, 800×600, senza testo | `"immagine"` della carta (lo stile della carta mette titolo e testo) |
| Carta tutta illustrata | 750×1050 verticale | carta senza `titolo`: l'immagine copre la carta |
| Dorso delle carte | 750×1050 verticale | `"carte": {"dorso": {"immagine": ...}}` |
| Mappa o tabellone | 2048×1280, senza scritte | `"sfondo"` della zona mappa, o `"tavolo": {"immagine"}` |
| Plancia personale | 1600×600 | `"immagine"` della plancia |
| Tessera | 512×512, sfondo trasparente se esagonale | `"immagine"` di tessere e caselle |
| Icona di risorsa | 256×256, sfondo trasparente | `"immagine"` della risorsa in `aspetto.json` |

**Mai testo dentro le immagini** (lo scrive il gioco, nella lingua giusta, e si può correggere).

## Il prompt di un asset

Per ogni asset del brief scrivi un prompt in questa forma, in italiano e in inglese (molti generatori capiscono meglio l'inglese):

```
[cosa raffigura, concreto] · [frammento dello stile] · [palette: 3 colori] · [inquadratura: primo piano / dall'alto / a figura intera] · sfondo [neutro chiaro / trasparente] · nessun testo, nessuna cornice · [formato]
```

Esempio (gioco di volpi mercanti, stile acquerello, palette verde bosco, ocra, crema):

> **Carta "Volpe mercante"** · IT: una volpe con un mantello e un carretto di mele davanti a un mercato nel bosco · illustrazione ad acquerello, contorni a inchiostro sottile, colori caldi e morbidi · palette verde bosco, ocra, crema · inquadratura a figura intera · sfondo chiaro sfumato · nessun testo, nessuna cornice · 4:3 orizzontale
> EN: a fox wearing a cloak with a cart of apples in front of a forest market · watercolor illustration, thin ink outlines, warm soft colors · palette forest green, ochre, cream · full-body shot · light faded background · no text, no frame · 4:3 landscape

Regole per i prompt:
- Una frase di stile **identica** in tutti i prompt del gioco: è ciò che tiene insieme il set.
- Raggruppa gli asset in **famiglie** (tutte le carte creatura, tutte le icone) e dai lo stesso schema di inquadratura a ogni famiglia.
- Niente nomi di giochi, illustratori o marchi esistenti nei prompt (si possono citare al designer come esempio, non copiare).
- Se il designer ha già immagini sue, il prompt dice "nello stile dell'immagine allegata".

## Le carte: quale stile per quale gioco

Le figure sono in `componenti/catalogo.md` (sezione "Stili delle carte"). Sono **schemi di impaginazione** ispirati a giochi noti (dove sta il costo, dove le icone, quanto spazio all'illustrazione): si citano i giochi al designer per farsi capire, ma la carta non ne copia grafica, nomi o simboli. Indicazioni per il consiglio:

| Se le carte del gioco… | Stile | Come in |
|---|---|---|
| hanno attacco e difesa (duelli, creature) | `hearthstone` (spada e scudo grandi) o `magic` ("5/3") | Hearthstone, Magic |
| si comprano e giocano in un motore, con un effetto | `dominion` (moneta in basso, riga del tipo) | Dominion |
| si comprano con fazioni e abilità che si combinano (alleato, scarto, agente) | `fazioni` (abilità impilate con la loro icona, icone sul lato) | Star Realms, Star Wars Deckbuilding, Dune Imperium, Root |
| sono azioni di combattimento con costo in energia | `avventura` (globo del costo, finestra a forma di tipo) | Slay the Spire, Radlands |
| finiscono in un tableau con requisiti, etichette e punti | `progetto` (costo in riquadro, icone-etichetta, requisito, effetto, punti) | Ark Nova, Terraforming Mars, Everdell, Lost Ruins of Arnak, Agricola |
| hanno due azioni (una sopra, una sotto) e un numero d'iniziativa al centro | `due_meta` (iniziativa al centro, azione sopra e sotto, segno di perdita) | Gloomhaven |
| sono a doppio uso: metà sopra evento, metà sotto combattimento | `due_meta` | War of the Ring |
| si usano o per il numero (operazioni) o per l'evento, con il lato indicato dal colore | `classica` (valore in una stella colorata in alto a sinistra) | Twilight Struggle |
| hanno un effetto base e uno potenziato pagando un colore, e si giocano di lato per poco | `potenziato` (effetto base, sotto il potenziato col suo colore, valore "di lato") | Mage Knight |
| hanno costo e icone d'abilità sul bordo da usare nelle prove | `fazioni` | Arkham Horror LCG |
| mostrano una forma da disegnare e un terreno tra cui scegliere | `minimale` | Cartographers |
| sono solo numeri da giocare in ordine, senza parlare e senza turni | `numerata` + gioco senza turni (`info().tempo_reale`; modello `sintonia`) | The Mind |
| sono macchine con un numero d'ordine, risorse da consumare e una resa | `centrale` (carta quadrata: numero, consumo, resa) | Power Grid |
| dicono solo *dove* (una città, fascia del colore della regione) o *cosa* (un'icona) costruire | `minimale` | Brass |
| hanno solo costo in gemme, un bonus e punti, con grande illustrazione | `classica` (costo come colonna di gettoni colorati in basso a sinistra) | Splendor |
| il giocatore non vede le sue carte ma quelle degli altri | `numerata` + tavolo `mano_indizi` (la propria mano coperta con gli indizi ricevuti, le mani altrui scoperte) | Hanabi |
| si impilano per colore e si aprono a ventaglio per mostrare le icone sotto | `bordi` (icone in posizioni fisse ai bordi, età) + zona `ventaglio` (conta le icone scoperte) | Innovation |
| mostrano due estremi opposti su una scala | `biglietto` | Wavelength |
| sono creature con tante caratteristiche (habitat, uova, nido) | `scheda` (colonna laterale con costo e attributi, fascia del potere) | Wingspan, Earth |
| sono numeri e semi (prese, scalate, velocità) | `numerata` (numeri grandi; due numeri = carta a doppio verso) | The Crew, Scout, Heat |
| mostrano un solo oggetto grande su fondo colorato, il numero è secondario | `minimale` | Sea Salt & Paper |
| hanno costo, elementi in colonna e velocità (lenta/veloce) | `scheda` (fascia velocità/raggio/bersaglio: richiesta aperta) | Spirit Island |
| sono poteri da comprare con l'energia, da tenere o da scartare | `classica` | King of Tokyo |
| sono poche, con un numero grande e il ritratto di un personaggio | `minimale` | Love Letter |
| sono comiche, disegnate a pennarello, con un colore per tipo | `schizzo` | Exploding Kittens |
| sono comiche, con nome, illustrazione e testo, e si mettono in una fila davanti a sé | `classica` + `fila` per giocatore | Unstable Unicorns |
| sono a colore pieno con un numero o un simbolo grande al centro, e si risponde per colore o numero | `numerata` | Uno, Flip 7 |
| hanno il bordo colorato per famiglia (si scarta / resta in gioco) e un seme di poker nell'angolo | `classica` (bordo per famiglia: richiesta aperta) | Bang! |
| sono un normale mazzo da poker, con le figure come nemici o con poche carte speciali | carte francesi (`seme`, `valore`, come `giochi/poker`) | Regicide, The Gang, Ace of Spades |
| hanno una sola parola | `minimale` in una `griglia` 5×5 | Codenames |
| sono grandi, con solo un'illustrazione e nessun testo | manca (carta a tutta illustrazione: richiesta aperta) | Dixit |
| si giocano, si scartano coperte come pagamento o stanno coperte come merce | `scheda` (carte a più usi: richiesta aperta) | Race for the Galaxy |
| si prendono da una piramide sovrapposta di carte coperte e scoperte | `duello` (piramide di carte: richiesta aperta) | 7 Wonders Duel, Duel for Middle-earth |
| sono nemici con una tabella del dado e carte a due facce (base / potenziata) | `avventura` | Slay the Spire: The Board Game |
| sono carte da duello con effetti a icone | `duello` (fascia di icone in alto, illustrazione grande) | 7 Wonders Duel, Duel for Middle-earth, 7 Wonders |
| sono obiettivi di percorso | `biglietto` (due città e i punti) | Ticket to Ride |
| hanno costo in risorse e punti, senza molto altro | `classica` | euro semplici |
| sono di un party game o di un prototipo | `schizzo` (disegnata a mano col pennarello) | prototipi, party game |
| hanno poche informazioni, gioco veloce | `minimale` | Love Letter, Sushi Go |

Un mazzo può mescolare stili (carte personaggio `hearthstone`, carte evento `minimale`) solo se il designer lo chiede: di base un gioco ha uno stile.

## Mappe e tabelloni (giro 3)

Figure in `componenti/catalogo.md` (sezione "Tavoli e mappe"). Quale proporre:

| Se il gioco… | Tavolo | Come in |
|---|---|---|
| si svolge sul mondo intero, con città e regioni | `mondo` | Pandemic |
| è storico, commerciale, di esplorazione | `antica` (pergamena, rotte di terra e di mare) | Concordia |
| ha fazioni che si contendono zone collegate | `bosco` o `territori` | Root, Risiko |
| è un'avventura a tappe, diversa ogni volta | `percorsi` (la mappa si genera a ogni partita) | Slay the Spire |
| è una corsa con caselle e poteri | `corsa` | Magical Athlete |
| è una corsa con velocità e curve | `circuito` | Heat |
| gira intorno al tabellone comprando caselle | `anello` | Monopoly |
| è un dungeon crawler a stanze e corridoi | `dungeon` | HeroQuest |
| è un gioco di sopravvivenza tra strade e palazzi | `citta_zombi` | Zombicide |
| colonizza un pianeta a tessere | `pianeta` | Terraforming Mars |
| ha un villaggio d'azioni e una mappa da razziare | `villaggio` | Raiders of the North Sea |
| ha azioni che cambiano con le stagioni | `stagioni` | Viticulture |
| ha tessere da piazzare | `griglia` o `esagoni` | Carcassonne |
| si costruisce ognuno la sua area di esagoni scegliendo coppie tessera + gettone da un mercato | `mappa_crescente` sugli esagoni (mercato a coppie: richiesta aperta) | Cascadia |
| ha insediamenti sugli incroci | `esagoni_catan` | Catan |
| ha tratte da conquistare tra città | `rete_citta` | Ticket to Ride |
| ha solo luoghi per i lavoratori | `luoghi` | Everdell, Agricola |
| difende un'isola di regioni diverse a ogni partita | `isola` (generata: terreni bilanciati, coste, pezzi di partenza) | Spirit Island |
| ha regioni storiche con eserciti dentro e strade sui confini | `regioni_storiche` | Pax Pamir |
| si combatte tra sistemi stellari raggruppati in regioni | `galassia` | Star Wars Rebellion |
| colonizza pianeti di colori diversi nello spazio | `spazio` | Gaia Project |
| esplora una terra che si scopre man mano | `nebbia` | Revive |
| sale di livello in livello fino a un vertice | `piramide` | Quo Vadis, Zoo Vadis, The White Castle |
| ha un labirinto che cambia spingendo le file | `labirinto` | Labirinto magico |
| è un viaggio su una pista con bivi verso una città | `sentiero` | Great Western Trail |
| ha acqua che scende da montagne a pianura | `valli` | Barrage |
| ha azioni su ruote che girano col tempo | `ingranaggi` | Tzolk'in |
| riempie un calderone a spirale | `spirale` | Quacks |
| è un viaggio a tappe dove scegli dove fermarti | `viaggio` | Tokaido, Parks |
| viaggia e commercia tra città lungo i fiumi | `fiumi` | Orléans |
| costruisce in una città a lotti | `lotti` | Lisboa |
| costruisce industrie in spazi dedicati delle città e le collega con canali, poi ferrovie | `rete_costi` (città con `spazi` industria tipizzati, tratte con `tipo` canale/ferrovia) + `mercati` per carbone e ferro | Brass |
| collega città con tratte che costano, città con più posti a prezzo crescente, mercato delle risorse | `rete_costi` (tratte con `costo`, città con `posti` a prezzo crescente) + `mercati` (risorse a prezzi crescenti, centrali in due righe attuale/futuro) | Power Grid |
| sceglie con i dadi tra depositi numerati da 1 a 6 | `luoghi` + punti sul bordo (`anello`) | Castles of Burgundy |
| è un dungeon a esagoni con stanze che si aprono dalle porte | `confini_esagoni` (porte chiuse e aperte sui lati) + `nebbia` | Gloomhaven |
| ha luoghi d'azione che costano 1, 2, 3 o 4 lavoratori secondo la colonna | `luoghi` con `richiede` (1-4 lavoratori per luogo) | A Feast for Odin |
| ha un mercato a livelli: righe di carte scoperte, ognuna col suo mazzo | 3 `fila di carte` + `mazzo` | Splendor |
| pesca pezzi dal sacchetto su espositori in cerchio con un centro comune | `espositori` (dischi in cerchio con il centro comune) + `sacchetto` | Azul |
| si costruisce in altezza sulle caselle di una griglia | `griglia` con caselle a livelli (blocchi impilati, cupola, chi sta in cima) | Santorini |
| si indovina un punto su una scala girando una lancetta | `quadrante` (semicerchio, bersaglio nascosto, lancetta) | Wavelength |
| è a esagoni con fiumi sui lati che bloccano il movimento, basi ai bordi e un centro conteso | `confini_esagoni` (fiumi e tunnel sui lati) | Scythe |
| ha paesi collegati con un valore di stabilità e l'influenza dei due lati, punti a tiro alla fune | mappa stile `paesi` (stabilità, influenza dei due lati) + tracciato forma `fune` | Twilight Struggle |
| ha un sistema di pianeti per giocatore e al centro un puntatore che sceglie il bersaglio | `sistemi` (pianeti per giocatore, warp, cono) | Cosmic Encounter |
| è un'isola di territori che cresce aggiungendo tessere durante la partita | `mappa_crescente` (posti liberi accanto alla mappa, la vista si allarga) | Inis |
| ha regioni di terreni da conquistare con gettoni, tabellone diverso per numero di giocatori | `territori` + fila delle combinazioni con `monete` (`mercati`) | Small World |
| è una grande mappa di regioni con città e fortezze, eserciti dentro e tanti tracciati attorno | `territori` o `antica` + `tracciato` | War of the Ring |
| è una mappa a esagoni che cresce di tessere da 7 esplorando | `mappa_crescente` sugli esagoni + `nebbia` | Mage Knight |
| posa tessere accanto a quelle già posate, ruotandole, e la mappa cresce | `mappa_crescente` (tessere con angolo) | Carcassonne, Dorfromantik, Kingdomino |
| ha luoghi come carte collegate da simboli che si scoprono entrando | mappa stile `carte` (luoghi-carta coperti e scoperti, simboli, indizi) + fila con `soglie` per atto e piano | Arkham Horror LCG |
| è un foglio dove si disegnano strade e binari che collegano le uscite del bordo | `griglia` con tessere ruotabili (roll & write) | Railroad Ink |
| è un foglio dove si disegnano forme di terreno, con obiettivi che cambiano a stagione | `poliomini` (forma con ombra prima di posarla, rotazione e specchio) | Cartographers |
| è un foglio dove si scrivono numeri in ordine crescente lungo strade di case | `griglia` con `lunghezze` (10, 11, 12) + staccionate tra le case come in `recinti`; l'ordine crescente lo controllano le regole | Welcome To |
| manda lavoratori con le carte (la carta dice dove possono andare), con influenza per fazione e una battaglia al centro | `luoghi` + `tracciato` per fazione (spazi filtrati dall'icona della carta, zona di battaglia: richiesta aperta) | Dune: Imperium |
| ha luoghi coperti da scoprire pagando il viaggio, guardiani che compaiono, una ricerca a scala e un mercato diviso da un segnale mobile | `luoghi` + `mercati` + `tracciato` (luoghi da scoprire: richiesta aperta) | Lost Ruins of Arnak |
| ha un tabellone di compiti a forza minima, carte comprabili fin dove arriva la reputazione e due tracciati che corrono in senso opposto | `luoghi` + `mercati` + `anello` (doppio tracciato contrapposto: richiesta aperta) | Ark Nova |
| è una carta geografica a esagoni con un tipo per spazio, gruppi da completare e castelli a maggioranza | `esagoni` con `valori` (gruppi con contorno e maggioranze: richiesta aperta) | Rebirth |
| ha un solo posto centrale da occupare e dadi a simboli | `luoghi` con 1-2 posti + `dadi` | King of Tokyo |
| non ha tabellone: la mano passa ai vicini e ognuno costruisce davanti a sé | zona `mano` + `plancia` (carte in colonne per colore: richiesta aperta) | 7 Wonders |
| non ha tabellone: una riserva di pile di carte da comprare | `fila di carte` a pile + `pila` per il cestino | Dominion |
| ha una casa vista dall'alto con stanze e corridoi a caselle | `dungeon` (passaggi segreti: richiesta aperta) | Cluedo |
| è una mappa politica di regioni di terra e di mare con ordini dati tutti insieme | `regioni_storiche` (ordini simultanei, coste e mari: richiesta aperta) | Diplomacy |
| non ha tabellone: i pezzi esagonali posati formano il campo, anche impilati | `mappa_crescente` sugli esagoni (pezzi impilati: richiesta aperta) | Hive |
| ha una fila di missioni e un tracciato dei voti falliti | `tracciato` forma griglia | The Resistance: Avalon |
| fa scegliere ogni giro un ruolo che poi eseguono tutti, con edifici in vetrina | `fila` con `monete` sui ruoli non scelti + `plancia_griglia` | Puerto Rico |
| fa nascere compagnie che crescono e si fondono su una griglia | `griglia` con `valori` (borsa e fusioni: richiesta aperta) | Acquire |
| vende all'asta oggetti il cui valore dipende da quanti ne escono | `griglia` 5×4 dei valori (aste di più tipi: richiesta aperta) | Modern Art |
| posa binari su esagoni di una mappa e compra quote di compagnie | `esagoni` su mappa disegnata + `confini_esagoni` (tessere che si aggiornano, quote: richiesta aperta) | 1830 |
| trasforma il terreno degli esagoni per costruirci | `esagoni` con `colori` + `plancia_tracciati` (terraformazione: richiesta aperta) | Terra Mystica |
| fa salire i pezzi di livello in livello con il voto degli altri | `piramide` (voto e trattativa: richiesta aperta) | Zoo Vadis |
| ha un tracciato militare a tiro alla fune con premi nelle zone | `tracciato` forma `fune` (premi una tantum per zona: richiesta aperta) | 7 Wonders Duel |
| è un wargame a scenari su esagoni in un rettangolo, diviso in settori | `esagoni` + `dadi` a simboli (esagoni rettangolari e settori: richiesta aperta) | Memoir '44 |
| fa comprare tessere a forme da un cerchio, scegliendo tra le prossime 3 | `poliomini` + tracciato `spirale` (anello di tessere: richiesta aperta) | Patchwork |
| fa pescare dal proprio sacchetto finché si osa, con un limite che fa scoppiare | `sacchetto` + `spirale` (indicatore di soglia: richiesta aperta) | Quacks of Quedlinburg |
| fa scegliere tessere a due caselle da una fila ordinata, e chi prende la migliore sceglie per ultimo | `mappa_crescente` con `lato_max` + `fila` (tessera domino di terreni, prenotazione: richiesta aperta) | Kingdomino |

### Le mappe generate

Alcune mappe si possono **generare a ogni partita** con le funzioni di `regole.gd` (la partita resta ripetibile: stesso seme, stessa mappa). Sono le più rigiocabili; proponile quando il designer parla di "ogni partita diversa", "mappa modulare", "tessere della mappa":

| Generatore | Cosa fa | Regole che rispetta |
|---|---|---|
| `genera_isola(rng, tavole)` | un'isola (o un rettangolo) divisa in regioni | 8 regioni per tavola (una tavola per giocatore), ogni terreno lo stesso numero di volte, il meno possibile due regioni vicine dello stesso terreno, regioni costiere sul bordo numerate per prime (come le tavole di Spirit Island) |
| `genera_mappa_a_piani(rng)` | piani di stanze fino al boss | percorsi che non si incrociano, tipi di stanza per piano (Slay the Spire) |
| `genera_pista(rng, tappe, biforcazioni)` | una pista con bivi | i rami si ricongiungono, la città alla fine (Great Western Trail) |
| `genera_labirinto(rng, lato)` + `scorri_labirinto` | tessere-corridoio scorrevoli | tessere fisse nelle posizioni pari, una tessera in mano (Labirinto magico) |
| `genera_piramide(livelli, base)` | livelli di luoghi verso il vertice | ogni luogo porta ai due sopra (Quo Vadis) |

Ogni mappa può essere **schematica** (prima prova) o **illustrata**: in quel caso il brief chiede un asset "mappa" (2048×1280, senza scritte) con il prompt nello stile del gioco, e le città e le radure si posano sopra.

## Le plance dei giocatori

Figure in `componenti/catalogo.md` (sezione "Tavoli e mappe", voci `plancia…`):

| Se la plancia… | Tipo | Come in |
|---|---|---|
| tiene risorse, lavoratori e carte giocate | `plancia` | Everdell |
| ha file di pezzi che, tolti, scoprono rendite o punti | `plancia_tracciati` (una plancia per fazione, ognuna del suo colore) | Root, Terra Mystica |
| ha una fila di azioni che cambiano forza e spazi da riempire | `plancia_azioni` | Ark Nova |
| ha una griglia di spazi (cantina, campi, zoo) | `plancia_griglia` | Viticulture, Ark Nova |
| ha pile di tessere per livello da prendere in ordine (la cima si sblocca) | `plancia_tracciati` | Brass |
| è una fattoria a griglia con staccionate sui lati che chiudono i pascoli | `recinti` (griglia con staccionate sui lati, pascoli chiusi riconosciuti) | Agricola, Caverna |
| è una tenuta a esagoni colorati con un numero di dado su ogni spazio | `esagoni` con `valori` (colore e numero di dado su ogni spazio) | Castles of Burgundy |
| si riempie di tessere a forme (poliomini) per coprire spazi negativi e liberare rendite | `poliomini` su griglia con `valori`, `diagonale` (rendita) e `bonus` (circondati); helper `rendita`, `circondati` | A Feast for Odin, Patchwork |
| ha righe a scala da riempire e un muro con il colore stampato in ogni casella | griglia con `lunghezze` e `allinea: destra` (scala) + `valori` (colore per casella del muro) | Azul |
| ha sezioni con un'azione sopra e una sotto, cubi da spostare e pezzi che tolti scoprono bonus | plancia con `sezioni` + `plancia_tracciati` | Scythe |

E lo **stile** della plancia (figure in `componenti/catalogo.md`, sezione "Stili delle plance"):

| Stile | Com'è | Come in |
|---|---|---|
| `fazione` | cartoncino del colore della fazione con la testata e il nome della fazione | Root |
| `pergamena` | carta antica, file di edifici che liberano rendite | Terra Mystica |
| `vigna` | crema con testata color vino, cantina e campi | Viticulture |
| `colonia` | pannelli metallici di fantascienza con rivetti | Moon Colony Bloodbath |
| `zoo` | verde chiaro, fila di azioni e recinti | Ark Nova |
| `scura` | pannello scuro neutro (di base) | qualsiasi |

Domande utili al designer: cosa tiene ogni giocatore davanti a sé, cosa cambia durante la partita, cosa deve vedere degli avversari (di solito risorse e punti; la plancia intera si apre con un clic).

## Lo schermo: come disporre il tavolo (giro 7)

Dalle versioni digitali più riuscite (dettaglio in `ricerca/schede/digitale-*.md`). Lo schema di base vale per quasi tutti i giochi: **tavolo comune al centro · la mia area sotto (mano e plancia) · avversari compatti in colonna o in alto, aperti con un clic · cronaca e punti a lato**.

| Se il gioco… | Disposizione | Come in |
|---|---|---|
| ha un tabellone grande e conteso (mappa, territori) | mappa al centro più grande possibile, plance degli avversari compatte che si aprono con un clic | Root, Twilight Struggle |
| è soprattutto la plancia del giocatore (tableau, habitat) | la propria plancia a tutto schermo, le aree comuni raggiungibili con transizioni | Wingspan |
| ha un mercato di carte che scorre | la fila in alto con il prezzo sopra ogni posto, il tableau sotto | Through the Ages |
| è un gioco di carte contro il sistema | io a sinistra, avversari a destra con l'intenzione del prossimo turno sopra, mano a ventaglio in basso | Slay the Spire |
| è un cooperativo con avversari automatici | mostrare in anticipo dove colpiranno gli avversari, fasi automatiche senza conti a mano | Spirit Island |
| ha un tableau di decine di carte | contatori riassuntivi (etichette, produzione) sopra le carte, filtri | Terraforming Mars |
| posa tessere su una mappa che cresce | mappa al centro con zoom; il computer conta i possessi difficili (campi), mostra le tessere rimaste e i posti diventati impossibili | Carcassonne |

Il motore mostra già, se le regole lo chiedono: carta ingrandita con le spiegazioni delle parole chiave (`glossario`), contatori di fine partita, mazzo e mani (`riepilogo`), effetti in gioco (`effetti`), cosa faranno gli avversari automatici (`intenzioni`): proponili per ogni gioco con avversari automatici o molti effetti.

Cose da proporre sempre al designer: tutorial che mette in luce le zone (uno per fazione se il gioco è asimmetrico); animazioni con versione rapida; annulla finché la mossa non rivela informazioni; contatore di quanto manca alla fine; spiegazione al passaggio del mouse su ogni icona; poche conferme (solo per mosse irreversibili o costose).

## Ispirazioni raccolte dal proprietario

Giochi indicati dal proprietario come riferimento di qualità per carte e plance (da citare come esempi, mai da copiare): Ark Nova, Dune Imperium, Terraforming Mars, Slay the Spire, Il Signore degli Anelli: Duel for Middle-earth, Lost Ruins of Arnak, Root, Wingspan, Everdell, The Crew, Earth, Star Wars Deckbuilding Game, Scout, Star Realms, Magical Athlete, Radlands, Sea Salt & Paper, Ticket to Ride, Heat (carte); Root, Terra Mystica, Viticulture, Moon Colony Bloodbath, Ark Nova (plance).

Giochi analizzati dalla sessione di ricerca (dettaglio in `ricerca/schede/`): Brass: Birmingham, Gloomhaven, Agricola, The Castles of Burgundy, Power Grid, A Feast for Odin, Azul, Splendor, Hanabi, Innovation, Wavelength, Santorini, Scythe, Twilight Struggle, Cosmic Encounter, Inis, Small World, War of the Ring, Cartographers, Welcome To, Railroad Ink, Mage Knight, Arkham Horror LCG, The Mind.

Un mazzo può mescolare stili (carte personaggio `hearthstone`, carte evento `minimale`) solo se il designer lo chiede: di base un gioco ha uno stile.
