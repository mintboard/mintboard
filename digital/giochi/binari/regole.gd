extends "res://nucleo/regole.gd"
## Binari — partita d'esempio del template Stile Ticket to Ride (rete di città), regole e nomi originali.
## Al tuo turno: pesca 2 carte dal mazzo, oppure prendi una carta scoperta (più una dal mazzo; una locomotiva scoperta
## vale tutto il turno), oppure conquista una tratta pagando tante carte del suo colore quanto è lunga (le tratte
## grigie con un colore qualsiasi, le locomotive valgono come jolly). Ognuno ha 2 biglietti segreti: a fine partita
## le città collegate danno i punti del biglietto, quelle non collegate li tolgono. Quando qualcuno resta con 2 vagoni
## o meno, ognuno fa un ultimo turno.

const COLORI := {"rosso": "#C8372D", "blu": "#2F6EA8", "giallo": "#E8C232", "verde": "#3F8A4A"}
const LOCO := "#5B4A8A"
const GRIGIO := "#8A8A85"
const PUNTI_TRATTA := {1: 1, 2: 2, 3: 4, 4: 7}
const VAGONI := 16
const CITTA := [["Portalba", 0.06, 0.2], ["Ferrara Alta", 0.3, 0.1], ["Valdirupe", 0.56, 0.16], ["Capo Nebbia", 0.88, 0.1],
	["Lagoscuro", 0.14, 0.55], ["Crocevia", 0.4, 0.44], ["Torre Grigia", 0.68, 0.46], ["Marinella", 0.94, 0.5],
	["Sabbiadoro", 0.06, 0.9], ["Ponte Vecchio", 0.36, 0.84], ["Rocca Bruna", 0.64, 0.88], ["Faro Est", 0.92, 0.9]]
## [da, a, lunghezza, colore ("" = grigia)]
const TRATTE := [[0, 1, 2, "rosso"], [1, 2, 2, "blu"], [2, 3, 3, "verde"], [0, 4, 3, "giallo"], [1, 5, 3, ""],
	[2, 5, 2, "giallo"], [2, 6, 3, "rosso"], [3, 7, 4, "blu"], [4, 5, 2, "verde"], [5, 6, 2, ""], [6, 7, 2, "giallo"],
	[4, 8, 3, "rosso"], [4, 9, 3, "blu"], [5, 9, 3, "rosso"], [6, 10, 3, "verde"], [7, 11, 3, "rosso"],
	[8, 9, 2, "giallo"], [9, 10, 2, ""], [10, 11, 2, "blu"], [3, 6, 4, ""], [0, 5, 4, "verde"], [6, 11, 4, "giallo"]]
const BIGLIETTI := [[0, 7, 11], [0, 11, 13], [8, 3, 13], [1, 10, 7], [4, 7, 9], [8, 6, 9], [2, 9, 6], [1, 11, 10],
	[0, 6, 8], [3, 10, 8], [4, 2, 6], [9, 7, 8], [5, 11, 6], [8, 5, 5]]

