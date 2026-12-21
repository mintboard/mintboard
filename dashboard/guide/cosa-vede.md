# Cosa vede il giocatore sul tavolo (M31)

Sopra il tavolo compaiono il riassunto del turno di ogni AI e "Tocca a te". Il motore li compone da due cose che scrivi tu in `regole.gd`:
- **La cronaca** (`scrivi(stato, testo)`): una frase per mossa, "Nome verbo oggetto", senza due punti: "Giada muove il Walker su Mercato", "Giada compra la Volpe (2 PN)". Il motore toglie il nome e unisce le mosse dello stesso turno.
- **`func cosa_fare(stato, g) -> String`**: cosa deve fare chi è di turno in questa fase, in poche parole e con i nomi del gioco: "scegli un animale e un mazzetto", "muovi il Walker, poi Costruisci o Compra". Senza, il motore mette solo i verbi delle mosse.
