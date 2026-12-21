# Mappe a territori equilibrate — ricerca R8 (2026-11-29)

**A cosa serve**: il co-designer la usa quando un designer disegna una mappa a territori (controllo dell'area, guerra, maggioranze); il motore la usa per il **rapporto di equilibrio** del modo Territori dell'editor. Si legge insieme a [controllo-territorio.md](controllo-territorio.md).

## Come fanno i giochi famosi

| Gioco | Com'è fatta la mappa | Il trucco di equilibrio |
|---|---|---|
| Risiko / Risk | 42 territori in 6 continenti | il **bonus** del continente segue quanti ingressi ha da difendere, non quanti territori: Oceania 4 territori e 1 ingresso = +2; Sud America 4 e 2 ingressi = +2; Africa 6 e 3 = +3; Nord America 9 e 3 = +5; Europa 7 e 4 = +5; Asia 12 e 5 = +7 |
| Pandemic | 48 città, 4 colori da 12, quasi tutte con 2-5 collegamenti | ogni colore ha lo stesso numero di città; i collegamenti che attraversano gli oceani (e il bordo della mappa) impediscono che una zona resti isolata |
| Rebirth | esagoni con un tipo stampato, due facce (base e avanzata) | la faccia avanzata cambia la forma dei gruppi da completare: stessa regola, nuova mappa (dettagli in `ricerca/tabelloni/rebirth.md`) |
| Small World | 4 mappe, una per 2, 3, 4 e 5 giocatori | la mappa **si restringe con i giocatori**: lo spazio per giocatore resta simile e lo scontro arriva sempre presto (numero di regioni per mappa: non verificato) |
| Inis | territori-tessera che si aggiungono esplorando | la mappa cresce durante la partita, quindi nessuno parte con un angolo già comodo |
| Root | 12 radure, 4 per seme (volpe, coniglio, topo), 4 negli angoli | gli angoli sono le partenze; la faccia "inverno" mescola i semi delle radure a ogni partita, così nessun seme è sempre nello stesso posto |
| Arcs | 6 gruppi da 3 pianeti, ognuno con una porta che lo collega al centro | con 4 giocatori si toglie 1 gruppo, con 2-3 se ne tolgono 2: la mappa è un cerchio senza bordi favoriti |
| Catan | 19 esagoni, gettoni da 2 a 12 | 6 e 8 mai vicini; mai due esagoni uguali vicini; ogni risorsa con una somma di probabilità simile; la posa iniziale a serpentina (1-2-3-3-2-1) compensa chi sceglie per primo |

## Regole pratiche (il co-designer le propone in chat)

1. **Regioni per giocatore**: tra 6 e 10 per giocatore a inizio partita. Sotto le 6 ci si scontra subito, sopra le 10 si gioca da soli. Se il gioco va da 2 a 5 giocatori, fai più mappe o togli zone (Small World, Arcs).
2. **Vicini**: ogni regione ha da 2 a 5 vicine. Una regione con 1 vicina è una fortezza, con 6 o più è un incrocio impossibile da tenere.
3. **Gruppi (continenti)**: 4-7 gruppi. Il bonus di un gruppo è circa il numero di **ingressi** (regioni del gruppo che confinano con l'esterno) più un punto ogni 4-5 regioni.
4. **Strozzature**: al massimo una o due regioni-ponte tra due parti della mappa. Ogni strozzatura deve avere un'alternativa, anche lunga: un passaggio via mare o una tratta.
5. **Partenze**: ogni giocatore deve avere la stessa distanza dal centro, gli stessi vicini e un gruppo facile vicino. Se non si riesce, si compensa: chi sceglie per ultimo prende di più, oppure si posa a serpentina.
6. **Simmetria nascosta**: meglio una mappa diversa ma "pesata" allo stesso modo di una mappa a specchio. I giocatori la sentono più viva.
7. **Mappe vere** (Europa, Italia, il mondo): i confini veri sono squilibrati. Accorpa le regioni piccole, dividi le grandi, aggiungi collegamenti via mare. I continenti di Risiko non sono i continenti dei geografi.

## Controlli del rapporto di equilibrio (calcolati dal motore)

| Controllo | Come si calcola | Verde | Giallo / rosso |
|---|---|---|---|
| Regioni per giocatore | regioni ÷ giocatori (per ogni numero di giocatori ammesso) | 6-10 | sotto 5 o sopra 12 |
| Vicini | per ogni regione il numero di confini | 2-5 | 1 (fortezza) o 6+ (incrocio): elenca quali |
| Collegata | dalla prima regione si raggiungono tutte (visita in ampiezza) | sì | regioni isolate: elenca quali |
| Strozzature | regioni che, tolte, spezzano la mappa in due (punti di articolazione) | 0-2 | 3 o più |
| Gruppi | per ogni gruppo: regioni, ingressi, bonus | bonus ≈ ingressi + regioni ÷ 5 (±1) | bonus troppo alto o basso rispetto alla formula: "facile da tenere" o "difficile da tenere" |
| Partenze | per ogni partenza: vicini, distanza media dalle altre regioni, regioni raggiungibili in 2 passi prima degli altri | differenza tra le partenze sotto il 20% | sopra il 20%: dì quale partenza è avvantaggiata e di quanto |
| Risorse (se le regioni producono) | somma per tipo; per gli esagoni a numero anche la probabilità | tipi entro il ±15% | un tipo raro o abbondante |

Il rapporto si scrive a parole semplici, con le **stesse frasi in chat e nell'editor**. Modelli, `{…}` = valori calcolati:

| Controllo | Verde | Giallo / rosso |
|---|---|---|
| Regioni per giocatore | "Con {n} giocatori ci sono {r} regioni a testa: va bene." | "Con {n} giocatori ci sono solo {r} regioni a testa: lo scontro arriva subito. Togli giocatori o aggiungi regioni." · "Con {n} giocatori ci sono {r} regioni a testa: troppo spazio, ognuno gioca da solo. Togli qualche regione." |
| Vicini | "Ogni regione ha da 2 a 5 vicine: va bene." | "{regione} ha una sola vicina: è una fortezza." · "{regione} ha {k} vicine: è un incrocio difficile da tenere." |
| Collegata | "Da ogni regione si arriva a tutte le altre." | "{regioni} non sono collegate al resto: aggiungi un confine o una rotta." |
| Strozzature | "Nessuna strozzatura." · "Una sola strozzatura: {regione}." | "{k} strozzature ({regioni}): chi le prende divide la mappa. Aggiungi un passaggio alternativo." |
| Gruppi | "{gruppo}: {r} regioni, {i} ingressi, bonus +{b}: giusto." | "{gruppo} si tiene con {i} ingressi: il bonus +{b} è alto, prova +{c}." · "{gruppo} ha {i} ingressi da difendere: il bonus +{b} è basso, prova +{c}." |
| Partenze | "Le partenze sono alla pari." | "La partenza {colore} ha {k} vicine, le altre {m}: è avvantaggiata del {p}%." |
| Risorse | "Le risorse sono distribuite in modo simile." | "{risorsa} è rara ({p}% sotto la media): aggiungine o alzane i numeri." · "{risorsa} è abbondante ({p}% sopra la media)." |

`{c}` (bonus consigliato) = ingressi + regioni ÷ 5, arrotondato.

## Mappe vere: fonte libera

- **Natural Earth** (naturalearthdata.com): confini di nazioni, regioni, coste, fiumi e laghi a tre scale (1:10m, 1:50m, 1:110m). **Pubblico dominio**: si usa anche nei prodotti commerciali, senza permesso e senza obbligo di citarla. Il file da usare: *Admin 0 – Countries* (nazioni) e *Admin 1 – States, Provinces* (regioni). I confini sono quelli **di fatto** (chi controlla il territorio); ci sono varianti per punti di vista nazionali.
- Già convertiti: il pacchetto `world-atlas` (TopoJSON alle tre scale) e `datasets/geo-countries` (GeoJSON, licenza PDDL, pubblico dominio).
- Per il motore: si prende il contorno, si semplifica (poche decine di punti per regione), si calcolano i centri per le etichette e i vicini dai confini in comune. Il designer poi accorpa o divide le regioni secondo le regole qui sopra.

## Fonti
- https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/ — Admin 0, termini d'uso (pubblico dominio)
- https://github.com/datasets/geo-countries — GeoJSON delle nazioni da Natural Earth, PDDL
- https://www.npmjs.com/package/world-atlas — TopoJSON 1:110m, 1:50m, 1:10m
- https://en.wikipedia.org/wiki/Arcs_(board_game) e https://officialgamerules.org/game-rules/arcs/ — 6 gruppi da 3 pianeti e una porta; gruppi tolti con meno giocatori
- https://cdn.svc.asmodee.net/staging-daysofwonder/uploads/2024/07/7901-SW-rules-EN-2018_lowres.pdf — regolamento di Small World (una mappa per numero di giocatori)
- schede di questa ricerca: `ricerca/schede/catan.md`, `pandemic.md`, `rebirth.md`, `inis.md`, `small-world.md`; `ricerca/tabelloni/root.md`
- bonus e continenti di Risiko: regolamento del gioco (dati noti, non riletti in questa sessione)
