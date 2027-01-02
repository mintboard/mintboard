extends RefCounted
## M61.5: la lingua della Digital. Italiano di default; le altre con ?lingua=en|de|fr|es, con localStorage reiner.lingua
## (la stessa chiave della dashboard e della pagina di arrivo) o con --lingua en|de|fr|es. I testi fissi di Label, Button,
## tooltip e placeholder si traducono da soli (auto-translate di Godot); quelli composti passano da tr().
## Le parole seguono contesto/glossario-en.md e glossario-de.md. I testi del gioco (regole, carte, azioni) restano quelli
## del designer: in tedesco, come in inglese, quelli di inglese() e dei campi _en.

static var codice := "it"

static func en() -> bool:
	return codice == "en"

static func de() -> bool:
	return codice == "de"

static func fr() -> bool:
	return codice == "fr"

static func es() -> bool:
	return codice == "es"

## Ogni lingua oltre l'italiano: i dati del gioco si mostrano in inglese (le altre non hanno una versione loro).
static func straniera() -> bool:
	return codice != "it"

## Da chiamare una volta, prima di costruire l'interfaccia.
static func scegli(args: PackedStringArray) -> void:
	codice = "en"   # la versione da scaricare si ferma qui
	if codice != "it":
		var voci := EN.duplicate()
		var t := Translation.new()
		t.locale = codice
		for k in voci:
			t.add_message(k, voci[k])
		t.add_message("Annulla", {"de": "Rückgängig", "fr": "Annuler", "es": "Deshacer"}.get(codice, "Undo"), "mossa")   # nella barra è la mossa da annullare; nei dialoghi è Cancel
		TranslationServer.add_translation(t)
	TranslationServer.set_locale(codice)

## Per le funzioni statiche, che non hanno tr().
static func t(s: String) -> String:
	return String(TranslationServer.translate(s))

## M61.7: i testi del gioco, da inglese() delle regole. Prima la voce esatta, poi il primo modello che combacia (i %s e %d
## diventano gruppi; un pezzo catturato che è a sua volta una voce esatta si traduce, come i nomi delle carte). Senza
## corrispondenza resta l'italiano. Limite noto: i segnaposto restano nell'ordine italiano.
static var _esatte := {}
static var _modelli: Array = []   # [{re: RegEx, en: String, tipi: Array di "s"/"d"}], i più lunghi prima
static var _uno := RegEx.create_from_string("(?<![\\d.,])1 (point|coin|card|button|chip|cube|spot|resource)s\\b")   # «1 points» → «1 point»
static var _fatti := {}           # testo → traduzione già cercata (la cronaca si ridisegna spesso)
static func imposta_gioco(del_gioco: Dictionary, info := {}) -> void:
	var d := COMUNI.duplicate()
	var righe := str(info.get("regole_brevi", "")).split("\n", false)   # il tutorial di base mostra le regole brevi una riga alla volta
	var righe_en := str(info.get("regole_brevi_en", "")).split("\n", false)
	if righe.size() == righe_en.size():
		for i in righe.size():
			d[righe[i].strip_edges()] = righe_en[i].strip_edges()
	d.merge(del_gioco, true)   # le voci del gioco vincono
	_esatte = {}
	_modelli = []
	_fatti = {}
	for k in d:
		var ks := str(k)
		if not ("%s" in ks or "%d" in ks):
			_esatte[ks] = str(d[k])
			continue
		var tipi: Array = []
		var re_txt := "^"
		var i := 0
		while i < ks.length():
			if ks[i] == "%" and i + 1 < ks.length() and ks[i + 1] in ["s", "d"]:
				tipi.append(ks[i + 1])
				re_txt += "(.+?)" if ks[i + 1] == "s" else "(-?\\d+)"
				i += 2
				continue
			re_txt += ("\\" + ks[i]) if ks[i] in ".*+?^$()[]{}|\\/" else ks[i]
			i += 1
		var re := RegEx.new()
		var en := str(d[k])
		if en.count("%s") + en.count("%d") == tipi.size() and re.compile(re_txt + "$") == OK:   # voce sbagliata: resta l'italiano
			_modelli.append({"re": re, "en": str(d[k]), "tipi": tipi, "n": ks.length()})
	_modelli.sort_custom(func(a, b): return a.n > b.n)

