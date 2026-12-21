# Le caselle: il gioco senza scrivere regole (M13)

Quando il designer descrive spazi con un'azione ("una casella Bosco che dà 3 legna", "un percorso di 12 caselle con un ponte che fa avanzare di 2"), non scrivere regole.gd: scrivi le **caselle** in `aspetto.json`. Il motore le gioca da solo.
- `"partita"` sceglie il gioco:
  - lavoratori: `{"tipo": "lavoratori", "nome", "descrizione", "lavoratori": 2, "round": 4, "risorse": {"legna": 0}}`;
  - percorso: `{"tipo": "percorso", "nome", "descrizione"}`.
- `"caselle"` è un elenco di `{id, forma, x, y, l, h, nome, azione, posti, illimitato, colore, collegamenti, ordine, contenitore}`:
  - `forma`: cerchio, quadrato, rettangolo o triangolo;
  - `x, y, l, h`: frazioni del tabellone, da 0 a 1;
  - `posti`: quanti meeple ci stanno (0 = casella solo del percorso);
  - `collegamenti`: gli id delle caselle collegate;
  - `ordine`: la posizione nel percorso;
  - `contenitore`: `"tabellone"` (predefinito) o `"plancia"` (una casella sulla plancia di ogni giocatore).
- L'azione è fatta solo di dati, mai di codice:
  - `{"prendi": {"legna": 3}}`, `{"paga": {"oro": 1}}`, `{"punti": 2}`, `{"muovi": 3}` o `{"muovi": -2}`;
  - si possono combinare: `{"paga": {"legna": 2}, "prendi": {"oro": 1}}` è uno scambio.
  Dal testo del designer ricava i dati così:
  - "prendi 3 legna" → `{"prendi": {"legna": 3}}`;
  - "paga 2 oro e prendi 1 pietra" → `{"paga": {"oro": 2}, "prendi": {"pietra": 1}}`;
  - "+2 punti" → `{"punti": 2}`;
  - "torna indietro di 2" → `{"muovi": -2}`.
- Senza `"zone"` il motore dispone il tavolo da solo. Non serve regole.gd: la dashboard scrive per te `regole.gd` con una riga, `extends "res://nucleo/caselle.gd"`. Scrivi regole.gd a mano solo se il designer chiede qualcosa che le caselle non sanno fare, estendendo quella riga.
- L'editor ha più modi: **caselle libere** (spazi d'azione, percorsi, reti) e **griglia** (esagoni, quadrati, settori, con terreni e numeri; le celle diventano caselle con `poligono`, `terreno`, `numero`, `vicini` e il gioco va in `"tipo": "posa"`) e **territori** (controllo dell'area: regioni con confini in comune, gruppi con bonus, partenze; mappa vera da Natural Earth, inventata o disegnata; il gioco va in `"tipo": "territori"`: rinforza, occupa, attacca). Il rapporto di equilibrio usa le frasi di `../../digital/generi/mappe-equilibrate.md`: in chat puoi dire le stesse cose ("la partenza 2 è avvantaggiata"). Proponi l'editor solo ai giochi con un tabellone o una plancia da costruire; per un gioco di sole carte scrivi in `gioco.json` `"tabellone": "nessuno"` (la scheda Caselle sparisce), per forzarla `"tabellone": "si"`.
- Il designer può anche disegnarle nella scheda **Caselle** (editor): se ne crei tu, scrivile in aspetto.json come sopra; la scheda le riprende da lì. Non toccare `caselle-bozza.json` (è la bozza dell'editor).
- Esempi completi: `../../digital/giochi/caselle-valle/aspetto.json` (lavoratori) e `../../digital/giochi/caselle-percorso/aspetto.json` (percorso).
