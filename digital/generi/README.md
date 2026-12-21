# Guide di genere per la versione digital

Una guida per ogni famiglia di giochi: come si modella lo stato, quali mosse, quali zone del tavolo, cosa serve all'AI, gli errori tipici. Il co-designer legge **solo la guida del genere del gioco** (indicata in `../modelli.json`, campo `guida`) insieme al manuale `../README.md`.

| Genere | Guida | Modello funzionante |
|---|---|---|
| Prese (trick taking) | [prese.md](prese.md) | `giochi/briscola` |
| Deck building | [deck-building.md](deck-building.md) | `giochi/bottega` |
| Aste | [aste.md](aste.md) | `giochi/galleria` |
| Piazzamento lavoratori | [piazzamento-lavoratori.md](piazzamento-lavoratori.md) | `giochi/raccolto` |
| Bag building | [bag-building.md](bag-building.md) | `giochi/sacco` |
| Roll & move | [roll-and-move.md](roll-and-move.md) | `giochi/corsa` |
| Roll & write | [roll-and-write.md](roll-and-write.md) | `giochi/taccuino` |
| Astratti | [astratti.md](astratti.md) | `giochi/vetrate`, `giochi/corsa-esagoni` |
| Controllo del territorio | [controllo-territorio.md](controllo-territorio.md) | `giochi/trono` |
| Push your luck | [push-your-luck.md](push-your-luck.md) | `giochi/sorte` |
| Draft | [draft.md](draft.md) | `giochi/carovane` |
| Gestione risorse | [gestione-risorse.md](gestione-risorse.md) | `giochi/dispensa` |
| Collezione (set collection) | [collezione.md](collezione.md) | `giochi/gemmario` |
| Tempo reale, senza turni | [tempo-reale.md](tempo-reale.md) | `giochi/sintonia` |
| Rete di città | [rete-citta.md](rete-citta.md) | `giochi/binari` |
| Mappe a territori equilibrate (per tutti i giochi con regioni) | [mappe-equilibrate.md](mappe-equilibrate.md) | — |

Un gioco reale spesso mescola più generi (Everdell = piazzamento + motore di carte + collezione): leggi la guida del genere principale e prendi dagli altri solo il pezzo che serve.

## Regole valide per tutti i generi

1. **Parti dal modello, non da zero.** Copia la struttura dello stato e delle mosse, poi cambia contenuti e regole.
2. **Il turno è una macchina a stati.** Se un turno ha fasi (pesca → azioni → acquisto → fine), tienile in `stato.fase` e fai sì che `mosse()` restituisca solo quelle della fase. Mai mosse "doppie" che fanno due cose.
3. **Le scelte simultanee diventano sequenziali**: un giocatore alla volta, con le scelte degli altri coperte da `vista()` finché tutti hanno scelto.
4. **Ogni partita deve finire**: aggiungi sempre un limite (round, turni, mosse) anche se il gioco "normalmente" finisce da solo. Il simulatore gioca a caso e trova i giri infiniti.
5. **Mai più di ~40 mosse legali alla volta**: raggruppa le mosse equivalenti (due vetri dello stesso colore sono la stessa scelta) o spezza la scelta in due passi.
6. **Dadi e monete con `tira()`, `lancia()`, `moneta()`**: così il giocatore può correggere un risultato (tasto destro sul dado) e l'online resta sincronizzato.
7. **`valuta()` su misura** quando i punti arrivano solo alla fine (motori, set, deck building): dai valore anche ai progressi (carte forti nel mazzo, set quasi completi), altrimenti l'AI gioca a caso fino all'ultimo turno.
