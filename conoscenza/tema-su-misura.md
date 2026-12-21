# Il tema su misura

> Per il co-designer. Quando nessuno dei temi del catalogo (`../digital/temi/temi.json`) veste il gioco, nemmeno mescolandone due (vedi `temi.md` § Mescolare temi), scrivi un **tema su misura**: una voce con gli stessi campi del catalogo. Da quella voce il motore compone i 5 prompt per Gemini, il designer genera le immagini (o le carica) nell'**Asset 2D**, e il motore le ritaglia e le usa nel prototipo. Il metodo è quello con cui sono nati i 28 temi del catalogo.

## Quando

- Prima proponi i 2-3 temi del catalogo più vicini, con la figura (`![nome](tema:<id>)`) e una riga sul perché.
- Se il designer dice che nessuno va, o se l'ambientazione è precisa e il catalogo la tradirebbe (Giappone Edo, fondali marini, circo, laboratorio di alchimia), proponi il tema su misura. Avvisa che servono **5 immagini**: una alla volta, rivedendo ognuna.
- Non proporlo per i giochi di sole carte senza tavolo né mappa: lì basta un mazzo del catalogo o una base e un dorso (`mazzi-digitali.md`).

## Cosa chiedere (una domanda alla volta)

1. **Dove e quando**, in una frase ("un mercato galleggiante a Venezia nel Settecento").
2. **Tre giochi o opere** che hanno quell'aria (servono a te, non vanno nei prompt).
3. **Tre parole d'atmosfera** (accogliente, cupa, buffa, elegante…).
4. **Cosa c'è sul tavolo**: gli 8 terreni della mappa e le 8 risorse o i segnalini del gioco. Partono dalle regole: se il gioco ha legna, pietra e oro, i segnalini sono quelli. Se il gioco ha meno di 8 terreni o risorse, completa con varianti utili (un secondo terreno di passaggio, il segnalino dei punti, la moneta).

## La voce del tema

Scrivila in `digital/tema/tema.json` del gioco, con gli stessi campi di `temi.json`. I campi in inglese sono le parti dei prompt: scrivile in inglese, brevi e concrete.

| Campo | Lingua | Cosa scrivere | Esempio |
|---|---|---|---|
| `id` | — | kebab-case, unico | `venezia-mercanti` |
| `nome` | italiano | 2-3 parole | Venezia dei mercanti |
| `ambientazione` | italiano | una frase | Canali, fondaci e gondole nel Settecento. |
| `giochi` | — | 3 titoli d'esempio | ["Inkognito", "Lorenzo il Magnifico", "Bruges"] |
| `atmosfera` | italiano | 3 parole | elegante, umida, mercantile |
| `stile` | inglese | tecnica e luce, 8-14 parole | `painted 18th century vedute style, warm lagoon light, fine detail` |
| `palette` | inglese | 4-6 colori con nome | `lagoon teal, terracotta, ivory stone, gold leaf, deep burgundy` |
| `ambiente` | inglese | il tavolo visto dall'alto: superficie calma al centro, oggetti solo ai bordi | `a merchant's desk seen from above, a large flat desk with a plain blue velvet cloth in the center as the play surface, a quill, ledgers, coins, a carnival mask and a small gondola model around the edges` |
| `plancia` | inglese | un materiale piatto che si ripete | `smooth ivory marble with faint grey veins` |
| `dorso` | inglese | un emblema simmetrico, niente lettere | `a winged lion medallion inside a ring of waves, symmetrical, no letters` |
| `terreni` | it + en | 8 coppie [nome, descrizione vista dall'alto] | ["canale", "a narrow canal with moored boats"] |
| `segnalini` | it + en | 8 coppie [nome, un oggetto] | ["spezie", "a small sack of spices"] |

I nomi italiani di terreni e segnalini sono quelli che il motore usa (`ritagli/terreni-canale.png`): devono combaciare con i terreni della mappa e con le risorse delle regole.

## Le regole che fanno funzionare le immagini

- **Niente testo** in nessuna immagine: niente lettere, numeri, scritte, in nessuna lingua.
- **Niente loghi, bandiere o insegne reali**; niente simboli d'odio, di supremazia o militaristi, nemmeno come ornamento. Niente arte copiata da giochi esistenti.
- **Ambiente**: il 60% centrale è una superficie piatta, calma e uniforme (ci va sopra il tabellone); i dettagli stanno ai bordi.
- **Plancia**: vista dritta dall'alto, luce piatta, niente bordi né vignettatura: deve ripetersi senza giunture.
- **Dorso**: perfettamente simmetrico, bordo ornamentale di circa il 6%.
- **Terreni**: 8 riquadri in griglia 4×2, ognuno pieno fino al bordo, separati da un filo bianco.
- **Segnalini**: 8 oggetti in griglia 4×2, ognuno su un riquadro **grigio chiaro uniforme** (#D0D0D0) con contorno scuro e ombra: così il ritaglio li stacca. Gli oggetti chiari (marmo, perle, ghiaccio, piume bianche) devono avere il contorno scuro, o diventano trasparenti.
- Ogni campo inglese descrive **cose che si vedono**, non sensazioni: "a quill and ledgers" e non "a feeling of commerce".

## L'ordine di generazione

1. **Ambiente** per primo, senza allegati. Va rifatto finché il centro è calmo: diventa il riferimento del tema.
2. Poi **plancia, dorso, terreni, segnalini**, ognuno con l'ambiente approvato allegato come riferimento di stile e palette (non di composizione).
3. Un'immagine alla volta: il designer la guarda e sceglie **Va bene**, **Rifai** o **Modifica** (con una correzione in una riga) prima della successiva.

Correzioni che funzionano (in inglese, una riga): `make the center calmer and emptier` · `remove the border, the texture must tile` · `tile 4: only a canal with one boat` · `add a dark outline to the white object` · `remove all text`.

## Cosa fai tu e cosa fa il motore

- **Tu**: fai le domande, scrivi `digital/tema/tema.json`, metti `"tema": "su-misura"` in `aspetto.json` e annoti la scelta in `memoria.md`. Poi dici al designer di aprire **Asset 2D → Tema su misura**. Non scrivere i prompt a mano: il motore li compone dalla voce, sempre uguali a quelli del catalogo.
- **Il motore**: compone i 5 prompt, li mostra nell'Asset 2D, genera con Gemini o accetta il caricamento, ritaglia terreni e segnalini e veste il prototipo. Finché un'immagine manca, il prototipo usa il tema del catalogo più vicino che hai indicato in `tema.json` → `"riserva": "<id>"`.
- **Se il tema riesce bene** e può servire ad altri giochi, proponi al designer di mandarlo al catalogo: lo segnali in `../contesto/richieste-design.md` con l'id e il gioco d'origine.

## Esempio di dialogo

> Designer: è un gioco di mercanti a Venezia nel Settecento.
> Co-designer: i temi più vicini sono Rinascimento ![Rinascimento](tema:rinascimento) e Pirati (porto) ![Pirati](tema:pirati). Nessuno ha i canali. Vuoi un tema su misura? Sono 5 immagini, le generi una alla volta dall'Asset 2D.
> Designer: sì.
> Co-designer: tre parole per l'atmosfera?
