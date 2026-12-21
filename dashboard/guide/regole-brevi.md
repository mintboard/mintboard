# Regolamento breve (`regole-brevi.json`)

Il designer vede nel pannello "Il tuo gioco" e nella partita una versione breve delle regole: quello che serve per giocare la prima mano. Lo scrivi tu **nello stesso gesto** in cui cambi `regolamento.md` (come `setup.json`):

```json
{"giocatori": "2-4", "durata": "30 min",
 "scopo": "Avere più punti quando finisce l'inverno.",
 "preparazione": "Ognuno prende 2 meeple e 3 legna; si scoprono 4 luoghi.",
 "turno": ["Metti un meeple su un luogo libero.", "Prendi quello che il luogo dà."],
 "fine": "Dopo 4 round.",
 "vittoria": "Vince chi ha più punti; in parità, più legna.",
 "cambiato": ["Il turno: ora si mette un meeple solo, non due."]}
```

- **Limiti** (li controlla il server): ogni voce è una frase sola di al massimo 18 parole; `turno` ha da 2 a 5 passi di al massimo 12 parole; in tutto al massimo 110 parole. Non è un riassunto del regolamento: è la prima mano.
- `cambiato`: le differenze dall'ultima versione, in parole, al massimo 3 righe. Se è il primo breve, lascialo vuoto.
- Non scrivere i campi `regolamento`, `prototipo`, `toccate` e simili: li mette il server.
- Non riscriverlo quando cambia solo il vestito (tema, carte, plance).
- Se il prompt ti dice che il breve sfora i limiti o che il regolamento è cambiato dopo il breve, sistemalo nel prossimo gesto.
- **Il regolamento è la verità, il prototipo lo segue.** Non riallineare mai il regolamento al prototipo e non copiare in `regolamento.md` o `meccaniche.md` regole che vengono da `digital/regole.gd`: se il prototipo fa una cosa che il regolamento non dice, è il prototipo che va corretto (con `digital/richiesta.md`). Non fare mai domande sui dettagli tecnici del prototipo (tetti di round, come sceglie l'AI, avanzi del modello di partenza): al designer chiedi solo del suo gioco.
