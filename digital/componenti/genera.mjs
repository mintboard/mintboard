// Genera catalogo.json (per la dashboard) e catalogo.md (per il co-designer) dai dati qui sotto.
// Per aggiungere un pezzo: aggiungi una riga alla sua categoria (id = nome del file in pezzi/, senza .png) e rilancia:
//   node digital/componenti/genera.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const DIR = path.dirname(fileURLToPath(import.meta.url));

// [id, nome, dove si usa (giochi e ruoli tipici)]
const PEZZI = {
  'Meeple e personaggi': [
    ['meeple_classico', 'Meeple classico', 'il segnaposto universale: lavoratori, seguaci, esploratori (Carcassonne, Agricola, Stone Age)'],
    ['meeple_lavoratore', 'Lavoratore', 'piazzamento lavoratori, operai, contadini'],
    ['meeple_uomo', 'Uomo', 'membri della famiglia, cittadini, personaggi (Agricola, Viticulture)'],
    ['meeple_donna', 'Donna', 'membri della famiglia, personaggi'],
    ['meeple_cappello', 'Con cappello', 'mercanti, viaggiatori, maghi, personaggi speciali'],
    ['meeple_abate', 'Abate', 'monaci, religiosi, personaggi con potere speciale (l\'abate di Carcassonne)'],
    ['meeple_re', 'Re', 'il leader, il pezzo grande, il segnalino del primo giocatore (The King is Dead)'],
    ['meeple_grande', 'Meeple grande', 'il meeple che vale doppio (Carcassonne), il capo della fazione'], ['meeple_costruttore', 'Costruttore', 'alto e snello: il costruttore di Carcassonne, chi fa un turno in più'], ['meeple_sindaco', 'Sindaco', 'tozzo e largo: il sindaco di Carcassonne, chi vale secondo quanto è grande la città'], ['meeple_messaggero', 'Messaggera', 'con la gonna: la messaggera di Carcassonne, personaggi femminili'], ['meeple_brigante', 'Brigante', 'cappello a tesa larga: il brigante di Carcassonne, ladri e fuorilegge'], ['meeple_domatore', 'Domatore', 'cilindro: il domatore del circo di Carcassonne, presentatori, nobili'], ['meeple_mago', 'Mago', 'cappello a punta: maghi, stregoni, incantatori'], ['meeple_principessa', 'Principessa', 'abito lungo e corona: principesse, regine, nobili'], ['meeple_cavaliere', 'Cavaliere', 'elmo con cresta: cavalieri, soldati, guardie'], ['meeple_elfo', 'Elfo', 'snello con le orecchie a punta: elfi, cacciatori, esploratori'], ['meeple_nano', 'Nano', 'basso e largo con le corna: nani, minatori, guerrieri'], ['meeple_goblin', 'Goblin', 'piccolo con orecchie grandi: goblin, servitori, nemici deboli'], ['meeple_barbaro', 'Barbaro', 'spalle larghe ed elmo a corna: barbari, vichinghi, guerrieri'], ['meeple_ladro', 'Ladro', 'cappuccio a punta: ladri, assassini, spie'], ['meeple_chierico', 'Chierico', 'mitra: chierici, sacerdoti, guaritori'], ['meeple_signore_oscuro', 'Signore oscuro', 'mantello e corona a punte: il cattivo finale, re malvagi'], ['meeple_demone', 'Demone', 'ali e corna: demoni, mostri, nemici speciali'], ['meeple_titano', 'Titano', 'enorme con la testa piccola: giganti, titani, boss'], ['meeple_drago', 'Drago', 'ali aperte: draghi, il mostro da battere'],
  ],
  'Animali (animeeple)': [
    ['animale_pecora', 'Pecora', 'allevamento, risorse vive (Agricola)'], ['animale_mucca', 'Mucca', 'allevamento'], ['animale_maiale', 'Maiale', 'allevamento'],
    ['animale_gallo', 'Gallo', 'fattoria'], ['animale_anatra', 'Anatra', 'fattoria, stagni'], ['animale_coniglio', 'Coniglio', 'bosco, creature (Everdell)'],
    ['animale_volpe', 'Volpe', 'creature del bosco, fazioni (Root)'], ['animale_scoiattolo', 'Scoiattolo', 'creature del bosco (Everdell)'], ['animale_riccio', 'Riccio', 'creature del bosco'],
    ['animale_gufo', 'Gufo', 'saggi, notte, uccelli (Wingspan)'], ['animale_orso', 'Orso', 'natura selvaggia (Cascadia)'], ['animale_cervo', 'Cervo', 'natura, caccia'],
    ['animale_cane', 'Cane', 'compagni, guardiani'], ['animale_gatto', 'Gatto', 'compagni, giochi leggeri'], ['animale_rana', 'Rana', 'stagni, corse'],
    ['animale_elefante', 'Elefante', 'savana, pezzi grandi'], ['animale_balena', 'Balena', 'mare'], ['animale_delfino', 'Delfino', 'mare'],
    ['animale_polpo', 'Polpo', 'mare, mostri'], ['animale_granchio', 'Granchio', 'spiaggia, mare'],
    ['animale_leone', 'Leone', 'savana, regalità, fazioni'], ['animale_tartaruga', 'Tartaruga', 'lentezza, corse, mare'],
    ['legno_topo', 'Topo', 'roditori (il cibo-roditore di Wingspan), animali piccoli'], ['animale_ape', 'Ape', 'api, miele, impollinazione'], ['animale_medusa', 'Medusa', 'mare, creature'], ['animale_cavalluccio', 'Cavalluccio marino', 'mare'], ['animale_paperella', 'Paperella', 'la paperella di gomma (pedina di Monopoly), bagno, giochi leggeri'], ['animale_tirannosauro', 'Tirannosauro', 'dinosauri (pedina di Monopoly)'], ['animale_pinguino', 'Pinguino', 'ghiaccio, polo (pedina di Monopoly)'], ['animale_cane_seduto', 'Cane seduto', 'il cagnolino di Monopoly, compagni'], ['animale_verme', 'Verme', 'il cibo-invertebrato di Wingspan, esche, terra'],
  ],
  'Pedine e segnalini': [
    ['pedone', 'Pedone', 'percorsi, corse, roll & move (il gioco dell\'oca, Monopoly)'], ['cilindro', 'Cilindro', 'segnapunti, marcatori di controllo'],
    ['disco', 'Disco', 'segnalini, marcatori sui tracciati'], ['cubo', 'Cubetto', 'unità, risorse, influenza (El Grande, i "cubetti" degli euro)'],
    ['sfera', 'Sfera', 'biglie, energia'], ['stella', 'Stella', 'punti, bonus, fama'], ['legno_piolo', 'Piolo', 'segnalini da infilare, tracciati'],
    ['legno_cono', 'Cono', 'segnalini, torri piccole'], ['legno_piramide', 'Piramide', 'segnalini, monumenti'], ['legno_ottagono', 'Ottagono', 'gettoni speciali'],
    ['legno_cuboide', 'Mattoncino', 'segnalini lunghi, barre'],
    ['legno_carrarmatino', 'Carrarmatino', 'le armate di Risiko, unità militari'], ['legno_bandierina', 'Bandierina', 'le bandierine di Risiko (10 armate), conquiste, obiettivi'], ['legno_tappo', 'Tappo impilabile', 'segnalini da impilare (dama, giochi di pile e di altezze)'], ['legno_cappello_cilindro', 'Cilindro (cappello)', 'pedina classica di Monopoly'], ['legno_ditale', 'Ditale', 'pedina classica di Monopoly'], ['legno_ferro_da_stiro', 'Ferro da stiro', 'pedina classica di Monopoly'], ['legno_scarpone', 'Scarpone', 'pedina classica di Monopoly; gli stivali di Elfenland'], ['legno_sacco_monete', 'Sacco di monete', 'pedina di Monopoly, tesori, bottino'],
  ],
  'Risorse': [
    ['tronco', 'Tronco', 'legno'], ['rametto', 'Rametto', 'legna minuta (Everdell)'], ['mattone', 'Mattone', 'argilla, costruzioni (Catan)'],
    ['ciottolo', 'Ciottolo', 'pietra'], ['gemma', 'Gemma', 'pietre preziose (Splendor)'], ['lingotto', 'Lingotto', 'oro, metalli'],
    ['goccia', 'Goccia', 'acqua, resina, pozioni'], ['legno_grano', 'Covone', 'grano, cibo'], ['legno_pane', 'Pane', 'cibo'],
    ['legno_mela', 'Mela', 'frutta, cibo'], ['legno_uva', 'Uva', 'vino, frutta (Viticulture)'], ['legno_zucca', 'Zucca', 'raccolto'],
    ['legno_pesce', 'Pesce', 'pesca, cibo'], ['legno_fungo', 'Fungo', 'bosco, ingredienti'], ['legno_foglia', 'Foglia', 'natura'],
    ['legno_anfora', 'Anfora', 'olio, commercio antico'], ['legno_barile', 'Barile', 'merci, birra'], ['legno_bottiglia', 'Bottiglia', 'pozioni, vino'],
    ['legno_osso', 'Osso', 'preistoria, trofei'],
    ['legno_uovo', 'Uovo', 'le uova di Wingspan, nidi, nascite'], ['legno_bacca', 'Bacca', 'il cibo-frutto di Wingspan, raccolta'], ['legno_ghianda', 'Ghianda', 'semi, scorte del bosco (Everdell)'], ['legno_fiore', 'Fiore', 'il nettare di Wingspan, fiori e giardini'],
  ],
  'Edifici e costruzioni': [
    ['legno_casa', 'Casa', 'insediamenti (Catan), abitazioni'], ['legno_citta', 'Città', 'città grandi (Catan)'], ['legno_castello', 'Castello', 'castelli, roccaforti'],
    ['legno_cattedrale', 'Cattedrale', 'edifici speciali'], ['legno_torre', 'Torre', 'torri, difese'], ['legno_tenda', 'Tenda', 'accampamenti, nomadi'],
    ['legno_ponte', 'Ponte', 'collegamenti, strade'], ['legno_colonna', 'Colonna', 'templi, antichità'], ['legno_obelisco', 'Obelisco', 'monumenti'],
    ['legno_lapide', 'Lapide', 'temi gotici, cimiteri'], ['muro', 'Muro', 'mura, confini'], ['strada', 'Strada', 'strade sui lati (Catan)'],
    ['legno_fienile', 'Fienile', 'il fienile di Carcassonne, fattorie'], ['legno_mulino', 'Mulino', 'campagna, grano, trasformazioni'], ['legno_chiesa', 'Chiesa', 'villaggi, monasteri'], ['legno_tempio', 'Tempio', 'templi greci (Pantheon), monumenti'], ['legno_faro', 'Faro', 'coste, porti, rotte di mare'],
  ],
  'Veicoli': [
    ['vagone', 'Vagone', 'treni sulle tratte (Ticket to Ride)'], ['legno_locomotiva', 'Locomotiva', 'giochi di treni'], ['legno_nave', 'Nave', 'commercio marittimo, esplorazione'],
    ['legno_barca', 'Barca a vela', 'mari, fiumi'], ['legno_auto', 'Automobile', 'corse, città moderne'], ['legno_camion', 'Camion', 'consegne, logistica'],
    ['legno_razzo', 'Razzo', 'spazio, fantascienza'],
    ['legno_carro', 'Carro', 'il carro di Carcassonne, trasporti, commercio'], ['legno_carriola', 'Carriola', 'pedina classica di Monopoly, lavori'], ['legno_corazzata', 'Corazzata', 'pedina classica di Monopoly, battaglie navali'], ['legno_cannone', 'Cannone', 'pedina vintage di Monopoly, l\'artiglieria di Risiko classico'],
  ],
  'Simboli e oggetti': [
    ['legno_corona', 'Corona', 'regalità, primo giocatore'], ['legno_scudo', 'Scudo', 'difesa'], ['legno_spada', 'Spada', 'attacco, combattimento'],
    ['legno_cuore', 'Cuore', 'vita, salute'], ['legno_teschio', 'Teschio', 'pericolo, ferite, pirati'], ['legno_fiamma', 'Fiamma', 'fuoco, energia'],
    ['legno_fulmine', 'Fulmine', 'energia, azioni rapide'], ['legno_chiave', 'Chiave', 'sblocchi, segreti'], ['legno_forziere', 'Forziere', 'tesori'],
    ['legno_libro', 'Libro', 'conoscenza, magia'], ['legno_ingranaggio', 'Ingranaggio', 'industria, tecnologia'], ['legno_freccia', 'Freccia', 'direzione, turno'],
    ['legno_croce', 'Croce', 'cura, ospedali'], ['legno_stella', 'Stella piatta', 'punti, bonus'], ['legno_goccia_piatta', 'Goccia piatta', 'acqua, gettoni'],
    ['legno_abete', 'Abete', 'foreste'], ['legno_albero', 'Albero', 'alberi, parchi'],
  ],
  'Scacchi': [
    ['scacchi_pedone', 'Pedone degli scacchi', 'astratti, unità semplici'], ['scacchi_cavallo', 'Cavallo', 'cavalieri, movimento a L'],
    ['scacchi_alfiere', 'Alfiere', 'astratti'], ['scacchi_torre', 'Torre degli scacchi', 'astratti, roccaforti'],
    ['scacchi_regina', 'Regina', 'pezzi forti'], ['scacchi_re', 'Re degli scacchi', 'il pezzo da proteggere'],
  ],
};
// modelli da rifare nella sandbox (miniatura rovinata): non si mostrano
const ESCLUSI = [];   // leone e tartaruga rifatti il 2026-11-27