static func g(s: String) -> String:
	if codice == "it" or s == "":
		return s
	if _esatte.has(s):
		return _esatte[s]
	if _fatti.has(s):
		return _fatti[s]
	var out := s
	for m in _modelli:
		var r: RegExMatch = m.re.search(s)
		if r == null:
			continue
		var pezzi: Array = []
		for j in (m.tipi as Array).size():
			var p := r.get_string(j + 1)
			pezzi.append(int(p) if m.tipi[j] == "d" else g(p))
		var en := str(m.en)
		if en.begins_with("%s ") and not pezzi.is_empty() and str(pezzi[0]) in ["Tu", "You", "Du", "Toi", "Tú"]:
			# il giocatore umano: «You take», non «You takes» (Orchestratore)
			pezzi[0] = "You"
			var verbo := en.substr(3).get_slice(" ", 0).rstrip(".:,!")
			en = "%s " + _seconda_persona(verbo) + en.substr(3 + verbo.length())
		out = _uno.sub(en % pezzi, "1 $1", true)
		break
	if out == s and s.length() <= 80:   # un testo composto («2 legna, 1 oro», «sconti: nessuno»): un pezzo alla volta
		for sep in [" (", "\n", " → ", " · ", ": ", ", "]:
			var q := s.find(sep)
			if q > 0 and (sep != " (" or s.ends_with(")")):
				var fine := ")" if sep == " (" else ""
				out = g(s.left(q)) + sep + g(s.substr(q + sep.length()).trim_suffix(fine)) + fine
				break
		if out == s and s.ends_with(".") and s.length() > 1:
			out = g(s.left(-1)) + "."
	_fatti[s] = out
	return out

## I testi del gioco dentro la vista (nomi e testi di carte, tessere, caselle), tradotti in una copia solo per il disegno: lo
## stato resta com'è. Una carta tradotta tiene quella di prima in "_it", con cui la si riconosce nello stato.
const CAMPI := ["titolo", "testo", "nome", "etichetta", "azione", "turno_di", "round_di", "esito", "estremi", "offerta",
	"stato_partita", "personaggio", "motivo", "vuota", "in_ballo", "mie_prese"]
static func vista(v):
	return v if codice == "it" else _vista(v)

static func _vista(x, campo := ""):
	if x is String:
		return g(x) if campo in CAMPI else x
	if x is Array:
		return x.map(func(y): return _vista(y, campo))
	if not x is Dictionary:
		return x
	var out := {}
	for k in x:
		out[k] = x[k] if str(k) in ["giocatori", "log"] else _vista(x[k], str(k))
	if ["nome", "titolo"].any(func(k): return x.get(k) is String) and CAMPI.any(func(k): return x.get(k) is String and out[k] != x[k]):
		out["_it"] = x
	return out

## La carta com'è nello stato, da una carta presa dalla vista tradotta.
static func vera(c: Dictionary) -> Dictionary:
	return c.get("_it", c)

## «takes» → «take», «carries» → «carry», «has» → «have»: il verbo alla terza persona riportato a «you».
static func _seconda_persona(v: String) -> String:
	var irregolari := {"has": "have", "is": "are", "does": "do", "goes": "go", "was": "were"}
	if irregolari.has(v):
		return irregolari[v]
	if v.ends_with("ies") and v.length() > 4:
		return v.left(-3) + "y"
	for fine in ["ches", "shes", "sses", "xes", "zes", "oes"]:
		if v.ends_with(fine):
			return v.left(-2)
	return v.left(-1) if v.ends_with("s") and not v.ends_with("ss") else v

