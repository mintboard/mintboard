extends RefCounted
## M61.5: la lingua della Digital. Italiano di default; inglese o tedesco con ?lingua=en|de, con localStorage reiner.lingua
## (la stessa chiave della dashboard e della pagina di arrivo) o con --lingua en|de. I testi fissi di Label, Button,
## tooltip e placeholder si traducono da soli (auto-translate di Godot); quelli composti passano da tr().
## Le parole seguono contesto/glossario-en.md e glossario-de.md. I testi del gioco (regole, carte, azioni) restano quelli
## del designer: in tedesco, come in inglese, quelli di inglese() e dei campi _en.

static var codice := "it"

static func en() -> bool:
	return codice == "en"

static func de() -> bool:
	return codice == "de"

## Inglese o tedesco: i dati del gioco si mostrano in inglese (in tedesco non hanno una versione loro).
static func straniera() -> bool:
	return codice != "it"

## Da chiamare una volta, prima di costruire l'interfaccia.
static func scegli(args: PackedStringArray) -> void:
	var l := ""
	var i := args.find("--lingua")
	if i >= 0 and i + 1 < args.size():
		l = args[i + 1]
	elif OS.has_feature("web"):
		l = str(JavaScriptBridge.eval("(function(){try{return new URLSearchParams(location.search).get('lingua')||localStorage.getItem('reiner.lingua')||''}catch(e){return ''}})()", true))
	codice = l if l in ["en", "de"] else "it"
	if codice != "it":
		var voci := EN.duplicate()
		if codice == "de":
			voci.merge(DE, true)   # una voce tedesca mancante resta in inglese, mai in italiano
		var t := Translation.new()
		t.locale = codice
		for k in voci:
			t.add_message(k, voci[k])
		t.add_message("Annulla", "Rückgängig" if codice == "de" else "Undo", "mossa")   # nella barra è la mossa da annullare; nei dialoghi è Cancel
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
	if codice == "it" or s == "" or (_esatte.is_empty() and _modelli.is_empty()):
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
		if en.begins_with("%s ") and not pezzi.is_empty() and str(pezzi[0]) in ["Tu", "You", "Du"]:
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

