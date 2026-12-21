# Asset 3D stampabili con l'AI: strade gratuite e costi

> Per il motore e il Design (M73). Ricerca del 2026-12-12.
> Legenda: **[V]** = dato verificato su fonte ufficiale o primaria · **[S]** = fonte secondaria (recensori, aggregatori, forum) · **[E]** = stima nostra, da confermare · **[C]** = fonti in conflitto.
> Prezzi USD in "USD", mai convertiti se la fonte non lo fa.

## In breve

- **Pezzi geometrici** (meeple, segnalini, dadi, insert, tessere in rilievo): l'AI scrive **codice parametrico** eseguito sul PC. Gratis, offline, misure esatte in mm, mesh chiusa per costruzione, nessun problema di licenza sui modelli prodotti.
- **Miniature organiche** (personaggi, creature 28-32 mm): servono i servizi immagine→3D. Nessuno ha un piano gratuito che sia insieme **commerciale + API + download illimitati**. Il meno peggio: **Meshy Free** (CC BY 4.0, uso commerciale con attribuzione, ma 10 download al mese e niente API).
- **In locale niente modelli generativi**: con 8 GB di RAM e senza GPU dedicata nessuno dei modelli open (Hunyuan3D, TRELLIS, SPAR3D) gira.
- **Attenzione EU**: la licenza dei modelli open Hunyuan3D **esclude esplicitamente l'Unione Europea**. In Italia non sono utilizzabili. [V]

---

## 1a. Parametrico: l'AI scrive il codice, il PC genera il file

| | OpenSCAD | build123d | CadQuery | Blender headless (bpy) |
|---|---|---|---|---|
| Costo | 0 € | 0 € | 0 € | 0 € |
| Linguaggio | linguaggio proprio (CSG), il più semplice per un LLM | Python | Python | Python (API molto vasta) |
| Installazione Windows | installer `.exe`/zip o `winget` [V]; Windows 7+ [V] | `pip install build123d`, Python 3.11-3.14 [V] | `pip install cadquery` [S] | installer Blender, oppure `pip install bpy` solo con Python 3.13 [V] |
| Peso | ~20 MB la 2021.01 [S], ~50 MB uno snapshot [S] | centinaia di MB (kernel OpenCascade) [E] | come build123d (stesso kernel OCCT) [S] | wheel `bpy` 356 MB [V]; Blender installato ~1 GB [E] |
| Gira con 8 GB e senza GPU | sì | sì | sì | sì in headless; il minimo dichiarato per l'interfaccia è 8 GB [S] |
| Export STL | sì (`-o pezzo.stl`) [V] | sì (`export_stl`) [V] | sì [V] | sì, nativo |
| Export 3MF | sì, dalla 2019.05 (`-o pezzo.3mf`) [V] | sì, con la classe `Mesher` [V] | sì [S] | **no nativo**: serve un add-on (es. "3MF Import/Export" di Clonephaze, GPL-3) [S] |
| Mesh chiusa garantita | sì (CSG) | sì (B-rep → mesh) | sì | no: dipende da come l'AI costruisce la mesh |
| Adatto a | meeple, segnalini, dadi, insert, tessere, scritte in rilievo | tutto il geometrico + raccordi e smussi precisi; insert con tolleranze | come build123d | forme morbide, scolpite, booleane complesse; miniature solo "stilizzate" |
| Miniature organiche | **no** | **no** | **no** | in parte (low-poly stilizzato), non un personaggio dettagliato |
| Licenza del software | GPL-2 (binari GPL-3 per CGAL) [S] | Apache-2.0 [V] | Apache-2.0 [S] | GPL-3 [V] |
| Licenza dei modelli prodotti | dell'autore: l'output di un programma GPL non è GPL (FAQ GNU) [S] | dell'autore | dell'autore | dell'autore (Blender non rivendica l'output) [S] |
| Versione attuale | stabile 2021.01; snapshot con motore **Manifold** molto più veloce [V/S] | 0.14.0 del 2026-12-04 [V] | n.d. | bpy 5.3.1 del 2026-12-08 [V] |

