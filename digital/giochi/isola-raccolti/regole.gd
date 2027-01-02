extends "res://nucleo/regole.gd"
## Isola dei Raccolti — partita d'esempio del template Stile Catan, regole e nomi originali.
## Isola di 19 esagoni con un numero ciascuno (6 e 8 mai vicini). A ogni tiro di due dadi gli esagoni con quel numero
## producono per chi ha un villaggio (1) o una città (2) sui loro incroci. Con le risorse costruisci strade, villaggi e
## città; scambi 4 uguali con la banca per 1 a scelta. Con il 7 chi ha più di 7 carte ne scarta metà.
## Vince chi arriva a 8 punti (villaggio 1, città 2). La posa iniziale (2 villaggi e 2 strade) la fa il gioco.

const TERRENI := {"bosco": ["legna", "#3F7A2A"], "argilla": ["mattoni", "#B5651D"], "campi": ["grano", "#E2C46A"],
	"pascolo": ["lana", "#8DBE5A"], "monti": ["pietra", "#8E979C"], "deserto": ["", "#D9C79A"]}
const RISORSE := ["legna", "mattoni", "grano", "lana", "pietra"]
const COSTI := {"strada": {"legna": 1, "mattoni": 1}, "villaggio": {"legna": 1, "mattoni": 1, "grano": 1, "lana": 1},
	"citta": {"grano": 2, "pietra": 3}}
const META := 8
const NUMERI := [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12]
const VICINI := [Vector2i(1, 0), Vector2i(1, -1), Vector2i(0, -1), Vector2i(-1, 0), Vector2i(-1, 1), Vector2i(0, 1)]

static var _esagoni := []      # [Vector2i] dell'isola (raggio 2)
static var _lati := {}         # lato -> [incrocio, incrocio]
static var _incroci := {}      # incrocio -> true

static func _prepara_isola() -> void:
	if not _esagoni.is_empty():
		return
	for q in range(-2, 3):
		for r in range(-2, 3):
			if absi(q + r) <= 2:
				_esagoni.append(Vector2i(q, r))
	for h in _esagoni:
		for v in incroci_esagono(h.x, h.y):
			_incroci[v] = true
		var vs := incroci_esagono(h.x, h.y)
		for i in 6:
			_lati[lato_tra(vs[i], vs[(i + 1) % 6])] = [vs[i], vs[(i + 1) % 6]]

static func _id(h: Vector2i) -> String:
	return "%d,%d" % [h.x, h.y]

static func peso(n: int) -> int:
	return 0 if n == 0 else 6 - absi(7 - n)

func info() -> Dictionary:
	return {
		"nome_en": "Harvest Island", "nome": "Isola dei Raccolti", "giocatori": {"min": 2, "max": 4},
		"descrizione_en": "Villages on the crossings, roads on the edges, harvests at every roll: be the first to 8 points.", "descrizione": "Villaggi sugli incroci, strade sui lati, raccolti a ogni tiro di dadi: arriva per primo a 8 punti.",
		"regole_brevi_en": "At the start of your turn roll both dice: hexes with that number produce their resource for whoever has a village (1) or a city (2) on one of their corners.\nOn a 7 nobody produces and whoever has more than 7 cards discards half.\nThen build as much as you like: road (wood + bricks) next to your network; village (wood, bricks, grain, wool) on a crossing touched by one of your roads, never next to another village; city (2 grain + 3 stone) in place of one of your villages.\nYou can trade 4 equal resources with the bank for 1 of your choice.\nVillage 1 point, city 2: the first to reach 8 wins.", "regole_brevi": "All'inizio del turno tira i due dadi: gli esagoni con quel numero producono la loro risorsa per chi ha un villaggio (1) o una città (2) su un loro angolo.\nCon il 7 nessuno produce e chi ha più di 7 carte ne scarta metà.\nPoi costruisci quanto vuoi: strada (legna + mattoni) accanto alla tua rete; villaggio (legna, mattoni, grano, lana) su un incrocio toccato da una tua strada, mai accanto a un altro villaggio; città (2 grano + 3 pietra) al posto di un tuo villaggio.\nPuoi scambiare 4 risorse uguali con la banca per 1 a scelta.\nVillaggio 1 punto, città 2: vince chi arriva per primo a 8.",
	}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	_prepara_isola()
	var tipi := []
	var quanti := {"bosco": 4, "argilla": 3, "campi": 4, "pascolo": 4, "monti": 3, "deserto": 1}
	for t in quanti:
		for i in int(quanti[t]):
			tipi.append(t)
	var isola := {}
	for tentativo in 200:
		mescola(tipi, rng)
		var numeri := NUMERI.duplicate()
		mescola(numeri, rng)
		isola = {}
		for i in _esagoni.size():
			isola[_id(_esagoni[i])] = {"terreno": tipi[i], "numero": 0 if tipi[i] == "deserto" else numeri.pop_back()}
		if _rossi_lontani(isola):
			break
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "isola": isola, "case": {}, "strade": {}, "fase": "tira",
		"dadi": [{"facce": 6, "valore": 1, "colore": "#F2E6C8"}, {"facce": 6, "valore": 1, "colore": "#C8372D"}],
		"plance": [], "finita": false, "mosse": 0}
	for g in giocatori.size():
		var r := {}
		for x in RISORSE:
			r[x] = 0
		s.plance.append({"risorse": r})
	var ordine := range(giocatori.size()) + range(giocatori.size() - 1, -1, -1)
	for g in ordine:
		_posa_iniziale(s, g)
	scrivi(s, "Ognuno parte con 2 villaggi e 2 strade.")
	return s