const CARTE = [
  ['classica', 'Classica', 'fascia colorata col nome in alto, illustrazione, testo; costo e punti negli angoli', 'giochi da tavolo euro, carte semplici'],
  ['dominion', 'Pergamena (come Dominion)', 'nome in alto al centro, grande illustrazione, testo centrato, riga del tipo in basso, costo in moneta in basso a sinistra', 'Dominion, deck building, giochi medievali'],
  ['magic', 'Cornice (come Magic)', 'cornice del colore della carta, nome con costo in alto a destra, illustrazione, riga del tipo, riquadro del testo, forza/costituzione in basso a destra', 'giochi di carte collezionabili, duelli'],
  ['hearthstone', 'Pietra (come Hearthstone)', 'gemma del costo in alto a sinistra, illustrazione ovale, nastro col nome, attacco (spada) in basso a sinistra e difesa (scudo) in basso a destra', 'duelli digitali, combattimenti di creature'],
  ['schizzo', 'Disegnata a mano', 'foglio chiaro, bordi tremolanti a pennarello, titolo spesso: effetto prototipo fatto a mano', 'party game, giochi leggeri, prototipi'],
  ['minimale', 'Minimale', 'colore pieno, titolo grande, icona centrale, numeri agli angoli', 'giochi moderni e veloci (Love Letter, Sushi Go)'],
  ['progetto', 'Progetto da tableau', 'costo in un riquadro in alto a sinistra, icone-etichetta in alto a destra, fascia del titolo, requisito, illustrazione, riquadro dell’effetto, punti in basso a destra', 'euro con tableau e combo (Ark Nova, Terraforming Mars, Everdell, Lost Ruins of Arnak)'],
  ['scheda', 'Scheda con colonna', 'colonna a sinistra con costo e attributi, nome e illustrazione a destra, fascia del potere colorata in basso', 'carte-creatura con molte caratteristiche (Wingspan, Earth)'],
  ['avventura', 'Azione d’avventura', 'globo del costo in alto a sinistra, nastro col nome, finestra dell’illustrazione a forma di tipo (attacco a punta, potere ovale), etichetta del tipo, effetto', 'deck building di combattimento (Slay the Spire, Radlands)'],
  ['fazioni', 'Fazioni e abilità', 'segno della fazione e costo in alto, icone sul lato, illustrazione, nome, abilità impilate in riquadri con la loro icona (normale, alleato, scarto)', 'deck building con fazioni e agenti (Star Realms, Star Wars Deckbuilding, Dune Imperium, Root)'],
  ['numerata', 'Numerata', 'numero grande al centro e negli angoli, colore del seme; con due numeri la metà bassa è capovolta (carte a doppio verso)', 'prese, scalate e corse (The Crew, Scout, Heat, Sea Salt & Paper)'],
  ['duello', 'Duello a fasce', 'fascia colorata in alto con le icone dell’effetto, costo in piccolo a sinistra, grande illustrazione, nome in basso, simbolo di catena', 'duelli a due (7 Wonders Duel, Il Signore degli Anelli: Duel for Middle-earth)'],
  ['due_meta', 'Carta a due azioni', 'metà alta e metà bassa con un’azione ciascuna, fascia centrale con l’iniziativa grande, segno di perdita sulla metà che si scarta per sempre', 'giochi di carte-azione a due scelte (Gloomhaven, War of the Ring)'],
  ['potenziato', 'Effetto base e potenziato', 'illustrazione e nome in alto, riquadro dell’effetto base, sotto il riquadro dell’effetto potenziato col colore che lo attiva, valore “di lato” in basso', 'deck building con potenziamenti (Mage Knight)'],
  ['centrale', 'Carta quadrata a numero', 'quadrata; numero grande in alto a sinistra, illustrazione al centro, in basso cosa consuma e quante città alimenta (le centrali di Power Grid)', 'mercati di carte a numero (Power Grid)'],
  ['bordi', 'Icone ai bordi', 'icone in quattro posizioni fisse (alto-sinistra, basso-sinistra, basso-centro, basso-destra) che il ventaglio scopre, età in alto (Innovation)', 'pile a ventaglio e conteggio di icone (Innovation)'],
  ['biglietto', 'Biglietto di destinazione', 'due città, la linea che le unisce, i punti', 'obiettivi di percorso (Ticket to Ride)'],
];
const TAVOLI = [
  ['griglia', 'Griglia o scacchiera', 'caselle quadrate; tessere da piazzare (Carcassonne), scacchi, fogli dei roll & write', 'griglia'],
  ['esagoni', 'Esagoni', 'tabellone a esagoni con terreni colorati: esplorazione, guerra, astratti (Cascadia, Hive)', 'esagoni'],
  ['esagoni_catan', 'Esagoni con incroci e lati', 'case e città sugli incroci, strade sui lati (Catan)', 'esagoni + incroci/lati'],
  ['percorso', 'Percorso', 'caselle numerate in fila o a serpentina con caselle speciali: corse e roll & move (gioco dell\'oca, Magical Athlete, Monopoly)', 'tracciato'],
  ['rete_citta', 'Rete di città', 'città collegate da tratte da conquistare con i vagoni (Ticket to Ride)', 'mappa'],
  ['territori', 'Territori collegati', 'regioni o radure collegate da confini o sentieri, con le unità dentro: mappa del mondo (Risiko), radure nel bosco (Root). Con un\'immagine di sfondo diventa la mappa disegnata', 'mappa con sfondo'],
  ['luoghi', 'Luoghi d\'azione', 'tessere-luogo con costo, premio e posti liberi: piazzamento lavoratori (Everdell, Raiders of the North Sea, Agricola)', 'luoghi'],
  ['mondo', 'Mappa del mondo', 'oceano, continenti e meridiani; città colorate per regione collegate da rotte, con segnalini sopra (Pandemic)', 'mappa stile mondo'],
  ['antica', 'Mappa antica', 'pergamena con macchie, cornice e rosa dei venti; città collegate da strade di terra e rotte di mare tratteggiate (Concordia)', 'mappa stile antica'],
  ['bosco', 'Radure nel bosco', 'radure nel bosco collegate da sentieri e fiumi, con i posti per costruire e il seme della radura (Root)', 'mappa stile bosco'],
  ['percorsi', 'Mappa a piani generata', 'una mappa diversa a ogni partita: percorsi che salgono verso il boss senza incrociarsi, stanze di battaglia, elite, riposo, negozio, tesoro, evento (Slay the Spire)', 'mappa stile percorsi + genera_mappa_a_piani'],
  ['corsa', 'Gioco di corsa', 'una strada che serpeggia con le caselle in fila, caselle speciali e traguardo a scacchi (Magical Athlete, il gioco dell’oca)', 'tracciato forma curva'],
  ['circuito', 'Circuito di corse', 'pista chiusa con corsie, traguardo e cartelli del limite nelle curve; le auto si affiancano (Heat)', 'tracciato forma circuito'],
  ['anello', 'Giro del tabellone', 'caselle lungo il bordo di un tabellone quadrato, angoli speciali, proprietà con la fascia colorata, titolo al centro (Monopoly)', 'tracciato forma anello'],
  ['dungeon', 'Dungeon', 'pavimento di pietra a caselle, stanze colorate, muri e porte; eroi, mostri e tesori (HeroQuest)', 'griglia stile dungeon + muri e porte'],
  ['citta_zombi', 'Città a isolati', 'strade e palazzi a caselle con muri e porte, sopravvissuti e orde (Zombicide)', 'griglia stile citta + muri e porte'],
  ['pianeta', 'Pianeta a esagoni', 'esagoni sul disco di un pianeta, oceani e aree verdi, con il termometro accanto (Terraforming Mars)', 'esagoni stile pianeta + tracciato'],
  ['villaggio', 'Villaggio e razzie', 'in alto i luoghi del villaggio dove mandare i lavoratori, in basso la mappa delle razzie con le navi (Raiders of the North Sea)', 'luoghi + mappa antica'],
  ['stagioni', 'Luoghi per stagione', 'i luoghi d’azione divisi in colonne per stagione e l’ordine di sveglia sotto (Viticulture)', 'luoghi + tracciato'],
  ['isola', 'Isola a regioni generata', 'un’isola diversa a ogni partita, divisa in regioni di terreni diversi bilanciati (8 per tavola, ogni terreno lo stesso numero di volte, regioni costiere sul bordo), con i pezzi di partenza (Spirit Island)', 'regioni + genera_isola'],
  ['regioni_storiche', 'Regioni con confini', 'regioni disegnate dai loro capoluoghi con i pezzi dentro e strade o eserciti sui confini (Pax Pamir)', 'regioni forma rettangolo + confini'],
  ['galassia', 'Galassia', 'cielo stellato, sistemi come pianeti (con anelli), regioni della galassia come aloni colorati, rotte iperspaziali (Star Wars Rebellion)', 'mappa stile galassia'],
  ['spazio', 'Spazio a esagoni', 'esagoni scuri nello spazio con pianeti di colori diversi e le astronavi (Gaia Project)', 'esagoni stile spazio + forma pianeta'],
  ['nebbia', 'Esplorazione nella nebbia', 'esagoni coperti dalla nebbia che si scoprono esplorando (Revive)', 'esagoni + scoperte'],
  ['piramide', 'Piramide di luoghi', 'luoghi o comitati in livelli che salgono fino al vertice, con i seggi (Quo Vadis, Zoo Vadis, i piani di The White Castle)', 'mappa stile piramide + genera_piramide'],
  ['labirinto', 'Labirinto scorrevole', 'tessere-corridoio con le siepi, alcune fisse, una in mano da far entrare spingendo una fila (Labirinto magico)', 'griglia di tessere con vie + genera_labirinto, scorri_labirinto'],
  ['sentiero', 'Pista con biforcazioni', 'una pista con tappe, posti per costruire, rischi e bivi che si ricongiungono fino alla città (Great Western Trail)', 'mappa stile sentiero + genera_pista'],
  ['valli', 'Valli e fiumi', 'montagne, colline e pianura a fasce; fiumi che scendono, dighe e bacini (Barrage)', 'mappa stile valli'],
  ['ingranaggi', 'Ingranaggi che girano', 'ruote dentate con le azioni sui posti, che avanzano a ogni giro portando i lavoratori (Tzolk’in)', 'ingranaggi'],
  ['spirale', 'Spirale', 'caselle a spirale dentro un calderone, con valori e caselle speciali (il calderone di Quacks)', 'tracciato forma spirale'],
  ['viaggio', 'Viaggio a tappe', 'una strada di tappe di tipi diversi (locande, botteghe, terme, panorami) da percorrere scegliendo dove fermarsi (Tokaido, Parks)', 'tracciato forma curva + info'],
  ['fiumi', 'Città lungo i fiumi', 'mappa antica di città collegate da strade e da un fiume navigabile (Orléans)', 'mappa stile antica + tratte fiume'],
  ['lotti', 'Città a lotti', 'isolati di lotti colorati tra le strade, con edifici e rovine (Lisboa)', 'griglia stile citta + colori'],
  ['recinti', 'Staccionate e recinti', 'griglia con pezzi sui lati tra le caselle: le staccionate chiudono i pascoli (regole.gd: lati_cella, recinti)', 'griglia + lati'],
  ['confini_esagoni', 'Esagoni con fiumi, muri e porte', 'lati degli esagoni con un tipo: fiume, muro, porta chiusa o aperta, tunnel (Scythe, Gloomhaven)', 'esagoni + lati con tipo'],
  ['mano_indizi', 'Mano rivolta agli altri', 'le proprie carte coperte con gli indizi ricevuti (colore, numero, “non è…”), le carte degli altri scoperte', 'mano con carte coperte + indizi'],
  ['poliomini', 'Tessere a forme', 'tessere a forma (poliomini) da ruotare e specchiare, griglia con valori stampati; scelta la tessera, la sua ombra compare dove andrebbe (Patchwork, A Feast for Odin, Cartographers)', 'pezzo poliomino + griglia con valori'],
  ['mappa_crescente', 'Mappa che cresce', 'tessere posate e posti liberi attorno; la vista si allarga da sola (Carcassonne, Mage Knight, Dorfromantik)', 'griglia o esagoni crescente'],
  ['dadi', 'Dadi', 'd2, d3, d4, d6 (puntini o numeri), d8, d10, d100 percentuale, d12, d20, d30 di qualunque colore; dadi a simboli personalizzati (Fudge + −, spade, scudi, stelle); dado tenuto da parte (non rotola)', 'dadi: facce, valore, colore, simboli, tenuto'],
  ['mercati', 'Mercati a prezzi e a due righe', 'risorse in caselle dal prezzo crescente, si compra la più economica (Power Grid, Brass); fila di carte attuali e future; monete lasciate sulle offerte saltate (Small World)', 'mercato + fila con attuali e monete'],
  ['espositori', 'Espositori in cerchio', 'dischi in cerchio con i pezzi e un’area centrale dove finisce il resto (Azul)', 'espositori'],
  ['rete_costi', 'Reti con costi e posti', 'tratte con il costo stampato e città con posti a prezzo (Power Grid); collegamenti canale e ferrovia e città con spazi industria tipizzati (Brass)', 'mappa: costo, tipo canale/ferrovia, posti_citta, spazi'],
  ['griglie_vincoli', 'Griglie con vincoli', 'righe a scala e muro con un colore per casella (Azul), righe di lunghezza diversa (Welcome To), esagoni con colore e numero (The Castles of Burgundy), livelli impilati (Santorini), diagonale di rendita e bonus da circondare (A Feast for Odin)', 'griglia: lunghezze, allinea, valori, diagonale, bonus; esagoni: valori; livelli'],
  ['luoghi_sezioni', 'Luoghi a più lavoratori e plancia a sezioni', 'luoghi che chiedono da 1 a 4 lavoratori (A Feast for Odin); plancia a sezioni con un’azione sopra e una sotto (Scythe)', 'luoghi: richiede; plancia: sezioni'],
  ['carte_mappe', 'Luoghi-carta, soglie, ventagli', 'luoghi come carte da scoprire collegati da simboli, atto e piano che avanzano a soglia (Arkham Horror LCG); carte quadrate a numero (Power Grid); pile a ventaglio con le icone visibili contate (Innovation)', 'mappa stile carte; fila: soglie; ventaglio'],
  ['giochi_unici', 'Tavoli per giochi particolari', 'paesi con stabilità e due influenze e tiro alla fune dei punti (Twilight Struggle), quadrante con bersaglio e lancetta (Wavelength), tabella degli elementi (Gloomhaven), sistemi di pianeti con warp e cono (Cosmic Encounter)', 'mappa stile paesi; tracciato fune; quadrante; elementi; sistemi'],
  ['plancia', 'Plancia personale', 'la board di ogni giocatore: risorse, lavoratori a casa, carte giocate (il villaggio di Everdell)', 'plancia'],
  ['plancia_tracciati', 'Plancia con file di pezzi', 'file di pezzi sulla plancia: quando ne togli uno si scopre la rendita o i punti sotto (le board di fazione di Root, Terra Mystica); la plancia può avere il colore della fazione', 'plancia + tracciati'],
  ['plancia_azioni', 'Plancia con fila di azioni', 'la fila delle carte azione con la forza 1-5 sotto, più una griglia di spazi da riempire (Ark Nova)', 'plancia + azioni + griglia'],
  ['plancia_griglia', 'Plancia con spazi', 'una griglia di spazi (la cantina di Viticulture, lo zoo di Ark Nova) accanto alle carte giocate', 'plancia + griglia'],
];
// stili (pelli) delle plance dei giocatori: "stile" della plancia o della zona
const PLANCE = [
  ['scura', 'Scura (di base)', 'pannello scuro con la striscia del colore del giocatore', 'qualsiasi gioco'],
  ['fazione', 'Board di fazione', 'cartoncino del colore della fazione con la testata e il nome; file di pezzi che scoprono i valori', 'giochi asimmetrici a fazioni (Root)'],
  ['pergamena', 'Pergamena', 'carta antica con macchie e bordo bruno; edifici in file che liberano rendite', 'euro classici (Terra Mystica, Concordia)'],
  ['vigna', 'Tenuta', 'crema con testata color vino e bordo verde; spazi della cantina e carte dei campi', 'giochi agricoli e di produzione (Viticulture)'],
  ['colonia', 'Colonia spaziale', 'pannelli di metallo scuri con rivetti e luci azzurre', 'fantascienza (Moon Colony Bloodbath, Terraforming Mars)'],
  ['zoo', 'Parco', 'verde chiaro con testata verde scuro; fila di azioni e griglia di recinti', 'gestione e costruzione (Ark Nova)'],
];
const DADI = [['2', 'd2 (moneta a numeri)'], ['3', 'd3 (cubo con 1-3 due volte)'], ['4', 'd4 (piramide)'], ['6', 'd6 (puntini o numeri, anche con simboli: Fudge + − vuoto, scacchi, ancora e corona)'], ['8', 'd8'], ['10', 'd10'], ['100', 'd100 percentuale (00-90, si tira con un d10)'], ['12', 'd12'], ['20', 'd20'], ['30', 'd30 e altri dadi grandi (tondi)']];

