extends "res://nucleo/regole.gd"
## Allerta — partita d'esempio del template Stile Pandemic (cooperativo su mappa), regole e nomi originali.
## Tutti insieme contro tre contagi (rosso, blu, giallo) su 12 città collegate. Al tuo turno fai 4 azioni:
## spostati in una città vicina, cura (togli un cubetto; tutti se il contagio ha l'antidoto), oppure nel centro di
## ricerca (Altavilla) scarta 3 carte dello stesso colore per scoprire l'antidoto. Poi peschi 2 carte (le Allerte
## fanno esplodere una città e accelerano il contagio) e il contagio colpisce. Una città con 3 cubetti che ne riceve
## un altro scoppia sulle vicine. Vincete con i 3 antidoti; perdete a 8 focolai, se finisce una scorta di cubetti
## o se finisce il mazzo.

const COLORI := {"blu": "#2F6EA8", "giallo": "#E2B43A", "rosso": "#C8372D"}
const CITTA := [["Altavilla", 0.15, 0.25, "blu"], ["Brumaria", 0.32, 0.12, "blu"], ["Corvara", 0.3, 0.4, "blu"], ["Dunberg", 0.1, 0.52, "blu"],
	["Esmira", 0.18, 0.78, "giallo"], ["Fontesol", 0.42, 0.64, "giallo"], ["Granadal", 0.36, 0.9, "giallo"], ["Hollin", 0.6, 0.82, "giallo"],
	["Isparta", 0.6, 0.3, "rosso"], ["Jadeport", 0.8, 0.14, "rosso"], ["Kirovo", 0.76, 0.48, "rosso"], ["Lunhai", 0.92, 0.66, "rosso"]]
const LINK := [[0, 1], [0, 2], [0, 3], [1, 2], [2, 3], [1, 8], [2, 8], [3, 4], [4, 5], [4, 6], [5, 6], [5, 7], [6, 7], [2, 5],
	[7, 10], [8, 9], [8, 10], [9, 10], [10, 11], [7, 11]]
const CENTRO := 0
const TASSI := [2, 2, 2, 3, 3]
const SCORTA := 24
const AZIONI := 4
const CARTE_ANTIDOTO := 3
const FOCOLAI := 8

func info() -> Dictionary:
	return {
		"nome_en": "Outbreak", "nome": "Allerta", "giocatori": {"min": 2, "max": 4},
		"descrizione_en": "All together against three plagues: move between cities, treat them and find the three antidotes before it is too late.", "descrizione": "Tutti insieme contro tre contagi: muovetevi tra le città, curate, scoprite i tre antidoti prima che sia tardi.",
		"regole_brevi_en": "You are a team: you win or lose together.\nOn your turn you take 4 actions: move to a connected city, treat (remove one cube of the colour you choose; with the antidote you remove them all), or in Altavilla discard 3 cards of the same colour to find that colour's antidote, or give a card to a teammate in the same city.\nThen you draw 2 cards: an Outbreak puts 3 cubes in one city and speeds up the infection. Finally the infection puts one cube in 2-4 cities.\nA city with 3 cubes of one colour that receives another one erupts: one cube to each neighbour.\nYou win with all 3 antidotes. You lose at 8 eruptions, if a supply of cubes runs out or if the deck runs out.", "regole_brevi": "Siete una squadra: vincete o perdete insieme.\nAl tuo turno fai 4 azioni: spostati in una città collegata, cura (togli un cubetto del colore che scegli; se c'è l'antidoto li togli tutti), o ad Altavilla scarta 3 carte dello stesso colore per scoprire l'antidoto di quel colore, o dai una carta a un compagno nella tua stessa città.\nPoi peschi 2 carte: un'Allerta fa arrivare 3 cubetti in una città e accelera il contagio. Infine il contagio mette un cubetto in 2-4 città.\nUna città con 3 cubetti di un colore che ne riceve un altro scoppia: un cubetto a ogni vicina.\nVincete con i 3 antidoti. Perdete a 8 focolai, se finisce una scorta di cubetti o se finisce il mazzo.",
	}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var mazzo := []
	for i in CITTA.size():
		for k in 2:
			mazzo.append(_carta(i))
	mescola(mazzo, rng)
	var contagio := range(CITTA.size()) + range(CITTA.size())
	mescola(contagio, rng)
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "mazzo": [], "mani": [], "posizioni": [], "azioni": AZIONI,
		"cubi": [], "scorta": {}, "contagio": contagio, "scarti_contagio": [], "tasso": 0, "focolai": 0, "antidoti": {},
		"finita": false, "vinto": false, "mosse": 0}
	for i in CITTA.size():
		s.cubi.append({})
	for c in COLORI:
		s.scorta[c] = SCORTA
	var n_carte: int = {2: 4, 3: 3, 4: 2}[giocatori.size()]
	for g in giocatori.size():
		s.mani.append(pesca(mazzo, n_carte))
		s.posizioni.append(CENTRO)
	# due Allerte, una per ogni metà del mazzo
	var meta := mazzo.size() / 2
	var pile := [mazzo.slice(0, meta), mazzo.slice(meta)]
	for p in pile:
		p.append({"titolo": "Allerta!", "colore": "#1B1B1F", "tipo": "allerta", "stile": "minimale", "testo": "3 cubetti e il contagio accelera"})
		mescola(p, rng)
		s.mazzo.append_array(p)
	for quanti in [3, 2, 2, 2, 1, 1, 1, 1]:
		var i: int = s.contagio.size() - 1
		while s.scarti_contagio.has(s.contagio[i]):   # città diverse all'inizio
			i -= 1
		var c: int = s.contagio[i]
		s.contagio.remove_at(i)
		s.scarti_contagio.append(c)
		for k in quanti:
			_aggiungi(s, c, CITTA[c][3], {})
	scrivi(s, "Il contagio è partito in 8 città. Tutti partono da Altavilla, il centro di ricerca.")
	return s