Note:
- OpenSCAD esiste anche in **WebAssembly** (`openscad-wasm`, GPL-2) e gira nel browser, ma è sperimentale: niente anteprima né font [V]. Se lo si distribuisce dentro la pagina, si applicano gli obblighi GPL.
- Alternativa JS pura: **manifold-3d** (Apache-2.0, WASM, gira in browser e Node) [V]. Il suo README sconsiglia STL come formato di salvataggio; l'export 3MF non è verificato.
- Il server della dashboard (`dashboard/server.mjs`) usa solo moduli built-in di Node ed `execFile`: chiamare il binario OpenSCAD da riga di comando non aggiunge dipendenze npm.

## 1b. Servizi testo/immagine→3D con piano gratuito

| Servizio | Piano gratuito | Uso commerciale col gratuito | API | Export | Note |
|---|---|---|---|---|---|
| **Meshy** | 100 crediti/mese [V]; image→3D = 20 crediti (Meshy 6/7.x), 10 con Meshy 6 Lite [V]; **download: 10 modelli Meshy 6 Lite al mese** [V] | **sì, CC BY 4.0 con attribuzione a Meshy**; si possono vendere citando Meshy [V] | solo da **Pro** in su [V]; image→3D API 20-35 crediti [S] | STL e 3MF tra i formati (dalla FAQ) [V]; GLB/OBJ/FBX [S] | Pro 19 €/mese, Premium 38 €/mese (listino EUR sul sito) [V]; plugin per slicer (Bambu Studio, OrcaSlicer, Cura) [V] |
| **Tripo** | 200 crediti/mese [C: anche 300]; ~13 modelli; 15 download/mese, 10 in archivio [S] | **[C]**: la documentazione Tripo dice "commerciale con attribuzione, IP di Tripo"; altre pagine Tripo e gli aggregatori dicono **solo non commerciale**, CC BY 4.0 pubblico. Trattarlo come **non commerciale** | API a pagamento (~1 USD per 100 crediti, dichiarata commerciale) [S] | GLB, FBX, OBJ, STL [S] | sito ufficiale non leggibile (403): termini da verificare a mano |
| **Rodin (Hyper3D)** | 10 crediti una tantum, senza rinnovo [S]; si genera gratis, **si paga al download** [S]; credito diretto 1,50 USD [V] | non dichiarato per il gratuito; "uso libero" solo nei piani a pagamento [S] | solo **Business** 120 USD/mese [V] | n.d. | Creator 30 USD/mese [V]; una generazione Gen-2 può costare ~40 crediti [S]: il gratuito di fatto non basta |
| **Hunyuan 3D (Tencent), web** | 20 generazioni gratuite al giorno [S, da annuncio Tencent]; API Tencent Cloud: 200 crediti di prova [S] | **non verificato**: i termini della piattaforma web non sono pubblici nelle fonti trovate | Tencent Cloud API, ~0,50 USD a richiesta solo geometria [S] | OBJ, GLB [S]; STL via conversione a pagamento sull'API (5 crediti) [S] | dominio 3d.hunyuanglobal.com [S] |
| **Hunyuan3D open (pesi)** | gratis se lo esegui tu | **licenza NON valida in UE, Regno Unito, Corea del Sud** [V]; gli output non si possono usare fuori dal Territorio [V] | — | — | serve GPU: 6 GB VRAM solo forma, 16 GB con texture [V]. Escluso due volte: hardware e licenza |
| **TRELLIS / TRELLIS.2 (Microsoft)** su Hugging Face Spaces | ZeroGPU: 2 min/giorno anonimo, **5 min/giorno account gratuito**, 40 min PRO [V]; ~3-6 generazioni al giorno [E] | **sì**: codice e pesi MIT [V] (il codificatore immagine di TRELLIS.2 è sotto licenza Meta DINOv3 [S]) | API Gradio dello Space, stessa quota [E] | GLB [S] | in locale: GPU NVIDIA ≥ 24 GB, solo Linux [V] → escluso |
| **SPAR3D (Stability)** | Space su Hugging Face [S] | sì sotto 1 milione USD di fatturato annuo (Stability Community License) [V] | API Stability a pagamento [S] | GLB [S] | in locale 10,5 GB VRAM, ~7 GB in low-VRAM [S] → escluso |
| **CSM (csm.ai)** | "Tinkerer": 10 crediti (~10 generazioni) [S] | CC BY 4.0 [S] | n.d. | n.d. | sito non raggiungibile durante la ricerca |
| **Luma Genie** | **chiuso dal 2026-01-01** (App Store) [S] | — | — | — | non considerare |