const voce = (cat) => ([id, nome, uso]) => ({ id, nome, uso, categoria: cat, immagine: `componente:pezzi/${id}`, digitale: { modello: id } });
const catalogo = {
  pezzi: Object.entries(PEZZI).map(([cat, v]) => ({ categoria: cat, voci: v.filter(([id]) => !ESCLUSI.includes(id) && fs.existsSync(path.join(DIR, 'pezzi', `${id}.png`))).map(voce(cat)) })),
  carte: CARTE.map(([id, nome, come, per]) => ({ id, nome, come, per, immagine: `componente:carte/${id}` })),
  tavoli: TAVOLI.map(([id, nome, come, zona]) => ({ id, nome, come, zona, immagine: `componente:tavoli/${id}` })),
  plance: PLANCE.map(([id, nome, come, per]) => ({ id, nome, come, per, immagine: id === 'scura' ? 'componente:tavoli/plancia' : `componente:plance/${id}` })),
  dadi: DADI.map(([facce, nome]) => ({ facce: Number(facce), nome })),
};
fs.writeFileSync(path.join(DIR, 'catalogo.json'), JSON.stringify(catalogo, null, 1) + '\n');

const img = (alt, ref) => `![${alt}](${ref})`;
let md = `# Catalogo dei componenti della versione digital

Generato da \`genera.mjs\`: non modificarlo a mano, aggiungi le voci lì e rilancia \`node digital/componenti/genera.mjs\`.

Ogni voce ha un'immagine che il co-designer può mostrare nelle domande con la sintassi \`![nome](componente:<cartella>/<id>)\`: nella chat della dashboard diventa la figura del pezzo, anche dentro le opzioni \`- [ ]\`. Esempio:

\`\`\`
❓ **D7 · I lavoratori**: che pezzo usano i giocatori per i lavoratori?
- [ ] ${img('Meeple classico', 'componente:pezzi/meeple_classico')} Meeple classico
- [ ] ${img('Lavoratore', 'componente:pezzi/meeple_lavoratore')} Lavoratore
- [ ] ${img('Scoiattolo', 'componente:pezzi/animale_scoiattolo')} Animali diversi per fazione
\`\`\`

Nel gioco un pezzo 3D si scrive \`{"modello": "<id>", "giocatore": g}\` (prende il colore del giocatore) o \`{"modello": "<id>", "colore": "#hex"}\`. Le forme 2D semplici restano disponibili con \`"forma"\` (pedina, cubo, disco, stella, meeple, casa, citta, strada, treno, nave…).

## Pezzi 3D in legno
`;
for (const c of catalogo.pezzi) {
  md += `\n### ${c.categoria}\n\n| id | Pezzo | Dove si usa |\n|---|---|---|\n`;
  for (const v of c.voci) md += `| \`${v.id}\` | ${v.nome} | ${v.uso} |\n`;
}
md += `${ESCLUSI.length ? `\nDa rifare nella sandbox (miniatura rovinata, per ora non si mostrano): ${ESCLUSI.map((x) => `\`${x}\``).join(', ')}.\n` : ''}\n## Stili delle carte\n\nIn \`aspetto.json\`: \`"carte": {"stile": "<id>", "dorso": {"colore": "#hex", "immagine": "immagini/dorso.png"}}\`; una carta può avere il suo \`"stile"\`. Campi: \`titolo\`, \`testo\`, \`tipo\`, \`colore\`, \`immagine\`, \`costo\` (numero o risorse), \`punti\`, \`attacco\`, \`difesa\`.\n\n| id | Stile | Com'è | Adatto a | Immagine |\n|---|---|---|---|---|\n`;
for (const c of catalogo.carte) md += `| \`${c.id}\` | ${c.nome} | ${c.come} | ${c.per} | \`${c.immagine}\` |\n`;
md += `\n## Tavoli e mappe\n\n| id | Tipo | Com'è | Zona del motore | Immagine |\n|---|---|---|---|---|\n`;
for (const t of catalogo.tavoli) md += `| \`${t.id}\` | ${t.nome} | ${t.come} | \`${t.zona}\` | \`${t.immagine}\` |\n`;
md += `\n## Stili delle plance\n\nIn \`aspetto.json\` sulla zona plancia o nei dati della plancia: \`"stile": "<id>"\`, con \`"colore"\` per la fazione e \`"titolo"\` al posto del nome. Sopra si mettono risorse, pezzi, \`tracciati\`, \`azioni\`, \`griglia\`, \`carte\`.\n\n| id | Stile | Com'è | Adatto a | Immagine |\n|---|---|---|---|---|\n`;
for (const c of catalogo.plance) md += `| \`${c.id}\` | ${c.nome} | ${c.come} | ${c.per} | \`${c.immagine}\` |\n`;
md += `\n## Dadi\n\n${catalogo.dadi.map((d) => `- ${d.nome}`).join('\n')}\n\nDi qualsiasi colore; con \`simboli\` un dado personalizzato (spade, cuori, risorse). Il designer può correggere un risultato col tasto destro.\n`;
fs.writeFileSync(path.join(DIR, 'catalogo.md'), md);
console.log(`catalogo: ${catalogo.pezzi.reduce((a, c) => a + c.voci.length, 0)} pezzi, ${catalogo.carte.length} stili di carte, ${catalogo.tavoli.length} tavoli`);