static func _carta(i: int) -> Dictionary:
	return {"titolo": CITTA[i][0], "colore": COLORI[CITTA[i][3]], "tipo": CITTA[i][3], "citta": i, "stile": "minimale"}

static func vicine(c: int) -> Array:
	var out := []
	for l in LINK:
		if int(l[0]) == c:
			out.append(l[1])
		elif int(l[1]) == c:
			out.append(l[0])
	return out

## Un cubetto di quel colore nella città; a 3 la città scoppia sulle vicine (una volta per catena).
func _aggiungi(s: Dictionary, c: int, colore: String, catena: Dictionary) -> void:
	if bool(s.finita):
		return
	if int(s.cubi[c].get(colore, 0)) >= 3:
		if catena.has(c):
			return
		catena[c] = true
		s.focolai = int(s.focolai) + 1
		scrivi(s, "Focolaio a %s!" % CITTA[c][0])
		if int(s.focolai) >= FOCOLAI:
			_perdi(s, "%d focolai" % FOCOLAI)
			return
		for v in vicine(c):
			_aggiungi(s, v, colore, catena)
		return
	if int(s.scorta[colore]) <= 0:
		_perdi(s, "finiti i cubetti %s" % colore)
		return
	s.cubi[c][colore] = int(s.cubi[c].get(colore, 0)) + 1
	s.scorta[colore] = int(s.scorta[colore]) - 1

func _perdi(s: Dictionary, perche: String) -> void:
	s.finita = true
	s.vinto = false
	scrivi(s, "Avete perso: %s." % perche)

func mosse(s: Dictionary, g: int) -> Array:
	if g != di_turno(s) or finita(s):
		return []
	var out := []
	var qui: int = s.posizioni[g]
	for v in vicine(qui):
		out.append({"testo": "Vai a %s" % CITTA[v][0], "zona": "mappa", "nodo": v, "indice": v})
	for c in s.cubi[qui]:
		if int(s.cubi[qui][c]) > 0:
			out.append({"testo": "Cura il contagio %s a %s" % [c, CITTA[qui][0]], "cura": c})
	if qui == CENTRO:
		var n := {}
		for k in s.mani[g]:
			if k.tipo in COLORI:
				n[k.tipo] = int(n.get(k.tipo, 0)) + 1
		for c in n:
			if int(n[c]) >= CARTE_ANTIDOTO and not s.antidoti.has(c):
				out.append({"testo": "Scopri l'antidoto %s (%d carte)" % [c, CARTE_ANTIDOTO], "antidoto": c})
	for p in s.giocatori.size():
		if p != g and int(s.posizioni[p]) == qui:
			for i in s.mani[g].size():
				out.append({"testo": "Dai %s a %s" % [s.mani[g][i].titolo, s.giocatori[p].nome], "dai": i, "a": p})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var nome := str(s.giocatori[g].nome)
	s.mosse = int(s.mosse) + 1
	if m.has("nodo"):
		s.posizioni[g] = int(m.nodo)
		scrivi(s, "%s va a %s." % [nome, CITTA[int(m.nodo)][0]])
		s.azioni = int(s.azioni) - 1
	elif m.has("cura"):
		var qui: int = s.posizioni[g]
		var tolti: int = int(s.cubi[qui][m.cura]) if s.antidoti.has(m.cura) else 1
		s.cubi[qui][m.cura] = int(s.cubi[qui][m.cura]) - tolti
		s.scorta[m.cura] = int(s.scorta[m.cura]) + tolti
		scrivi(s, "%s cura %s a %s." % [nome, m.cura, CITTA[qui][0]])
		s.azioni = int(s.azioni) - 1
	elif m.has("antidoto"):
		var via := CARTE_ANTIDOTO
		var mano: Array = s.mani[g]
		for i in range(mano.size() - 1, -1, -1):
			if via > 0 and mano[i].tipo == m.antidoto:
				mano.remove_at(i)
				via -= 1
		s.antidoti[m.antidoto] = true
		scrivi(s, "%s scopre l'antidoto %s!" % [nome, m.antidoto])
		s.azioni = int(s.azioni) - 1
		if s.antidoti.size() == COLORI.size():
			s.finita = true
			s.vinto = true
			scrivi(s, "Tutti e tre gli antidoti: avete vinto!")
			return
	else:
		var carta: Dictionary = s.mani[g][int(m.dai)]
		s.mani[g].remove_at(int(m.dai))
		s.mani[int(m.a)].append(carta)
		scrivi(s, "%s dà %s a %s." % [nome, carta.titolo, s.giocatori[int(m.a)].nome])
		s.azioni = int(s.azioni) - 1
	if int(s.azioni) <= 0:
		_fine_turno(s, g, rng)
	if int(s.mosse) > 600:
		_perdi(s, "troppo tempo")

