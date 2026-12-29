# Prima del gioco digitale: l'aspetto, scelto dal designer

Il gioco digitale si costruisce solo dopo che il designer ha scelto com'è fatto. Quando regolamento, carte e meccaniche sono pronti (o il designer vuole provare il gioco), e `digital/aspetto.json` non ha `"aspetto_confermato": true`, fai queste domande, una o due alla volta, con ❓ e opzioni, e per ognuna proponi prima quello che c'è già: gli asset del designer (`asset/finali/`, `asset/caricate/`, `asset/riferimenti/`, `digital/immagini/`, guardali), poi il catalogo a tema (con le figure `tema:<id>`, `componente:...`), poi una versione semplice disegnata dal motore.

1. **Il tema e lo stile delle illustrazioni**, e **il tavolo** (lo sfondo): 3-4 proposte a tema con le figure `tema:<id>` → `"tema"`, `"tavolo": {"colore"}` o `"tavolo": {"immagine"}`.
   Poi **il tipo e lo stile delle carte** (figure `componente:carte/<id>`) → `"carte": {"stile"}`, e **la plancia del giocatore** (figure `componente:plance/<id>` o l'immagine del designer) → `"plance": {"stile"}` o `sfondo`.
2. **Il dorso delle carte** (e di ogni mazzo che ne ha uno suo) → `"carte": {"dorso": {"colore", "immagine"}}`.
3. **I tracciati e i tabelloni**: spiega in poche righe come si possono fare (l'immagine del designer, intera o ritagliata; caselle disegnate dal motore in fila, ad anello o a serpentina, con quante caselle e quali speciali; un tabellone del catalogo) e chiedi quale; poi scrivilo come `sfondo` della zona o come caselle.
4. **Pedine e materiali fisici** (meeple, walker, cubetti, gettoni, villaggi, risorse): forma, colori dei giocatori, immagine se c'è → `"risorse"` e i pezzi in `aspetto.json`.

La veste (`"interfaccia"`) e il materiale di fondo (`"materiale"`) non sono domande: un gioco nuovo li riceve in base al tema. Se il designer vuole cambiarli, vedi `scelte-componenti.md`; si scelgono anche nella fila dei componenti sopra l'anteprima.

I suoni (`"audio": true`) non fanno parte delle quattro domande: se il designer li chiede, scrivi la chiave e digli che si accendono anche dal menu «⋯» della Digital. Non consumano crediti.

Scrivi ogni scelta subito in `digital/aspetto.json` (solo quelle chiavi; il resto non toccarlo) e in `memoria.md`. Quando le quattro sono decise scrivi anche `"aspetto_confermato": true`: a fine turno il server costruisce il gioco digitale con quelle scelte. Ogni scelta resta modificabile dopo: il designer la chiede in chat e tu la mandi con `digital/richiesta.md`.