static func _rossi_lontani(isola: Dictionary) -> bool:
	for h in _esagoni:
		if int(isola[_id(h)].numero) in [6, 8]:
			for d in VICINI:
				var k := _id(h + d)
				if isola.has(k) and int(isola[k].numero) in [6, 8]:
					return false
	return true

static func _valore_incrocio(s: Dictionary, v: String) -> int:
	var tot := 0
	for h in esagoni_di(v):
		var k := _id(h) if h is Vector2i else "%d,%d" % [h[0], h[1]]
		if s.isola.has(k):
			tot += peso(int(s.isola[k].numero))
	return tot

## Il villaggio va sul miglior incrocio libero (rispettando la distanza), la strada sul primo lato libero accanto.
static func _posa_iniziale(s: Dictionary, g: int) -> void:
	var meglio := ""
	for v in _incroci:
		if _libero_per_villaggio(s, v) and (meglio == "" or _valore_incrocio(s, v) > _valore_incrocio(s, meglio)):
			meglio = v
	s.case[meglio] = {"forma": "casa", "giocatore": g}
	for l in _lati:
		if not s.strade.has(l) and meglio in _lati[l]:
			s.strade[l] = {"giocatore": g}
			break
	_produci_iniziale(s, g, meglio)

static func _produci_iniziale(s: Dictionary, g: int, v: String) -> void:
	for h in esagoni_di(v):
		var k := _id(h) if h is Vector2i else "%d,%d" % [h[0], h[1]]
		if s.isola.has(k) and s.isola[k].terreno != "deserto":
			var ris: String = TERRENI[s.isola[k].terreno][0]
			s.plance[g].risorse[ris] = int(s.plance[g].risorse[ris]) + 1

static func _libero_per_villaggio(s: Dictionary, v: String) -> bool:
	if s.case.has(v):
		return false
	for w in incroci_vicini(v):
		if s.case.has(w):
			return false
	return true

static func _tocca_rete(s: Dictionary, g: int, v: String) -> bool:
	for l in _lati:
		if v in _lati[l] and s.strade.has(l) and int(s.strade[l].giocatore) == g:
			return true
	return false

static func puo_pagare(pl: Dictionary, costo: Dictionary) -> bool:
	for r in costo:
		if int(pl.risorse[r]) < int(costo[r]):
			return false
	return true

static func punti(s: Dictionary, g: int) -> int:
	var p := 0
	for v in s.case:
		if int(s.case[v].giocatore) == g:
			p += 2 if s.case[v].forma == "citta" else 1
	return p

func mosse(s: Dictionary, g: int) -> Array:
	if g != di_turno(s) or finita(s):
		return []
	if s.fase == "tira":
		return [{"testo": "Tira i dadi", "zona": "dadi", "indice": 0}]
	var out := []
	var pl: Dictionary = s.plance[g]
	if puo_pagare(pl, COSTI.citta):
		for v in s.case:
			if int(s.case[v].giocatore) == g and s.case[v].forma == "casa":
				out.append({"testo": "Città al posto del villaggio", "zona": "isola", "incrocio": v, "costruisci": "citta"})
	if puo_pagare(pl, COSTI.villaggio):
		for v in _incroci:
			if _libero_per_villaggio(s, v) and _tocca_rete(s, g, v):
				out.append({"testo": "Villaggio qui", "zona": "isola", "incrocio": v, "costruisci": "villaggio"})
	if puo_pagare(pl, COSTI.strada):
		for l in _lati:
			if s.strade.has(l):
				continue
			for v in _lati[l]:
				var mio: bool = s.case.has(v) and int(s.case[v].giocatore) == g
				var altrui: bool = s.case.has(v) and not mio
				if mio or (not altrui and _tocca_rete(s, g, v)):
					out.append({"testo": "Strada qui", "zona": "isola", "lato": l, "costruisci": "strada"})
					break
	for da in RISORSE:
		if int(pl.risorse[da]) >= 4:
			for a in RISORSE:
				if a != da:
					out.append({"testo": "Scambia 4 %s per 1 %s" % [da, a], "scambia": [da, a]})
	out.append({"testo": "Fine turno", "fine": true})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var pl: Dictionary = s.plance[g]
	var nome := str(s.giocatori[g].nome)
	s.mosse = int(s.mosse) + 1
	if s.fase == "tira":
		lancia(s.dadi, rng)
		var n: int = int(s.dadi[0].valore) + int(s.dadi[1].valore)
		if n == 7:
			scrivi(s, "%s tira 7: nessun raccolto." % nome)
			_scarta_meta(s)
		else:
			_raccolto(s, n)
			scrivi(s, "%s tira %d." % [nome, n])
		s.fase = "costruisci"
		return
	if m.has("scambia"):
		pl.risorse[m.scambia[0]] = int(pl.risorse[m.scambia[0]]) - 4
		pl.risorse[m.scambia[1]] = int(pl.risorse[m.scambia[1]]) + 1
		scrivi(s, "%s scambia 4 %s per 1 %s." % [nome, m.scambia[0], m.scambia[1]])
	elif m.has("costruisci"):
		for r in COSTI[m.costruisci]:
			pl.risorse[r] = int(pl.risorse[r]) - int(COSTI[m.costruisci][r])
		match str(m.costruisci):
			"strada":
				s.strade[m.lato] = {"giocatore": g}
			"villaggio":
				s.case[m.incrocio] = {"forma": "casa", "giocatore": g}
			"citta":
				s.case[m.incrocio] = {"forma": "citta", "giocatore": g}
		scrivi(s, "%s costruisce: %s." % [nome, {"strada": "una strada", "villaggio": "un villaggio", "citta": "una città"}[m.costruisci]])
		if punti(s, g) >= META:
			s.finita = true
			scrivi(s, "%s arriva a %d punti e vince." % [nome, META])
	else:
		s.fase = "tira"
		s.turno = (g + 1) % s.giocatori.size()
	if int(s.mosse) > 900:
		s.finita = true

