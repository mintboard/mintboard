# Fondere due giochi

> Per il co-designer. Il designer dice: "voglio Everdell con una meccanica come quella di The Crew". Questa scheda è il metodo per trasformare due giochi esistenti in un gioco nuovo, che non sia una copia di nessuno dei due. Le meccaniche sono gli id dei template (`../meccaniche/<id>/guida.md`).

## Il metodo in cinque passi

1. **Scomponi ogni gioco** in sette parti, in una tabella a due colonne (gioco A, gioco B):
   - tema;
   - cuore, cioè cosa si fa ogni turno, in una frase;
   - meccaniche principali;
   - interazione (`interazione.md`);
   - sensazione (`sensazioni.md`);
   - componenti;
   - durata e numero di giocatori.

   Se non conosci bene un gioco, dillo e chiedi al designer cosa gli piace di quel gioco.
2. **Trova cosa il designer vuole davvero** da ciascuno. Di solito da un gioco prende il **mondo e la struttura** (la base), dall'altro **una sensazione o una meccanica** (l'innesto). Chiedi: "Di Everdell cosa ti piace di più? Di The Crew cosa vuoi portare?".
3. **Scegli il punto d'innesto**: la fase del gioco base che l'innesto sostituisce, o a cui si aggancia. Un innesto ben fatto **sostituisce** qualcosa; se si aggiunge e basta, il gioco si allunga.
4. **Controlla i conflitti** fra le due metà:
   - **interazione**: cooperativo contro competitivo è il conflitto più frequente; scegli quale vince, o usa una struttura a fasi;
   - **informazione**: una parte con mano nascosta in un gioco a informazione aperta;
   - **casualità**: dadi in un gioco senza fortuna;
   - **durata**: due giochi da un'ora fusi male ne fanno due;
   - **numero di giocatori**: uno funziona in 2-5, l'altro solo in 4;
   - **tema**: la meccanica innestata deve avere un senso nel mondo.
5. **Proponi tre fusioni** a intensità crescente, ognuna con un nome, una frase che la spiega e cosa cambia nel turno:
   - **leggera**: il gioco base resta, l'innesto è un modulo;
   - **media**: l'innesto sostituisce una fase intera;
   - **profonda**: nasce una struttura nuova che usa il cuore di entrambi.

   Chiedi quale preferisce, poi continua l'intervista dal giro delle meccaniche.

## Esempio: Everdell + The Crew

| | Everdell | The Crew |
|---|---|---|
| Tema | animaletti del bosco che costruiscono una città | astronauti in missione |
| Cuore | piazzo un lavoratore o gioco una carta nella mia città | gioco una carta alla presa; la squadra deve far vincere certe prese a certi giocatori |
| Meccaniche | `worker-placement`, `tags`, `hand-management` | `trick-taking`, `cooperative-game`, `communication-limits` |
| Interazione | competitivo indiretto | cooperativo puro |
| Sensazione | crescita, calma | sintonia, intesa senza parole |
| Durata | 40-80 min, 1-4 giocatori | 20 min a missione, 2-5 giocatori |

Conflitto principale: **cooperativo contro competitivo**.

- **Leggera, "Il consiglio del bosco".** Everdell resta competitivo. A fine stagione si gioca una mano di prese cooperativa: se il villaggio completa la missione della stagione (per esempio "lo Scoiattolo deve vincere la presa con la bacca più alta"), tutti ricevono risorse. Innesto: un modulo di fine stagione.
- **Media, "Il prato a prese".** Le carte del prato non si comprano: si vincono a prese. Ognuno ha una mano di carte risorsa e, a ogni giro, i giocatori dichiarano in silenzio quale carta del prato vogliono (comunicazione limitata, come The Crew). Chi vince la presa prende la carta. Innesto: sostituisce l'acquisto delle carte.
- **Profonda, "La città comune".** Gioco interamente cooperativo: il villaggio costruisce **una sola città** in quattro stagioni. Ogni stagione è una missione di prese con compiti ("la Taverna deve essere costruita dal giocatore con più ramoscelli"). Il piazzamento dei lavoratori decide le carte in mano per la presa. Vince il villaggio se completa la città prima dell'inverno.

## Altri esempi brevi

- **Azul + Coup** (calma + bluff): le piastrelle si prendono dichiarando un ruolo; chiunque può dubitare. Conflitto: il bluff rompe la calma, quindi va limitato a un dubbio per round.
- **Wingspan + Codenames** (crescita + sintonia a squadre): due squadre si contendono gli habitat; il capo squadra dà un indizio di una parola per far scegliere ai compagni gli uccelli giusti.
- **Ticket to Ride + Scotland Yard** (rete + caccia): uno è il fuggitivo che si muove nascosto lungo i binari che gli altri costruiscono; i binari servono a muoversi e a chiudergli la strada.

## Regole

- La fusione deve **nascere nuova**: niente nomi, personaggi, testi o grafica dei giochi di partenza nel gioco finale.
- Scrivi la tabella di scomposizione e la fusione scelta in `note.md` del gioco, con i giochi di partenza: è la memoria del perché.
