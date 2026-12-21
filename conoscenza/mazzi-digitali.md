# Mazzi digitali: una base, tanti valori

> Per il co-designer e per il motore. Come trasformare un mazzo di carte in una versione digitale **senza generare un'immagine per ogni carta**. Le immagini si fanno una volta sola: la **base** (fronte e dorso) e, se servono, poche **illustrazioni** riusabili. Tutto il resto lo disegna il motore partendo da un file di dati: numero, seme, colore, titolo, testo, icone, costo, punti. Così una Briscola, un gioco di prese o un mazzo da 120 carte costano 2-5 immagini, non 120. E si risparmia anche sul co-designer: cambiare una carta vuol dire modificare una riga di dati (pochi token), non ridescrivere o rigenerare un'immagine.

## 1. La regola d'oro

| Cosa | Chi lo fa | Quante volte |
|---|---|---|
| Fronte di base (cornice, materia, fondo) | Generatore di immagini, oppure lo stile del motore | **1** per tipo di carta |
| Dorso | Generatore di immagini o tema (`dorso.png`) | **1** per mazzo |
| Simboli dei semi | Motore (forme vettoriali) o 1 foglio di 4-8 simboli | **1** foglio |
| Illustrazione al centro | Generatore di immagini | solo dove la carta ha un'**immagine sua**, e riusabile fra più carte |
| Numero, seme, colore, titolo, testo, costo, punti, icone | **Motore**, dai dati | **mai** un'immagine |

Se due carte differiscono solo per un numero o un colore, **è la stessa immagine**.

## 2. I tre tipi di mazzo

1. **Mazzo a numeri e semi** (prese, scalate, Briscola, The Crew, Hanabi, Lost Cities):
   - una base in **scala di grigi**, che il motore colora con il colore del seme (moltiplica);
   - il numero grande al centro e negli angoli, nel carattere dello stile;
   - il simbolo del seme negli angoli.

   Nessuna illustrazione per carta.
2. **Mazzo di carte-effetto** (deck building, giochi di carte con poteri):
   - lo **stile** del motore (cornice, gettoni, riquadri);
   - le illustrazioni solo per le carte che ne hanno una, o una per **tipo** di carta (tutte le "Attacco" con la stessa immagine finché il designer non le cambia).
3. **Mazzo di carte-luogo o obiettivo** (biglietti, missioni, obiettivi):
   - la base dello stile;
   - una piccola mappa o un'icona disegnata dal motore dai dati (città, collegamenti, richieste).

## 3. Il file di dati

Il mazzo vive in `aspetto.json` del gioco, sotto `carte`:

```json
"carte": {
  "stile": "numerata",
  "base": "asset/carte/base.png",
  "dorso": "asset/carte/dorso.png",
  "semi": [
    {"id": "rosa",   "nome": "Rosa",   "colore": "#E0457B", "simbolo": "cerchio"},
    {"id": "blu",    "nome": "Blu",    "colore": "#2F6FD6", "simbolo": "rombo"},
    {"id": "verde",  "nome": "Verde",  "colore": "#3FA35B", "simbolo": "foglia"},
    {"id": "giallo", "nome": "Giallo", "colore": "#E8B93A", "simbolo": "stella"}
  ],
  "valori": [1, 2, 3, 4, 5, 6, 7, 8, 9],
  "speciali": [
    {"id": "razzo", "nome": "Razzo", "colore": "#1B1B1F", "valori": [1, 2, 3, 4], "simbolo": "razzo"}
  ]
}
```

Il motore genera da solo tutte le combinazioni `semi × valori`, più gli `speciali`: qui 36 + 4 = 40 carte, da **due** immagini.

Per i mazzi di carte-effetto, ogni carta è una riga con i campi dello stile (`titolo`, `testo`, `costo`, `punti`, `tipo`, `immagine`…). Se `immagine` manca, vale quella del `tipo`. Se manca anche quella, resta la base dello stile.

## 4. Come si fa la base (una volta sola)

