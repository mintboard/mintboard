# Temi visivi del tavolo

Questa è la libreria di asset per tema: ambientazione del tavolo, superficie delle plance, dorso delle carte, terreni della mappa e segnalini. Ogni tema veste il prototipo digitale con il mondo del gioco: un gioco di vichinghi gira su un tavolo di vichinghi, uno nello spazio su un tavolo da plancia di comando. L'idea viene dalle versioni digitali di Dire Wolf (Root, Everdell, Raiders of the North Sea).

**Le regole di colore di `DESIGN.md` qui non valgono.** Valgono per lo studio e per la cornice del tavolo. I temi servono a dare varietà: ognuno ha il suo stile e la sua palette, scritti in `temi.json`.

## Cosa c'è

| File o cartella | Cosa contiene |
|---|---|
| `temi.json` | Il catalogo dei 28 temi: nome, ambientazione, giochi d'esempio, atmosfera, stile, palette e l'elenco dei terreni e dei segnalini. È la fonte dei prompt e il catalogo che il co-designer propone al designer. |
| `<id>/` | Una cartella per tema, con i 5 asset generati. |
| `<id>/ritagli/` | I singoli terreni e segnalini, ritagliati dai fogli. Li crea `ritaglia.gd`, non si fanno a mano. Se in un foglio gli spazi bianchi non si leggono, lo script usa una griglia 4×2 regolare e lo avvisa: in quel caso controlla i ritagli a occhio. Il fondo dei segnalini si toglie con una tolleranza misurata su ogni riquadro. |

## I 5 asset di ogni tema

| File | Formato | Cosa è | Dove si usa |
|---|---|---|---|
| `ambiente.png` | 16:9, una sola immagine | Il tavolo e l'ambiente intorno, visti dall'alto. Il centro è calmo perché ci si appoggia il tabellone. | Sfondo della scena 2D e piano del tavolo 3D |
| `plancia.png` | 1:1, si ripete senza giunture | Il materiale della superficie: legno, pietra, metallo… | Fondo di tabelloni e plance dei giocatori |
| `dorso.png` | 5:7, una sola immagine | Il retro delle carte. | Dorso dei mazzi (`aspetto.json` → carte.dorso) |
| `terreni.png` | Foglio 4×2 di riquadri pieni | 8 terreni visti dall'alto. | Caselle, esagoni e regioni della mappa |
| `segnalini.png` | Foglio 4×2: fondo e spazi bianchi, ogni oggetto su un riquadro grigio chiaro (circa #C9C9C9-#D0D0D0) | 8 oggetti: risorse, monete, punti. Gli oggetti chiari (marmo, ghiaccio) hanno bisogno di un contorno o di un'ombra scura, altrimenti il ritaglio li rende trasparenti. | Pezzi e risorse del tavolo |

## Come si chiamano i file

- Dal Desktop: Gemini salva i file nella cartella `Reiner Engine temi` sul Desktop, con il nome `<id>-<tipo>.png`. Esempi: `vichinghi-ambiente.png`, `spazio-terreni.png`. La sessione Design li sposta qui.
- Qui dentro: `digital/temi/<id>/<tipo>.png`, cioè `ambiente.png`, `plancia.png`, `dorso.png`, `terreni.png`, `segnalini.png`.
- Ritagli: `<id>/ritagli/terreni-<nome>.png` e `<id>/ritagli/segnalini-<nome>.png`, con i nomi e l'ordine di `temi.json`. Esempio: `vichinghi/ritagli/terreni-fiordo.png`.
- Salva solo la versione approvata. Se rifai un asset, sovrascrivi il file con lo stesso nome.

## Regole

- Gli originali (i 5 file di ogni tema) vanno in git subito dopo l'approvazione. Nessuno script li cancella.
- Un tema nuovo nasce in `temi.json` (con 8 terreni e 8 segnalini), poi si generano i prompt e gli asset.
- Niente simboli d'odio, militaristi o di supremazia, nemmeno come decorazione. Niente bandiere o insegne reali. Niente scritte leggibili.
