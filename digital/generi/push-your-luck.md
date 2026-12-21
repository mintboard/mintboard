# Push your luck — modello `giochi/sorte`

**Cos'è**: continui a rischiare per guadagnare di più, finché ti fermi o "sballi". Esempi: Can't Stop, Flip 7, Incan Gold, Quacks of Quedlinburg, Cubirds (in parte).

## Stato
`ballo` (quanto hai in gioco questo turno, perso se sballi), `banco[g]` (al sicuro), la fonte del rischio (`dadi`, mazzo, sacchetto), eventuali segnalini temporanei (i tre "corridori" di Can't Stop).

## Mosse
"Continua" (tira/pesca: si clicca il dado o il mazzo), "Fermati" (metti in banco e passa il turno). Opzionali: scommesse doppio-o-niente con la **moneta** (`moneta(rng)` e zona `moneta`), scelte dopo il tiro (Can't Stop: come abbinare i dadi = bottoni).

## Sballare
La regola dello sballo è il cuore del gioco: deve essere visibile (`evento` o cronaca chiara) e calcolata nello stesso `applica` che tira. Flip 7: carta doppia = sballi; Can't Stop: nessun abbinamento possibile = sballi.

## AI e personas
Qui le personas contano: `rischio` alto spinge l'AI a continuare, basso a fermarsi (la scelta tiene conto della varianza delle partite simulate). Prova il gioco con "Amante dell'azzardo" e "Prudente" per vedere se entrambe le strategie hanno senso.

## Errori tipici
Partite che non finiscono mai (meta troppo alta, nessun limite); `valuta` che ignora il ballo (l'AI non si ferma mai) o lo conta pieno (non rischia mai): pesalo, come in Sorte (60%).