## I testi del nucleo (giochi a dati: carte, dadi, aste, caselle), uguali in tutti i giochi; quelli di un gioco stanno nel suo inglese().
const COMUNI := {
	"Si comincia.": "The game begins.",
	"Fine della partita.": "End of the game.",
	"Passa": "Pass",
	"%s passa.": "%s passes.",
	"%s pesca dal mazzo.": "%s draws from the deck.",
	"%s pesca.": "%s draws.",
	"%s prende %s.": "%s takes %s.",
	"%s scarta %s.": "%s discards %s.",
	"%s elimina %s.": "%s removes %s.",
	"%s compra %s.": "%s buys %s.",
	"%s incassa %s.": "%s collects %s.",
	"%s gioca %s.": "%s plays %s.",
	"Elimina %s": "Remove %s",
	"Scarta %s": "Discard %s",
	"Non eliminare": "Do not remove",
	"Pesca dal mazzo": "Draw from the deck",
	"Prendi %s": "Take %s",
	"Gioca tutte le risorse": "Play all resources",
	"Gioca %s": "Play %s",
	"Compra %s": "Buy %s",
	"Compra %s (%s)": "Buy %s (%s)",
	"Incassa %s": "Collect %s",
	"Ruba %d a %s": "Steal %d from %s",
	"%s scarta %d": "%s discards %d",
	"Togli %d punto a %s": "Take %d point from %s",
	"Togli %d punti a %s": "Take %d points from %s",
	"%s ruba una carta a %s.": "%s steals a card from %s.",
	"%s toglie %d a %s.": "%s takes %d points from %s.",
	"Nessuna carta": "No cards",
	"Stagione": "Season",
	"La tua plancia": "Your board",
	"Dado": "Die",
	"Dadi": "Dice",
	"mazzo %d": "deck %d",
	"scarti %d": "discards %d",
	"La tua mano": "Your hand",
	"La presa in corso": "Current trick",
	"In vendita": "For sale",
	"Il tuo mazzo": "Your deck",
	"Al centro": "In the centre",
	"Il mercato": "The market",
	"Mazzo": "Deck",
	"Scarti": "Discards",
	"Round": "Round",
	"Turno": "Turn",
	"In mano a %s": "In hand: %s",
	"Nessuna offerta: %s si scarta.": "No bids: %s is discarded.",
	"Offerte: %s.": "Bids: %s.",
	"%s vince %s per %d.": "%s wins %s for %d.",
	"Non offro": "No bid",
	"Offri %d": "Bid %d",
	"%s ha deciso.": "%s has decided.",
	"ha deciso": "has decided",
	"%s offre %d.": "%s bids %d.",
	"passa": "passes",
	"offre %d": "bids %d",
	"Tira il dado": "Roll the die",
	"Tira i dadi": "Roll the dice",
	"Tira ancora": "Roll again",
	"Tieni il %d": "Keep the %d",
	"Libera il %d": "Release the %d",
	"Ritira %d dado": "Reroll %d die",
	"Ritira %d dadi": "Reroll %d dice",
	"Fermati: +%d": "Stop: +%d",
	"Metti da parte %d e tira %d dado": "Set aside %d and roll %d die",
	"Metti da parte %d e tira %d dadi": "Set aside %d and roll %d dice",
	"%s segna %d in %s.": "%s scores %d in %s.",
	"%s si ferma: +%d.": "%s stops: +%d.",
	"%s tira %s": "%s rolls %s",
	"perde %d.": "%d lost.",
	"Lanci rimasti": "Rolls left",
	"Lanci rimasti: %d": "Rolls left: %d",
	"In ballo": "At stake",
	"In ballo: %d": "At stake: %d",
	"Tieni %s": "Keep %s",
	"Tieni %s (%s)": "Keep %s (%s)",
	"Scarta %s: +%s": "Discard %s: +%s",
	"%s ha scelto.": "%s has chosen.",
	"ha scelto": "has chosen",
	"%s tiene %s.": "%s keeps %s.",
	"Fine della mano %d.": "End of hand %d.",
	"Le mani vanno": "Hands go",
	"a sinistra": "to the left",
	"a destra": "to the right",
	"Mano %d: %d carte a testa, senza briscola.": "Hand %d: %d cards each, no trump.",
	"Mano %d: %d carte a testa, briscola %s.": "Hand %d: %d cards each, trump: %s.",
	"Prometti %d": "Promise %d",
	"%s promette %d.": "%s promises %d.",
	"%s vince la presa.": "%s wins the trick.",
	"Meeple su %s (%s)": "Meeple on %s (%s)",
	"Meeple su %s ()": "Meeple on %s",
	"Meeple sulla tua %s (%s)": "Meeple on your %s (%s)",
	"Chiudi il round": "Close the round",
	"%s tira %d: serve il numero esatto, resta dov'è.": "%s rolls %d: no exact number, no move.",
	"%s tira %d e arriva a %s: %s.": "%s rolls %d, to %s: %s.",
	"%s tira %d e arriva a %s.": "%s rolls %d, to %s.",
	"%s arriva in fondo e vince.": "%s reaches the end: victory.",
	"%s prende %s: %s.": "%s takes %s: %s.",
	"Le celle sono finite.": "No cells left.",
	"%s chiude il round.": "%s closes the round.",
	"%s va su %s: %s.": "%s goes to %s: %s.",
	"%s va su %s.": "%s goes to %s.",
	"%s salta il turno.": "%s skips the turn.",
	"Round %d: i meeple tornano a casa.": "Round %d: the meeples go back home.",
	"Rinforza %s (+2)": "Reinforce %s (+2)",
	"Occupa %s da %s": "Occupy %s from %s",
	"Attacca %s da %s (%d contro %d)": "Attack %s from %s (%d against %d)",
	"%s rinforza %s.": "%s reinforces %s.",
	"%s occupa %s con %d truppa.": "%s occupies %s with %d troop.",
	"%s occupa %s con %d truppe.": "%s occupies %s with %d troops.",
	"%s conquista %s da %s.": "%s conquers %s from %s.",
	"paga %s": "pay %s",
	"salti un turno": "skip a turn",
	"salti %d turni": "skip %d turns",
	"ritiri il dado": "reroll the die",
	"prendi %s": "take %s",
	"avanti di %d": "forward %d",
	"indietro di %d": "back %d",
	"+%d punti": "+%d points",
	"+%d punto": "+%d point",
	"%d punti": "%d points",
	"%d punto": "%d point",
	"%s prende il segnalino del primo giocatore.": "%s takes the first player marker.",
	"Lascia passare": "Let it pass",
	"in cima": "on top",
	"in fondo": "at the bottom",
	"Ora tocca a te: fai la tua prima mossa.": "Now it is your turn: make your first move.",
	"costo: %s": "cost: %s",
}