func info() -> Dictionary:
	return {
		"nome_en": "Rails", "nome": "Binari", "giocatori": {"min": 2, "max": 4},
		"descrizione_en": "Collect wagon cards, claim the routes between cities and connect the destinations on your secret tickets.", "descrizione": "Raccogli carte vagone, conquista le tratte tra le città e collega le destinazioni dei tuoi biglietti segreti.",
		"regole_brevi_en": "On your turn do one thing: draw 2 cards from the deck, or take a face-up card (plus one from the deck; a face-up locomotive takes the whole turn), or claim a route.\nTo claim a route you pay as many cards of its colour as it is long; grey routes accept any one colour; locomotives are wild.\nRoutes of 1, 2, 3, 4 wagons are worth 1, 2, 4, 7 points.\nYou have 2 secret tickets: at the end of the game each ticket whose two cities are connected by your routes gives its points, otherwise it takes them away.\nWhen someone is left with 2 wagons or fewer, everyone takes one last turn.", "regole_brevi": "Al tuo turno fai una cosa: pesca 2 carte dal mazzo, o prendi una carta scoperta (più una dal mazzo; una locomotiva scoperta vale tutto il turno), o conquista una tratta.\nPer conquistare una tratta paghi tante carte del suo colore quanto è lunga; le tratte grigie accettano un colore qualsiasi; le locomotive sono jolly.\nTratte da 1, 2, 3, 4 vagoni valgono 1, 2, 4, 7 punti.\nHai 2 biglietti segreti: a fine partita ogni biglietto con le due città collegate dalle tue tratte dà i suoi punti, altrimenti li toglie.\nQuando qualcuno resta con 2 vagoni o meno, ognuno fa un ultimo turno.",
	}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var mazzo := []
	for c in COLORI:
		for i in 10:
			mazzo.append(_carta(c))
	for i in 8:
		mazzo.append(_carta("locomotiva"))
	mescola(mazzo, rng)
	var biglietti := BIGLIETTI.duplicate()
	mescola(biglietti, rng)
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "mazzo": mazzo, "scoperte": [], "scarti": [], "mani": [],
		"biglietti": [], "vagoni": [], "tratte": TRATTE.map(func(t): return -1), "ultimi": -1, "finita": false, "mosse": 0}
	for g in giocatori.size():
		s.mani.append(pesca(mazzo, 4))
		s.biglietti.append(biglietti.slice(2 * g, 2 * g + 2))
		s.vagoni.append(VAGONI)
	_riempi(s, rng)
	scrivi(s, "Ognuno ha 4 carte, 2 biglietti segreti e %d vagoni." % VAGONI)
	return s

static func _carta(c: String) -> Dictionary:
	if c == "locomotiva":
		return {"titolo": "Locomotiva", "colore": LOCO, "tipo": "locomotiva", "stile": "minimale", "testo": "jolly"}
	return {"titolo": c.capitalize(), "colore": COLORI[c], "tipo": c, "stile": "minimale"}

static func _dal_mazzo(s: Dictionary, rng: RandomNumberGenerator) -> Variant:
	if s.mazzo.is_empty() and not s.scarti.is_empty():
		s.mazzo = s.scarti
		s.scarti = []
		mescola(s.mazzo, rng)
	return s.mazzo.pop_back() if not s.mazzo.is_empty() else null

static func _riempi(s: Dictionary, rng: RandomNumberGenerator) -> void:
	while s.scoperte.size() < 5:
		var c = _dal_mazzo(s, rng)
		if c == null:
			return
		s.scoperte.append(c)

static func conta(mano: Array) -> Dictionary:
	var n := {}
	for c in mano:
		n[c.tipo] = int(n.get(c.tipo, 0)) + 1
	return n

