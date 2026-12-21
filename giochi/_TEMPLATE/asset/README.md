# Asset

| Cartella o file | Cosa contiene |
|---|---|
| `caricate/` | immagini che il designer ha già (originali, mai modificate) |
| `riferimenti/` | ancore di stile: le immagini che danno coerenza a tutte le generazioni |
| `generate/` | immagini prodotte con l'AI, comprese le versioni scartate |
| `finali/` | gli asset approvati che il gioco usa davvero (carte, tabellone, meeple, icone) |
| `registro.md` | una riga per immagine: prompt, modello, riferimento usato, stato |
| `palette.json` | colori del gioco (hex), uno per giocatore fino a 10 |
| `stile.md` | direzione artistica, font, prompt base |
| `font/` | file dei font (licenza libera, es. Google Fonts) |

Le immagini AI servono solo per il prototipo: nel `registro.md` restano marcate `ai-prototipo`.
