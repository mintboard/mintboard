# Problemi del tavolo vero

> Per il co-designer. Un gioco può essere bilanciato e funzionare sulla carta, ma al tavolo annoiare o affaticare: troppi lanci, troppa attesa, un conteggio finale da mezz'ora, una manutenzione che nessuno vuole fare. Questa scheda dice **cosa misurare nel log delle partite simulate**, **quando avvisare** e **quali rimedi proporre**. Le soglie sono **indicative**: sono stime ragionate a partire da fonti di game design e da giochi noti (vedi "Da dove vengono le soglie" e "Fonti"), non dati di ricerca. Vanno tarate sul target (sezione "Le soglie cambiano col peso").

## Come si usa

1. Dopo ogni lotto di partite simulate, leggi le misure del log (tabella riassuntiva in fondo). Usa la **mediana** sulle partite, non la singola partita.
2. Confronta con le fasce **ok / attenzione / problema**, già corrette per peso, durata e target del gioco.
3. Avvisa solo su **attenzione** e **problema**, con la frase-tipo: numero misurato, perché pesa al tavolo, 2-3 rimedi. Massimo 3 avvisi alla volta, dal più grave.
4. Ricorda al designer che Mintboard in digitale automatizza molto (lanci, upkeep, conteggio): l'avviso riguarda **la versione al tavolo** o la stampa del prototipo. Se il gioco nasce solo digitale, abbassa la gravità di upkeep e conteggio, non quella di downtime e AP.
5. Una soglia superata non è un errore: è un prezzo. Se il designer lo vuole pagare (es. un "gioco da serata" pesante), annotalo e non ripetere l'avviso.

## Ipotesi di tempo per azione (per stimare i minuti)

Il log conta azioni, non secondi. Per convertire, usa questi tempi medi **stimati** (giocatori che conoscono già il gioco; prima partita: moltiplica per 1,5-2):

| Operazione nel log | Secondi stimati | Note |
|---|---|---|
| Lancio di dado (lancio + lettura + applicazione semplice) | 5 | ogni lancio, anche con più dadi insieme |
| Lancio con confronto o tabella (attacco/difesa, tabella risultati) | 10 | Risk, wargame |
| Pescata di una carta | 3 | +5 se va letta ad alta voce |
| Spostamento di un pezzo | 3 | +2 per ogni casella contata |
| Scambio/pagamento di risorse | 4 | per transazione |
| Decisione semplice (2-3 opzioni chiare) | 10 | |
| Decisione media (4-8 opzioni) | 25 | |
| Decisione complessa (molte opzioni, combinazioni, calcolo) | 60 | base dell'analysis paralysis |
| Lettura di una carta nuova / testo di evento | 10 | |
| Operazione di manutenzione (rifornire, spostare segnalino, girare carte) | 4 | per singolo pezzo o gesto |
| Voce del conteggio finale, per giocatore | 20 | contare, sommare, scrivere |

Tempo stimato di un turno = somma delle operazioni del turno. Tempo di attesa = somma dei turni degli altri giocatori fra due turni dello stesso giocatore.

## 1. Azioni ripetitive (lanci, pescate, spostamenti)

**Il problema.** Un gesto ripetuto senza una scelta dentro diventa rito: il giocatore esegue, non gioca. Jamey Stegmaier racconta che in Euphoria il lancio dei dadi era diventato poco emozionante finché non ha aggiunto i doppi che danno un turno extra (fonte 3). Il proprietario di Mintboard considera noiosi **100-200 lanci a partita**.

**Cosa misurare dal log**

- `lanci_totali` a partita e `lanci_per_giocatore_ora` (lanci del giocatore / durata stimata in ore).
- `quota_lanci_senza_scelta`: lanci il cui esito viene solo applicato (nessuna decisione prima o dopo, nessun push-your-luck, nessun reroll).
- `ripetizioni_consecutive`: la stessa azione (stesso tipo, stesso giocatore) ripetuta più di N volte di fila.
- `pescate_totali`, `spostamenti_unitari_totali` (un pezzo di una casella = 1).

**Soglie indicative** (gioco di 60-90 minuti, 3-4 giocatori)

| Misura | Ok | Attenzione | Problema | Origine |
|---|---|---|---|---|
| Lanci a partita (totali) | ≤ 60 | 61-120 | > 120 (il proprietario: 100-200 è noioso) | stima del proprietario + ragionamento |
| Lanci per giocatore per ora | ≤ 20 | 21-40 | > 40 | stima |
| Quota di lanci senza scelta | ≤ 30% | 31-60% | > 60% | stima |
| Stessa azione ripetuta di fila | ≤ 3 | 4-6 | > 6 | stima |
| Spostamenti unitari per turno | ≤ 4 | 5-10 | > 10 | stima |

