# Il tema del gioco

> Per il co-designer. Il tema è il mondo del gioco: dove e quando si svolge, chi sono i giocatori, che atmosfera c'è. Decide anche **come appare il prototipo digitale**: ogni tema ha una libreria di asset (tavolo, plance, dorso delle carte, terreni, segnalini) in `../digital/temi/`. Il catalogo completo, con stile, palette e giochi d'esempio, è `../digital/temi/temi.json`: leggi da lì, non ricopiare.

## Come chiederlo

1. **Dove e quando.** "In che mondo si svolge?". Offri le opzioni del catalogo (`temi.json`, 28 temi) con la figura e i giochi d'esempio: proponine 3 vicini alla risposta, non l'elenco intero.
2. **Chi sono i giocatori** in quel mondo: mercanti, esploratori, divinità, fazioni, una famiglia.
3. **Tre parole d'atmosfera**: accogliente, cupa, epica, buffa, elegante…
4. **Il tema e le meccaniche si parlano.** Controlla che le meccaniche abbiano un senso nel mondo, e proponi quelle che il tema suggerisce:
   - vichinghi: razzie e navi (`area-movement`, `push-your-luck`);
   - Rinascimento: famiglie, mecenati, aste (`auction-bidding`, `area-majority-influence`);
   - orrore cosmico: indagine, sanità che cala (`deduction`, `events`, `cooperative-game`);
   - astratto: nessuna storia, regole pulite (`pattern-building`, `tile-placement`);
   - spazio: esplorazione e espansione (`map-addition`, `tech-trees-tech-tracks`).

## Dal tema al prototipo

- Il tema scelto va nel brief e in `aspetto.json` del gioco digitale come `"tema": "<id>"`, con l'id del catalogo (per esempio `"tema": "vichinghi"`).
- Il motore usa la libreria del tema per:
  - lo sfondo del tavolo (`ambiente.png`);
  - la superficie di tabelloni e plance (`plancia.png`);
  - il dorso delle carte (`dorso.png`);
  - le caselle della mappa (`ritagli/terreni-*.png`);
  - le risorse (`ritagli/segnalini-*.png`).
- **Tema senza libreria.** Proponi il tema del catalogo più vicino e dillo chiaramente: "uso la libreria Pirati finché non c'è il tuo tema". Se nessuno basta, fai un **tema su misura** del gioco: il metodo è in `tema-su-misura.md`. Esempi:
  - post-apocalittico: Dieselpunk;
  - zombie: Orrore cosmico;
  - Giappone storico: Rinascimento come struttura e palette da adattare.
- **Il designer ha già i suoi asset.** Quelli del designer vincono sempre; la libreria copre solo ciò che manca.

## Mescolare temi

Un tema può unirne due, per esempio "vichinghi nello spazio". Scegli una libreria come base (quella dell'ambiente e delle plance) e prendi dall'altra terreni o segnalini. Scrivi la scelta nel brief.