Qualità per miniature 28-32 mm (tutti i servizi):
- La forma generale è buona; i dettagli fini (dita, armi, volti) a quella scala sono **sotto la soglia stampabile** se non ingrossati. [S]
- Problemi tipici: spigoli non-manifold, buchi, pezzi fluttuanti, normali invertite, **pareti e parti troppo sottili**, base non piatta. [S]
- Meshy stesso ammette che gli STL spesso richiedono riparazione e che la riparazione automatica è "in roadmap". [S]
- Ottimizzano la resa visiva (texture), non la stampa: la texture si perde nella stampa monocolore. [S]
- Consiglio dei vendor: ingrossare armi e appendici di almeno 1,5×. [S]
- Nessun confronto indipendente di stampabilità tra servizi è stato trovato.

---

## 2. Regole di stampabilità (da applicare nel controllo M73.2)

| Regola | FDM (ugello 0,4 mm) | Resina (SLA/MSLA) | Fonte |
|---|---|---|---|
| Parete minima | 1 perimetro ≈ 0,45 mm (limite); **consigliati 2 perimetri ≈ 0,9 mm**; per pezzi da maneggiare 1,2-1,5 mm | supportata 0,2 mm (Form 4), non supportata 0,4 mm | Prusa [V], Formlabs [V], Fictiv 1,5 mm PLA [S] |
| Parete minima, servizio professionale in resina | — | 1 mm per oggetti piccoli (somma dimensioni < 200 mm), dettagli 0,5 mm | i.materialise [S] |
| Dettaglio minimo (rilievo/incisione) | ~0,4 mm in XY (= ugello) [E]; 0,2 mm in Z (= altezza strato) [E] | 0,1 mm di spessore e 0,1 mm di altezza | Formlabs [V] |
| Sporgenze senza supporti | 45°-60° dalla verticale; fino a 75° su Prusa con raffreddamento 360° | richiede supporti quasi sempre; orientamento inclinato | Prusa [V] |
| Ponti | "brevi" senza supporti; nessun limite numerico ufficiale; regola pratica ≤ 10 mm [E] | supporti | Prusa [V] / [E] |
| Base | piatta, ≥ 1 faccia a contatto col piano; meeple appoggiato sul fianco o in piedi | inclinata con supporti | [E] |
| Gioco tra parti (insert, coperchi) | accuratezza ≥ 0,2 mm; parti mobili **≥ 0,3 mm** di partenza; per insert 0,2-0,5 mm per lato | 0,4-0,5 mm (Form 4 misura 0,34 mm reali su 0,4 progettati) | Prusa [V], Formlabs [V] [C: 0,4 vs 0,5] |
| Mesh | chiusa (manifold), senza buchi né facce interne, normali coerenti | idem | Prusa [V] |

Misure tipiche dei pezzi:

| Pezzo | Misura | Fonte |
|---|---|---|
| Meeple standard | 16 × 16 × 10 mm | Spielematerial [V] |
| Dado standard | 16 mm (D6 da gioco; 12 mm il piccolo) | [E] misura d'uso comune |
| Miniatura "28 mm" / "32 mm" | altezza occhi o figura umana ~28 / 32 mm; basetta 25-32 mm | [E] convenzione wargame |
| Segnalino | Ø 15-25 mm, spessore 2-4 mm | [E] |

---

## 3. Prezzi di riferimento

### Materiale ed energia

