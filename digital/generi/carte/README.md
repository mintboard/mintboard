# Anatomia delle carte per tipo di mazzo

L'AI editor di Carte legge **un solo file** di questa cartella: quello del tipo che l'utente sta creando. Serve a fare le domande giuste, nell'ordine giusto, con proposte pronte.

## Come si usa
1. Se il tipo non è noto, chiedi: "Che carte stai facendo?" e proponi i tipi della tabella sotto.
2. Apri il file del tipo. Segui **Domande, in ordine**: una domanda per volta, ognuna con le sue proposte (bottoni). Salta quelle già risposte (vedi M62.25).
3. Non fare mai le domande in **Da non chiedere**.
4. Usa **Campi** per il modello della carta e **Aspetto** per la posizione degli elementi.
5. I giochi d'esempio servono solo a capire il tipo: non citarli all'utente come modelli da copiare.

## Formato di ogni file
`Cos'è` (1 riga) · `Campi` (tabella: campo, obbligatorio, valori tipici) · `Quantità` · `Aspetto` · `Esempi` (interni) · `Domande, in ordine` (tabella: domanda, proposte) · `Da non chiedere` · `Regola del gioco` (file in `../` con la logica).
In inglese: la tabella gemella `## Questions, in order` (stessi numeri). Se manca, si usa quella italiana.

## Tipi
| File | Tipo | Riconoscilo da |
|---|---|---|
| prese.md | Prese | numeri + semi, nessun testo |
| scarto.md | Scarto / combinazioni | liberarsi della mano, scale e coppie |
| deck-building.md | Deck building | costo per comprare, effetto |
| tableau.md | Tableau building | costo, effetto, punti vittoria |
| motore-simbolo.md | Carte motore con simbolo grande | costo + un simbolo di potere |
| set-collection.md | Collezione | famiglie da raccogliere, punteggi per set |
| obiettivi.md | Obiettivi | una riga d'obiettivo o una rotta |
| eventi.md | Eventi | pescate dal gioco, cambiano la situazione |
| ruoli.md | Ruoli e personaggi | uno per giocatore, potere fisso |
| lcg.md | LCG / TCG | tipi di carta, fazioni, statistiche, parole chiave |
| party.md | Party game | solo testo |

Un gioco può avere più mazzi di tipi diversi (es. carte tableau + carte obiettivo): un file per mazzo.
