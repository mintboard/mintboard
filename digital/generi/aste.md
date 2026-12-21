# Aste — modello `giochi/galleria`

**Cos'è**: oggetti venduti al miglior offerente; il valore lo crea il tavolo. Esempi: Modern Art (aste di 5 tipi), For Sale, Ra, High Society, No Thanks.

## Tipi di asta e come digitalizzarli
| Asta | Modello digitale |
|---|---|
| Giro unico (Modern Art) | ognuno in ordine offre una volta o passa; il banditore decide per ultimo |
| Aperta | si gira finché tutti tranne uno hanno passato; chi passa esce (`stato.asta.fuori`) |
| Busta chiusa | ognuno sceglie in segreto (`offerte[g]` coperte da `vista`); si rivela quando tutti hanno scelto |
| Prezzo fisso | una sola mossa "Compra a N" / "Passa" |
| Olandese | il prezzo scende a ogni giro finché qualcuno compra |

## Stato e mosse
`asta = {oggetto, banditore, chi, offerta, migliore}`; `di_turno` restituisce `asta.chi` durante l'asta. Le offerte sono bottoni con **passi a scaglioni** (`+1, +2, +3, +5, +8, +12, +20` fino ai soldi disponibili): mai una mossa per ogni cifra. Per offerte libere a parole usa `"chiede_testo": true` (con un `valore` proposto per l'AI).

## Tavolo
`carta` per l'oggetto all'asta, `contatore` dell'offerta corrente ("12 di Anna"), `risorse` per i valori di mercato, `plancia` con soldi (risorsa "monete") e oggetti comprati. Un `evento` quando un oggetto va all'asta.

## AI
L'AI Monte Carlo capisce le aste se `valuta` = soldi + valore stimato degli oggetti posseduti. Con buste chiuse serve `determinizza` che non riveli le offerte altrui.

## Errori tipici
Il banditore che vince paga la banca, non se stesso; asta senza offerte (chi prende l'oggetto?); soldi negativi.


**Asta nascosta simultanea**: le offerte coperte si fanno con la scelta segreta del nucleo (`apri_segreta` / `scegli_segreto`, M12): si scoprono quando hanno offerto tutti.
