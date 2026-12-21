# Brief della versione digital · <nome del gioco>

> Compilato dal co-designer durante l'intervista (`../../digital/intervista.md`), confermato dal designer prima della costruzione. È la base di `regole.gd` e `aspetto.json`: se cambia una decisione, si cambia prima qui.

Stato: in intervista | confermato il YYYY-MM-DD | in costruzione | giocabile

## 1 · Il gioco digitale
- Genere principale e modello di partenza: … (`modello: <id>`, guida `generi/<genere>.md`)
- Giocatori: da … a … · modalità: contro l'AI / in locale / online / link per editori
- Durata di una partita: …

## 2 · Il mondo
- Ambientazione: …
- Atmosfera (3 parole): …
- Somiglia a: …
- Palette: colore 1 … · colore 2 … · colore 3 … (con i codici `#hex` scelti dal co-designer)

## 3 · Il tavolo
- Tipo: … (`componente:tavoli/<id>`) · disegnato / schematico
- Disposizione sullo schermo: cosa sta al centro, cosa in basso (la tua plancia o la mano), cosa a lato (gli avversari)

## 4 · I pezzi e le plance
- Plancia del giocatore: … (`componente:tavoli/<id>`) · colore per fazione: sì/no · cosa c'è sopra (risorse, file di pezzi, azioni, spazi, carte giocate)

| Pezzo nel regolamento | Figura (id) | Quanti | Colori |
|---|---|---|---|
| … | `meeple_classico` | 5 per giocatore | colore del giocatore |

- Colori dei giocatori: …
- Risorse: nome → forma e colore
- Dadi, moneta, clessidra, sacchetto: …

## 5 · Le carte
- Stile: … (`componente:carte/<id>`) · dorso: …
- Su ogni carta: costo (dove) · attacco/difesa · punti · tipo · testo
- Tipi di carta e quante: …

## 6 · Lo stile grafico
- Tratto: … · frase di stile per tutti i prompt: "…"
- Cosa si illustra: …
- Asset che il designer ha già: …

## 7 · L'esperienza
- Tutorial · animazioni · suoni · avvisi di turno: …
- Cosa resta nascosto: …
- AI: livelli e personas da provare: …

## 8 · Asset da creare
| Asset | Formato | Prompt (IT) | Prompt (EN) | Stato |
|---|---|---|---|---|
| … | 4:3, 800×600 | … | … | da fare / caricato `immagini/…` |

## Da decidere
- …