| Voce | Valore | Fonte |
|---|---|---|
| PLA economico (Sunlu, refill 1 kg) | 10,81 €/kg in offerta, listino 16,43 €; minimo d'ordine 3 kg su molte inserzioni | store Sunlu IT [S] |
| PLA premium (Prusament) | 28,04 €/kg IVA inclusa | prusa3d.com [V] |
| PLA tipico Amazon.it | 15-20 €/kg | [E] **non verificato**, Amazon non leggibile |
| Resina standard (Elegoo) | 15,99 €/kg grigio 1 kg; colorate da 18,99 € | store Elegoo EU [S], data non certa |
| Densità PLA | 1,24 g/cm³ | [E] valore standard |
| Densità resina standard | ~1,1-1,2 g/cm³ | [E] |
| Consumo FDM (Bambu A1 mini, PLA) | 75-95 W medi, picco 135 W, 6-7 W a riposo | wiki Bambu [V], misure utenti [S] |
| Consumo resina (Elegoo Mars) | ~50-60 W | [S] stima, nessuna misura pubblicata |
| Energia elettrica Italia | 0,4343 €/kWh tasse incluse (tutela vulnerabili, IV trimestre 2026); PUN dicembre 0,2489 €/kWh (solo materia) | ARERA [V], Switcho [S] |
| Tempo macchina, 1 meeple 16 mm FDM | 10-20 min da solo; 3-5 min a pezzo su un piatto pieno | [E] |

### Servizi di stampa

| Servizio | Modello di prezzo | Minimo | Spedizione | Fonte |
|---|---|---|---|---|
| **JLC3DP** (Cina) | preventivo istantaneo "da 0,30 USD"; resina SLA "da 0,10 USD" | nessuno pubblicato [S] | a preventivo; **dal 2026-07-01 riforma doganale UE con costi extra per spedizione** | jlc3dp.com [V] |
| **Craftcloud** (comparatore, DE) | prezzo per preventivo da più stampatori | **nessun minimo**, nessuna commissione | a preventivo, scelta dallo stampatore | craftcloud3d.com [V] |
| **i.materialise** (BE) | a preventivo (volume + ingombro) | **40 €** di valore minimo [S, forum staff] [C: 50 € su Materialise OnSite] | tariffa fissa (importo non verificato) | i.materialise [S] |
| **Weerg** (IT, HP MJF nylon) | preventivo istantaneo | non trovato | non trovato | weerg.com [S] |
| **Protolabs IT**, **3DEXPERIENCE Make** | preventivo istantaneo | n.d. | n.d. | [S] |
| **Treatstock** | marketplace, prezzo per stampatore | non trovato | non trovato | [S] |
| **The Game Crafter** (USA, meeple in legno stampati) | 0,50 USD base + 0,75 USD per lato stampato | — | dagli USA | [S] |

Ordine di grandezza per un pezzo piccolo da servizio: **1 pezzo = 10-25 € totali** (soprattutto spedizione e minimi) [E]; **100 pezzi = 0,30-1,00 € a pezzo** [E]. Va verificato caricando lo stesso STL su JLC3DP e Craftcloud.

### Produzione industriale (500-1.000 pezzi)

| Opzione | Costo fisso | Costo a pezzo | Minimo | Fonte |
|---|---|---|---|---|
| Meeple in legno **di serie** (Spielematerial) | 0 | da **0,15 €** | — | spielematerial.de [S] |
| Meeple in legno **a forma propria** (Cina) | taglio/attrezzaggio n.d. | fino a **0,06 USD** + 0,01-0,03 USD per lato stampato | 200 pz (Qin) / 2.000 unità (PrintNinja) [C] | Herotime, Qin, PrintNinja [S] |
| Stampo in alluminio, pezzo semplice, 1 cavità | **1.500-5.000 USD** | 0,60-4,00 USD in tiratura breve | ~1.000 pz tipico | aggregatori stampaggio [S] [C] |
| Miniature in plastica (stampo acciaio) | **2.500-3.000 USD per stampo** + scultura 80-350 USD a figura | ~**0,15 USD** a 1.000 pz | ~1.000 | PrintNinja [S], Stonemaier [S] |
| Panda GM / LongPack | non pubblicano prezzi per componente: preventivano il gioco intero | — | — | Panda GM [S] |

---

## 4. Stima di un meeple (16 × 16 × 10 mm, PLA)

Ipotesi [E]: volume pieno ~1,5 cm³ (sagoma ~150 mm² × 10 mm); stampato con 2 perimetri e 15% di riempimento ≈ 80% del pieno → **~1,2 cm³ ≈ 1,5 g di PLA**. PLA 20 €/kg. FDM 85 W. Energia 0,43 €/kWh. Un piatto da 30 meeple in ~2,5 h.