static func _raccolto(s: Dictionary, n: int) -> void:
	for k in s.isola:
		if int(s.isola[k].numero) != n:
			continue
		var ris: String = TERRENI[s.isola[k].terreno][0]
		var q: PackedStringArray = k.split(",")
		for v in incroci_esagono(int(q[0]), int(q[1])):
			if s.case.has(v):
				var g: int = s.case[v].giocatore
				s.plance[g].risorse[ris] = int(s.plance[g].risorse[ris]) + (2 if s.case[v].forma == "citta" else 1)

static func _scarta_meta(s: Dictionary) -> void:
	for pl in s.plance:
		var tot: int = pl.risorse.values().reduce(func(a, b): return a + b, 0)
		var via := tot / 2 if tot > 7 else 0
		while via > 0:
			var piu: String = RISORSE[0]
			for r in RISORSE:
				if int(pl.risorse[r]) > int(pl.risorse[piu]):
					piu = r
			pl.risorse[piu] = int(pl.risorse[piu]) - 1
			via -= 1

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

func punteggi(s: Dictionary) -> Array:
	return range(s.giocatori.size()).map(func(g): return punti(s, g))

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := s.duplicate(true)
	v["terreni"] = {}
	v["numeri"] = {}
	for k in s.isola:
		v.terreni[k] = TERRENI[s.isola[k].terreno][1]
		if int(s.isola[k].numero) > 0:
			v.numeri[k] = int(s.isola[k].numero)
	v["vuoto"] = {}
	var pt := punteggi(s)
	for i in v.plance.size():
		v.plance[i]["punti"] = pt[i]
	return v

func valuta(s: Dictionary, g: int) -> float:
	var prod := 0.0
	for v in s.case:
		if int(s.case[v].giocatore) == g:
			prod += float(_valore_incrocio(s, v)) * (2.0 if s.case[v].forma == "citta" else 1.0)
	var altri := 0.0
	for i in s.giocatori.size():
		if i != g:
			altri = maxf(altri, float(punti(s, i)))
	var carte: int = s.plance[g].risorse.values().reduce(func(a, b): return a + b, 0)
	return 10.0 * (float(punti(s, g)) - altri) + 0.4 * prod + 0.3 * float(mini(carte, 7))

func inglese() -> Dictionary:
	return {
		"Isola dei Raccolti": "Harvest Island",
		"Ognuno parte con 2 villaggi e 2 strade.": "Everyone starts with 2 villages and 2 roads.",
		"Tira i dadi": "Roll the dice",
		"Città al posto del villaggio": "City in place of the village",
		"Villaggio qui": "Village here",
		"Strada qui": "Road here",
		"Scambia 4 %s per 1 %s": "Trade 4 %s for 1 %s",
		"Fine turno": "End turn",
		"%s tira 7: nessun raccolto.": "%s rolls 7: no harvest.",
		"%s tira %d.": "%s rolls %d.",
		"%s scambia 4 %s per 1 %s.": "%s trades 4 %s for 1 %s.",
		"%s costruisce: %s.": "%s builds: %s.",
		"una strada": "a road",
		"un villaggio": "a village",
		"una città": "a city",
		"%s arriva a %d punti e vince.": "%s reaches %d points: victory.",
		"L'isola": "The island",
		"Dadi": "Dice",
		"Legna": "Wood",
		"Mattoni": "Bricks",
		"Grano": "Grain",
		"Lana": "Wool",
		"Pietra": "Stone",
		"mattoni": "bricks",
		"lana": "wool",
		"bosco": "forest",
		"legna": "wood",
		"grano": "grain",
		"pietra": "stone",
		"deserto": "desert",
	}
