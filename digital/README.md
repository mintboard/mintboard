# Digital version: il gioco da tavolo diventa un videogioco

La **Digital version** (questa cartella) è dove si prova e si pubblica il gioco (il tavolo sandbox 3D è stato tolto, M51.8): lo stesso gioco con le regole che il computer conosce e fa rispettare, giocabile contro l'AI, in locale passandosi il dispositivo e online, e pubblicabile sul web. Il link alla versione web è quello da mandare agli editori.

È il lavoro che fanno studi come Dire Wolf (Root, Everdell, Dune: Imperium, Cascadia, Clank!): regole automatiche, AI a più livelli, partite asincrone online, "come si gioca", tavolo animato. Qui il gioco nasce dalla chat della dashboard (scheda **Digital** del gioco), come un costruttore di app con l'AI.

## Come è fatto

| Cartella | Cosa contiene |
|---|---|
| `nucleo/regole.gd` | il contratto delle regole che ogni gioco rispetta |
| `nucleo/partita.gd` | la partita: stato, caso con seme, storia delle mosse, annulla |
| `nucleo/ia.gd` | giocatori AI per qualsiasi gioco: facile, normale, difficile (Monte Carlo su stati determinizzati) |
| `nucleo/rete.gd` | online a turni: stanze con codice, si scambiano solo le mosse |
| `interfaccia/` | menu, tavolo 2D disegnato da `aspetto.json`, carte, fine partita |
| `giochi/<gioco>/` | `regole.gd` + `aspetto.json` di ogni gioco (copiati dalla dashboard da `giochi/<gioco>/digital/`) |
| `giochi/briscola/` | gioco d'esempio completo, da leggere prima di scriverne uno |
| `nucleo/dadi3d.gd` | i solidi dei dadi (d4-d30): facce, valori, faccia in alto; per le regole tramite `tira_dadi`, `solido_del_dado`, `faccia_in_alto` (prova: `test/dadi.gd`) |
| `test/simula.gd` | verifica senza finestra: molte partite simulate, controlla che il gioco parta, abbia mosse e finisca |
| `test/poker.gd` | le combinazioni del poker (`giochi/poker`), senza finestra |
| `test/prepara.gd` | "Prepara il tavolo" con 6 posti (umano, AI, personas): screenshot e partita che parte con 6 giocatori; con finestra, `-- <file.png>` |
| `strumenti/` | generatori, esclusi dagli export: scrivono nel repo solo con `-- --scrivi` (`catalogo.gd`, `cornici.gd`) o in una cartella data (`vetrina5.gd`) |
| `strumenti/vetrina2.gd` | esagoni con case e strade, mappa con tratte e treni, sacchetto, clessidra, moneta, segnalini; con finestra, `-- <file.png>` |
| `strumenti/vetrina3.gd` | carte due_meta e potenziato, staccionate, esagoni con fiume, muro e porte, intenzioni, glossario; con finestra, `-- <file.png>` |
| `strumenti/vetrina4.gd` | mano con indizi, tessere a forme, mappa che cresce, mercato a prezzi crescenti, fila con monete, espositori in cerchio; con finestra, `-- <file.png>` |

Avvio: `godot --path digital -- --gioco <slug> [--modo ai|locale|demo] [--livello facile|normale|difficile]`. Verifica: `godot --headless --path digital -s res://test/simula.gd -- --gioco <slug>`.

## Prima di costruire: intervista, brief, componenti

La versione digital di un gioco nasce da un'intervista al designer, non dal codice: [`intervista.md`](intervista.md) (i giri di domande con le figure), [`brief-modello.md`](brief-modello.md) (il documento che ne esce, in `giochi/<g>/digital/brief.md`), [`asset-e-stile.md`](asset-e-stile.md) (stili di disegno, formati e prompt per gli asset), [`componenti/catalogo.md`](componenti/catalogo.md) (pezzi 3D, stili di carte, tavoli, con le figure da mostrare in chat).

## Da dove partire: modelli e guide di genere

Prima di scrivere un gioco nuovo apri `modelli.json`: c'è un gioco digitale funzionante per ogni genere (prese, deck building, aste, piazzamento lavoratori, bag building, roll & move, roll & write, astratti, controllo del territorio, push your luck, draft, gestione risorse, collezione), con la sua guida in `generi/<genere>.md`. Copia il modello del genere più vicino, leggi **solo** quella guida, poi trasformalo. Dalla dashboard: Digital version → «Usa come base».

## Il contratto delle regole (`regole.gd`)

```gdscript
extends "res://nucleo/regole.gd"

func info() -> Dictionary            # {nome, giocatori: {min, max}, descrizione, regole_brevi}
func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary   # lo stato iniziale
func di_turno(stato: Dictionary) -> int                                   # chi muove (di base stato.turno)
func mosse(stato: Dictionary, g: int) -> Array                           # mosse legali di g, [] se non tocca a lui
func applica(stato: Dictionary, mossa: Dictionary, rng: RandomNumberGenerator) -> void   # modifica lo stato
func finita(stato: Dictionary) -> bool
func punteggi(stato: Dictionary) -> Array                                 # punti di ogni giocatore
func vista(stato: Dictionary, g: int) -> Dictionary                       # cosa vede g (copre le carte altrui)
func determinizza(stato: Dictionary, g: int, rng) -> Dictionary           # per l'AI: rimescola ciò che g non vede
func valuta(stato: Dictionary, g: int) -> float                           # per l'AI: quanto è buona la posizione
func vincitore(stato: Dictionary) -> int                                  # -1 = pareggio
func tutorial() -> Array                                                  # passi del tutorial (di base: le righe di regole_brevi)
# facoltative, gli archetipi delle AI (M36.6, M44.2; nascono dalle fonti in strategia/):
func strategie() -> Array                                                 # [{id, nome, descrizione, competitivo}]
func valuta_strategia(stato: Dictionary, g: int, id: String) -> float    # i pesi: quanto lo stato va nella direzione dell'archetipo
func vietata(stato: Dictionary, g: int, id: String, mossa: Dictionary) -> bool   # i divieti: mosse che l'archetipo non fa mai
# facoltative, la forza dell'AI (M66.3): il normale a fine simulazione guarda solo i punti, il difficile valuta() + potenziale()
func politica(stato: Dictionary, g: int, legali: Array, rapido := false) -> Array   # un peso > 0 per mossa legale (consigli del designer): rosa e simulazioni
func potenziale(stato: Dictionary, g: int) -> float                      # quanto vale ciò che g ha costruito e non è ancora punti
# facoltative, le misure del tavolo vero (M72): le legge strumenti/tavolo_vero.gd
func voci_punteggio() -> Array                                            # le voci del conteggio finale, una stringa per voce
func effetti_a_memoria(stato: Dictionary, g: int) -> int                  # effetti in corso che g deve ricordare a memoria
# aiuti già pronti (non si riscrivono):
#   mescola(array, rng) · pesca(mazzo, n) · copri(stato, g, "mani") per la vista
#   tira(rng, facce) · lancia(dadi, rng) · moneta(rng)  ← sempre questi per dadi e monete
#   tira_dadi(rng, n, facce, colore) → [{facce, valore, lancio, colore}] pronti per una zona "dadi" (dadi 3D sul tavolo)
#   solido_del_dado(facce) · faccia_in_alto(facce, rotazione: Basis)  ← il solido 3D e la faccia in alto (dadi3d.gd)
#   incroci_esagono(q, r) · lati_esagono(q, r) · estremi(lato) · incroci_vicini(incrocio) · esagoni_di(incrocio)
#   gira_carta(carta)  ← carta a due facce {…, "retro": {nome, immagine, testo}}: scambia le facce nello stato ("girata")
```

