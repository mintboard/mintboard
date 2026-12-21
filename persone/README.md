# Persone sintetiche

Una scheda per persona, comune a tutti i giochi. Le persone di un solo gioco stanno in `giochi/<gioco>/playtest/persone/`.

Il frontmatter descrive lo stile di gioco della persona; il testo guida l'AI quando commenta la partita.

| Parametro | Significato |
|---|---|
| `forza` | 0-1, quanto bene sceglie la mossa (budget di ricerca del bot) |
| `casualita` | 0-1, probabilità di una mossa a caso tra quelle legali |
| `orizzonte_turni` | quanti turni avanti guarda |
| `rischio` | 0-1, preferenza per le mosse rischiose (dadi, pescate) |
| `interazione` | 0-1, preferenza per le mosse che colpiscono o aiutano gli altri; nella Digital version sopra 0,5 l'AI preferisce le mosse che tolgono punti agli altri |
| `accumulo` | 0-1, facoltativo: preferenza per le mosse che fanno crescere risorse e mano (accumulatore) |
| `errori_regole` | 0-1, probabilità di dimenticare un effetto o una fase (simula il giocatore umano) |
| `secondi_per_mossa` | tempo medio di decisione, per stimare la durata reale |

Per creare una persona nuova copia una scheda e cambia valori e testo.
