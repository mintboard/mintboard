extends "res://nucleo/regole.gd"
## La dispensa — modello GESTIONE RISORSE (il genere di Agricola), regole e nomi originali.
## Otto round di piazzamento lavoratori. Alcuni luoghi accumulano risorse ogni round finché qualcuno le prende.
## Dopo i round 4, 6 e 8 c'è il raccolto: ogni familiare mangia 2 cibo; per ogni cibo che manca perdi 2 punti.
## Si trasforma: grano in pane (2 cibo), pecore in cibo, legna in stanze (più familiari) e recinti (più pecore).

const ROUND := 8
const RACCOLTI := [4, 6, 8]
const LUOGHI := [
	{"nome": "Bosco", "accumula": {"legna": 3}, "colore": "#CFE3B4"},
	{"nome": "Campo", "accumula": {"grano": 1}, "colore": "#F2E6B0"},
	{"nome": "Pascolo", "accumula": {"pecore": 1}, "colore": "#DDEBCF"},
	{"nome": "Lago", "accumula": {"cibo": 1}, "colore": "#CFE0F0"},
	{"nome": "Forno", "testo": "ogni grano → 2 cibo", "colore": "#EBCFC4"},
	{"nome": "Recinto", "testo": "2 legna → recinto (2 pecore in più)", "colore": "#E2D6C4"},
	{"nome": "Stanza", "testo": "5 legna → un familiare in più", "colore": "#D9CCE6"},
	{"nome": "Mercato", "testo": "1 pecora → 3 cibo", "colore": "#F2E2C0"},
]

func info() -> Dictionary:
	return {
		"nome_en": "The Pantry", "nome": "La dispensa", "giocatori": {"min": 1, "max": 4},
		"descrizione_en": "Gather, transform and put aside: at harvest the family has to eat.", "descrizione": "Raccogli, trasforma e metti da parte: al raccolto la famiglia deve mangiare.",
		"regole_brevi_en": "Each round you send your family members to the places, one at a time (each place takes only one person).\nForest, Field, Pasture and Lake pile up resources every round: the longer you wait, the richer they get.\nOven, Market, Fence and Room transform resources. An extra room gives you one more family member from the next round.\nAfter rounds 4, 6 and 8 each family member eats 2 food: for each food missing you lose 2 points. Sheep beyond your pens (2 per pen, 1 without) run away.\nFinal points: 3 per family member, 1 per sheep, 1 for every 2 grain, minus penalties.", "regole_brevi": "Ogni round mandi i tuoi familiari nei luoghi, uno alla volta (ogni luogo accoglie una sola persona).\nBosco, Campo, Pascolo e Lago accumulano risorse ogni round: più si aspetta, più ricchi sono.\nForno, Mercato, Recinto e Stanza trasformano le risorse. Una stanza in più ti dà un familiare in più dal round dopo.\nDopo i round 4, 6 e 8 ogni familiare mangia 2 cibo: per ogni cibo che manca perdi 2 punti. Le pecore oltre i recinti (2 per recinto, 1 senza) scappano.\nPunti finali: 3 per familiare, 1 per pecora, 1 ogni 2 grano, meno le penalità.",
	}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var s := {"giocatori": giocatori, "turno": 0, "primo": 0, "log": [], "round": 1, "luoghi": [], "plance": [], "finita": false}
	for l in LUOGHI:
		s.luoghi.append({"scorta": (l.get("accumula", {}) as Dictionary).duplicate(), "pezzi": []})
	for g in giocatori.size():
		s.plance.append({"risorse": {"legna": 0, "grano": 0, "pecore": 0, "cibo": 2}, "familiari": 2, "liberi": 2, "recinti": 0, "penalita": 0})
	return s

func _puo(pl: Dictionary, nome: String) -> bool:
	var r: Dictionary = pl.risorse
	match nome:
		"Forno": return int(r.grano) > 0
		"Recinto": return int(r.legna) >= 2
		"Stanza": return int(r.legna) >= 5
		"Mercato": return int(r.pecore) > 0
	return true

func mosse(s: Dictionary, g: int) -> Array:
	if g != di_turno(s) or finita(s):
		return []
	var out := []
	var pl: Dictionary = s.plance[g]
	if int(pl.liberi) > 0:
		for i in LUOGHI.size():
			if s.luoghi[i].pezzi.is_empty() and _puo(pl, LUOGHI[i].nome):
				out.append({"testo": "Familiare a %s" % LUOGHI[i].nome, "zona": "luoghi", "indice": i})
	if out.is_empty():
		out.append({"testo": "Passa", "passa": true})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var pl: Dictionary = s.plance[g]
	var r: Dictionary = pl.risorse
	var nome := str(s.giocatori[g].nome)
	if m.has("indice"):
		var i := int(m.indice)
		var l: Dictionary = s.luoghi[i]
		l.pezzi.append({"forma": "meeple", "giocatore": g})
		pl.liberi = int(pl.liberi) - 1
		match LUOGHI[i].nome:
			"Forno":
				r.cibo = int(r.cibo) + 2 * int(r.grano)
				r.grano = 0
			"Recinto":
				r.legna = int(r.legna) - 2
				pl.recinti = int(pl.recinti) + 1
			"Stanza":
				r.legna = int(r.legna) - 5
				pl.familiari = int(pl.familiari) + 1
			"Mercato":
				r.pecore = int(r.pecore) - 1
				r.cibo = int(r.cibo) + 3
			_:
				for k in l.scorta:
					r[k] = int(r[k]) + int(l.scorta[k])
					l.scorta[k] = 0
		scrivi(s, "%s va a %s." % [nome, LUOGHI[i].nome])
	else:
		pl.liberi = 0
	# prossimo con familiari liberi, o fine round
	var n: int = s.giocatori.size()
	for k in range(1, n + 1):
		var o := (g + k) % n
		if int(s.plance[o].liberi) > 0:
			s.turno = o
			return
	_fine_round(s)