**Giochi d'esempio**

| Gioco | Buono o cattivo | Perché |
|---|---|---|
| Monopoly | cattivo | si lancia a ogni turno e il lancio decide quasi tutto; partite lunghe con molti lanci senza scelta. Le simulazioni amatoriali danno ordini di grandezza oltre i 100 lanci (dato non verificato, fonte 16) |
| Risk | cattivo al tavolo | le battaglie si risolvono a colpi di lanci ripetuti attacco/difesa, spesso decine per turno nelle fasi di guerra (stima) |
| Catan | buono | un solo lancio per turno, ma riguarda tutti: ognuno guarda il dado perché può produrre (citato da Stegmaier come esempio di coinvolgimento fuori turno, fonte 3) |
| Quacks of Quedlinburg / Can't Stop | buono | molte estrazioni/lanci, ma ognuno è una scelta push-your-luck: il gesto ripetuto porta tensione |

**Rimedi tipici**

- **Raggruppare**: un lancio di più dadi insieme al posto di tanti lanci singoli (risolvere la battaglia in un colpo).
- **Dare una scelta al lancio**: reroll, assegnare i dadi (dice placement), fermarsi o rischiare.
- **Sostituire il dado con carte** o con un mazzo di esiti (meno lanci, distribuzione controllata).
- **Risultati deterministici** sotto una soglia ("se hai il doppio della forza, vinci senza tirare").
- **Spostamenti per destinazione**, non per caselle; limitare il numero di pezzi mossi per turno.
- **Automazione digitale** del gesto meccanico (in Mintboard il lancio può essere un click), ma resta il problema dell'esito senza scelta.

**Frase-tipo**

