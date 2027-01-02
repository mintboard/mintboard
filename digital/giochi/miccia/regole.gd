extends "res://nucleo/regole.gd"
## Miccia — esempio di M36.5 (mischiare il mazzo, scegliere dove rimettere una carta), regole e nomi originali.
## Nel mazzo ci sono tante micce quanti giocatori meno uno. Al tuo turno puoi giocare carte dalla mano, poi peschi.
## Se peschi una miccia e hai un disinnesco, lo scarti e rimetti la miccia nel mazzo dove vuoi (anche in cima, per chi
## viene dopo); senza disinnesco sei fuori. Mescola rimescola il mazzo, Sbircia ti mostra le prime tre carte, Salta
## chiude il turno senza pescare. Vince l'ultimo rimasto.

const AZIONI := {"Mescola": "rimescola il mazzo", "Sbircia": "guarda le prime tre carte", "Salta": "chiudi il turno senza pescare"}

func info() -> Dictionary:
	return {
		"nome_en": "Fuse", "nome": "Miccia", "giocatori": {"min": 2, "max": 5},
		"descrizione_en": "Draw without blowing the fuse; if you defuse it, you decide where to put it back.", "descrizione": "Pesca senza far scoppiare la miccia; se la disinneschi, decidi tu dove rimetterla.",
		"regole_brevi_en": "On your turn you may play Shuffle, Peek or Skip, then you draw a card.\nIf you draw a fuse and have a defuser, put the fuse back in the deck wherever you want; without a defuser you are out.\nThe last one left wins.", "regole_brevi": "Al tuo turno puoi giocare Mescola, Sbircia o Salta, poi peschi una carta.\nSe peschi una miccia e hai un disinnesco, rimetti la miccia nel mazzo dove vuoi; senza disinnesco sei fuori.\nVince l'ultimo rimasto.",
	}

func _carta(nome: String) -> Dictionary:
	var colori := {"Miccia": "#B23A2E", "Disinnesco": "#3E8A4F", "Mescola": "#3E6FA8", "Sbircia": "#7A5AA8", "Salta": "#C99A1E", "Sassolino": "#8A8378"}
	return {"titolo": nome, "testo": AZIONI.get(nome, "non fa niente" if nome == "Sassolino" else ""), "colore": colori.get(nome, "#888888")}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var n := giocatori.size()
	var mazzo := []
	for k in 4:
		for nome in AZIONI:
			mazzo.append(_carta(nome))
	for k in 12:
		mazzo.append(_carta("Sassolino"))
	for k in 2:
		mazzo.append(_carta("Disinnesco"))
	mescola(mazzo, rng)
	var mani := []
	for g in n:
		var mano := [_carta("Disinnesco")]
		for k in 4:
			mano.append(mazzo.pop_back())
		mani.append(mano)
	for k in n - 1:
		mazzo.append(_carta("Miccia"))
	mescola(mazzo, rng)
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "mazzo": mazzo, "mani": mani, "scarti": [], "fase": "gioca", "vivi": [], "visti": [], "finita": false}
	for g in n:
		s.vivi.append(true)
		s.visti.append([])
	inizia_ordine(s, 0)
	scrivi(s, "Nel mazzo c'è una miccia." if n == 2 else "Nel mazzo ci sono %d micce." % (n - 1))
	return s