**Carte a due facce (M51.6)**: l'editor di carte scrive in `carte.json` `"retro": {"immagine", "nome", "testo"}`; le regole lo portano nella carta. Sul tavolo chi guarda gira la carta in vista con F (mouse sopra) o con **Gira** nel dettaglio (tasto destro), giro di 200 ms, senza cambiare lo stato; per un effetto che dipende dalla faccia le regole usano `gira_carta`. Prova: `test/due_facce.gd` (con finestra).

**Plancia dall'editor (M51.5)**: l'editor della plancia della dashboard (Crea asset 2D → Plance) salva il progetto in `plance/<id>.json` e l'immagine in `immagini/plance/<id>.png`, e scrive `"plance": {"sfondo": "immagini/plance/<id>.png"}` in `aspetto.json`. Lo sfondo di una plancia si cerca nei dati del giocatore, poi nella zona, poi in `plance.sfondo`; si vede intera sul colore del suo bordo: se avanza una fascia di almeno 40 px nome e risorse vanno lì, se no in un chip scuro in alto a sinistra. Prova: `test/plancia_sfondo.gd` (con finestra).

Regole di scrittura (il simulatore le controlla):

- **Lo stato è solo dati**: numeri, testi, array, dizionari. Niente nodi, niente oggetti. Si copia con `duplicate(true)`, si salva, va in rete.
- **Tutto il caso passa da `rng`**: mai `randi()` o `randf()` globali. Stesso seme + stesse mosse = stessa partita (è così che funziona l'online).
- **Ogni mossa ha `testo`** (cosa legge il giocatore) e i dati per applicarla. Con `"zona"` e `"indice"` la mossa si fa cliccando quell'oggetto sul tavolo (es. `{"zona": "mano", "indice": 2}` = la terza carta della propria mano); su griglie ed esagoni la casella si indica con `x`, `y` (`{"zona": "tabellone", "x": 2, "y": -1}`). Una mossa **in due clic** ha `"da"` e `"a"`, due luoghi: `{"testo": "Muovi", "da": {"zona": "tabellone", "x": 0, "y": 3}, "a": {"zona": "tabellone", "x": 0, "y": 2}}` (prima si clicca la pedina, poi dove va; tasto destro annulla). Senza zona e senza `da` diventa un bottone nella barra in basso.
- **Chi è di turno ha sempre almeno una mossa** finché la partita non è finita (anche solo "Passa").
- **`applica` scrive nel log** con `scrivi(stato, "...")`: è la cronaca a lato.
- **Informazione nascosta**: `vista` sostituisce le carte che g non deve vedere con `coperta(c)` (`{"coperta": true}` più il dorso della carta, se in carte.json ne ha uno suo); `determinizza` le rimescola per l'AI, così l'AI non bara.
- **Scelta in sovrimpressione** (M42.6): se tutte le mosse di chi guarda hanno `"sovrimpressione": "<titolo>"` e `"carta": {la carta}`, il tavolo si copre e mostra quelle carte in grande sotto il titolo; un clic su una carta fa quella mossa. Per le scelte iniziali (l'animale di partenza, il personaggio, la carta obiettivo). L'AI sceglie come sempre.
- **Mosse a parole**: una mossa con `"chiede_testo": true` (e `"suggerimento"`) chiede al giocatore di scrivere (indovinare una parola, dichiarare un numero): arriva ad `applica` con `"valore"`. L'AI non scrive: metti in `"valore"` una proposta per lei, il giocatore umano la sostituisce.
- **Tempo**: con una zona `clessidra` e `stato.clessidra = {"durata": 30, "avvio": n}` la sabbia scende; allo scadere il gioco esegue la mossa legale con `"scaduto": true` di chi è di turno.
- **Momenti da mostrare**: `stato.evento = {"n": numero crescente, "testo": "...", "zona": "<id zona>", "carte": [...]}` fa vedere per un attimo quelle carte e il testo (es. la presa appena fatta), poi il tavolo prosegue.

## L'aspetto (`aspetto.json`)

```json
{
  "versione": 1,
  "tavolo": { "colore": "#1E5A3C" },
  "nascosto": true,
  "mostra_punti": false,
  "zone": [
    { "id": "mano_altri", "tipo": "mano", "dati": "mani", "di": "altri", "x": 0.5, "y": 0.13 },
    { "id": "mazzo", "tipo": "mazzo", "dati": "mazzo", "x": 0.16, "y": 0.47, "etichetta": "Mazzo" },
    { "id": "tavola", "tipo": "fila", "dati": "in_tavola", "x": 0.5, "y": 0.47 },
    { "id": "prese", "tipo": "pila", "dati": "prese", "di": "io", "x": 0.84, "y": 0.72, "etichetta": "Le tue prese" },
    { "id": "mano", "tipo": "mano", "dati": "mani", "di": "io", "x": 0.5, "y": 0.8 }
  ]
}
```

| Campo | Significato |
|---|---|
| `zone[].tipo` | `mano` (carte di un giocatore: `di: io` in basso e cliccabili, `di: altri` coperte in alto), `mazzo` (pila coperta con il numero), `carta` (una carta sola), `fila` (carte in riga, es. la presa in corso), `pila` (carte prese o scartate di un giocatore), `contatore` (un numero), `griglia` (tabellone a caselle), `esagoni` (tabellone esagonale), `tracciato` (percorso di caselle numerate), `dadi`, `luoghi` (piazzamento lavoratori), `plancia` (board personale), `risorse` (una riga di risorse, es. la banca) |
| `griglia` | `crescente` (mappa che cresce, come Carcassonne: si vedono solo le caselle con qualcosa e i posti liberi delle mosse legali, la vista si allarga da sola; coordinate anche negative; `lato_max`), `valori` (chiave dello stato `{"x,y": "-1"}`: valori stampati sulle caselle vuote, come le plance di Patchwork), `lati` (chiave dello stato con `{"h:x,y" o "v:x,y": pezzo o {"tipo": "staccionata" o "fiume" o "muro" o "porta", "aperta"}}`: staccionate e recinti di Agricola; clic `{zona, lato: "h:x,y"}`; in `regole.gd`: `lati_cella(x, y)`, `recinti(lati, colonne, righe)`), `stile` (`dungeon` pietra come HeroQuest · `citta` strade come Zombicide), `muri` e `porte` (chiavi dello stato con `{"x,y": "NESO"}`, i lati con il muro o la porta), `colonne`, `righe`, `larghezza`/`altezza` (frazioni del tavolo), `colore`, `colore_alterno`, `cornice`, `colori` (chiave dello stato con i colori delle caselle). `dati`: dizionario `"x,y"` → contenuto, oppure array di righe `[y][x]` |
| `esagoni` | `crescente` (come sulla griglia: Mage Knight, esplorazione), `stile` (`pianeta`: gli esagoni su un pianeta, come Terraforming Mars · `spazio`: esagoni nello spazio stellato, come Gaia Project, con pezzi `{"forma": "pianeta"}`), `scoperte` (chiave dello stato `{"q,r": true}`: le altre caselle restano nella nebbia, come Revive), `lati` con `{"tipo": "fiume" o "muro" o "porta" o "tunnel", "aperta"}` per fiumi di Scythe e porte di Gloomhaven, `raggio` (3 = 37 esagoni), punta in alto, coordinate assiali `x` = q, `y` = r (centro `0,0`). `colore`, `colori` (terreni: dizionario `"q,r"` → colore), `larghezza`/`altezza`. `dati`: dizionario `"q,r"` → contenuto |
| `tracciato` | `caselle`, `forma` (`griglia` in fila o a serpentina con `per_riga` · `spirale` caselle a spirale in un calderone con `giri` · `curva` strada che serpeggia con `onde` · `anello` giro quadrato lungo il bordo con `titolo` al centro · `circuito` pista chiusa con `corsie`), `inizio`, `larghezza`/`altezza`, `pezzo` (il pezzo dei giocatori, es. `{"modello": "legno_auto"}`); dallo stato: `segni` (scritte), `info` (`{"i": {nome, colore}}`: nome e fascia della casella), `curve` (`{"i": limite}`: cartelli delle curve). `dati`: array con la casella di ogni giocatore (pedina del suo colore) o dizionario `"casella"` → contenuto. Le caselle si cliccano con `indice` |
| `zone[].dati` | la chiave dello stato da mostrare (anche con i punti: `"risorse.legno"`); per `mano` e `pila` è un array con un elemento per giocatore |
| `x`, `y` | posizione del centro, in frazioni del tavolo (0-1) |
| `regioni` | regioni disegnate dai loro punti (Voronoi), come le terre di Spirit Island o le regioni di Pax Pamir: `dati` = `{"forma": "isola" o "rettangolo", "seme", "regioni": [{x, y, terreno o colore, nome, numero, pezzi, costa, vicini}], "confini": {"i-j": [pezzi]}}`; terreni con colore e motivo (montagna, giungla, sabbia, palude, pianura, foresta, deserto, collina, lago); clic su una regione `{zona, nodo: i}`. L'isola la crea `genera_isola(rng, tavole)` |
| `ingranaggi` | ruote dentate che girano (Tzolk'in): `dati` = `{"ruote": [{nome, x, y, raggio, colore, posti, pezzi: {"i": pezzo}}], "giro": n}`; a ogni giro le ruote avanzano di un posto, animate; posto `{zona, slot: "ruota,i"}` |
| `mercato` | mercato a prezzi crescenti (Power Grid, Brass): `dati` = `{"risorsa", "prezzi": [1…8], "per_casella", "disponibili"}`; le risorse occupano le caselle più care, si compra la più economica; clic `{zona, indice: 0}` |
| `espositori` | dischi in cerchio con un centro (Azul): `dati` = `{"dischi": [[pezzi]…], "centro": [pezzi]}`; clic su un pezzo `{zona, slot: "d,i"}` o `{zona, slot: "c,i"}` |
| `griglia` (vincoli) | `lunghezze: [n…]` righe di lunghezza diversa (Welcome To) con `allinea: "destra"` per la scala di Azul; `valori` (chiave dello stato `{"x,y": colore o numero}`) stampa colore e numero di ogni casella (muro di Azul); `diagonale` (chiave con `[{cella, valore}]`) e `bonus` (chiave con `{"x,y": icona}`): la rendita attuale e i bonus già circondati si segnano da soli (A Feast for Odin; in `regole.gd`: `rendita(diagonale, occupate)`, `circondati(bonus, occupate)`) |
| `esagoni` (valori) | `valori` (chiave `{"q,r": {colore, numero}}`): ogni esagono stampa il colore e il numero del dado che serve (The Castles of Burgundy) |
| casella a livelli | un contenuto `{"livelli": 0-3, "cupola": true, "sopra": pezzo}` disegna blocchi impilati, la cupola e chi sta in cima (Santorini) |
| `luoghi` (`richiede`) | `richiede: n` su un luogo: quanti lavoratori servono (1-4, A Feast for Odin), mostrato come segnalino |
| `plancia` (`sezioni`) | `sezioni: [{titolo, sopra: {testo, premio}, sotto: {testo, costo, premio}, pezzi_sopra, pezzi_sotto, bloccata}]`: sezioni affiancate con un'azione sopra e una sotto (Scythe); clic `{zona, azione: i}` sopra, `{zona, slot: "i,sotto"}` sotto |
| `mappa` (reti) | sulle tratte `costo` (stampato a metà, Power Grid) e `tipo: "canale" | "ferrovia" | "entrambi"` (Brass); sui nodi `posti` (n o `[prezzi]`) con `occupanti: [g…]` e `spazi: [{icone, pezzo}]` (spazi industria tipizzati). Stili `carte` (luoghi-carta di Arkham Horror LCG: `coperto`, `simbolo`, `indizi`, `oscurita`) e `paesi` (Twilight Struggle: `stabilita`, `influenza: [a, b]`, `chiave`; il colore di chi controlla viene da `controllo(influenza, stabilita)`). Lo stile `percorsi` disegna l'icona di ogni `tipo` di stanza (battaglia, elite, riposo, negozio, tesoro, boss) |
| `fila` (`soglie`) | chiave dello stato con `[[fatto, serve]…]`, una per carta: una barra sotto la carta (atto e piano di Arkham Horror LCG che avanzano a soglia) |
| `tracciato` `fune` | tiro alla fune da -N a +N con lo zero al centro (i punti di Twilight Struggle) |
| `ventaglio` | pile a ventaglio (Innovation): `dati` = `[{carte, verso: "" | "sinistra" | "destra" | "su", colore}]`; il motore conta le icone scoperte (`icone_visibili(pila, verso)`), da usare con lo stile di carta `bordi` |
| `quadrante` | semicerchio con bersaglio e lancetta (Wavelength): `dati` = `{sinistra, destra, bersaglio: gradi o null se nascosto, lancetta: gradi}`; la mossa `{zona, "angolo": true}` arriva alle regole con `valore` = i gradi cliccati |
| `elementi` | la tabella degli elementi (Gloomhaven): `dati` = `{"fuoco": 2, "ghiaccio": 1, …}` con 2 forte, 1 calante, 0 spento |
| `sistemi` | pianeti per giocatore attorno a un centro (Cosmic Encounter): `dati` = `{sistemi: [[{navi: {g: n}}…]…], warp: {g: n}, cono: {verso: [g, pianeta], navi}}`; pianeta cliccabile `{zona, slot: "g,p"}` |
| `fila` (opzioni) | con `attuali: N` due righe: le prime N carte comprabili, sotto le altre più piccole ("futuro", come Power Grid); con `monete` (chiave dello stato, una cifra per posto) le monete lasciate sulle offerte saltate (Small World) |
| `dadi` | `dati`: array di dadi `{facce, valore, colore, simboli: ["", "⚔", …], tenuto}`. `facce`: 2, 3, 4, 6, 8, 10, 12, 20, 30, 100 (il d100 percentuale: `valore` "00"-"90"). I dadi sono **in 3D** (`interfaccia/dado3d.gd`, solidi di `nucleo/dadi3d.gd`, copia di quelli della sandbox): quando cambiano rotolano e si fermano sulla faccia del valore deciso dalle regole, con la scritta dritta. Il d6 mostra i puntini; il d2 e il d3 sono cubi con i numeri ripetuti; `simboli` fa un dado personalizzato (Fudge: `["−","−","","","+","+"]`); `tenuto` lo segna (non rotola). Altri numeri di facce restano disegnati in 2D (tondi). Quando i valori cambiano i dadi rotolano. `dimensione` (frazione dell'altezza). Ogni dado si clicca con `indice` |
| `luoghi` | `dati`: array di `{nome, testo, premio: {risorsa: n}, costo: {risorsa: n}, pezzi: [...], posti, colore, immagine, chiuso}`, in `colonne`, dentro `larghezza`/`altezza`. I cerchi vuoti sono i posti liberi; ogni luogo si clicca con `indice` |
| `plancia` | `dati`: array per giocatore di `{risorse: {...}, carte: [...], pezzi: [...], punti, testo, immagine, colore, tracciati, azioni, griglia}`. `tracciati` = file di pezzi che scoprono un valore quando si tolgono (`{nome, colore, caselle: [{valore, pezzo}]}`, clic `{zona, slot: "riga,i"}`); `azioni` = fila di carte azione con forza 1, 2, 3… (`{zona, azione: i}`); `griglia` = spazi da riempire a destra (`{colonne, righe, celle, colori, nome}`, clic `{zona, x, y}`); `colore` = la plancia della fazione; `stile` (sulla plancia o sulla zona) = `scura` · `fazione` · `pergamena` · `vigna` · `colonia` · `zoo`; `titolo` = il nome sulla testata (es. il nome della fazione). `di: io` = la tua board grande (risorse, lavoratori a casa, carte giocate cliccabili con `indice`); `di: altri` = riquadri compatti degli avversari, un clic apre la loro board intera (come la città degli altri in Everdell) |
| `moneta` | `dati`: `{"valore": "testa" o "croce", "lancio": n}` (scritto da `moneta(rng)`); quando cambia la moneta gira in aria. Si clicca con `indice: 0` |
| `ruota` | ruota della fortuna. `dati`: `{"settori": [{"testo", "colore"}] (o testi), "valore": indice}`; quando `valore` cambia la ruota gira e si ferma con quel settore sotto la lancetta. `dimensione` (frazione dell'altezza). Si clicca con `indice: 0` (esempio: `giochi/poker`) |
| `clessidra` | con le regole: `dati` = `{"durata": secondi, "avvio": n}` (un nuovo `avvio` la rigira; allo scadere parte la mossa `scaduto`). Senza dati è libera: un clic la gira (`durata` nella zona), come al tavolo vero |
| `sacchetto` | `dati`: array dei pezzi dentro (o un numero); `di: "io"` se ognuno ha il suo. Clic = mossa con `indice: 0` (pescare); tasto destro = guarda dentro, raggruppato |
| `pezzi` | una fila di pezzi o segnalini (`dati` array, `di: "io"` per giocatore, `per_riga`, `dimensione`, `vuota`); ognuno si clicca con `indice`. Con `"da": "<zona>"` i pezzi nuovi arrivano volando da quella zona (es. dal sacchetto) |
| `mappa` | `stile`: `""` · `mondo` (Pandemic) · `antica` (Concordia) · `bosco` (Root: nodi con `posti` per costruire e il seme in `colore`) · `galassia` (Star Wars Rebellion: nodi con `regione`, aloni colorati da `colori_regioni`, pianeti con `anelli`) · `piramide` (Quo Vadis: nodi come riquadri con `posti`; `genera_piramide`) · `sentiero` (Great Western Trail: nodi con `tipo` edificio, rischio, citta; `genera_pista`) · `valli` (Barrage: fasce di montagna, collina, pianura; nodi `diga` o bacino) · `percorsi` (Slay the Spire: nodi con `tipo` battaglia, elite, riposo, negozio, tesoro, evento, boss e `visitato`; la mappa la crea `genera_mappa_a_piani(rng)` in `regole.gd`). Una tratta senza `lunghezza` è un collegamento semplice (`tipo`: `terra`, `mare`, `fiume`); con `lunghezza` ha i posti per i vagoni. Città e tratte (giochi di treni e strade) o territori collegati (Risiko, Root: nodi con `dimensione`, `colore`, `pezzi`; `sfondo` = la mappa disegnata): `dati` = `{"nodi": [{nome, x, y}], "tratte": [{da, a, lunghezza, colore, giocatore, scosta}]}` (x, y in frazioni della zona). Tratta = `indice`, città = `nodo`. Una tratta con `giocatore` mostra i vagoni del suo colore |
| `blocco` | un foglio per scrivere e disegnare col mouse (penna, pennarello, evidenziatore, gomma, 8 colori, testo): giochi alla Pictionary, appunti dei roll & write. `larghezza`, `altezza`, `colore` della carta, `righe`. Il disegno resta sul dispositivo (non è nello stato) |
| `esagoni` + `incroci` / `lati` | case sugli incroci e strade sui lati (Catan): `"incroci": "chiave stato"` (`{"i,j": pezzo}`), `"lati": "chiave stato"`. Cliccabili con `{"zona", "incrocio": "i,j"}` e `{"zona", "lato": "i,j"}`; le strade si orientano da sole sul lato |
| `mano` con `"da"` | le carte nuove volano in mano dalla zona indicata (di base dal primo `mazzo`), anche all'inizio della partita |
| `risorse` (in cima al file) | le risorse del gioco: `{"legno": {"colore": "#A0652E", "forma": "tronco", "etichetta": "Legno", "immagine": "..."}}`. Le usano plance, luoghi e carte (`costo` in risorse, disegnato in basso sulla carta) |
| `nascosto` | in locale, tra un turno e l'altro lo schermo si copre ("passa il dispositivo") |
| `mostra_punti` | i punti sono visibili durante la partita (false per giochi come la Briscola) |

Le carte sono dizionari: `{seme, valore}` per i mazzi napoletano e francese (disegnati in automatico), `{titolo, testo, colore, costo}` per le carte del gioco, `{coperta: true}` per il dorso. Con `"immagine": "immagini/drago.png"` la carta mostra l'illustrazione: senza `titolo` occupa tutta la carta, con `titolo` sta sotto la fascia del titolo.

**Mazzi generati dai dati** (`conoscenza/mazzi-digitali.md`): in `aspetto.json` `"carte": {"stile": "numerata", "base": "asset/carte/base.png", "dorso": "asset/carte/dorso.png", "semi": [{id, nome, colore, simbolo}], "valori": [1, …], "speciali": [{id, nome, colore, simbolo, valori}]}`, e nelle regole `var carte := mazzo()` dà `semi × valori + speciali` come `{seme, valore, colore, simbolo}` (gli speciali con `"speciale": true`). Con `"carte": {"mazzo": "<id>"}` tutto arriva dal catalogo `componenti/mazzi/mazzi.json` (12 mazzi a tema); i campi scritti a mano vincono, e il dorso del mazzo vince su quello del tema. Con `base` lo stile `numerata` tinge l'immagine in scala di grigi col colore del seme (i bianchi restano bianchi), scrive il numero nel cerchio e i numeri piccoli nei riquadri degli angoli (zone in `Stile.ZONE_BASE`). Il `simbolo` di un seme può anche essere un'immagine del gioco (`"simbolo": "digital/immagini/ancora.png"`): un'icona monocromatica (scura su bianco o su trasparente) diventa una sagoma tinta del colore del seme, una a colori si disegna com'è (M3). I simboli dei semi sono vettoriali (`Stile.simbolo_seme`: cerchio, rombo, foglia, stella, razzo, i semi francesi e italiani, piuma, mappa, forziere, teschio, timone, montagna, occhio-chiuso, anello, chiave, luna, campana, rosa, zampa, gatto, corona, martello, ghianda, bacca, fiore, scudo, torre, calice, spiga, triangolo, quadrato, barca, pesce, conchiglia, granchio, onda). Altri campi: `rarita` (hearthstone: gemma sotto il nastro; magic: colore del simbolo d'espansione), `tribu` (hearthstone), `espansione` (magic, un simbolo). Sotto i 120 px di larghezza le carte mostrano solo immagine, titolo, costo e numeri: il testo si legge sulla carta ingrandita. Prova: `test/mazzi.gd`.

**Blocco M11, U4 e U5** (2026-11-29). Stile di carta `luogo` (Brass): fondo pieno del colore, icona (`icone[0]` o `simbolo`) in un tondo, nome grande, `tipo` in basso. Nella `classica`, `simbolo` (e `colore_seme`) mette il seme nell'angolo in alto a destra (Root). Campi validi per ogni stile: `velocita` ("veloce" o "lenta": linguetta in alto, Spirit Island), `uso_alternativo` (striscia "oppure …" in basso, Lost Ruins of Arnak), `mezza_icona` ({simbolo, colore, lato}: mezzo tondo sul bordo che si completa con la carta accanto, Sea Salt & Paper). Zona `colonne`: le carte giocate raggruppate per `colore` in colonne sovrapposte; resta scoperta la fascia con il nome (in alto nelle carte grandi, in basso sotto i 120 px); clic {zona, indice}. Zona `presa` (The Crew): dati = una carta (o null) per giocatore, disegnata dal lato di chi l'ha giocata (chi guarda è in basso); chiavi `missioni` ([[carte] per giocatore]) e `comunicazione` ([{carta, segno: alta, bassa o unica}] per giocatore); clic {zona, indice: giocatore}. Anteprime: `componenti/tavoli/prese.png` e `colonne.png`, `componenti/carte/luogo.png`.

**M12: scelte segrete, finestre di risposta, ruoli segreti** (2026-11-29). Helper del nucleo (`regole.gd`), che valgono anche per i giochi che non sovrascrivono `vista`, `determinizza` e `di_turno` (chi le sovrascrive chiama `copri_segreti`, `determinizza_segreti` e `turno_speciale`). **Scelta segreta**: `apri_segreta(stato, [giocatori])`, poi in `mosse()` le opzioni di chi è di turno (`in_segreta`), in `applica()` `scegli_segreto(stato, g, scelta)` (true quando hanno scelto tutti: le scelte sono in `stato.segreta.scelte`) e `chiudi_segreta`. **Finestra di risposta** (Nope, Mancato!): `apri_finestra(stato, [chi può rispondere], motivo, secondi)`, in `mosse()` `mosse_finestra(stato, g, [risposte])` (aggiunge "Lascia passare" con `passa_finestra`), in `applica()` `passa_finestra(stato, g)` (true se nessuno risponde più) o `chiudi_finestra`; nel prototipo la finestra si gioca senza turni con un timer, le AI rispondono se hanno una risposta. **Ruoli**: `assegna_ruoli(stato, [ruoli], rng)` e `func chi_vede() -> Dictionary` ({ruolo: [ruoli che vede]}). Online "tra amici": lo stato intero sta in ogni client. Prova: `test/m12.gd`.

**M13: caselle** (2026-11-29). Un gioco fatto solo di caselle, senza regole scritte a mano: in `aspetto.json` `"partita": {tipo: "lavoratori" | "percorso", nome, descrizione, lavoratori, round, risorse}` e `"caselle": [{id, forma: cerchio|quadrato|rettangolo|triangolo, x, y, l, h, contenitore: tabellone|plancia, nome, azione, posti, illimitato, colore, collegamenti, ordine}]`; `regole.gd` è una riga, `extends "res://nucleo/caselle.gd"`, e si può estendere. L'azione è fatta di dati: `{"prendi": {...}, "paga": {...}, "punti": n, "muovi": n}`. In `regole.gd` ci sono `puo_pagare`, `applica_azione(plancia, azione)` (restituisce {testo, muovi}), `azione_testo`, `azione_da_testo("paga 2 oro e prendi 1 pietra")` e `zone_caselle(aspetto)` (le zone, quando aspetto.json non le ha). Zona `caselle`: forme, nome, azione con icona e colore per famiglia, posti, collegamenti, frecce del percorso, freccia di `muovi`; con `contenitore: "plancia"` disegna le caselle della plancia di chi guarda (id della zona `caselle_plancia`). Esempi: `giochi/caselle-valle`, `giochi/caselle-percorso`. Prova: `test/mazzi.gd` (AZIONI).

**M2: anteprima in chat** (2026-11-29). `--componenti <file.png>` (con `--gioco` e `--modo demo`) salva un foglio con le prime 8 carte diverse dello stato della partita appena preparata (o del mazzo di aspetto.json). La dashboard lo chiama dopo ogni risposta del co-designer che modifica `digital/aspetto.json` o `digital/regole.gd` e mostra la figura sotto la risposta (`giochi/<g>/digital/anteprime/componenti-<ora>.png`).

**Blocco M11, U7: tabellone** (2026-11-29). Griglia: `gruppi` (nella zona o chiave dello stato) `[{celle: ["x,y"], colore, nome, premio}]`: contorno del colore sui bordi del gruppo, targhetta con nome e premio, corona del colore di chi ha più pezzi nel gruppo (solo se il primo è unico). Casella con `{"numero_dado": n}`: gettone di Catan con i puntini della probabilità, 6 e 8 in rosso; in `regole.gd` `numeri_catan(celle, rng)` dà `{"q,r": n}` con 6 e 8 mai vicini. Mappa: tratta con `pezzi: [pezzo]` (in fila sulla linea, Concordia) e `attraverso_bordo: true` (esce da un lato e rientra dall'altro, Pandemic); nodo con `porto: "3:1"`. Tracciato con `tappe` (chiave dello stato `[{nome, gettone}]`): tante caselle quante tappe, si allunga quando lo stato ne aggiunge una (Parks). Zona `battaglia`: dati `{truppe: [n per giocatore], forza: [n per giocatore]}`, `premi` per 1°/2°/3°, `forza_max`. `valori` su griglia ed esagoni accetta un numero, un colore "#…" o `{colore, numero}`. Le targhe dei luoghi sotto i 400 px di tabellone mostrano solo premio e posti. Due facce: `faccia` in `tabellone` (vedi M8). Anteprime: `componenti/tavoli/gruppi_rotte.png`, `sentiero_battaglia.png`.

**Blocco M11, U3: plance dei template** (2026-11-29). Stili di plancia nuovi, ognuno con la sua parte (chiavi nella plancia, tutte facoltative e combinabili con le altre): `citta` + `"citta": {colonne, righe, carte}` (posti per le carte, Everdell; clic {zona, slot: "citta,i"}); `habitat` + `"habitat": [{nome, colore, azione, posti, carte}]` (Wingspan; {zona, slot: "fila,posto"}); `azul` + `"azul": {righe: [[colore]], muro: {"x,y": true}, penalita, pavimento}` ({zona, slot: "riga,r"}); `cruscotto` + `"cruscotto": {marcia, marce, motore, velocita}` (Heat); `azioni_doppie` con le `sezioni` sopra/sotto già esistenti (Scythe); `spirito` con `tracciati` e `"poteri": [{nome, soglie: [{elementi, effetto}]}]` (Spirit Island); `meraviglia` + `"stadi": [{costo, premio, costruito}]` (7 Wonders; {zona, azione: i}). Anteprime in `componenti/plance/`.

**Blocco M11, U1: tracciati e cornice** (2026-11-29). Il `tracciato` accetta: `attorno: "<zona>"` (diventa la cornice dei punti attorno a quella zona, scritta dopo di lei; `margine`), `forma: "cornice"` (lo stesso attorno al suo riquadro), `forma: "ordine"` (una riga per posto con `premi`: l'ordine di turno di Viticulture), `fasce: [{da, a, colore, premio}]`, `verso: "contrario"`, `giri: true` (oltre l'ultima casella si ricomincia e accanto alla pedina compare "+N"); nei dati un giocatore può avere più segnalini (`[[3, 8], [6, 12]]`). Zona `parametri`: barre verticali con tacche e segnalino, `parametri: [{nome, da, a, passo, colore, unita}]`, dati `{nome: valore}` (Terraforming Mars). Anteprime: `componenti/tavoli/cornice_bosco.png`, `pianeta_parametri.png`, `tracciati_speciali.png`.

**Blocco M11, U6 e U8** (2026-11-29). La `fila` accetta `costi` (costo in più per posizione, in una moneta sull'angolo: Concordia), `divisore` (indice della carta prima della quale una linea divide due mercati: Arnak), `coppie` (il pezzo sotto ogni carta, che si prende con lei: Cascadia); ogni opzione può essere un valore scritto nella zona o il nome di una chiave dello stato. Zona `mercato_righe`: `per_riga`, `righe`, `eventi: {"riga": "testo"}`, dati = i pezzi in ordine; una riga piena accende il suo evento (Great Western Trail). Tessere con `lati` ("CSPS": N, E, S, O; C città, S strada, P prato) e `seguace: {dove, giocatore}`; nelle regole `ruota_lati(lati, volte)` e `lati_combaciano(a, b, dir)` (Carcassonne; il conteggio delle aree resta nelle regole del gioco). Dadi: `tenuto: true` c'era già. Tracciato `forma: "ghiera"`: caselle in cerchio con `titolo` al centro (King of Tokyo). Anteprime: `componenti/tavoli/mercati_speciali.png`, `tessere_dadi.png`. Prova: `test/mazzi.gd` (TESSERE OK).

**Tabellone da catalogo (M8, con U2)** (2026-11-29). In `aspetto.json` `"tabellone": {"modello": "<id>"}` (catalogo `componenti/tabelloni/tabelloni.json`, 18 tabelloni; `"faccia": "B"` se la voce ha `facce`; i campi scritti a mano vincono; nelle regole `tabellone_completo(td)`). La base (`<id>-base.jpg`) va sotto la zona con `"tabellone": true`, o in mancanza la prima zona luoghi, mappa, esagoni, griglia o tracciato; su una mappa diventa il suo `sfondo`. Finché la base manca: l'ambiente del tema consigliato (o del gioco) scurito, o un cartone neutro. Un tabellone a luoghi senza luoghi nelle regole mostra quelli d'esempio dei suoi spazi (`luoghi_da_spazi`). Si combina con qualsiasi mazzo, stile e tema: lo stile del mazzo va solo sulle carte generate dal mazzo. Luoghi più ricchi (U2): `posti_per_giocatori` ({"2": 1, "4": 2}), `illimitato`, `accumula` ({risorsa: n}), `filtro`, `requisito`, `dado`, `aumento` (costo che sale), `coperto` (azione che si scopre), `da_scoprire` (luogo da esplorare); sul tabellone i luoghi sono pannelli che lasciano vedere l'illustrazione. Sopra una base le caselle vuote (senza terreno, colore o pezzo) sono velate al 55% con bordo di 1 px al 60% (su una base chiara, luminanza media > 0.7, inchiostro al 35%) e lasciano vedere l'illustrazione; le altre restano piene. Anteprime: `componenti/tabelloni/anteprime/<id>.png` (`strumenti/catalogo.gd -- --scrivi solo=tabelloni`).

Il contenuto di una casella (griglia, esagoni, tracciato) è un pezzo, un array di pezzi, una carta (`titolo` o `seme`) o una tessera (`{"tipo": "tessera", "colore", "testo", "immagine", "vie"}`; con `vie` = lati aperti "NESO" è una tessera di labirinto: `genera_labirinto`, `scorri_labirinto`, `ruota_vie`). Un pezzo: Una **tessera a forma** (poliomino) si scrive `{"forma": "poliomino", "celle": [[0,0],[0,1],[1,1]], "colore"}`: scelta come primo clic di una mossa `da`/`a`, la sua ombra compare sulla griglia dove andrebbe; in `regole.gd`: `ruota_forma`, `specchia_forma`, `celle_forma`, `entra_forma`. Una carta coperta con `"indizi": [testo o {testo, colore}]` mostra le informazioni ricevute (Hanabi: la `vista` copre le proprie carte e lascia scoperte quelle degli altri). Un **pezzo 3D** del catalogo si scrive `{"modello": "meeple_re", "giocatore": 0}` (o con `"colore"`): la miniatura del modello Blender della sandbox, colorata. Un pezzo 2D: `{"forma": "pedina" | "cubo" | "disco" | "moneta" | "stella" | "esagono" | "meeple" | "gemma" | "goccia" | "tronco" | "casa" | "citta" | "strada" | "treno" | "nave" | "fiche" | "dado", "angolo": gradi, "giocatore": 0, "colore": "#hex", "testo": "2", "immagine": "..."}` (con `giocatore` prende il colore di quel giocatore; con `facce` è un dado). Lo **stile delle carte** si sceglie in `aspetto.json`: `"carte": {"stile": "classica" | "dominion" | "magic" | "hearthstone" | "schizzo" | "minimale", "dorso": {"colore", "immagine"}}` (figure in `componenti/carte/`); altri stili: `progetto`, `scheda`, `avventura`, `fazioni`, `numerata`, `duello`, `biglietto`, `due_meta` (Gloomhaven: `iniziativa`, `sopra`, `sotto`, `perdita_sopra`, `perdita_sotto`, `livello`), `potenziato` (Mage Knight: `testo` base, `potenziato`, `colore_potenziato`, `di_lato`), `centrale` (Power Grid, quadrata: `numero`, `consumo` in risorse, `resa`), `bordi` (Innovation: `icone` = `{as, bs, bc, bd}` nei quattro posti fissi, `eta`) (quale per quale gioco: `asset-e-stile.md`). Una **tessera del domino** è una carta `{"domino": [a, b]}` (puntini 0-6, metà in alto e in basso; esempio: `giochi/domino`). Le **carte francesi** sono carte con `seme` (Cuori, Quadri, Fiori, Picche) e `valore` (esempio: `giochi/poker`). Campi delle carte: `titolo`, `testo`, `tipo`, `colore`, `immagine`, `costo`, `punti`, `attacco`, `difesa`, `icone`, `requisito`, `attributi`, `potere_colore`, `abilita` (`[{icona, testo, colore}]`), `fazione`, `valore`, `valore2`, `citta`, `catena`. Le carte del gioco possono avere `costo` come dizionario di risorse e `punti` (cerchio d'oro in basso a destra).

### Tema visivo

Con `"tema": "<id>"` in `aspetto.json` (catalogo in `temi/temi.json`, asset in `temi/<id>/`) il tema veste il piano di gioco: `ambiente.png` è lo sfondo del tavolo (e quindi il piano del tavolo 3D), `plancia.png` è la trama ripetuta delle plance dei giocatori senza `stile` e della cornice delle griglie senza `cornice`, `dorso.png` è il dorso delle carte. Una casella di griglia o esagoni con il nome di un terreno al posto del colore (`"0,0": "prato"`) mostra `temi/<id>/ritagli/terreni-prato.png`; una risorsa senza `immagine` usa `ritagli/segnalini-<nome>.png` (il nome della risorsa, o il suo campo `"segnalino"`). Gli asset del designer (`tavolo.immagine`, `carte.dorso.immagine`, `immagine` delle risorse, `sfondo` (la plancia disegnata dal designer) e `stile` delle plance, `cornice`) vincono sempre; senza tema, o con un tema ancora senza asset, il tavolo resta com'era. Cornice e comandi restano quelli di `DESIGN.md`. I ritagli si fanno con `godot --headless -s digital/temi/ritaglia.gd [-- <id>]` (fogli 4×2; fondo grigio dei segnalini reso trasparente; si ferma se un foglio non ha 8 riquadri; prova: `test/temi.gd`).

### Vista 3D

Come le versioni digitali di Dire Wolf: con `"tavolo": {"vista": "3d"}` in `aspetto.json` (o l'interruttore **3D** in partita, o `--3d` da riga di comando) il tavolo si vede di sbieco su un tavolo di legno, con luce e ombre (`interfaccia/tavolo3d.gd`). I pezzi con `modello` (e le forme pedina, disco, fiche, cilindro, cubo, sfera, stella, gemma, goccia, tronco, meeple, lavoratore, casa, citta, nave, treno, strada) stanno sopra come modelli 3D veri, presi da `componenti/modelli3d/` (fatti con Blender da `strumenti/modelli/modelli.py`, che li scrive direttamente lì). I pezzi con `testo` o `immagine` restano disegnati. Le regole non cambiano: i clic sul tavolo 3D si riportano alle coordinate del tavolo 2D (prova: `test/clic3d.gd`, con la finestra).

### Animazioni

Il tavolo confronta ogni stato con il precedente: un pezzo che cambia posto (anche da una plancia a un luogo, o tra un tabellone e l'altro) scivola con un piccolo salto; i dadi che cambiano rotolano; le risorse che cambiano mostrano "+2" / "-1" sulla plancia; le carte che arrivano in una fila entrano dal bordo. Due pezzi sono "lo stesso pezzo" se hanno lo stesso `id` o, senza id, gli stessi dati: per far volare un lavoratore dalla plancia al luogo basta che sia lo stesso dizionario. Le mosse `da`/`a` si fanno anche trascinando il pezzo.

### Immagini

I percorsi delle immagini sono relativi alla cartella del gioco. Due fonti: le immagini caricate nella chat Digital (finiscono in `digital/immagini/`, si scrivono `immagini/<file>`) e gli asset del gioco (`asset/finali/drago.png` e simili, copiati in automatico se citati in `regole.gd` o `aspetto.json`). PNG, JPG, WebP, SVG; funzionano anche nella versione web.

## Tutorial e notifiche di turno

- **Tutorial passo passo** (menu → "Tutorial passo passo", o `--modo tutorial`): una partita contro l'AI facile con un riquadro di passi. `tutorial()` restituisce `[{testo, zona, attendi}]`: `zona` mette in luce quella zona del tavolo, `attendi: "mossa"` aspetta che il giocatore muova invece del bottone Avanti. Senza `tutorial()` su misura, ogni riga di `regole_brevi` è un passo.
- **Notifiche di turno**: quando tocca a te compare "Tocca a te" sul tavolo con un suono breve. Online, in più, l'icona lampeggia nella barra delle applicazioni se la finestra non è in primo piano e, nel browser, il titolo della scheda diventa "● Tocca a te" e arriva una notifica di sistema (se il giocatore l'ha permessa).

## Informazioni a colpo d'occhio (facoltative, in regole.gd)

Le versioni digitali più apprezzate mostrano sempre cosa sta succedendo. Il motore lo fa da solo con queste funzioni delle regole (tutte facoltative):

| Funzione | Cosa mostra | Di base |
|---|---|---|
| `glossario()` → `{parola: spiegazione}` | passando col mouse su una carta la carta si ingrandisce, e sotto compaiono le spiegazioni delle parole chiave che contiene | nessuna spiegazione (la carta si ingrandisce comunque) |
| `riepilogo(stato, g)` → `[{testo, valore}]` | i contatori sotto la testata: quanto manca alla fine, carte nel mazzo, carte in mano agli altri | round o stagione, mazzo, mani degli altri se lo stato li ha |
| `effetti(stato, g)` → `[{chi, testo, durata}]` | il riquadro "Effetti in gioco" sopra la cronaca | nessuno (riquadro nascosto) |
| `intenzioni(stato, g)` → `[{zona, indice o x,y o nodo, icona, testo, colore}]` | sopra il luogo, un fumetto con cosa farà l'avversario automatico al prossimo turno (Slay the Spire, Spirit Island) | nessuna |

I numeri già calcolati (una carta che costa 1 in meno per un effetto) si scrivono direttamente nella `vista`: il tavolo mostra quello che riceve.

## Giochi senza turni (tempo reale)

Con `info()` che contiene `"tempo_reale": true` chiunque muove quando vuole (The Mind; modello `giochi/sintonia`, guida `generi/tempo-reale.md`).
- `mosse(stato, g)` restituisce le mosse di **ogni** giocatore in ogni momento; `applica` legge chi ha mosso da `mossa._g` (lo aggiunge il motore).
- `attesa_ia(stato, g, mossa)` → secondi che l'AI aspetta prima di quella mossa (di base 1,5); se nel frattempo qualcuno muove, ci ripensa.
- Il simulatore sceglie a caso, a ogni passo, un giocatore che ha mosse.
- Online la mossa non si applica subito: va al server, che tiene la prima arrivata; torna a tutti nello stesso ordine. Se due giocano nello stesso istante, la seconda si perde e si rigioca (prova: `test/online_tempo_reale.gd`, con il server della dashboard acceso).

## Giocare e provare il gioco


- **Prepara il tavolo** (menu): da 1 a 20 posti (nei limiti di `info().giocatori`); per ogni posto: persona su questo dispositivo (con più persone si passa lo schermo), AI facile/normale/difficile, o una **persona AI**.
- **Personas**: le schede di `persone/` della dashboard e di `playtest/persone/` del progetto arrivano nel gioco (`personas.json`); dal gioco desktop si importa anche un file `.md`/`.json`. L'AI usa `forza` (quanto ragiona), `casualita` (quanto sceglie a caso), `rischio` (preferisce mosse dall'esito incerto o sicuro), `orizzonte_turni` (quanto avanti guarda). Serve a vedere se il gioco regge con giocatori diversi.
- **Annulla** (Ctrl+Z) torna all'ultima mossa umana; **Ricomincia** riparte da zero con gli stessi posti; **Foglietto** apre un post-it per appunti e disegni.
- **Conferma**: chiede conferma solo per le mosse con `"conferma": true` (quelle che pesano: passare, finire il turno); tutte le altre partono al clic.
- **Veloce** (interruttore in testata): animazioni e attese dell'AI più brevi.
- **Cambiare un dado**: tasto destro su un dado → scegli il risultato. La mossa che l'ha tirato si rigioca con quel valore (le regole devono tirare con `tira()`/`lancia()`), poi si rifanno le mosse successive finché restano legali. Non vale online.
- **Prove automatiche**: `test/simula.gd` (regole, anche con il massimo dei giocatori), `test/nucleo.gd` (esagoni, dado corretto, mosse a parole, personas, generatori di mappe, forme, rendita, ventagli, controllo), `test/clic.gd`, `strumenti/vetrina.gd`.

## Allenare le AI: campione contro sfidante (M69, il contratto)

Facile (quasi a caso) e Normale (segue le regole) non si allenano: sono il metro fisso. Si allena solo il Difficile, con `strumenti/allena.gd` (dalla dashboard: AI Playtest → Allena). Vale per ogni gioco.

1. **Campione** = il Difficile attuale: i pesi di `ia.json` accanto a `regole.gd`, o quelli di base (`IA.PESI`, versione 1).
2. **Sfidante** = il campione con un peso cambiato (politica, potenziale, orizzonte, rischio; un peso per passo).
3. **Sfida a coppie**: ogni seme si gioca due volte con i posti scambiati (il vantaggio del primo giocatore si annulla); almeno 10 semi, 20 partite.
4. **Promozione** solo se lo sfidante fa almeno il 55% contro il campione (pareggio = mezza); altrimenti si scarta.
5. **Verifica finale su semi nuovi**, solo se c'è stata almeno una promozione: contro il campione iniziale (almeno 55%), contro il Normale e contro la **lega** = gli ultimi 3 campioni passati (`lega/v<n>.json`) e gli archetipi del gioco (`strategie()`, Difficile di base con quello stile).
6. **Controlli di sicurezza**: contro il Normale **non regredisce**: sugli stessi semi fa almeno quanto il campione vecchio meno 1 su 10 (vecchio 5/10 → nuovo almeno 4/10; vale anche nei giochi di fortuna); e non scende sotto il 50% con nessun membro della lega. Se un controllo fallisce non si salva nulla.
7. **Salvataggio**: il campione vecchio va in `lega/v<n>.json`, `ia.json` diventa il nuovo campione con `versione` + 1; la dashboard aggiunge la riga allo storico (`allenamenti.json`: versione, campioni passati, salvato).

Prova: `test/allena.gd` (soglia, controlli, lega, e uno sfidante peggiore non viene mai promosso).

## Online

Le stanze vivono nel server della dashboard (`/api/stanze`): chi crea la partita riceve un codice di 4 lettere, gli altri entrano con quel codice. Tutti partono dallo stesso seme e si scambiano solo le mosse. In locale funziona sullo stesso computer; per giocare con altri computer della rete si avvia la dashboard con `HOST=0.0.0.0`; per Internet serve ospitare il server. Limite noto: le carte nascoste sono comunque nella memoria del client: per la versione pubblica serve un server che mandi a ognuno solo la sua vista.

## Web

`Esporta per il web` (dashboard, scheda Digital) crea `giochi/<gioco>/digital/build/web/`, servita su `http://localhost:4747/gioca/<gioco>/`. Servono i modelli di esportazione di Godot (Editor → Gestisci modelli di esportazione). Per un link pubblico la cartella `web/` si carica su un hosting statico gratuito (Netlify, itch.io, GitHub Pages).


## Prossimi passi

Effetti sonori per azione, zoom sul tabellone, disegno condiviso online per i giochi alla Pictionary, server online con viste separate, esportazione desktop e mobile.

Esempi completi: `giochi/briscola/` (carte, informazione nascosta) e `giochi/corsa-esagoni/` (tabellone a esagoni, pedine, mosse in due clic, tracciato, tutorial su misura) e `giochi/raccolto/` (piazzamento lavoratori stile Everdell / Raiders: luoghi, risorse, plance personali, dadi, edifici con costo e punti). Prove: `test/simula.gd` (regole), `test/clic.gd` (mossa in due clic, trascinamento, animazione), `strumenti/vetrina.gd` (griglia, pezzi, dadi, carte illustrate; con finestra).

## Interfaccia chiaro/scuro (richiesta 22)

- La cornice (menu, barra, pannelli, bottoni, campi, dialoghi) usa le due tavolozze `Stile.CHIARO` e `Stile.SCURO`, con gli stessi valori di `dashboard/public/style.css`. `Stile.ui` è quella attiva e `Stile.tema()` costruisce il Theme (varianti: Primario, Ghost, Piccolo, PrimarioPiccolo, Icona, Tab, Segmentate, Sollevato, Barra, Incassato, Pillola, PillolaTurno, PillolaInk, Dialogo, Etichetta, Attenuato, Tenue, Mono, Titolo, Codice).
- Caratteri: Schibsted Grotesk e Geist Mono (`Stile.font_ui`, `Stile.font_mono`). `Stile.prepara_caratteri()` rende Schibsted Grotesk il carattere di base anche per le scritte del piano.
- Il piano è del gioco e non cambia con chiaro/scuro. I suoi colori sono `PIANO_*` e `FONDO_TAVOLO`.
- All'avvio vale prima `--interfaccia chiaro|scuro` (o `?interfaccia=` nel web, passato dalla dashboard), poi la scelta ricordata per il gioco (`user://interfaccia.json`), poi il sistema. Si cambia da ⋯ e dal piede del menu.
- Le schermate di prova si fanno con `--mostra altro` (menu ⋯ aperto) e `--mostra fine` (dialogo di fine partita).

## Giochi di sole carte (richiesta 16, M12)

- **Regole** (`nucleo/regole.gd`, statiche): `segna(stato, g, "fuori" | "eliminato" | "protetto" | "")`, `segno_di`, `in_gioco`, `prossimo_in_gioco(stato, g, verso)` (il giro salta chi è uscito), `distanza_cerchio(stato, a, b)` (solo chi è in gioco), `squadra_di(stato, g)` con `stato.squadre = [[0, 2], [1, 3]]`. `apri_finestra(..., primo = true)`: "il primo che clicca vince" (Uno!); le AI rispondono dopo 0,7-2,2 s, la barra in basso si svuota nei secondi della finestra.
- **Segni sul giocatore**: con `segni_giocatori` nello stato, le targhe e i riquadri degli altri si spengono ("fuori dal round", "eliminato" con il ruolo scoperto) o mostrano lo scudo (protetto).
- **Zone nuove**: `davanti` (una fila di carte scoperte per giocatore, `somma: true` per Flip 7), `nemico` (carta grande con `vita` e `attacco`, `castello`: chiave del numero di carte sotto), `fiche` (`[{stelle 1-6, colore}]`), `cerchio` (posti in cerchio, `[{vita, vita_max, personaggio, carte}]`, `portata` per "a tiro", ruoli da `stato.ruoli`). La zona `carta` accetta `colore` (anello del colore attivo) e `verso` (freccia del giro, 1 o -1).
- **Carte**: `classica` con `icona_tipo` (icona d'angolo in basso a sinistra) e `colore_bordo` (bordo per famiglia); `schizzo` con `colore_tipo` (fascia lungo il bordo).
- **Catalogo**: tavoli `carte` e `cerchio` (`componenti/tavoli/carte.png`, `cerchio.png`; esempi in `strumenti/catalogo.gd`).
- **Richiesta 17, carte**: stile `illustrata` (l'immagine riempie la carta, fascia `artista`, `icona_tipo`); `orizzontale: true` su qualunque carta (disegnata girata di 90°: nelle file serve spazio in più); carta a due facce con `retro` (la faccia potenziata) e `girata: true` (testo in verde).
- **Etichette del tavolo**: le scritte in `PIANO_TENUE` ("Mazzo · 23", "Scarti", "Fiche") vanno sempre nella targhetta scura, con o senza tema.
- **Richiesta 17, strutture**: zone `piramide_carte` (righe dall'alto, `null` = presa; libera se nessuna carta della riga sotto la copre, o `libera`), `inseguimento` (`{caselle, pos: [a, b], segni}`, distanza sotto), `tessere_fila` (`[{terreni: [c, c], corone: [n, n], numero, re}]`); pezzo con `pila: N` (Hive) e `simbolo` al centro; la zona `carta` rispetta `scala`.
- **Richiesta 17, mappe**: `esagoni` con `colonne`/`righe` (campo rettangolare), `settori` (colonne di confine), `attivo`, `nomi_settori`; `regioni` con `mare`, `coste` ({nome: [dx, dy]}) e `ordini` ([{da, a, tipo: muovi|sostieni|tieni, esito, giocatore}]); zone `borsa` ({prezzi, zone, segnalini}) e `tabella` ({colonne, righe, acceso}).
- **Richiesta 17, momenti**: zone `anello_tessere` ({tessere, pedina}, `scelte`), `combattimento` ({righe: [{giocatore, eroe, nemici}], boss}), `taccuino` ({sezioni, colonne, segni}); `cerchio` con `squadra`, `voti`, `voti_scoperti`; plancia con `schermo: true` (agli altri il paravento).