> «Attenzione: circa 140 lanci di dado a partita (35 per giocatore all'ora) e 7 lanci su 10 non hanno una scelta dentro: al tavolo rischia di diventare un rito noioso. Si può risolvere ogni battaglia con un solo lancio di più dadi, oppure aggiungere un reroll a pagamento.»

## 2. Tempi morti tra un turno e l'altro (downtime e analysis paralysis)

**Il problema.** Il downtime è il tempo che passi ad aspettare il tuo turno; il glossario di BoardGameGeek lega l'analysis paralysis (AP) all'aumento del downtime oltre un livello accettabile (fonte 1). Il downtime cresce con il **numero di giocatori** (in turni sequenziali l'attesa è circa proporzionale a giocatori - 1) e con il **numero di opzioni** per turno. Stegmaier: la soluzione è il coinvolgimento quando non è il tuo turno (fonte 3).

**Cosa misurare dal log**

- `opzioni_legali_per_turno` (mediana e 90° percentile): il simulatore le conosce già.
- `tempo_turno_stimato` = somma delle operazioni del turno (tabella dei secondi), con decisione semplice/media/complessa in base alle opzioni legali (≤ 3 / 4-8 / > 8).
- `attesa_stimata` = somma dei turni degli altri fra due turni dello stesso giocatore, per numero di giocatori (2, 3, 4, 5...).
- `quota_tempo_coinvolto`: frazione dei turni altrui in cui il giocatore fermo fa qualcosa (riceve risorse, reagisce, sceglie, vota, usa un'azione secondaria).
- `turni_senza_scelta`: turni in cui il giocatore ha una sola opzione legale (attesa per niente).

**Soglie indicative**

| Misura | Ok | Attenzione | Problema | Origine |
|---|---|---|---|---|
| Attesa stimata fra due turni propri | ≤ 2 min | 2-5 min | > 5 min | stima ragionata (vedi sotto) |
| Attesa nel caso peggiore (90° percentile) | ≤ 4 min | 4-8 min | > 8 min | stima |
| Opzioni legali per turno (mediana) | ≤ 8 | 9-20 | > 20 | stima; League of Gamemakers suggerisce di tagliare le opzioni (es. da 11 a 3), fonte 5 |
| Quota di turni altrui con coinvolgimento | ≥ 50% | 20-49% | < 20% | stima |
| Turni senza scelta | ≤ 5% | 6-15% | > 15% | stima |

Come leggere le fasce: con 3 altri giocatori e turni da 40 secondi l'attesa è 2 minuti (ok); con 5 altri giocatori e turni da 90 secondi diventa 7,5 minuti (problema). Al cambiare del numero di giocatori la stessa meccanica passa di fascia: **calcola l'attesa per ogni numero di giocatori supportato** e avvisa sul peggiore.

**Giochi d'esempio**

| Gioco | Buono o cattivo | Perché |
|---|---|---|
| 7 Wonders | buono | tutti scelgono la carta insieme e la rivelano insieme: l'attesa non cresce con i giocatori (3-7) |
| Race for the Galaxy | buono | selezione dei ruoli simultanea, citata da League of Gamemakers come rimedio all'AP (fonte 5) |
| Twilight Imperium 4 | cattivo per downtime (ma accettato dal pubblico) | 240-360 minuti dichiarati per 3-6 giocatori (fonte 21); le azioni secondarie delle carte strategia tengono coinvolti gli altri, ma l'attesa resta lunga; le guide della community propongono una clessidra da 3 minuti (fonte 21) |
| Catan | buono | il lancio di ognuno fa produrre tutti, e gli scambi coinvolgono chi non è di turno (fonte 3) |

**Rimedi tipici**

- **Azioni simultanee** (scelta coperta e rivelazione insieme).
- **Turni corti**: poche azioni per turno, turno spezzato in micro-decisioni (Stegmaier, fonte 3; League of Gamemakers, fonte 5).
- **Fasi**: dividere il turno in passi (Dominion: azione poi acquisto, fonte 5).
- **Meno opzioni visibili**: mano limitata, mercato ridotto, informazione nascosta (nessuna mossa "perfetta" da calcolare, fonte 5).
- **Stabilità tra un turno e l'altro**: se il tabellone cambia poco, il giocatore pianifica durante il turno altrui (fonte 5).
- **Coinvolgimento fuori turno**: reazioni, azioni secondarie per tutti, produzione condivisa, scambi.
- **Limite di tempo** (clessidra) come regola opzionale.
- **Togliere calcoli**: tracciati e segnalini al posto di somme a mente (fonte 5).

**Frase-tipo**

> «Attenzione: in 5 giocatori l'attesa stimata fra due tuoi turni è di circa 6 minuti (turni da 90 secondi, 14 opzioni legali in media). In 3 giocatori va bene. Si può far scegliere a tutti insieme la carta azione e risolvere in ordine, oppure dare un'azione secondaria agli altri quando qualcuno usa la sua.»

## 3. Conteggio finale complesso

**Il problema.** Alla fine tutti aspettano il conteggio: tante voci, moltiplicazioni, maggioranze da confrontare. Un conteggio lungo spegne il finale proprio quando la tensione dovrebbe essere massima.

**Cosa misurare dal log**

- `voci_conteggio`: numero di categorie distinte che danno punti a fine partita (righe del segnapunti).
- `operazioni_conteggio`: numero di elementi da contare per giocatore (ogni tessera, carta, adiacenza conta 1).
- `voci_con_calcolo`: voci che richiedono moltiplicazioni, tabelle, quadrati, confronti fra giocatori (maggioranze).
- `quota_punti_a_fine_partita`: punti assegnati solo alla fine / punti totali. Alta = conteggio lungo e partita illeggibile durante il gioco.
- `tempo_conteggio_stimato` = voci × giocatori × 20 s (dalla tabella dei secondi), più 5 s per ogni operazione oltre la decima.

**Soglie indicative**

| Misura | Ok | Attenzione | Problema | Origine |
|---|---|---|---|---|
| Voci nel conteggio finale | ≤ 4 | 5-8 (serve un blocchetto) | > 8 | stima; 7 Wonders ha 7 voci e un blocchetto dedicato (fonte 18) |
| Voci con calcolo non banale | ≤ 1 | 2-3 | > 3 | stima |
| Elementi da contare per giocatore | ≤ 20 | 21-50 | > 50 | stima |
| Quota di punti assegnati solo alla fine | ≤ 40% | 41-70% | > 70% | stima |
| Tempo di conteggio stimato | ≤ 3 min | 3-8 min | > 8 min | stima |

**Giochi d'esempio**

| Gioco | Buono o cattivo | Perché |
|---|---|---|
| Ticket to Ride | buono | i punti delle tratte si segnano sul tracciato mentre si gioca: alla fine restano biglietti e tratta più lunga |
| 7 Wonders | medio | 7 categorie (militare, monete, meraviglia, civili, scienza, commercio, gilde), la scienza è al quadrato più set da 7 punti (fonte 18); funziona grazie al blocchetto apposito |
| Agricola | pesante | molte categorie con tabelle a fasce (campi, pascoli, grano, ortaggi, pecore, cinghiali, bovini, più stanze, familiari, carte, mendicità), con malus per le categorie trascurate (fonte 17) |
| Terraforming Mars | pesante | TR + premi + traguardi + foreste + città (adiacenze) + punti sulle carte: molti piccoli elementi da contare (fonte 19) |

**Rimedi tipici**

- **Conteggio progressivo**: tracciato dei punti (scoretrack) aggiornato durante la partita; a fine partita restano poche voci.
- **Blocchetto segnapunti** con le voci nell'ordine giusto e le tabelle stampate.
- **Meno voci, più nette**: unire categorie simili, togliere quelle che spostano pochi punti.
- **Togliere calcoli**: tabelle precalcolate, niente quadrati e moltiplicazioni a mente.
- **App di supporto o conteggio automatico** in digitale (Mintboard lo fa gratis).
- **Punti visibili**: chi vince deve essere stimabile durante la partita, non scoperto alla fine.

**Frase-tipo**

> «Attenzione: il conteggio finale ha 10 voci, 3 con calcolo (maggioranze e quadrati), e l'80% dei punti arriva solo alla fine: al tavolo servono circa 10 minuti per contare. Si possono segnare subito sul tracciato i punti di edifici e missioni e lasciare alla fine solo 3-4 voci, con un blocchetto segnapunti.»

## 4. Manutenzione a ogni round (upkeep)

**Il problema.** Fra un round e l'altro c'è lavoro che non contiene decisioni: rifornire il mercato, spostare segnalini, girare carte, rimettere i lavoratori. Quando la manutenzione non è legata alle scelte, sembra solo lavoro d'ufficio. Arkham Horror seconda edizione è il caso tipico: fase di upkeep (ricaricare carte, regolare i cursori) e fase Mythos a ogni round; una recensione di Game Informer parla di meccaniche fiddly, durata lunghissima e partite da otto ore con gruppi grandi, e la terza edizione ha sostituito la fase Mythos (fonte 20).

**Cosa misurare dal log**

- `operazioni_upkeep_round`: gesti di manutenzione per round (ogni pezzo spostato, carta girata o pescata per rifornire, segnalino avanzato, reset = 1), separati da quelli dei turni.
- `tempo_upkeep_stimato` = operazioni × 4 s.
- `quota_upkeep_su_round` = tempo di upkeep / tempo totale del round.
- `upkeep_con_scelta`: operazioni di manutenzione in cui qualcuno decide qualcosa (es. quale carta scartare dal mercato).
- `setup_pezzi`: pezzi da piazzare prima della partita (misura gemella per la preparazione).

**Soglie indicative**

| Misura | Ok | Attenzione | Problema | Origine |
|---|---|---|---|---|
| Operazioni di upkeep per round (tutto il tavolo) | ≤ 8 | 9-20 | > 20 | stima |
| Tempo di upkeep per round | ≤ 45 s | 45 s-2 min | > 2 min | stima (operazioni × 4 s) |
| Quota del round spesa in upkeep | ≤ 10% | 11-20% | > 20% | stima |
| Pezzi da piazzare nel setup | ≤ 50 | 51-150 | > 150 | stima |

**Giochi d'esempio**

| Gioco | Buono o cattivo | Perché |
|---|---|---|
| Arkham Horror 2a ed. | cattivo | upkeep e Mythos a ogni round, molti stati da aggiornare; fase Mythos che lascia i giocatori distaccati (fonte 20) |
| Mage Knight | cattivo al tavolo, amato dagli esperti | preparazione lunga e partite lente segnalate dai recensori (fonte 22); fine round con molte carte e segnalini da rimettere a posto (stima) |
| Agricola | medio | a ogni round si riforniscono tutti gli spazi azione accumulabili: tanti piccoli gesti, ma brevi e legati alla scelta (quale spazio è diventato ricco) |
| Splendor | buono | il mercato si rifornisce con una carta quando ne prendi una: la manutenzione è dentro il turno, un gesto solo |

**Rimedi tipici**

- **Manutenzione dentro il turno**: chi prende rifornisce (un gesto, nessuna fase a parte).
- **Meno stati da aggiornare**: niente segnalini che avanzano da soli ogni round se non servono a una scelta.
- **Dare una scelta all'upkeep**: chi fa la manutenzione decide qualcosa (scarta, sceglie l'evento).
- **Componenti che fanno il lavoro**: tracciati, ruote, carte che si girano al posto di pezzi da contare.
- **Organizzazione fisica**: vassoi, plance che tengono il setup.
- **Automazione digitale** (in Mintboard l'upkeep è gratis; avvisa solo per la versione al tavolo).

**Frase-tipo**

> «Attenzione: a fine round ci sono circa 24 operazioni di manutenzione (rifornire 3 mercati, avanzare 6 segnalini, rimettere i lavoratori): quasi 2 minuti per round, il 25% del tempo. Si può far rifornire il mercato a chi prende la carta e togliere i segnalini che avanzano da soli.»

## 5. Troppi componenti o troppe regole da ricordare (fiddliness)

**Il problema.** Un gioco è "fiddly" quando ha eccezioni alle regole generali (l'arrocco e l'en passant negli scacchi, fonte 7) o pezzi piccoli e numerosi da maneggiare (fonte 8). La complessità non è lo stesso problema: il Go è complesso ma non fiddly, perché tutto lo stato è visibile sul tavoliere (fonte 7). Il problema vero è ciò che **va ricordato a memoria**: effetti attivi, eccezioni, stati non segnati da un componente.

**Cosa misurare dal log**

- `effetti_attivi_per_giocatore`: effetti persistenti (carte giocate con abilità continue, bonus temporanei, condizioni) attivi contemporaneamente.
- `effetti_a_memoria`: effetti attivi che **non** hanno un componente fisico che li ricordi (si deduce dal modello del gioco: stato senza pezzo).
- `trigger_per_turno`: abilità che scattano in automatico ("quando...", "ogni volta che...") per turno; quelle dimenticate al tavolo sono errori.
- `eccezioni_regole`: regole che contraddicono una regola generale, contate nel regolamento (il co-designer le marca).
- `tipi_componenti` e `componenti_totali`; `segnalini_stato_distinti` (tipi di stato da tracciare).

**Soglie indicative**

| Misura | Ok | Attenzione | Problema | Origine |
|---|---|---|---|---|
| Effetti attivi per giocatore | ≤ 4 | 5-8 | > 8 | stima (memoria di lavoro limitata a pochi elementi) |
| Effetti a memoria (senza componente) | 0-1 | 2-3 | > 3 | stima |
| Trigger automatici per turno (tavolo) | ≤ 2 | 3-5 | > 5 | stima |
| Eccezioni nel regolamento | ≤ 3 | 4-8 | > 8 | stima; peso e target spostano molto questa soglia |
| Tipi di stato da tracciare | ≤ 4 | 5-8 | > 8 | stima |

**Giochi d'esempio**

| Gioco | Buono o cattivo | Perché |
|---|---|---|
| Go | buono | regole pochissime, tutto lo stato sul tavoliere (fonte 7) |
| Azul | buono | stato tutto visibile sulla plancia, nessun effetto a memoria |
| Sentinels of the Multiverse | fiddly | molte carte con effetti continui e trigger da ricordare; la community lo discute come caso di fiddliness (fonte 9) |
| Arkham Horror 2a ed. | fiddly | molti stati e regole speciali, citati come "fiddly mechanics" dalla critica (fonte 20) |

**Rimedi tipici**

- **Ogni stato ha un componente**: un segnalino sulla carta, una carta girata, un cubo sul tracciato.
- **Riferimenti rapidi**: schede riassuntive del turno, icone ricorrenti con un solo significato.
- **Effetti istantanei al posto di continui** dove possibile ("guadagna 2" invece di "finché è in gioco, +1").
- **Tagliare le eccezioni** o metterle sulle carte, non nel regolamento (la regola sta dove serve).
- **Introduzione graduale**: poche regole all'inizio, il resto entra a metà partita (fonte 5).
- **Automazione digitale** dei trigger (Mintboard non li dimentica; al tavolo sì).

**Frase-tipo**

> «Attenzione: a metà partita ogni giocatore ha in media 7 effetti attivi e 3 non hanno un segnalino che li ricordi; scattano circa 4 trigger automatici per turno. Al tavolo qualcuno se ne dimenticherà. Si può mettere un segnalino su ogni carta con effetto continuo e trasformare i bonus da "finché" in bonus immediati.»

## 6. Altri casi da controllare

| Caso | Cosa misurare dal log | Ok / Attenzione / Problema (indicativo) | Esempi | Rimedi | Frase-tipo |
|---|---|---|---|---|---|
| **Eliminazione del giocatore** | `minuti_da_eliminato` (tempo stimato fra l'eliminazione e la fine) e quota di partite con eliminazioni | ≤ 5 min o ≤ 10% della durata / 5-15 min / > 15 min | cattivo: Risk, Monopoly (chi va in bancarotta guarda); buono: Love Letter (round brevi, si rientra subito) | eliminazione solo vicino alla fine, partita che finisce alla prima eliminazione, ruolo per l'eliminato, round brevi | «Attenzione: il primo giocatore eliminato aspetta in media 25 minuti la fine della partita.» |
| **Kingmaking** | partite in cui un giocatore senza possibilità di vincere (fuori matematicamente, vedi simulatore) fa ancora mosse che cambiano il vincitore | ≤ 5% / 5-15% / > 15% | molto discusso nei giochi a 3; Root lo usa apertamente come racconto (Cole Wehrle, fonte 13) | punteggi nascosti, meno attacchi mirati, fine partita prima che si veda chi è fuori, oppure dichiararlo come parte del gioco (fonte 13, 14) | «Attenzione: nel 18% delle partite chi non può più vincere decide il vincitore.» |
| **Leader in fuga (runaway leader)** | turno da cui il futuro vincitore resta sempre primo, in % della partita | dopo il 70% / 40-70% / prima del 40% | Stegmaier insiste sui punti e sullo slancio dal primo turno (fonte 3); vedi `interazione.md` per catch-up | meccanismi di rimonta, punti nascosti, ultime ere che valgono di più | «Attenzione: in 6 partite su 10 il vincitore è primo già a un terzo della partita: chi è indietro si annoia.» |
| **Durata vs peso** | durata stimata della partita (somma dei turni + upkeep + conteggio) per numero di giocatori, confrontata col peso dichiarato | vedi sezione seguente | Twilight Imperium accetta 4-6 ore perché è un "evento"; un party game da 2 ore no | togliere round, abbassare la soglia di vittoria (la community di TI4 la riduce per accorciare, fonte 21) | «Attenzione: in 5 giocatori la partita stimata dura 150 minuti, troppo per un gioco per famiglie.» |
| **Turni del primo giro lenti** | tempo stimato dei primi 2 turni rispetto alla media | ≤ 1,5× / 1,5-2,5× / > 2,5× | Stegmaier: il primo gioco può sembrare "lungo e macchinoso" (fonte 3) | poche opzioni all'inizio, setup asimmetrico già pronto, "escalate gradually" (fonte 5) | «Attenzione: il primo turno di ognuno dura il triplo degli altri.» |

## Le soglie cambiano col peso, la durata e il target

Il peso BGG è un voto della community da 1 (leggero) a 5 (pesante), non definito con precisione da BGG stessa (fonte 10, 11). Su un campione di dati BGG il peso è correlato con la durata dichiarata dall'editore (circa 0,65, analisi amatoriale, fonte 12): i giochi pesanti durano di più e il loro pubblico tollera di più. Applica un moltiplicatore alle soglie (stima ragionata):

| Target | Peso BGG tipico | Durata tipica | Moltiplicatore soglie | Note |
|---|---|---|---|---|
| Party | 1,0-1,5 | 15-30 min | × 0,5 | downtime quasi zero, 1-3 voci di punteggio, niente upkeep, niente effetti a memoria |
| Famiglia | 1,5-2,3 | 30-60 min | × 0,75 | il conteggio deve stare in un blocchetto o su un tracciato; eliminazione da evitare |
| Gioco medio (gateway / "gamer" leggero) | 2,3-3,0 | 60-90 min | × 1 (le soglie della scheda) | riferimento base |
| Esperti | 3,0-4,0 | 90-180 min | × 1,5 | tollerano conteggi lunghi e upkeep, non un downtime oltre 5-6 min |
| Esperti, gioco "evento" | > 4,0 | 180+ min | × 2 | Twilight Imperium, Mage Knight; avvisa comunque per downtime e AP |

Regole d'uso:

- Il moltiplicatore si applica a **lanci, voci di conteggio, upkeep, effetti attivi, eccezioni**. Per il **downtime** usa al massimo × 1,25: anche gli esperti si annoiano ad aspettare (Stegmaier: «Downtime is a killer», fonte 3).
- Le misure "per partita" (lanci totali, pezzi di setup) vanno riportate alla durata: 120 lanci in 3 ore pesano meno di 120 lanci in 45 minuti. Preferisci le misure per ora o per round.
- **Numero di giocatori**: ricalcola il downtime per ogni numero supportato e segnala il numero di giocatori consigliato se oltre una certa soglia il gioco peggiora ("meglio in 2-4, in 5 l'attesa diventa lunga").
- **Durata indicativa per target**: party ≤ 30 min, famiglia ≤ 60 min, medio ≤ 90 min, esperti ≤ 180 min. Oltre: attenzione; oltre il doppio: problema (stima).

## Tabella riassuntiva per l'implementazione

Soglie per il gioco medio (peso 2,3-3,0, 60-90 min, 3-4 giocatori). Moltiplica per il fattore del target.

| Misura (dal log) | Come si calcola | Ok | Attenzione | Problema | Rimedio principale |
|---|---|---|---|---|---|
| `lanci_totali` | conteggio eventi di lancio (più dadi insieme = 1) | ≤ 60 | 61-120 | > 120 | raggruppare i lanci, dadi multipli, carte |
| `lanci_per_giocatore_ora` | lanci del giocatore / ore stimate | ≤ 20 | 21-40 | > 40 | idem |
| `quota_lanci_senza_scelta` | lanci senza decisione collegata / lanci | ≤ 30% | 31-60% | > 60% | reroll, assegnazione dei dadi, push-your-luck |
| `ripetizioni_consecutive` | massimo della stessa azione di fila | ≤ 3 | 4-6 | > 6 | azioni composte, spostamento per destinazione |
| `opzioni_legali_per_turno` | mediana | ≤ 8 | 9-20 | > 20 | limitare mano/mercato, fasi |
| `attesa_stimata` | somma turni altrui (secondi per azione) per n. giocatori | ≤ 2 min | 2-5 min | > 5 min | azioni simultanee, turni corti |
| `quota_tempo_coinvolto` | turni altrui con azione del giocatore fermo | ≥ 50% | 20-49% | < 20% | reazioni, azioni secondarie, scambi |
| `voci_conteggio` | categorie di punteggio finali | ≤ 4 | 5-8 | > 8 | conteggio progressivo, blocchetto |
| `quota_punti_a_fine_partita` | punti finali / punti totali | ≤ 40% | 41-70% | > 70% | segnapunti durante la partita |
| `tempo_conteggio_stimato` | voci × giocatori × 20 s | ≤ 3 min | 3-8 min | > 8 min | meno voci, tabelle, conteggio digitale |
| `operazioni_upkeep_round` | gesti di manutenzione per round | ≤ 8 | 9-20 | > 20 | manutenzione dentro il turno |
| `quota_upkeep_su_round` | tempo upkeep / tempo round | ≤ 10% | 11-20% | > 20% | togliere stati che avanzano da soli |
| `setup_pezzi` | pezzi piazzati prima della partita | ≤ 50 | 51-150 | > 150 | vassoi, setup a moduli |
| `effetti_attivi_per_giocatore` | effetti persistenti attivi (picco mediano) | ≤ 4 | 5-8 | > 8 | effetti istantanei |
| `effetti_a_memoria` | effetti senza componente fisico | 0-1 | 2-3 | > 3 | un segnalino per ogni stato |
| `trigger_per_turno` | abilità automatiche scattate per turno | ≤ 2 | 3-5 | > 5 | meno trigger, riferimenti rapidi |
| `minuti_da_eliminato` | tempo dall'eliminazione alla fine | ≤ 5 | 5-15 | > 15 | fine alla prima eliminazione |
| `quota_kingmaking` | partite in cui un escluso decide il vincitore | ≤ 5% | 5-15% | > 15% | punti nascosti, fine anticipata |
| `durata_stimata` | somma turni + upkeep + conteggio, per n. giocatori | entro la durata del target | fino a 1,5× | oltre 2× | togliere round, abbassare la soglia di vittoria |

## Da dove vengono le soglie

- **Verificato in fonte**: definizioni di downtime/AP (BGG, fonte 1), di fiddly (thread BGG/BGDF, fonte 7), i 10 rimedi all'AP (League of Gamemakers, fonte 5), l'idea "downtime is a killer" e i micro-turni (Stegmaier, fonte 3), le 7 categorie di 7 Wonders (fonte 18), le voci di Terraforming Mars (fonte 19), la critica a upkeep/Mythos di Arkham Horror 2a ed. (fonte 20), la durata ufficiale di TI4 240-360 min (fonte 21), la scala del peso BGG (fonti 10, 11), la correlazione peso-durata circa 0,65 (fonte 12, analisi amatoriale).
- **Stima del proprietario**: 100-200 lanci a partita sono noiosi.
- **Stima ragionata (non verificata)**: tutti i numeri delle fasce ok/attenzione/problema, i secondi per azione, i moltiplicatori per target, i numeri delle frasi-tipo. Sono ordini di grandezza da tarare con playtest reali: quando un playtest umano contraddice una soglia, vale il playtest.

## Fonti

1. BoardGameGeek, Glossary (voce "analysis paralysis", legata al downtime): https://boardgamegeek.com/wiki/page/Glossary
2. BoardGameGeek, wiki "Weight": https://boardgamegeek.com/wiki/page/weight
3. Jamey Stegmaier, "The Top 10 Things I Learned About Game Design in 2013", Stonemaier Games, 2013-12-29: https://stonemaiergames.com/?p=2809
4. League of Gamemakers, archivio articoli di game design (la Part 1 sull'AP non è stata letta): https://www.leagueofgamemakers.com/tag/game-design
5. Luke Laurie, "Designing Games to Prevent Analysis Paralysis – Part 2", League of Gamemakers, 2014-02-10: https://www.leagueofgamemakers.com/designing-games-to-prevent-analysis-paralysis-part-2
6. Games Precipice, "Dimensions of Games – Downtime": https://www.gamesprecipice.com/downtime/
7. BGDF, "Fiddly-ness: definition and design considerations": https://www.bgdf.com/forum/archive/archive-game-creation/topics-game-design/tigd-fiddly-ness-definition-and-design-consid
8. Critical-Hits Studios, rubrica sulla fiddliness delle regole: https://critical-hits.com//?p=386
9. Greater Than Games forum, "Is SotM too fiddly?": https://forums.greaterthangames.com/t/is-sotm-too-fiddly-well-it-made-the-list/11502
10. Tabletop Gaming, "What do board game weights mean?": https://www.tabletopgaming.co.uk/Features/what-do-board-game-weights-mean/
11. Meeple Mountain, "The Board Game Soapbox: Plumbing the Depths of Complexity": https://www.meeplemountain.com/articles/the-board-game-soapbox-plumbing-the-depths-of-complexity/
12. Analisi RPubs su dati BGG (correlazione peso-durata circa 0,65): https://rstudio-pubs-static.s3.amazonaws.com/1182600_de1821a7c9a94cb5b615188c76ce2262.html
13. Skeleton Code Machine, "Is kingmaking a problem to be solved?", 2024-05-15: https://www.skeletoncodemachine.com/p/kingmaking
14. The Thoughtful Gamer, "Losing Propositions: Kingmaking as a Design Challenge": https://thethoughtfulgamer.com/2017/09/16/losing-propositions/
15. Nielsen Norman Group, "Usability heuristics applied to board games": https://www.nngroup.com/articles/usability-heuristics-board-games/
16. Datascope Analytics, simulazione di Monopoly (circa 30 turni a testa prima che le proprietà siano tutte vendute, 4 giocatori): https://www.datascopeanalytics.com/blog/time-to-trade-on-the-monopoly-real-estate-market/
17. Agricola, punteggio (UltraBoardGames): https://ultraboardgames.com/agricola/scoring.php
18. 7 Wonders, categorie di punteggio (Dized): https://rules.dized.com/7-wonders/rule/scoring/category-scoring
19. Terraforming Mars, punteggio finale (Dized): https://rules.dized.com/terraforming-mars/rule/game-end-and-scoring/final-scoring
20. Game Informer, "The Return of Arkham Horror" (2a vs 3a edizione), 2018-10-19: https://gameinformer.com/column/top-of-the-table/2018/10/19/the-return-of-arkham-horror
21. Fantasy Flight Games, Twilight Imperium Fourth Edition (durata 240-360 min): https://fantasyflightgames.com/en/products/twilight-imperium-fourth-edition ; carte strategia: https://www.fantasyflightgames.com/en/news/2017/9/29/a-grand-strategy/
22. Recensioni di Mage Knight su preparazione e lentezza: https://www.quartertothree.com/fp/?p=42106 ; https://zatu.com/blogs/reviews/mage-knight-review
23. Libri di riferimento (non citati testualmente, letture di contesto): G. Engelstein e I. Shalev, *Building Blocks of Tabletop Game Design* (CRC Press, capitoli su struttura del turno, ordine di turno, incertezza); J. Selinker (a cura di), *Kobold Guide to Board Game Design*; J. Schell, *The Art of Game Design*; G. Elias, R. Garfield, K. R. Gutschera, *Characteristics of Games* (MIT Press).
