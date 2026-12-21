# Gestione risorse — modello `giochi/dispensa`

**Cos'è**: raccogli, trasformi, spendi risorse sotto pressione (fame, debiti, spazio). Esempi: Agricola, Le Havre, Terraforming Mars, Ark Nova (in parte).

## Stato
`plance[g].risorse` (dizionario), strutture e miglioramenti posseduti, `luoghi` (con `scorta` che si accumula), round e scadenze (raccolti).

## Ingredienti tipici
- **Accumulo**: a fine round `scorta += accumula` sui luoghi non presi.
- **Conversioni**: luoghi o carte "X → Y" (forno: grano → cibo). Una conversione = una mossa; conversioni multiple = bottoni "converti 1 / converti tutto".
- **Pressione**: ogni N round la famiglia mangia; mancanza = penalità. Mostra il prossimo raccolto nel `contatore` ("raccolto al 6").
- **Capacità**: limiti di magazzino o recinti (le pecore oltre i recinti scappano).

## Tavolo
`luoghi` (`premio` = la scorta accumulata, si vede crescere), `plancia` con le risorse (icone da `risorse` in aspetto.json, "+2" automatici), `risorse` per la banca o il mercato.

## AI
`valuta` = punti attuali + valore delle risorse convertibili − rischio fame (cibo mancante al prossimo raccolto). Senza questo l'AI muore di fame perché non vede il raccolto lontano.

## Errori tipici
Risorse negative (controlla `_puo` in `mosse`); familiari nuovi che giocano subito invece che dal round dopo; penalità non mostrate.
