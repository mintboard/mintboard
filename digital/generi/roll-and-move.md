# Roll & move — modello `giochi/corsa`

**Cos'è**: tiri e avanzi su un percorso; le caselle hanno effetti. Esempi: Monopoly, Magical Athlete, Il gioco dell'oca, Camel Up (con scommesse).

## Stato
`posizioni[g]`, `dadi` (`[{facce, valore, colore}]`), `segni` (`{"casella": "+3"}` per mostrare gli effetti), carte/poteri a uso singolo nelle `plance`.

## Mosse
"Tira" come `{"zona": "dadi", "indice": 0}` (si clicca il dado). Le scelte vere stanno **prima** o **dopo** il tiro: usare un potere, scegliere quale pedina muovere (Camel Up, Magical Athlete con personaggi), comprare la casella (Monopoly: fase "compra/rifiuta" dopo il movimento). Senza scelte il gioco è solo fortuna: aggiungine almeno una.

## Tavolo
`tracciato` (`caselle`, `per_riga` per la serpentina, `segni` per le scritte), `dadi`, `plancia` per soldi/poteri. Per un anello stile Monopoly usa una `griglia` con le caselle sul bordo o `mappa` con i nodi in cerchio.

## Dadi
Tira sempre con `lancia(stato.dadi, rng)`: il dado rotola, e con il tasto destro il designer può forzare un risultato per provare le situazioni (la mossa si rigioca con quel valore).

## Percorsi dei giochi famosi (ricerca R2, 2026-11-29)

| Gioco | Caselle | Forma | Effetti sulle caselle | Come si legge |
|---|---|---|---|---|
| Gioco dell'oca | 63 | spirale verso il centro | oche (rifai il tiro: 5, 9, 14, 18, 23, 27, 32, 36, 41, 45, 50, 54, 59), ponte 6 → 12, locanda 19 (fermo un turno), pozzo 31 e prigione 52 (fermo finché arriva un altro), labirinto 42 → indietro, morte 58 → si ricomincia, arrivo 63 esatto (l'eccesso si conta all'indietro) | ogni casella speciale ha un disegno grande e il suo numero; le oche si ripetono ogni 9 (5 e 4 passi) |
| Serpenti e scale | 100 | griglia 10×10 a serpentina | scala = sali a una casella lontana, serpente = scendi | la destinazione è **disegnata**: si vede dove porta prima di tirare |
| Magical Athlete | circa 30 (non verificato) | pista a due facce: tranquilla (nessun effetto) o selvaggia | freccia (muovi ancora di N avanti o indietro, senza attivare i poteri), sasso (cadi: al turno dopo ti rialzi invece di muovere), stella (1 punto) | pochi simboli, sempre uguali; la difficoltà sta nei poteri dei corridori, non nelle caselle |
| Camel Up | 16 | anello attorno alla piramide | i cammelli sulla stessa casella si **impilano** e chi è sotto porta chi sta sopra; ogni giocatore posa una tessera spettatore: oasi (+1) o miraggio (−1), e chi l'ha posata guadagna 1 moneta quando qualcuno ci finisce | le tessere le mettono i giocatori: il percorso cambia durante la partita |
| Heat | variabile per circuito (pista a 2 corsie) | circuito chiuso, 1-3 giri | curve con il **limite di velocità** stampato (chi lo supera paga calore), scia (dietro a un'auto avanzi di 2 in più), condizioni di gara su alcuni settori (meteo, asfalto) | il cartello della curva è il numero più grande del tabellone; la linea della curva attraversa la pista |

**Lezione**: il percorso è interessante quando l'effetto si vede **prima** di tirare (dove porta, quanto costa) e quando il giocatore ha una scelta (quale pedina, quanta velocità, dove posare la tessera). Le caselle senza effetto servono: un percorso tutto speciale non si legge più.

## Effetti tipici da proporre in chat

Il co-designer li propone come menù ("quali caselle vuoi?"), poi chiede numero e posizione. Il colore della famiglia è sempre uguale, così si leggono a colpo d'occhio.

| Famiglia (colore) | Effetto | Esempio | Parametri |
|---|---|---|---|
| Avanti (verde) | avanza di N | oasi, freccia avanti | `valore` |
| | vai alla casella X | ponte, scala, scorciatoia | `a` (si disegna la freccia fino a lì) |
| | rifai il tiro | oca | — |
| | scia: +N se sei dietro a un altro | Heat | `valore` |
| Indietro (rosso) | torna indietro di N | miraggio, freccia indietro | `valore` |
| | torna alla casella X | serpente, labirinto | `a` |
| | ricomincia dalla partenza | morte | — |
| Fermo (arancio) | salti N turni | locanda, sasso | `turni` |
| | fermo finché arriva un altro (che resta al tuo posto) | pozzo, prigione | — |
| | limite di velocità: chi passa più veloce paga | curva di Heat | `limite`, `penalita` |
| Premio (blu) | guadagna o paga monete / punti | stella, tassa | `valore`, `risorsa` |
| | pesca una carta (evento, potere) | caselle "?" | `mazzo` |
| Speciale (viola) | scambia posto con un altro | — | `chi` (primo, ultimo, a scelta) |
| | bivio: scegli la strada | percorso con rami | `rami` |
| | arrivo esatto, l'eccesso torna indietro | oca | — |
| Posata dai giocatori | tessera con effetto + premio a chi l'ha messa | Camel Up | `effetto`, `premio_a` |

Regola: **un solo effetto per movimento** (una casella che manda su un'altra casella speciale non la attiva), salvo che il designer chieda la catena.

## Errori tipici
Effetti a catena infiniti (una casella che rimanda a una casella che rimanda...): applica un solo effetto per movimento; tiro extra senza limite.