func _fine_round(s: Dictionary) -> void:
	var rd := int(s.round)
	if rd in RACCOLTI:
		for g in s.giocatori.size():
			var pl: Dictionary = s.plance[g]
			var r: Dictionary = pl.risorse
			var serve := 2 * int(pl.familiari)
			var manca := maxi(0, serve - int(r.cibo))
			r.cibo = maxi(0, int(r.cibo) - serve)
			pl.penalita = int(pl.penalita) + 2 * manca
			var posti := 1 + 2 * int(pl.recinti)
			if int(r.pecore) > posti:
				r.pecore = posti
			if manca > 0:
				scrivi(s, "Raccolto: a %s mancano %d cibo (-%d punti)." % [s.giocatori[g].nome, manca, 2 * manca])
		scrivi(s, "Raccolto del round %d." % rd)
	if rd >= ROUND:
		s.finita = true
		scrivi(s, "Fine dell'anno.")
		return
	s.round = rd + 1
	for i in LUOGHI.size():
		s.luoghi[i].pezzi = []
		for k in LUOGHI[i].get("accumula", {}):
			s.luoghi[i].scorta[k] = int(s.luoghi[i].scorta[k]) + int(LUOGHI[i].accumula[k])
	for pl in s.plance:
		pl.liberi = pl.familiari
	s.primo = (int(s.primo) + 1) % s.giocatori.size()
	s.turno = s.primo

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

func punteggi(s: Dictionary) -> Array:
	return s.plance.map(func(pl): return 3 * int(pl.familiari) + int(pl.risorse.pecore) + int(pl.risorse.grano) / 2 - int(pl.penalita))

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := s.duplicate(true)
	var pt := punteggi(s)
	v["mappa"] = []
	for i in LUOGHI.size():
		var l: Dictionary = LUOGHI[i]
		v.mappa.append({"nome": l.nome, "testo": str(l.get("testo", "")), "premio": s.luoghi[i].scorta, "colore": l.colore, "posti": 1, "pezzi": s.luoghi[i].pezzi})
	v["plance_v"] = []
	for i in s.giocatori.size():
		var pl: Dictionary = s.plance[i]
		var pezzi := []
		for k in int(pl.liberi):
			pezzi.append({"forma": "meeple", "giocatore": i})
		v.plance_v.append({"risorse": pl.risorse, "pezzi": pezzi, "punti": pt[i], "testo": "famiglia %d · recinti %d · penalità %d" % [int(pl.familiari), int(pl.recinti), int(pl.penalita)]})
	var prossimo := RACCOLTI.filter(func(x): return x >= int(s.round))
	v["round_di"] = "%d di %d · raccolto al %s" % [int(s.round), ROUND, str(prossimo[0]) if prossimo.size() else "-"]
	return v

func inglese() -> Dictionary:
	return {
		"Bosco": "Forest",
		"Campo": "Field",
		"Pascolo": "Pasture",
		"Lago": "Lake",
		"Forno": "Oven",
		"ogni grano → 2 cibo": "each grain → 2 food",
		"Recinto": "Fence",
		"2 legna → recinto (2 pecore in più)": "2 wood → pen (2 more sheep)",
		"Stanza": "Room",
		"5 legna → un familiare in più": "5 wood → one more family member",
		"Mercato": "Market",
		"1 pecora → 3 cibo": "1 sheep → 3 food",
		"La dispensa": "The Pantry",
		"Familiare a %s": "Family member to %s",
		"Passa": "Pass",
		"%s va a %s.": "%s goes to %s.",
		"Raccolto: a %s mancano %d cibo (-%d punti).": "Harvest: %s, %d food missing (-%d points).",
		"Raccolto del round %d.": "Harvest of round %d.",
		"Fine dell'anno.": "End of the year.",
		"famiglia %d · recinti %d · penalità %d": "family %d · pens %d · penalties %d",
		"%d di %d · raccolto al %s": "%d of %d · harvest in round %s",
		"Round": "Round",
		"Legna": "Wood",
		"Grano": "Grain",
		"Pecore": "Sheep",
		"Cibo": "Food",
		"pecore": "sheep",
		"cibo": "food",
		"legna": "wood",
		"grano": "grain",
	}
