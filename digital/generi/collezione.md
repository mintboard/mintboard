# Collezione (set collection) — modello `giochi/gemmario`

**Cos'è**: raccogli insiemi di elementi per punti, sconti, poteri. Esempi: Splendor, Ticket to Ride (carte colore per le tratte), Sushi Go, Lost Cities.

## Stato
Banca di gettoni (`banca`), mercato di carte (`mercato` + `mazzo`), `plance[g]` con `risorse` (gettoni) e `carte` (con `bonus`, `punti`, `costo` dizionario).

## Mosse
- Prendere gettoni: bottoni con le combinazioni lecite (3 diversi / 2 uguali): generale ma limitato a poche combinazioni.
- Comprare: `{"zona": "mercato", "indice": i}` se `puo_comprare` (costo − sconti delle carte possedute).
- Ticket to Ride: zona `mappa` con nodi (città) e tratte (`lunghezza`, `colore`); conquistare una tratta = `{"zona": "mappa", "indice": i}` se hai abbastanza carte di quel colore; i vagoni (`forma: "treno"`) compaiono sulla tratta del giocatore.

## Tavolo
`fila` mercato (le carte mostrano il costo in icone di risorse e i punti nel cerchio d'oro), `risorse` banca, `plancia` con gettoni e carte possedute; `testo` della plancia per gli sconti.

## AI
`valuta` = punti + valore delle carte possedute (gli sconti rendono le prossime più facili) + poco per i gettoni. Fine "a soglia" (12 punti): finisci il giro perché tutti abbiano gli stessi turni.

## Errori tipici
Tetto di gettoni non applicato; mercato non rifornito; partite infinite quando nessuno compra (limite di mosse).