func mosse(s: Dictionary, g: int) -> Array:
	if g != di_turno(s) or finita(s):
		return []
	var out := []
	var n := conta(s.mani[g])
	var jolly := int(n.get("locomotiva", 0))
	for t in TRATTE.size():
		if int(s.tratte[t]) != -1 or int(TRATTE[t][2]) > int(s.vagoni[g]):
			continue
		var lung: int = TRATTE[t][2]
		var nome := "%s – %s" % [CITTA[TRATTE[t][0]][0], CITTA[TRATTE[t][1]][0]]
		var colori: Array = COLORI.keys() if str(TRATTE[t][3]) == "" else [TRATTE[t][3]]
		for c in colori:
			if int(n.get(c, 0)) > 0 and int(n.get(c, 0)) + jolly >= lung:
				out.append({"testo": "Conquista %s (%d) con il %s" % [nome, lung, c], "zona": "mappa", "indice": t, "colore": c})
		if jolly >= lung and out.filter(func(m): return int(m.get("indice", -1)) == t).is_empty():
			out.append({"testo": "Conquista %s (%d) con le locomotive" % [nome, lung], "zona": "mappa", "indice": t, "colore": "locomotiva"})
	for i in s.scoperte.size():
		out.append({"testo": "Prendi la carta scoperta: %s" % s.scoperte[i].titolo, "zona": "scoperte", "indice": i})
	if not s.mazzo.is_empty() or not s.scarti.is_empty():
		out.append({"testo": "Pesca 2 carte dal mazzo", "zona": "mazzo", "indice": 0})
	if out.is_empty():
		out.append({"testo": "Passa", "passa": true})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var nome := str(s.giocatori[g].nome)
	var mano: Array = s.mani[g]
	s.mosse = int(s.mosse) + 1
	match str(m.get("zona", "")):
		"mappa":
			var t := int(m.indice)
			var lung: int = TRATTE[t][2]
			var da_pagare := lung
			for tipo in [str(m.colore), "locomotiva"]:
				for i in range(mano.size() - 1, -1, -1):
					if da_pagare > 0 and mano[i].tipo == tipo:
						s.scarti.append(mano[i])
						mano.remove_at(i)
						da_pagare -= 1
			s.tratte[t] = g
			s.vagoni[g] = int(s.vagoni[g]) - lung
			scrivi(s, "%s conquista %s – %s (%d punti)." % [nome, CITTA[TRATTE[t][0]][0], CITTA[TRATTE[t][1]][0], PUNTI_TRATTA[lung]])
		"scoperte":
			var c: Dictionary = s.scoperte[int(m.indice)]
			s.scoperte.remove_at(int(m.indice))
			mano.append(c)
			if c.tipo != "locomotiva":
				var altra = _dal_mazzo(s, rng)
				if altra != null:
					mano.append(altra)
			_riempi(s, rng)
			scrivi(s, "%s prende %s scoperta." % [nome, c.titolo])
		"mazzo":
			for k in 2:
				var c = _dal_mazzo(s, rng)
				if c != null:
					mano.append(c)
			scrivi(s, "%s pesca dal mazzo." % nome)
		_:
			scrivi(s, "%s passa." % nome)
	if int(s.ultimi) > 0:
		s.ultimi = int(s.ultimi) - 1
	elif int(s.ultimi) == -1 and int(s.vagoni[g]) <= 2:
		s.ultimi = s.giocatori.size()
		scrivi(s, "%s ha quasi finito i vagoni: ognuno fa un ultimo turno." % nome)
	if int(s.ultimi) == 0 or int(s.mosse) > 500:
		s.finita = true
		for i in s.giocatori.size():
			for b in s.biglietti[i]:
				scrivi(s, "%s: %s – %s %s." % [s.giocatori[i].nome, CITTA[b[0]][0], CITTA[b[1]][0], "collegate" if collegate(s, i, b[0], b[1]) else "non collegate"])
		return
	s.turno = (g + 1) % s.giocatori.size()

static func collegate(s: Dictionary, g: int, a: int, b: int) -> bool:
	var visti := {a: true}
	var coda := [a]
	while not coda.is_empty():
		var x: int = coda.pop_back()
		if x == b:
			return true
		for t in TRATTE.size():
			if int(s.tratte[t]) == g and (int(TRATTE[t][0]) == x or int(TRATTE[t][1]) == x):
				var y: int = TRATTE[t][1] if int(TRATTE[t][0]) == x else TRATTE[t][0]
				if not visti.has(y):
					visti[y] = true
					coda.append(y)
	return false

static func punti_tratte(s: Dictionary, g: int) -> int:
	var p := 0
	for t in TRATTE.size():
		if int(s.tratte[t]) == g:
			p += int(PUNTI_TRATTA[int(TRATTE[t][2])])
	return p

static func punti_biglietti(s: Dictionary, g: int) -> int:
	return s.biglietti[g].reduce(func(a, b): return a + (int(b[2]) if collegate(s, g, b[0], b[1]) else -int(b[2])), 0)

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

## Durante la partita contano solo le tratte (i biglietti sono segreti); alla fine si aggiungono i biglietti.
func punteggi(s: Dictionary) -> Array:
	var out := []
	for g in s.giocatori.size():
		out.append(punti_tratte(s, g) + (punti_biglietti(s, g) if finita(s) else 0))
	return out

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := copri(s, g, "mani")
	var rete := {"nodi": CITTA.map(func(c): return {"nome": c[0], "x": c[1], "y": c[2]}), "tratte": []}
	for t in TRATTE.size():
		var tr := {"da": TRATTE[t][0], "a": TRATTE[t][1], "lunghezza": TRATTE[t][2], "colore": COLORI.get(TRATTE[t][3], GRIGIO)}
		if int(s.tratte[t]) != -1:
			tr["giocatore"] = int(s.tratte[t])
		rete.tratte.append(tr)
	v["rete"] = rete
	v["miei_biglietti"] = s.biglietti[g].map(func(b): return {"stile": "biglietto", "titolo": "%s – %s" % [CITTA[b[0]][0], CITTA[b[1]][0]],
		"citta": [CITTA[b[0]][0], CITTA[b[1]][0]], "punti": b[2], "colore": "#3F8A4A" if collegate(s, g, b[0], b[1]) else "#2F6EA8"})
	var pt := punteggi(s)
	v["plance"] = []
	for i in s.giocatori.size():
		v.plance.append({"risorse": {"vagoni": s.vagoni[i], "mano": s.mani[i].size()}, "punti": pt[i]})
	v.mazzo = s.mazzo.map(func(_c): return {"coperta": true})
	return v

