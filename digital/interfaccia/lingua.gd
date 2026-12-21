extends RefCounted
## M61.5: la lingua della Digital. Italiano di default; inglese con ?lingua=en, con localStorage reiner.lingua = "en"
## (la stessa chiave della dashboard e della pagina di arrivo) o con --lingua en. I testi fissi di Label, Button,
## tooltip e placeholder si traducono da soli (auto-translate di Godot); quelli composti passano da tr().
## Le parole seguono contesto/glossario-en.md. I testi del gioco (regole, carte, azioni) restano quelli del designer.

static var codice := "it"

static func en() -> bool:
	return codice == "en"

## Da chiamare una volta, prima di costruire l'interfaccia.
static func scegli(args: PackedStringArray) -> void:
	var l := ""
	var i := args.find("--lingua")
	if i >= 0 and i + 1 < args.size():
		l = args[i + 1]
	elif OS.has_feature("web"):
		l = str(JavaScriptBridge.eval("(function(){try{return new URLSearchParams(location.search).get('lingua')||localStorage.getItem('reiner.lingua')||''}catch(e){return ''}})()", true))
	codice = "en" if l == "en" else "it"
	if codice == "en":
		var t := Translation.new()
		t.locale = "en"
		for k in EN:
			t.add_message(k, EN[k])
		t.add_message("Annulla", "Undo", "mossa")   # nella barra è la mossa da annullare; nei dialoghi è Cancel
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
static var _fatti := {}           # testo → traduzione già cercata (la cronaca si ridisegna spesso)
static func imposta_gioco(d: Dictionary) -> void:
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
	if codice != "en" or s == "" or (_esatte.is_empty() and _modelli.is_empty()):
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
			pezzi.append(int(p) if m.tipi[j] == "d" else str(_esatte.get(p, p)))
		var en := str(m.en)
		if en.begins_with("%s ") and not pezzi.is_empty() and str(pezzi[0]) in ["Tu", "You"]:
			# il giocatore umano: «You take», non «You takes» (Orchestratore)
			pezzi[0] = "You"
			var verbo := en.substr(3).get_slice(" ", 0)
			en = "%s " + _seconda_persona(verbo) + en.substr(3 + verbo.length())
		out = en % pezzi
		break
	_fatti[s] = out
	return out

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

const EN := {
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
	"Non riesco a creare la stanza: il server della dashboard è acceso? (%s)": "I can't create the room: is the dashboard server running? (%s)",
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