| Voce | 1 pezzo | 100 pezzi | 1.000 pezzi |
|---|---|---|---|
| Materiale (1,5 g × 0,02 €/g) | 0,03 € | 3,00 € | 30,00 € |
| Energia | 0,01 € (15 min da solo) | 0,30 € (0,003 €/pz su piatto pieno) | 3,00 € |
| **Totale in casa** (senza ammortamento stampante né scarti) | **~0,04 €** | **~3,30 €** (0,03 €/pz) | **~33 €** (0,03 €/pz), ma ~85 h di macchina |
| Tempo macchina | 10-20 min | ~8-9 h | ~85 h |
| **Con servizio** (JLC3DP/Craftcloud) | **10-25 €** (spedizione domina) | **30-100 €** (0,30-1,00 €/pz) | **~150-400 €** (0,15-0,40 €/pz) |
| Meeple in legno di serie | — | ~15 € | ~150 € (0,15 €/pz) |
| Meeple in legno a forma propria | — | fuori minimo | **~60-90 USD** + spedizione (0,06-0,09 USD/pz) |
| Stampo in plastica | — | non conviene | 1.500-5.000 USD + ~0,15-0,60 USD/pz → **1,65-5,60 USD/pz** a 1.000 |

Lettura: per un prototipo stampare in casa costa centesimi; per 100 copie va bene il servizio; da 500-1.000 copie il **legno di serie o a forma propria** batte di gran lunga sia la stampa 3D sia lo stampo. Lo stampo conviene solo per miniature o forme che il legno non fa, e oltre qualche migliaio di pezzi.

---

## 5. Proposta per Mintboard

**Adottare**
1. **Parametrico come strada principale.** L'AI (Claude) scrive un file **OpenSCAD** a partire da una libreria di "ricette" (meeple da sagoma, segnalino tondo/esagonale con simbolo in rilievo, dado con facce incise, insert a scomparti con gioco). Il server lancia `openscad -o pezzo.3mf` / `pezzo.stl` con `execFile`, come già fa con altri strumenti. Gratis, offline, misure esatte, mesh chiusa, licenza pulita.
   - Perché OpenSCAD e non build123d: binario unico, nessun Python, il linguaggio più facile da scrivere per un LLM, export STL e 3MF nativi. build123d resta il ripiego per insert con raccordi e smussi complessi.
   - Snapshot con motore Manifold, non la 2021.01 (molto più lento).
2. **Controllo di stampabilità sul file prodotto** (M73.2): mesh chiusa, dimensioni in mm, parete ≥ 0,9 mm FDM / ≥ 0,4 mm resina, base piatta, gioco insert 0,3 mm (modificabile). Per i pezzi parametrici il controllo è soprattutto sui parametri, prima di generare.
3. **Miniature: "porta il tuo modello"**. Mintboard non integra API a pagamento. L'editor spiega come generare la miniatura su **Meshy Free** (CC BY 4.0, commerciale con attribuzione) o su **TRELLIS** su Hugging Face (MIT), poi **importa lo STL/GLB**: lo scala a 28/32 mm, aggiunge la basetta, controlla e ripara (spessori, buchi) e scrive nella scheda l'attribuzione richiesta.
4. **Stima dei costi** con i valori della § 3 come default modificabili (PLA 20 €/kg, resina 20 €/kg, 85 W, 0,43 €/kWh, servizio 0,30-1,00 €/pz, legno 0,15 €/pz, stampo 1.500-5.000 USD) e sempre la riga "ipotesi".

**Evitare**
- Modelli generativi in locale (Hunyuan3D, TRELLIS, SPAR3D): servono 6-24 GB di VRAM, il PC non ha GPU.
- **Hunyuan3D open**: licenza non valida in UE, quindi inutilizzabile anche se l'hardware ci fosse.
- Tripo Free e Rodin Free per uso commerciale: licenza incerta o download a pagamento.
- Integrare API di Meshy/Tripo/Rodin: tutte richiedono un piano a pagamento.
- Blender come motore principale: 356 MB-1 GB, API enorme, 3MF solo via add-on.

