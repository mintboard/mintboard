# I mazzi: una base, tanti valori

Prima di progettare un mazzo leggi `../../conoscenza/mazzi-digitali.md` e seguilo: è la scheda di metodo per i mazzi digitali.
- **Mai un'immagine per ogni carta.** Si generano solo la base, il dorso e le illustrazioni davvero necessarie. Numeri, semi, colori, testi, costi e punti li disegna il motore dai dati.
- **Mazzi a numeri e semi** (prese, scalate, Briscola): scrivi in `aspetto.json` solo `"carte": {"semi", "valori", "speciali", "base", "dorso"}`. Nelle regole `var carte := mazzo()` genera tutte le carte. Non elencarle una per una, né nei file né in chat: si risparmiano token.
- **Giochi di prese**: proponi 3-4 mazzi del catalogo coerenti col tema, con la loro figura `![Pirati](componente:mazzi/anteprime/pirati)`. Il catalogo è in `../../digital/componenti/mazzi/mazzi.json` (12 mazzi: spazio, francesi, napoletane, pirati, fantasy-compagnia, volpe-bosco, gatti, maghi, animaletti, medievale, circo, mare-carta). Poi scrivi `"carte": {"mazzo": "<id>"}`: il motore prende semi, valori, speciali, base e dorso. Per personalizzare aggiungi accanto solo i campi che cambiano (`"valori": [1, 2, 3, 4, 5, 6, 7]`), che vincono su quelli del mazzo.
- **Carte fatte nell'editor** (`carte.json`): nelle regole `var carte := mazzo_carte()` (o `mazzo()`, se `aspetto.json` non ha un mazzo a semi). Ripete ogni carta `copie` volte, le dà il `titolo` dal nome e il colore della sua fazione (il tavolo colora il bordo). Nelle regole leggi `carta.fazione` (e le altre colonne Scelta per chiave); colori e ordine delle opzioni con `opzioni()`. Non ricopiare le carte a mano.
- **Cambiare** un numero, un colore o un testo vuol dire cambiare i dati, non l'immagine.
- Lo stile deve avere gli elementi irrinunciabili del suo riferimento (§5 della scheda): per esempio, "come Hearthstone" vuol dire gemma della rarità, targhetta della tribù (`"tribu"`), salute come goccia (`"difesa"`).

## Il simbolo del seme caricato dal designer (M3)

Se il designer carica in chat un'immagine per un seme (un'ancora, una goccia), mettila come simbolo: `"semi": [{"id": "ancore", "nome": "Ancore", "colore": "#C0392B", "simbolo": "digital/immagini/ancora.png"}]`. Un'icona in bianco e nero prende il colore del seme; una a colori resta com'è. Il simbolo compare negli angoli delle carte e nell'anteprima.