const EN := {
	# scritte sul piano
	"Bloccato: sbloccalo per spostarlo": "Locked: unlock it to move it",
	"Clic per selezionare, doppio clic per una carta, Maiusc per sceglierne più d'uno": "Click to select, double-click for one card, Shift to select several",
	" · attivo": " · active",
	"si scopre più avanti": "revealed later",
	"da esplorare": "to explore",
	"solo": "only",
	"Tempo!": "Time!",
	"Montagne": "Mountains",
	"Colline": "Hills",
	"Pianura": "Plains",
	"fuori dal round": "out of the round",
	"eliminato": "eliminated",
	"di turno": "playing",
	"costa %s": "%s coast",
	"tu": "you",
	"Impila": "Stack",
	"Le carte in una pila sola": "Cards in a single pile",
	"Impila solo carte della stessa fila": "Only cards of the same row can be stacked",
	"Separa": "Separate",
	"Rimette le carte dove erano": "Puts the cards back where they were",
	"Raggruppa": "Group",
	"Ctrl+Maiusc+G": "Ctrl+Shift+G",
	"Torna a dimensione, rotazione e posizione originali": "Back to the original size, rotation and position",
	"Ripristina": "Reset",
	"Sblocca": "Unlock",
	"Blocca": "Lock",
	"Ruota": "Rotate",
	" · turno %s": " · turn %s",
	"cambiato:": "changed:",
	"l'ultimo cambio": "the last change",
	"Novizio": "Novice",
	"Esperto ottimizzatore": "Expert optimiser",
	"Amante dell'azzardo": "Gambler",
	"Prudente": "Cautious",
	"Casual sociale": "Casual and social",
	"Aggressivo": "Aggressive",
	"Accumulatore": "Hoarder",
	"Una persona: gioca con il suo stile": "A persona: plays in its own style",
	"2-4: il regolamento non lo dice": "2-4: the rulebook does not say",
	"premi Fine turno": "press End turn",
	"scegli sul tavolo": "choose on the table",
	"è quella che il prototipo gioca": "the one the prototype plays",
	"il file che hai caricato, così com'è": "the file you uploaded, as it is",
	"Scrivi del testo": "Write some text",
	"Pulisci": "Clear",
	"Scrivi qui…": "Write here…",
	"Penna": "Pen",
	"Gomma": "Eraser",
	"prendi": "take",
	"%d carta": "%d card",
	"salta %d": "skip %d",
	"ritira": "reroll",
	"Gruppo · %d": "Group · %d",
	"Nuovo gruppo": "New group",
	"Rimetti qui": "Put back here",
	"Aggiungi a %s": "Add to %s",
	"%d di %d  ·  ‹ › per scorrere  ·  clic fuori per chiudere": "%d of %d  ·  ‹ › to browse  ·  click outside to close",
	"%s · gruppo %d": "%s · group %d",
	"o": "or",
	"%sentro %d s": "%swithin %d s",
	"%s: clic per cambiare il nome": "%s: click to change the name",
	"%s sta per giocare…": "%s is about to play…",
	"%s giocatori": "%s players",
	" · %d pag.": " · %d pages",
	" di %s": " by %s",
	"di lato: %s": "sideways: %s",
	"oppure %s": "or %s",
	"protetto": "protected",
	"vita": "life",
	"attacco": "attack",
	"%d nel castello": "%d in the castle",
	"%d carte": "%d cards",
	"rendita %d": "income %d",
	"denaro nascosto": "hidden money",
	"distanza %d": "distance %d",
	"a tiro": "in range",
	"sì": "yes",
	"no": "no",
	"Modifica": "Edit",
	"↻  Gira  (F)": "↻  Flip  (F)",
	"Icone visibili:": "Visible icons:",
	"bersaglio nascosto": "hidden target",
	"futuro": "future",
	"paga": "pay",
	"Vista intera  (0)": "Full view  (0)",
	# menu iniziale
	"Gioco da tavolo": "Board game",
	"Giocatori": "Players",
	"%d giocatori": "%d players",
	"%d-%d giocatori": "%d-%d players",
	"Gioca contro l'AI": "Play against the AI",
	"Facile": "Easy",
	"Normale": "Normal",
	"Difficile": "Hard",
	"Su misura": "Custom",
	"Personalizzato": "Custom",
	"Partita in locale · passatevi il dispositivo": "Local game · pass the device around",
	"Partita in locale": "Local game",
	"Gioca online": "Play online",
	"Il tuo nome": "Your name",
	"Crea partita": "Create game",
	"Giocatore": "Player",
	"Codice": "Code",
	"Entra": "Join",
	"Come si gioca": "How to play",
	"Guarda due AI": "Watch two AIs",
	"Guarda due AI che giocano": "Watch two AIs play",
	"Tutorial": "Tutorial",
	"Fatto con Mintboard": "Made with Mintboard",
	"Registrazione": "Recording",
	"Ti serve la password del prototipo: chiedila a chi ti ha invitato.": "You'll need the prototype password: ask whoever invited you.",
	"La partita verrà analizzata da AI Playtest": "This game will be analysed by AI Playtest",
	"Chiaro": "Light",
	"Scuro": "Dark",
	"Tema: ": "Theme: ",
	"Torna al menu": "Back to menu",
	# prepara il tavolo
	"Prepara il tavolo": "Set up the table",
	"Scegli quanti siete e chi siede a ogni posto: persone su questo dispositivo (vi passate lo schermo), AI di un livello o una persona, cioè un tipo di giocatore (novizio, esperto, amante del rischio…) per provare il gioco con giocatori diversi.": "Choose how many you are and who sits in each seat: people on this device (you pass the screen around), an AI of a given level, or a persona, a type of player (novice, expert, risk lover…) to try the game with different players.",
	"Scegli quanti siete e chi siede a ogni posto: persone, AI o personas": "Choose how many you are and who sits in each seat: people, AIs or personas",
	"Persona su questo dispositivo": "Person on this device",
	"AI facile": "Easy AI",
	"AI normale": "Normal AI",
	"AI difficile": "Hard AI",
	"Persona AI: %s": "AI persona: %s",
	"(questo gioco si gioca in %d)": "(this game is played by %d)",
	"Inizia la partita": "Start the game",
	"Indietro": "Back",
	"Giocatore %d": "Player %d",
	"Tu": "You",
	"Nome del giocatore": "Player name",
	"Il nome di questo giocatore AI": "This AI player's name",
	"Stile del compagno": "Partner's style",
	"Avversari": "Opponents",
	"Equilibrato": "Balanced",
	"Personas": "Personas",
	"L'AI di base, senza uno stile preferito": "The basic AI, with no preferred style",
	"Salva": "Save",
	# barra in alto e partita
	"Modifica il tavolo": "Edit the table",
	"Regole": "Rules",
	"Annulla": "Cancel",
	"Ricomincia": "Restart",
	"Menu": "Menu",
	"Altre opzioni": "More options",
	"Torna indietro di una mossa (Ctrl+Z)": "Go back one move (Ctrl+Z)",
	"Nuova partita da zero con gli stessi giocatori": "New game from scratch with the same players",
	"Veloce": "Fast",
	"Vista 3D": "3D view",
	"Suoni": "Sounds",
	"Timer": "Timer",
	"Foglietto": "Notepad",
	"Un foglietto per scrivere e disegnare": "A notepad to write and draw on",
	"FOGLIETTO %d": "NOTEPAD %d",
	"Scrivi qui": "Write here",
	"Insegna alle AI": "Teach the AIs",
	"Scrivi un trucco o una strategia: le AI lo imparano": "Write a trick or a strategy: the AIs learn it",
	"Scrivi un trucco o una strategia (es. senza gallo, punta agli insetti presto)": "Write a trick or a strategy (e.g. without the rooster, go for insects early)",
	"Invia": "Send",
	"Chiudi": "Close",
	"Saltata": "Skipped",
	"Ci penso…": "Thinking…",
	"Salta": "Skip",
	"Domanda %d di 3": "Question %d of 3",
	"Salvato nelle fonti: le AI lo useranno dalla prossima Prova il gioco": "Saved to the sources: the AIs will use it from the next Try the game",
	"Non riesco a salvarlo: la dashboard è accesa?": "I can't save it: is the dashboard running?",
	"Errore %d": "Error %d",
	"Timer della partita": "Game timer",
	"Partita": "Game",
	"Turno": "Turn",
	"Media del turno": "Average turn",
	"Azzera": "Reset",
	"Azzerare il timer?": "Reset the timer?",
	"Riprendi": "Resume",
	"Pausa": "Pause",
	"Cronaca": "Log",
	"CRONACA": "LOG",
	"%d giocate": "%d played",
	"Apri la cronaca": "Open the log",
	"Chiudi la cronaca": "Close the log",
	"EFFETTI IN GIOCO": "EFFECTS IN PLAY",
	"Tocca a te": "Your turn",
	"Fine turno": "End turn",
	"Fine turno (Invio)": "End turn (Enter)",
	"Finisci il turno": "End your turn",
	"Hai finito le mosse: premi Fine turno": "No moves left: press End turn",
	"Il primo che clicca vince": "The first to click wins",
	"Puoi rispondere": "You can respond",
	"Gioca quando vuoi": "Play whenever you like",
	"Si gioca senza turni": "No turns in this game",
	"Primo giocatore": "First player",
	"Confermi: %s?": "Confirm: %s?",
	"Sì": "Yes",
	"Mossa inviata…": "Move sent…",
	"Scrivi": "Write",
	"Partita finita · ": "Game over · ",
	"pareggio": "draw",
	"vince %s": "%s wins",
	"Pareggio!": "It's a draw!",
	"Hai vinto!": "You won!",
	"Vince %s": "%s wins",
	"Guarda il tavolo": "Look at the table",
	"Rivincita": "Rematch",
	"È il tuo turno a %s": "It's your turn in %s",
	"Questa partita usa le regole di prima del %s": "This game uses the rules from before %s",
	"Dado cambiato: %s": "Die changed: %s",
	" (%d mosse dopo non valgono più)": " (%d later moves no longer count)",
	# passa il dispositivo (richiesta 37 §3)
	"Passa il dispositivo a %s": "Pass the device to %s",
	"Sono %s": "I'm %s",
	"Sono pronto": "I'm ready",
	"Le carte degli altri restano coperte.": "The other players' cards stay hidden.",
	# tutorial
	"Salta il tutorial": "Skip the tutorial",
	"Avanti": "Next",
	"Gioca": "Play",
	# disponi (designer)
	"Salvo questa disposizione per il gioco?": "Save this layout for the game?",
	"Torna a disporre": "Back to arranging",
	"Solo per questa partita": "Just for this game",
	"Fine": "Done",
	"Disponi": "Arrange",
	"Sposta e ridimensiona zone e componenti del tavolo (solo tu, il designer)": "Move and resize the table's zones and components (only you, the designer)",
	"Annulla modifiche": "Discard changes",
	"Disposizione salvata nel gioco": "Layout saved to the game",
	"Non riesco a salvare: la dashboard è accesa?": "I can't save: is the dashboard running?",
	"Torna alla disposizione automatica": "Back to the automatic layout",
	"Rimetti": "Put back",
	"Rimetti in cima": "Put back on top",
	"In cima": "On top",
	"In fondo": "At the bottom",
	"di %d": "of %d",
	# regole e regolamento
	"Come si gioca a %s": "How to play %s",
	"Le regole non sono ancora scritte.": "The rules aren't written yet.",
	"Regolamento": "Rulebook",
	"Originale": "Original",
	"In breve": "In short",
	"Capitoli": "Chapters",
	"Versione di Mintboard": "Mintboard version",
	"Il prototipo gioca ancora le regole di prima del %s.": "The prototype still plays the rules from before %s.",
	"Il prototipo ha regole che il regolamento non ha ancora.": "The prototype has rules the rulebook doesn't have yet.",
	"Si apre fuori dal gioco, così com'è. Le regole che il prototipo gioca sono nella scheda Regolamento.": "It opens outside the game, as it is. The rules the prototype plays are in the Rulebook tab.",
	"Apri l'originale": "Open the original",
	# modifica la carta
	"Modifica la carta": "Edit the card",
	"Cambia tutte le %d copie": "Change all %d copies",
	"Il nome non può essere vuoto": "The name can't be empty",
	"Salvo…": "Saving…",
	"Carta salvata": "Card saved",
	"Le modifiche a questa carta non sono salvate.": "The changes to this card aren't saved.",
	"Lasciare le modifiche?": "Leave the changes?",
	"Continua a modificare": "Keep editing",
	"Lascia senza salvare": "Leave without saving",
	# storia della partita
	"I turni dopo si perdono.": "The later turns are lost.",
	"Riprendere dal turno %d?": "Resume from turn %d?",
	"Al primo turno": "To the first turn",
	"Turno prima (←)": "Previous turn (←)",
	"Turno dopo (→)": "Next turn (→)",
	"Alla fine": "To the end",
	"Round %d · turno %d di %d": "Round %d · turn %d of %d",
	"Turno %d di %d": "Turn %d of %d",
	"Fine · %d turni": "End · %d turns",
	"Riprendi da qui": "Resume from here",
	"Alla fine non c'è niente da riprendere": "At the end there's nothing to resume",
	"Si gioca di nuovo dal turno %d": "Play again from turn %d",
	"Stai guardando il turno %d ·": "You're looking at turn %d ·",
	"Risultati": "Results",
	"Torna alla fine": "Back to the end",
	# online
	"Il gioco è stato aggiornato mentre la stanza era aperta: ricaricate la pagina e createne una nuova.": "The game was updated while the room was open: everyone reload the page and create a new one.",
	"Non riesco a creare la stanza: il server della dashboard è acceso? (%s)": "I can't create the room: is the dashboard server running? (%s)",
	"STANZA": "ROOM",
	"Stanza «%s» non trovata o piena.": "Room «%s» not found or full.",
	"Dai questo codice agli altri giocatori. La partita parte quando tutti i posti sono presi.": "Give this code to the other players. The game starts when every seat is taken.",
	"Copia il link per gli altri": "Copy the link for the others",
	"Link copiato": "Link copied",
	"Condividi": "Share",
	"Esci": "Leave",
	"Al tavolo: ": "At the table: ",
	"Gioco «%s» non trovato o regole con errori.": "Game «%s» not found, or its rules have errors.",
	# tavolo
	"Plancia nascosta": "Hidden player board",
	"Di turno": "Playing",
	"Solo %s la vede": "Only %s can see it",
	"%s punti": "%s points",
	"%s punto": "%s point",
	"Nessuna carta giocata": "No cards played",
	"apri ›": "open ›",
	"Esc o clic fuori per chiudere": "Esc or click outside to close",
	"Clicca per chiudere": "Click to close",
	"Clic per chiudere": "Click to close",
	"Tasto destro: dettaglio": "Right click: details",
	"tasto destro: guarda dentro": "right click: look inside",
	"Nel sacchetto: %d pezzi": "In the bag: %d pieces",
	"La tua plancia": "Your player board",
	"La tua mano": "Your hand",
	"Mani degli avversari": "Opponents' hands",
	"La tua pila": "Your pile",
	"Pile degli avversari": "Opponents' piles",
	"Mazzo": "Deck",
	"Mano": "Hand",
	"Scarti": "Discard pile",
	"Mercato": "Market",
	"Tabellone": "Board",
	"Plancia": "Player board",
	"%d in mano": "%d in hand",
}