const DE := {
	# menu iniziale
	"Gioco da tavolo": "Brettspiel",
	"Giocatori": "Spieler",
	"%d giocatori": "%d Spieler",
	"%d-%d giocatori": "%d-%d Spieler",
	"Gioca contro l'AI": "Gegen die KI spielen",
	"Facile": "Leicht",
	"Normale": "Normal",
	"Difficile": "Schwer",
	"Su misura": "Eigene",
	"Personalizzato": "Eigene",
	"Partita in locale · passatevi il dispositivo": "Lokale Partie · Gerät weiterreichen",
	"Partita in locale": "Lokale Partie",
	"Gioca online": "Online spielen",
	"Il tuo nome": "Dein Name",
	"Crea partita": "Partie erstellen",
	"Giocatore": "Spieler",
	"Codice": "Code",
	"Entra": "Beitreten",
	"Come si gioca": "So wird gespielt",
	"Guarda due AI": "Zwei KIs zusehen",
	"Guarda due AI che giocano": "Zwei KIs beim Spielen zusehen",
	"Tutorial": "Tutorial",
	"Fatto con Mintboard": "Erstellt mit Mintboard",
	"Registrazione": "Aufzeichnung",
	"Ti serve la password del prototipo: chiedila a chi ti ha invitato.": "Du brauchst das Passwort des Prototyps: Frag die Person, die dich eingeladen hat.",
	"La partita verrà analizzata da AI Playtest": "Die Partie wird vom KI-Spieltest analysiert",
	"Chiaro": "Hell",
	"Scuro": "Dunkel",
	"Tema: ": "Design: ",
	"Torna al menu": "Zum Menü",
	# prepara il tavolo
	"Prepara il tavolo": "Tisch vorbereiten",
	"Scegli quanti siete e chi siede a ogni posto: persone su questo dispositivo (vi passate lo schermo), AI di un livello o una persona, cioè un tipo di giocatore (novizio, esperto, amante del rischio…) per provare il gioco con giocatori diversi.": "Wähl, wie viele ihr seid und wer auf jedem Platz sitzt: Menschen an diesem Gerät (ihr reicht den Bildschirm weiter), eine KI einer bestimmten Stärke oder eine Persona, also ein Spielertyp (Neuling, Profi, Risikofreund…), um das Spiel mit verschiedenen Spielern zu testen.",
	"Scegli quanti siete e chi siede a ogni posto: persone, AI o personas": "Wähl, wie viele ihr seid und wer auf jedem Platz sitzt: Menschen, KIs oder Personas",
	"Persona su questo dispositivo": "Mensch an diesem Gerät",
	"AI facile": "Leichte KI",
	"AI normale": "Normale KI",
	"AI difficile": "Schwere KI",
	"Persona AI: %s": "KI-Persona: %s",
	"(questo gioco si gioca in %d)": "(dieses Spiel spielt man zu %d)",
	"Inizia la partita": "Partie starten",
	"Indietro": "Zurück",
	"Giocatore %d": "Spieler %d",
	"Tu": "Du",
	"Nome del giocatore": "Name des Spielers",
	"Il nome di questo giocatore AI": "Name dieses KI-Spielers",
	"Stile del compagno": "Stil des Partners",
	"Avversari": "Gegner",
	"Equilibrato": "Ausgewogen",
	"Personas": "Personas",
	"L'AI di base, senza uno stile preferito": "Die Basis-KI, ohne bevorzugten Stil",
	"Salva": "Speichern",
	# barra in alto e partita
	"Modifica il tavolo": "Tisch bearbeiten",
	"Regole": "Regeln",
	"Annulla": "Abbrechen",
	"Ricomincia": "Neu starten",
	"Menu": "Menü",
	"Altre opzioni": "Weitere Optionen",
	"Torna indietro di una mossa (Ctrl+Z)": "Einen Zug zurück (Strg+Z)",
	"Nuova partita da zero con gli stessi giocatori": "Neue Partie von vorn mit denselben Spielern",
	"Veloce": "Schnell",
	"Vista 3D": "3D-Ansicht",
	"Suoni": "Sounds",
	"Timer": "Timer",
	"Foglietto": "Notizzettel",
	"Un foglietto per scrivere e disegnare": "Ein Zettel zum Schreiben und Zeichnen",
	"FOGLIETTO %d": "NOTIZZETTEL %d",
	"Scrivi qui": "Hier schreiben",
	"Insegna alle AI": "Den KIs beibringen",
	"Scrivi un trucco o una strategia: le AI lo imparano": "Schreib einen Trick oder eine Strategie: Die KIs lernen daraus",
	"Scrivi un trucco o una strategia (es. senza gallo, punta agli insetti presto)": "Schreib einen Trick oder eine Strategie (z. B. ohne Hahn früh auf Insekten setzen)",
	"Invia": "Senden",
	"Chiudi": "Schließen",
	"Saltata": "Übersprungen",
	"Ci penso…": "Ich überlege…",
	"Salta": "Überspringen",
	"Domanda %d di 3": "Frage %d von 3",
	"Salvato nelle fonti: le AI lo useranno dalla prossima Prova il gioco": "In den Quellen gespeichert: Die KIs nutzen es ab dem nächsten „Spiel testen“",
	"Non riesco a salvarlo: la dashboard è accesa?": "Speichern nicht möglich: Läuft das Dashboard?",
	"Errore %d": "Fehler %d",
	"Timer della partita": "Partie-Timer",
	"Partita": "Partie",
	"Turno": "Zug",
	"Media del turno": "Zug im Schnitt",
	"Azzera": "Zurücksetzen",
	"Azzerare il timer?": "Timer zurücksetzen?",
	"Riprendi": "Fortsetzen",
	"Pausa": "Pause",
	"Cronaca": "Verlauf",
	"CRONACA": "VERLAUF",
	"%d giocate": "%d gespielt",
	"Apri la cronaca": "Verlauf öffnen",
	"Chiudi la cronaca": "Verlauf schließen",
	"EFFETTI IN GIOCO": "AKTIVE EFFEKTE",
	"Tocca a te": "Du bist am Zug",
	"Fine turno": "Zug beenden",
	"Fine turno (Invio)": "Zug beenden (Enter)",
	"Finisci il turno": "Beende deinen Zug",
	"Hai finito le mosse: premi Fine turno": "Keine Züge mehr: Drück Zug beenden",
	"Il primo che clicca vince": "Wer zuerst klickt, gewinnt",
	"Puoi rispondere": "Du kannst reagieren",
	"Gioca quando vuoi": "Spiel, wann du willst",
	"Si gioca senza turni": "Hier wird ohne Züge gespielt",
	"Primo giocatore": "Startspieler",
	"Confermi: %s?": "Bestätigen: %s?",
	"Sì": "Ja",
	"Mossa inviata…": "Zug gesendet…",
	"Scrivi": "Schreiben",
	"Partita finita · ": "Spielende · ",
	"pareggio": "unentschieden",
	"vince %s": "%s gewinnt",
	"Pareggio!": "Unentschieden!",
	"Hai vinto!": "Du hast gewonnen!",
	"Vince %s": "%s gewinnt",
	"Guarda il tavolo": "Tisch ansehen",
	"Rivincita": "Revanche",
	"È il tuo turno a %s": "Du bist am Zug in %s",
	"Questa partita usa le regole di prima del %s": "Diese Partie nutzt die Regeln von vor dem %s",
	"Dado cambiato: %s": "Würfel geändert: %s",
	" (%d mosse dopo non valgono più)": " (%d spätere Züge gelten nicht mehr)",
	# passa il dispositivo (richiesta 37 §3)
	"Passa il dispositivo a %s": "Gib das Gerät an %s weiter",
	"Sono %s": "Ich bin %s",
	"Sono pronto": "Ich bin bereit",
	"Le carte degli altri restano coperte.": "Die Karten der anderen bleiben verdeckt.",
	# tutorial
	"Salta il tutorial": "Tutorial überspringen",
	"Avanti": "Weiter",
	"Gioca": "Spielen",
	# disponi (designer)
	"Salvo questa disposizione per il gioco?": "Diese Anordnung für das Spiel speichern?",
	"Torna a disporre": "Weiter anordnen",
	"Solo per questa partita": "Nur für diese Partie",
	"Fine": "Fertig",
	"Disponi": "Anordnen",
	"Sposta e ridimensiona zone e componenti del tavolo (solo tu, il designer)": "Zonen und Spielmaterial auf dem Tisch verschieben und skalieren (nur du, der Spieleautor)",
	"Annulla modifiche": "Änderungen verwerfen",
	"Disposizione salvata nel gioco": "Anordnung im Spiel gespeichert",
	"Non riesco a salvare: la dashboard è accesa?": "Speichern nicht möglich: Läuft das Dashboard?",
	"Torna alla disposizione automatica": "Zurück zur automatischen Anordnung",
	"Rimetti": "Zurücklegen",
	"Rimetti in cima": "Wieder obenauf legen",
	"In cima": "Oben",
	"In fondo": "Unten",
	"di %d": "von %d",
	# regole e regolamento
	"Come si gioca a %s": "So spielt man %s",
	"Le regole non sono ancora scritte.": "Die Regeln sind noch nicht geschrieben.",
	"Regolamento": "Regelheft",
	"Originale": "Original",
	"In breve": "Kurz gesagt",
	"Capitoli": "Kapitel",
	"Versione di Mintboard": "Mintboard-Version",
	"Il prototipo gioca ancora le regole di prima del %s.": "Der Prototyp spielt noch die Regeln von vor dem %s.",
	"Il prototipo ha regole che il regolamento non ha ancora.": "Der Prototyp hat Regeln, die noch nicht im Regelheft stehen.",
	"Si apre fuori dal gioco, così com'è. Le regole che il prototipo gioca sono nella scheda Regolamento.": "Öffnet sich außerhalb des Spiels, so wie es ist. Die Regeln, die der Prototyp spielt, stehen im Tab Regelheft.",
	"Apri l'originale": "Original öffnen",
	# modifica la carta
	"Modifica la carta": "Karte bearbeiten",
	"Cambia tutte le %d copie": "Alle %d Exemplare ändern",
	"Il nome non può essere vuoto": "Der Name darf nicht leer sein",
	"Salvo…": "Speichert…",
	"Carta salvata": "Karte gespeichert",
	"Le modifiche a questa carta non sono salvate.": "Die Änderungen an dieser Karte sind nicht gespeichert.",
	"Lasciare le modifiche?": "Änderungen verwerfen?",
	"Continua a modificare": "Weiter bearbeiten",
	"Lascia senza salvare": "Ohne Speichern verlassen",
	# storia della partita
	"I turni dopo si perdono.": "Die späteren Züge gehen verloren.",
	"Riprendere dal turno %d?": "Ab Zug %d fortsetzen?",
	"Al primo turno": "Zum ersten Zug",
	"Turno prima (←)": "Vorheriger Zug (←)",
	"Turno dopo (→)": "Nächster Zug (→)",
	"Alla fine": "Zum Ende",
	"Round %d · turno %d di %d": "Runde %d · Zug %d von %d",
	"Turno %d di %d": "Zug %d von %d",
	"Fine · %d turni": "Ende · %d Züge",
	"Riprendi da qui": "Ab hier fortsetzen",
	"Alla fine non c'è niente da riprendere": "Am Ende gibt es nichts fortzusetzen",
	"Si gioca di nuovo dal turno %d": "Ab Zug %d wird neu gespielt",
	"Stai guardando il turno %d ·": "Du siehst Zug %d ·",
	"Risultati": "Ergebnisse",
	"Torna alla fine": "Zurück zum Ende",
	# online
	"Non riesco a creare la stanza: il server della dashboard è acceso? (%s)": "Raum kann nicht erstellt werden: Läuft der Dashboard-Server? (%s)",
	"Stanza «%s» non trovata o piena.": "Raum „%s“ nicht gefunden oder voll.",
	"Dai questo codice agli altri giocatori. La partita parte quando tutti i posti sono presi.": "Gib diesen Code an die anderen Spieler. Die Partie startet, wenn alle Plätze besetzt sind.",
	"Copia il link per gli altri": "Link für die anderen kopieren",
	"Link copiato": "Link kopiert",
	"Condividi": "Teilen",
	"Esci": "Verlassen",
	"Al tavolo: ": "Am Tisch: ",
	"Gioco «%s» non trovato o regole con errori.": "Spiel „%s“ nicht gefunden oder Regeln fehlerhaft.",
	# tavolo
	"Plancia nascosta": "Verdecktes Tableau",
	"Di turno": "Am Zug",
	"Solo %s la vede": "Nur %s sieht es",
	"%s punti": "%s Punkte",
	"%s punto": "%s Punkt",
	"Nessuna carta giocata": "Keine Karte gespielt",
	"apri ›": "öffnen ›",
	"Esc o clic fuori per chiudere": "Esc oder Klick daneben zum Schließen",
	"Clicca per chiudere": "Zum Schließen klicken",
	"Clic per chiudere": "Zum Schließen klicken",
	"Tasto destro: dettaglio": "Rechtsklick: Details",
	"tasto destro: guarda dentro": "Rechtsklick: hineinschauen",
	"Nel sacchetto: %d pezzi": "Im Beutel: %d Teile",
	"La tua plancia": "Dein Tableau",
	"La tua mano": "Deine Hand",
	"Mani degli avversari": "Hände der Gegner",
	"La tua pila": "Dein Stapel",
	"Pile degli avversari": "Stapel der Gegner",
	"Mazzo": "Deck",
	"Mano": "Hand",
	"Scarti": "Ablage",
	"Mercato": "Markt",
	"Tabellone": "Spielplan",
	"Plancia": "Tableau",
	"%d in mano": "%d auf der Hand",
}
