# Flusso di gioco: com'è fatto un turno

Il flusso dipende dalle regole del gioco: ogni valore a scelta può essere anche un testo libero. Il flusso dice **in che ordine si gioca**: le fasi di un turno dall'alto in basso, ognuna con le sue azioni. Vive in `giochi/<gioco>/flusso.json`. Lo scrive il co-designer dalla chat, alla fine dell'intervista (`dashboard/intervista.md`), e il designer lo cambia chiedendolo in chat. Quando si costruisce la Digital version il flusso è una delle fonti delle regole.

Le azioni sono anche i comandi che seguono i giocatori AI.

## Formato

```json
{
  "versione": 1,
  "ordine": "orario",
  "fasi_partita": [
    { "nome": "Era I", "fine": "dopo 4 round" },
    { "nome": "Era II", "fine": "quando il mazzo eventi è vuoto" },
    { "nome": "Conteggio finale", "fine": "" }
  ],
  "fasi": [
    { "nome": "Rifornimento", "chi": "tutti insieme", "regola": "si salta nel primo round",
      "azioni": [ { "testo": "Ogni giocatore prende 1 legno", "tipo": "obbligatoria", "comando": "prendi(legno, 1)" } ] },
    { "nome": "Azioni", "chi": "giocatore di turno",
      "azioni": [
        { "testo": "Piazza un lavoratore su uno spazio libero", "tipo": "obbligatoria", "comando": "piazza(lavoratore)" },
        { "testo": "Gioca una carta dalla mano", "tipo": "facoltativa", "comando": "gioca(carta)" }
      ] }
  ],
  "fine_turno": "Il primo giocatore passa a sinistra",
  "fine_partita": "Dopo 8 round: vince chi ha più punti vittoria",
  "note": ""
}
```

## Campi

| Campo | Valori | Significato |
|---|---|---|
| `ordine` | `orario`, `antiorario`, `simultaneo`, `a scelta` o un testo libero | come passa il turno da un giocatore all'altro (es. "per iniziativa") |
| `fasi_partita[]` | `nome`, `fine` | le grandi tappe della partita (preparazione, ere, atti, conteggio finale), facoltative; quella in corso compare in alto accanto al turno |
| `fasi[].nome` | testo | nome della fase, compare in alto nel tavolo accanto al turno |
| `fasi[].chi` | `giocatore di turno`, `tutti insieme`, `tutti a turno` o un testo libero | chi gioca in quella fase |
| `fasi[].regola` | testo, facoltativo | condizioni, ripetizioni, eccezioni della fase |
| `azioni[].testo` | testo | l'azione detta a parole, per le persone |
| `azioni[].tipo` | `obbligatoria`, `facoltativa`, `una a scelta`, `ripetibile` o un testo libero | come si usa l'azione nella fase (es. "fino a 2 volte") |
| `azioni[].comando` | testo, facoltativo | l'azione in forma di comando per i giocatori AI, es. `pesca(mazzo:eventi, 1)` |
| `fine_turno`, `fine_partita`, `note` | testo | cosa succede a fine turno o round; quando finisce la partita e come si contano i punti |

Nel tavolo: **Fase successiva** (scheda Flusso o menu Partita) passa alla fase dopo; dopo l'ultima fase passa il turno. **Fine turno** riparte dalla prima fase.
