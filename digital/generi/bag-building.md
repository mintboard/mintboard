# Bag building — modello `giochi/sacco`

**Cos'è**: come il deck building, ma con segnalini in un sacchetto: peschi a caso, usi, rimetti, migliori il contenuto. Esempi: Orléans, Quacks of Quedlinburg (con push your luck), Hyperborea.

## Stato
`sacchi[g]` (contenuto), `estratti[g]` (pescati questo turno), `usati[g]` (spesi, tornano a fine turno), `plance[g]`. Il sacchetto si mescola con `mescola(sacco, rng)` prima di ogni pesca.

## Mosse
Luoghi/azioni che richiedono certi segnalini (`serve: ["contadino", "artigiano"]`): `{"zona": "luoghi", "indice": i}` se tra gli estratti ci sono; reclutare = comprare un segnalino che entra nel sacchetto; "Fine turno" rimette tutto nel sacchetto e pesca il turno dopo.
**Quacks (push your luck)**: mossa "Pesca ancora" / "Fermati" e esplosione oltre una soglia → combina con [push-your-luck.md](push-your-luck.md).

## Tavolo
`sacchetto` (con `di: "io"` per il sacchetto personale; tasto destro = guarda dentro, raggruppato), `pezzi` per gli estratti con `"da": "sacchetto"` (i segnalini volano fuori dal sacchetto), `luoghi` con i segnalini richiesti come `pezzi`, `plancia`.

## Informazione e AI
Il contenuto è noto, l'ordine no: `vista` ordina i sacchetti, `determinizza` li rimescola. `valuta` può premiare la qualità del sacchetto (quota di segnalini forti).

## Errori tipici
Dimenticare di rimettere gli usati; pescare più di quanti ce ne sono; reclute che entrano subito negli estratti (di solito vanno nel sacchetto).