func _fine_turno(s: Dictionary, g: int, rng: RandomNumberGenerator) -> void:
	for k in 2:
		if s.mazzo.is_empty():
			_perdi(s, "finito il mazzo")
			return
		var c: Dictionary = s.mazzo.pop_back()
		if c.tipo == "allerta":
			s.tasso = mini(int(s.tasso) + 1, TASSI.size() - 1)
			if s.contagio.is_empty():
				s.contagio = s.scarti_contagio
				s.scarti_contagio = []
			var citta: int = s.contagio.pop_front()
			scrivi(s, "Allerta! %s riceve 3 cubetti." % CITTA[citta][0])
			for i in 3:
				_aggiungi(s, citta, CITTA[citta][3], {})
			s.scarti_contagio.append(citta)
			mescola(s.scarti_contagio, rng)
			s.contagio.append_array(s.scarti_contagio)
			s.scarti_contagio = []
		else:
			s.mani[g].append(c)
		if bool(s.finita):
			return
	while s.mani[g].size() > 7:
		s.mani[g].remove_at(_meno_utile(s.mani[g]))
	for k in int(TASSI[int(s.tasso)]):
		if s.contagio.is_empty():
			s.contagio = s.scarti_contagio
			s.scarti_contagio = []
		var citta: int = s.contagio.pop_back()
		s.scarti_contagio.append(citta)
		_aggiungi(s, citta, CITTA[citta][3], {})
		if bool(s.finita):
			return
	s.azioni = AZIONI
	s.turno = (g + 1) % s.giocatori.size()

## Si scarta la carta del colore di cui si hanno meno carte.
static func _meno_utile(mano: Array) -> int:
	var n := {}
	for k in mano:
		n[k.tipo] = int(n.get(k.tipo, 0)) + 1
	var peggio := 0
	for i in mano.size():
		if int(n[mano[i].tipo]) < int(n[mano[peggio].tipo]):
			peggio = i
	return peggio

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

func punteggi(s: Dictionary) -> Array:
	var p: int = s.antidoti.size() * 10 - int(s.focolai)
	return s.giocatori.map(func(_g): return p)

func vincitore(s: Dictionary) -> int:
	return 0 if bool(s.get("vinto", false)) else -1