func determinizza(s: Dictionary, g: int, rng: RandomNumberGenerator) -> Dictionary:
	var c := s.duplicate(true)
	var ignote: Array = c.mazzo.duplicate()
	var bi := []
	var usati := {}
	for b in c.biglietti[g]:
		usati[str(b)] = true
	for i in c.mani.size():
		if i != g:
			ignote.append_array(c.mani[i])
	for b in BIGLIETTI:
		if not usati.has(str(b)):
			bi.append(b)
	mescola(ignote, rng)
	mescola(bi, rng)
	for i in c.mani.size():
		if i != g:
			var k: int = c.mani[i].size()
			c.mani[i] = ignote.slice(0, k)
			ignote = ignote.slice(k)
			c.biglietti[i] = bi.slice(0, 2)
			bi = bi.slice(2)
	c.mazzo = ignote
	return c

func valuta(s: Dictionary, g: int) -> float:
	var mio := float(punti_tratte(s, g))
	for b in s.biglietti[g]:
		mio += float(b[2]) if collegate(s, g, b[0], b[1]) else -0.5 * float(b[2])
	var altri := -INF
	for i in s.giocatori.size():
		if i != g:
			altri = maxf(altri, float(punti_tratte(s, i)))
	return mio - altri + 0.3 * float(s.mani[g].size())

func inglese() -> Dictionary:
	return {
		"Portalba": "Portalba",
		"Ferrara Alta": "Upper Ferrara",
		"Valdirupe": "Valdirupe",
		"Capo Nebbia": "Cape Mist",
		"Lagoscuro": "Lagoscuro",
		"Crocevia": "Crossroads",
		"Torre Grigia": "Grey Tower",
		"Marinella": "Marinella",
		"Sabbiadoro": "Sabbiadoro",
		"Ponte Vecchio": "Old Bridge",
		"Rocca Bruna": "Brown Rock",
		"Faro Est": "East Lighthouse",
		"Binari": "Rails",
		"Ognuno ha 4 carte, 2 biglietti segreti e %d vagoni.": "Everyone has 4 cards, 2 secret tickets and %d wagons.",
		"Locomotiva": "Locomotive",
		"Conquista %s (%d) con il %s": "Claim %s (%d) with %s",
		"Conquista %s (%d) con le locomotive": "Claim %s (%d) with locomotives",
		"Prendi la carta scoperta: %s": "Take the face-up card: %s",
		"Pesca 2 carte dal mazzo": "Draw 2 cards from the deck",
		"Passa": "Pass",
		"%s conquista %s – %s (%d punti).": "%s claims %s – %s (%d points).",
		"%s prende %s scoperta.": "%s takes %s, face up.",
		"%s pesca dal mazzo.": "%s draws from the deck.",
		"%s passa.": "%s passes.",
		"%s ha quasi finito i vagoni: ognuno fa un ultimo turno.": "%s has almost no wagons left: one last turn each.",
		"non collegate": "not connected",
		"La mappa": "The map",
		"Mazzo": "Deck",
		"Scoperte": "Face up",
		"I tuoi biglietti": "Your tickets",
		"Vagoni": "Wagons",
		"Carte in mano": "Cards in hand",
		"%s – %s non collegate.": "%s – %s not connected.",
		"%s – %s collegate.": "%s – %s connected.",
		"collegate": "connected",
		"%s – %s": "%s – %s",
		"Rosso": "Red",
		"Blu": "Blue",
		"Giallo": "Yellow",
		"Verde": "Green",
		"jolly": "wild",
		"locomotiva": "locomotive",
		"rosso": "red",
		"blu": "blue",
		"giallo": "yellow",
		"verde": "green",
	}