- **Scala di grigi**, fondo chiaro, contrasto basso, così il colore del seme la tinge bene.
- **Zone vuote** dove il motore scrive: un cerchio o un riquadro grande al centro per il numero e due angoli per i numeri piccoli.
- Niente numeri né lettere nell'immagine.
- Formato 5:7, almeno 1000×1400.
- Prompt di partenza (gioco di prese a tema spaziale): `portrait 5:7 card front template, fully grayscale, thin ornamental inner border, a large empty circle in the center for a number, small empty rounded squares in two corners, subtle low-contrast starfield and orbit lines, small emblem at the bottom, no numbers, no text`.

## 5. Somigliare davvero ai riferimenti

Quando il designer chiede "come Hearthstone" o "come Magic", la carta deve avere **gli elementi che fanno riconoscere** quel riferimento. Questa è la lista di controllo per ogni stile; se un elemento manca, la carta sembra generica.

| Riferimento (stile) | Elementi che non possono mancare |
|---|---|
| Hearthstone (`hearthstone`) | gemma del costo esagonale **blu** in alto a sinistra; **ovale** del ritratto con cornice dorata o di pietra; **nastro del nome** che attraversa la carta sotto l'ovale, curvo; **gemma della rarità** al centro sotto il nastro; riquadro del testo chiaro con bordo morbido; **attacco** in basso a sinistra (tondo giallo con spada) e **salute** in basso a destra (goccia o scudo rosso); targhetta della tribù in basso al centro; cornice del colore della classe; carte magia con il ritratto rettangolare e i bordi di pergamena. |
| Magic (`magic`) | cornice spessa del colore della carta con **trama**; barra del nome in alto con il **costo a gemme tonde** a destra; illustrazione **rettangolare** larga con un bordo sottile; **barra del tipo** sotto l'immagine; riquadro del testo con bordo smussato; **forza/costituzione** in un riquadro in basso a destra; simbolo d'espansione a destra della barra del tipo. |
| Prese (`numerata`, come The Crew) | **numero enorme** al centro nel colore del seme; numeri piccoli e simbolo del seme negli angoli opposti; fondo chiaro con un motivo leggero; carte speciali (briscola) di colore scuro con un'icona. |
| Dominion (`dominion`) | **illustrazione grande** con bordo dorato; nome su cartiglio in alto; testo centrato con il **grassetto** per i numeri ("+1 Azione"); **moneta del costo** in basso a sinistra; riga del tipo in basso. |
| Ark Nova / Terraforming Mars (`progetto`) | **costo in un riquadro dorato** in alto a sinistra; **etichette come icone tonde** in alto a destra; fascia del titolo colorata per tipo; **requisito** a bandiera; effetti scritti con **icone**; **punti** in un ovale in basso a destra. |
| Wingspan (`scheda`) | **colonna sinistra** con habitat, costo in cibo, punti, nido e uova; illustrazione su **fondo bianco**; fascia del potere colorata per tipo; una riga piccola con un fatto curioso. |
| Slay the Spire (`avventura`) | **globo del costo** luminoso in alto a sinistra; nastro del nome; finestra dell'immagine **a forma** (punta per gli attacchi, ovale per i poteri); etichetta del tipo sotto l'immagine; bordo spesso. |
| Love Letter / Sushi Go (`minimale`) | colore **pieno**, illustrazione scontornata o piatta che si fonde col fondo, titolo grande, **numero grande** in un angolo, pochissimo testo. |

## 6. Come lo usa il co-designer

1. Chiede che tipo di mazzo è (numeri e semi, effetti, luoghi). Poi chiede quante carte e com'è fatta la composizione (semi, valori, speciali).
2. Propone lo stile del catalogo dei componenti con le figure `componente:carte/…`, e cita gli elementi della lista del §5.
3. Scrive `carte` in `aspetto.json` come nel §3.
4. Genera o fa generare **solo** la base, il dorso e le illustrazioni davvero necessarie (§1): mai un'immagine per ogni carta. Se il designer ha già le immagini, usa quelle.
5. Se il designer chiede di cambiare un numero, un colore o un testo, cambia **i dati**, non l'immagine.
6. **Risparmia token**: per un mazzo generato non elenca le carte una per una in chat né nei file. Scrive solo `semi`, `valori` e `speciali`, e mostra l'anteprima del catalogo invece di descrivere ogni carta.
