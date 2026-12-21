# Illustrazioni delle carte d'esempio

Questa cartella contiene le illustrazioni per le carte d'esempio della pagina Componenti: una per ogni stile di carta, disegnata nel tratto dei giochi a cui lo stile si ispira (Magic, Dominion, Hearthstone, Wingspan…). Prendono il posto dei modelli 3D di legno che oggi stanno al centro delle carte, come il braciere del "Drago di brace". Le regole di colore di `DESIGN.md` qui non valgono.

| File | Cosa contiene |
|---|---|
| `illustrazioni.json` | Per ogni stile: soggetto, giochi di riferimento, tratto e prompt per Gemini. |
| `<stile>.png` | L'illustrazione approvata, quadrata. Esempi: `magic.png`, `hearthstone.png`. |
| `archetipi/<archetipo>.jpg` | L'arte del primo esempio di ogni archetipo di template (M53.6), lato lungo 1200 px, proporzioni libere: la finestra la ritaglia. Solo testo non ne ha. |

## Come si chiamano i file

- Dal Desktop: Gemini salva nella cartella `Reiner Engine carte` sul Desktop, con il nome `carta-<stile>.png` (esempio: `carta-magic.png`). La sessione Design copia i file qui come `<stile>.png` e li mette in git.
- Gli stili `numerata`, `bordi` e `biglietto` non hanno illustrazione.
- Si conserva solo la versione approvata. Se si rifà un'illustrazione, il nuovo file sovrascrive quello con lo stesso nome.

## Regole

Ogni illustrazione deve rispettare queste regole:

- formato quadrato;
- soggetto al centro, con le parti importanti nel 70% centrale, perché la finestra della carta la ritaglia;
- niente cornice, bordi o testo: la cornice la disegna lo stile della carta;
- niente loghi o personaggi di giochi esistenti: si riprende solo il tratto.