func riepilogo(s: Dictionary, g: int) -> Array:
	return [{"testo": "Antidoti", "valore": "%d di 3" % s.antidoti.size()}, {"testo": "Focolai", "valore": "%d di %d" % [int(s.focolai), FOCOLAI]},
		{"testo": "Contagio", "valore": str(TASSI[int(s.tasso)])}, {"testo": "Mazzo", "valore": str(s.mazzo.size())},
		{"testo": "Azioni", "valore": str(s.azioni)}]

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := s.duplicate(true)
	var nodi := []
	for i in CITTA.size():
		var pezzi := []
		for c in s.cubi[i]:
			for k in int(s.cubi[i][c]):
				pezzi.append({"forma": "cubo", "colore": COLORI[c]})
		for p in s.posizioni.size():
			if int(s.posizioni[p]) == i:
				pezzi.append({"modello": "meeple_classico", "giocatore": p})
		nodi.append({"nome": CITTA[i][0] + (" ✚" if i == CENTRO else ""), "x": CITTA[i][1], "y": CITTA[i][2], "dimensione": 1.6,
			"colore": COLORI[CITTA[i][3]], "pezzi": pezzi})
	v["rete"] = {"nodi": nodi, "tratte": LINK.map(func(l): return {"da": l[0], "a": l[1], "colore": "#6A7F92"})}
	v["plance"] = []
	for i in s.giocatori.size():
		v.plance.append({"testo": "a " + CITTA[int(s.posizioni[i])][0], "carte": s.mani[i]})
	v["antidoti_v"] = COLORI.keys().map(func(c): return {"titolo": "Antidoto " + c, "colore": COLORI[c] if s.antidoti.has(c) else "#55585C", "stile": "minimale", "testo": "scoperto" if s.antidoti.has(c) else "da scoprire"})
	v.mazzo = s.mazzo.map(func(_c): return {"coperta": true})
	return v

func determinizza(s: Dictionary, g: int, rng: RandomNumberGenerator) -> Dictionary:
	var c := s.duplicate(true)
	mescola(c.mazzo, rng)
	mescola(c.contagio, rng)
	return c

func valuta(s: Dictionary, g: int) -> float:
	if finita(s):
		return 1000.0 if bool(s.vinto) else -1000.0
	var cubi := 0
	for x in s.cubi:
		for c in x:
			cubi += int(x[c])
	var vicino := 0.0
	for p in s.giocatori.size():
		var n := {}
		for k in s.mani[p]:
			n[k.tipo] = int(n.get(k.tipo, 0)) + 1
		for c in n:
			if not s.antidoti.has(c):
				vicino += float(mini(int(n[c]), CARTE_ANTIDOTO))
	return 40.0 * float(s.antidoti.size()) - 8.0 * float(s.focolai) - float(cubi) + 2.0 * vicino

func inglese() -> Dictionary:
	return {
		"Altavilla": "Altavilla",
		"Brumaria": "Brumaria",
		"Corvara": "Corvara",
		"Dunberg": "Dunberg",
		"Esmira": "Esmira",
		"Fontesol": "Fontesol",
		"Granadal": "Granadal",
		"Hollin": "Hollin",
		"Isparta": "Isparta",
		"Jadeport": "Jadeport",
		"Kirovo": "Kirovo",
		"Lunhai": "Lunhai",
		"Allerta": "Outbreak",
		"Allerta!": "Outbreak!",
		"3 cubetti e il contagio accelera": "3 cubes and the infection speeds up",
		"Il contagio è partito in 8 città. Tutti partono da Altavilla, il centro di ricerca.": "The infection has started in 8 cities. Everyone starts from Altavilla, the research centre.",
		"Focolaio a %s!": "Eruption in %s!",
		"%d focolai": "%d eruptions",
		"finiti i cubetti %s": "no %s cubes left",
		"Avete perso: %s.": "You have lost: %s.",
		"Vai a %s": "Go to %s",
		"Cura il contagio %s a %s": "Treat the %s infection in %s",
		"Scopri l'antidoto %s (%d carte)": "Find the %s antidote (%d cards)",
		"Dai %s a %s": "Give %s to %s",
		"%s va a %s.": "%s goes to %s.",
		"%s cura %s a %s.": "%s treats %s in %s.",
		"%s scopre l'antidoto %s!": "%s finds the %s antidote!",
		"Tutti e tre gli antidoti: avete vinto!": "All three antidotes: you have won!",
		"%s dà %s a %s.": "%s gives %s to %s.",
		"troppo tempo": "too much time",
		"finito il mazzo": "the deck ran out",
		"Allerta! %s riceve 3 cubetti.": "Outbreak! 3 cubes in %s.",
		"Antidoti": "Antidotes",
		"%d di 3": "%d of 3",
		"Focolai": "Eruptions",
		"%d di %d": "%d of %d",
		"Contagio": "Infection",
		"Mazzo": "Deck",
		"Azioni": "Actions",
		"Antidoto ": "Antidote ",
		"da scoprire": "to be found",
		"Il mondo": "The world",
		"scoperto": "found",
		"Antidoto %s": "%s antidote",
		"a %s": "in %s",
		"%s ✚": "%s ✚",
		"blu": "blue",
		"giallo": "yellow",
		"rosso": "red",
	}