func mosse(s: Dictionary, g: int) -> Array:
	if g != di_turno(s) or finita(s):
		return []
	if s.fase == "rimetti":
		return mosse_posizione(s.mazzo, "Rimetti la miccia")
	var out := []
	for i in s.mani[g].size():
		var nome := str(s.mani[g][i].titolo)
		if AZIONI.has(nome):
			out.append({"testo": "Gioca %s (%s)" % [nome, AZIONI[nome]], "zona": "mano", "indice": i})
	out.append({"testo": "Pesca", "zona": "mazzo", "indice": 0})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var nome := str(s.giocatori[g].nome)
	if s.fase == "rimetti":
		metti_nel_mazzo(s.mazzo, _carta("Miccia"), int(m.posizione))
		scrivi(s, "%s rimette la miccia nel mazzo, in un punto segreto" % nome)
		s.fase = "gioca"
		_prossimo(s, g)
		return
	if str(m.get("zona", "")) == "mano":
		var c: Dictionary = s.mani[g][int(m.indice)]
		s.mani[g].remove_at(int(m.indice))
		s.scarti.append(c)
		match str(c.titolo):
			"Mescola":
				mescola(s.mazzo, rng)
				scrivi(s, "%s mescola il mazzo" % nome)
			"Sbircia":
				s.visti[g] = s.mazzo.slice(maxi(0, s.mazzo.size() - 3)).duplicate()
				s.visti[g].reverse()
				scrivi(s, "%s sbircia le prime tre carte" % nome)
			"Salta":
				scrivi(s, "%s salta il turno senza pescare" % nome)
				_prossimo(s, g)
		return
	# pesca
	var c: Dictionary = s.mazzo.pop_back()
	for h in s.visti.size():
		s.visti[h] = []   # il mazzo è cambiato: quello che si era visto non vale più
	if str(c.titolo) != "Miccia":
		s.mani[g].append(c)
		scrivi(s, "%s pesca una carta" % nome)
		_prossimo(s, g)
		return
	var dis := -1
	for i in s.mani[g].size():
		if str(s.mani[g][i].titolo) == "Disinnesco":
			dis = i
	if dis >= 0:
		s.scarti.append(s.mani[g][dis])
		s.mani[g].remove_at(dis)
		scrivi(s, "%s pesca la miccia e la disinnesca" % nome)
		s.fase = "rimetti"
		return
	s.vivi[g] = false
	s.scarti.append(c)
	scrivi(s, "%s pesca la miccia: è fuori" % nome)
	if s.vivi.count(true) <= 1:
		s.finita = true
		return
	_prossimo(s, g)

func _prossimo(s: Dictionary, g: int) -> void:
	var n: int = s.giocatori.size()
	for k in range(1, n + 1):
		if bool(s.vivi[(g + k) % n]):
			s.turno = (g + k) % n
			return

func punteggi(s: Dictionary) -> Array:
	return s.vivi.map(func(v): return 1 if v else 0)

func vincitore(s: Dictionary) -> int:
	return s.vivi.find(true) if s.vivi.count(true) == 1 else -1

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

func cosa_fare(s: Dictionary, _g: int) -> String:
	return "rimetti la miccia nel mazzo" if s.fase == "rimetti" else "gioca una carta azione o pesca"

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := s.duplicate(true)
	v["mazzo"] = s.mazzo.size()
	for h in v.mani.size():
		if h != g:
			v.mani[h] = v.mani[h].map(func(_c): return {"coperta": true})
	v["visti_io"] = s.visti[g] if g >= 0 and g < s.visti.size() else []
	v["plance"] = []
	for h in s.giocatori.size():
		v.plance.append({"risorse": {"carte": s.mani[h].size()}, "testo": "in gioco" if bool(s.vivi[h]) else "fuori", "punti": 1 if bool(s.vivi[h]) else 0})
	return v

func inglese() -> Dictionary:
	return {
		"rimescola il mazzo": "shuffle the deck",
		"guarda le prime tre carte": "look at the top three cards",
		"chiudi il turno senza pescare": "end your turn without drawing",
		"Miccia": "Fuse",
		"non fa niente": "does nothing",
		"Sassolino": "Pebble",
		"Disinnesco": "Defuser",
		"Nel mazzo c'è una miccia.": "There is one fuse in the deck.",
		"Nel mazzo ci sono %d micce.": "There are %d fuses in the deck.",
		"Rimetti la miccia": "Put the fuse back",
		"Gioca %s (%s)": "Play %s (%s)",
		"Pesca": "Draw",
		"%s rimette la miccia nel mazzo, in un punto segreto": "%s puts the fuse back in the deck, in a secret spot",
		"%s mescola il mazzo": "%s shuffles the deck",
		"%s sbircia le prime tre carte": "%s peeks at the top three cards",
		"%s salta il turno senza pescare": "%s skips the draw",
		"%s pesca una carta": "%s draws a card",
		"%s pesca la miccia e la disinnesca": "%s draws the fuse: defused",
		"%s pesca la miccia: è fuori": "%s draws the fuse: out of the game",
		"rimetti la miccia nel mazzo": "put the fuse back in the deck",
		"gioca una carta azione o pesca": "play an action card or draw",
		"in gioco": "still in",
		"Mescola": "Shuffle",
		"Sbircia": "Peek",
		"Salta": "Skip",
		"Mazzo": "Deck",
		"Le prime tre (Sbircia)": "The top three (Peek)",
		"La tua mano": "Your hand",
		"Carte in mano": "Cards in hand",
		"Rimetti la miccia in cima": "Put the fuse back on top",
		"Rimetti la miccia in fondo": "Put the fuse back at the bottom",
		"Rimetti la miccia %d° dalla cima": "Put the fuse back at number %d from the top",
		"fuori": "out",
	}