**Rischi**
- I piani gratuiti cambiano spesso (Luma Genie chiuso, crediti Tripo in conflitto): rivedere questa scheda ogni 3-6 mesi.
- CC BY 4.0 obbliga all'attribuzione: se il designer la toglie, è in violazione. Mintboard deve scriverla nella scheda del pezzo e nel PDF del regolamento.
- Le mesh AI per miniature richiedono quasi sempre riparazione manuale: promettere "bozza da rifinire", non "pronto da stampare".
- Le stime di costo sono ordini di grandezza: un preventivo reale (JLC3DP, Craftcloud) può divergere anche di 2-3×, soprattutto per la spedizione dopo la riforma doganale UE del 2026-07-01.
- `openscad-wasm` (se un giorno serve l'anteprima nel browser) è GPL-2: distribuirlo nella pagina porta obblighi di licenza.

---

## 6. Fonti

Parametrico
- OpenSCAD, download e snapshot Manifold: https://openscad.org/downloads
- OpenSCAD, opzioni `-o` ed export 3MF: https://man.archlinux.org/man/openscad.1.en · https://en.wikibooks.org/wiki/OpenSCAD_User_Manual/Export
- OpenSCAD, licenza: https://files.openscad.org/www2/www2.openscad.org-20211230/license/index.html · output dei programmi GPL: https://www.gnu.org/licenses/gpl-faq.html#GPLOutput
- OpenSCAD, peso installer (secondario): https://www.softpedia.com/get/Science-CAD/OpenSCAD.shtml
- openscad-wasm: https://github.com/ochafik/openscad-wasm · https://npmjs.com/package/openscad-wasm
- manifold-3d: https://www.npmjs.com/package/manifold-3d
- build123d: https://pypi.org/project/build123d/ · https://build123d.readthedocs.io/en/stable/import_export.html
- CadQuery: https://cadquery.readthedocs.io/en/stable/importexport.html
- bpy: https://pypi.org/project/bpy/ · requisiti Blender (secondario): https://www.renderahouse.com/blog/blender-system-requirements
- Add-on 3MF per Blender: https://extensions.blender.org/add-ons/threemf-io/ · https://github.com/Ghostkeeper/Blender3mfFormat

Servizi AI
- Meshy, crediti e licenza: https://docs.meshy.ai/en/webapp/pricing · https://meshy.ai/pricing · https://intercom.help/meshy/en/articles/16102098-can-i-use-meshy-assets-commercially
- Meshy API: https://docs.meshy.ai/api/pricing
- Tripo (sito 403, conflitti): https://www.tripo3d.ai/product-doc/getting-started/pricing-credits · https://www.tripo3d.ai/game-development/3d-assets-license-game-development · https://www.costbench.com/software/ai-3d-generation/tripo-ai/free-plan/
- Rodin / Hyper3D: https://hyper3d.ai/pt/help/articles/how-much-do-hyper3d-plans-cost · https://www.costbench.com/software/ai-3d-generation/rodin-hyper3d/free-plan/
- Hunyuan 3D Global: https://www.tencent.com/en-us/articles/2202235.html · https://cgworld.jp/flashnews/01-202512-Hunyuan3DEngine.html · https://www.i-scoop.eu/tencent-hy3d-3-6/
- Licenza Hunyuan3D 2.0 (esclusione UE): https://huggingface.co/tencent/Hunyuan3D-2/blob/main/LICENSE
- Hunyuan3D-2, VRAM: https://github.com/Tencent/Hunyuan3D-2
- TRELLIS.2: https://huggingface.co/microsoft/trellis.2-4b · https://huggingface.co/spaces/microsoft/TRELLIS.2 · DINOv3: https://catalog.ngc.nvidia.com/orgs/nim/microsoft/containers/trellis.2/-
- Hugging Face ZeroGPU, quote: https://huggingface.co/docs/hub/spaces-zerogpu
- SPAR3D: https://stability.ai/news/stable-point-aware-3d · https://huggingface.co/stabilityai/stable-point-aware-3d · https://stability.ai/license
- CSM: https://www.csm.ai/pricing (non raggiungibile) · https://costbench.com/software/ai-3d-generation/csm/free-plan/
- Luma Genie chiuso: https://apps.apple.com/DE/app/id1615849914
- Stampabilità delle mesh AI: https://www.tripo3d.ai/blog/ai-3d-printed-miniatures · https://printpal.io/wiki/preparing-ai-models-for-3d-printing · https://www.meshy.ai/blog/best-ai-tools-for-3d-printing

Regole di stampa
- Prusa: https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135
- Formlabs: https://formlabs.com/support/Design-Specs/ · https://formlabs.com/eu/white-papers/form-4-design-guide/
- i.materialise resina: https://i.materialise.com/3d-printing-materials/standard-resin/design-guide
- Fictiv (pareti PLA): https://www.fictiv.com/articles/recommended-wall-thickness-for-3d-printing
- Craftcloud (pareti, blog): https://blog.craftcloud3d.com/?p=46

Prezzi
- Prusament PLA: https://www.prusa3d.com/it/prodotto/prusament-pla-prusa-orange-1kg/
- Sunlu IT: https://it.store.sunlu.com/en/collections/3d-printer-filament
- Elegoo resina: https://eu.elegoo.com/products/elegoo-standard-resin
- Consumi Bambu: https://wiki.bambulab.com/en/general/power-consumption · https://forum.bambulab.com/t/power-consumption-for-a1-printer/92095
- Consumi resina (stime): https://pea3d.com/en/bambu-lab-electricity-cost-calculator-x1c-p1s-a1-energy-analysis/
- Energia ARERA IV trimestre 2026: https://www.arera.it/comunicati-stampa/dettaglio/elettricita-maggior-tutela-373-nel-iv-trimestre-2026-per-i-clienti-vulnerabili · PUN: https://www.switcho.it/blog/luce-gas/pun-dicembre-2026/
- JLC3DP: https://jlc3dp.com/ · riforma doganale UE: https://jlc3dp.com/news/eu-customs-reform2026
- Craftcloud: https://craftcloud3d.com/en/p/your-benefits
- i.materialise minimo d'ordine: https://i.materialise.com/forum/t/i-materialise-vs-onsite-orders-minimum-order-value/3556
- Weerg: https://weerg.com/ · Protolabs PLA: https://www.protolabs.com/it-it/servizi/stampa-3d/pla/
- Spielematerial meeple: https://www.spielematerial.de/en/game-components/blankomaterial/spielfiguren/meeple-people.html
- Legno su misura: https://herotime1.com/academy/pieces/wooden-game-pieces/ · https://printninja.com/custom-wood-meeple-setup-guides/ · https://qinprinting.com/custom-game-pieces/
- The Game Crafter: https://help.thegamecrafter.com/article/366-custom-printed-meeples
- Miniature e stampi: https://printninja.com/custom-miniatures/ · https://stonemaiergames.com/?p=5110 · https://pandagm.com/our-process/
- Stampi in alluminio: https://lanpdt.com/low-volume-injection-molding-cost/ · https://formlabs.com/eu/blog/injection-molding-cost/

### Dati non verificati o in conflitto
- Prezzo PLA su Amazon.it: non letto, 15-20 €/kg è una stima.
- Tripo: crediti gratuiti (200 o 300) e uso commerciale del gratuito: fonti Tripo in conflitto tra loro.
- Rodin: licenza del piano gratuito e numero di crediti (10 una tantum) solo da aggregatori.
- Hunyuan 3D web: 20 generazioni al giorno da annuncio riportato; termini d'uso commerciale ed export STL della piattaforma web non trovati.
- CSM: piano gratuito e licenza solo da aggregatori (sito irraggiungibile).
- Peso di build123d/CadQuery installati, peso di Blender installato: stime.
- Spedizione e costo reale a pezzo di JLC3DP, Craftcloud, Weerg, Treatstock: solo a preventivo; i.materialise: minimo 40 € vs 50 € (OnSite).
- Consumo delle stampanti a resina: solo stime.
- Costi degli stampi: range da fornitori interessati, molto larghi; Panda/LongPack non pubblicano listini.
- Gioco per insert in resina: 0,4 mm (Form 4) vs 0,5 mm (guide precedenti).
- Volume, peso e tempo di stampa del meeple: calcolo nostro.
