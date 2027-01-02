extends "res://nucleo/regole.gd"
## Raccolto della valle: gioco d'esempio di piazzamento lavoratori con risorse, dadi e plance personali
## (il genere di Everdell e Raiders of the North Sea, con regole e nomi originali).
## Ogni stagione i tuoi lavoratori raccolgono legno, pietra e bacche nei luoghi della valle; con le risorse
## costruisci edifici dal prato, che finiscono nel tuo villaggio e valgono punti. Quattro stagioni, poi si conta.

const STAGIONI := 4
const MAX_VILLAGGIO := 8
const LAVORATORE := {"forma": "meeple"}
const EDIFICI := [
	{"titolo": "Capanna", "costo": {"legno": 2}, "punti": 2, "colore": "#8A5A2B"},
	{"titolo": "Orto", "costo": {"bacche": 3}, "punti": 2, "colore": "#5E8A3A"},
	{"titolo": "Granaio", "costo": {"legno": 1, "bacche": 2}, "punti": 3, "colore": "#B07A2A"},
	{"titolo": "Forno", "costo": {"pietra": 1, "bacche": 2}, "punti": 3, "colore": "#A0452E"},
	{"titolo": "Mulino", "costo": {"legno": 2, "pietra": 1}, "punti": 4, "colore": "#6A7F92"},
	{"titolo": "Faro", "costo": {"legno": 1, "pietra": 2}, "punti": 4, "colore": "#3E6FA0"},
	{"titolo": "Torre", "costo": {"pietra": 3}, "punti": 5, "colore": "#5A5F66"},
	{"titolo": "Ponte", "costo": {"legno": 3, "pietra": 1}, "punti": 5, "colore": "#7A5233"},
	{"titolo": "Locanda", "costo": {"legno": 2, "bacche": 3}, "punti": 5, "colore": "#8E3B5E"},
	{"titolo": "Castello", "costo": {"legno": 3, "pietra": 3}, "punti": 9, "colore": "#4B3A7A"},
]

func info() -> Dictionary:
	return {
		"nome_en": "Valley Harvest", "nome": "Raccolto della valle",
		"giocatori": {"min": 2, "max": 4},
		"descrizione_en": "Send your workers into the valley, gather resources and build the richest village in four seasons.", "descrizione": "Manda i tuoi lavoratori nella valle, raccogli risorse e costruisci il villaggio più ricco in quattro stagioni.",
		"regole_brevi_en": "On your turn do one thing: put a worker on a free place and take what it gives, or build a building from the meadow by paying its cost.\nAt the River you roll two dice: each 5 or 6 is a stone, other numbers are wood.\nWhen you have placed all your workers, close the season. When everyone has closed it, workers come back and the next season starts (from the third you have one more worker).\nAfter four seasons the most points wins: those of your buildings plus one for every three resources left.", "regole_brevi": "Al tuo turno fai una cosa: metti un lavoratore in un luogo libero e prendi quello che dà, oppure costruisci un edificio dal prato pagando il suo costo.\nAl Fiume tiri due dadi: ogni 5 o 6 vale una pietra, gli altri numeri un legno.\nQuando hai messo tutti i lavoratori, chiudi la stagione. Quando tutti l'hanno chiusa, i lavoratori tornano e inizia la stagione dopo (dalla terza hai un lavoratore in più).\nDopo quattro stagioni vince chi ha più punti: quelli degli edifici più uno ogni tre risorse avanzate.",
	}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var mazzo := []
	for e in EDIFICI:
		mazzo.append(e.duplicate(true))
		mazzo.append(e.duplicate(true))
	_mescola(mazzo, rng)
	var plance := []
	for g in giocatori.size():
		plance.append({"risorse": {"legno": 0, "pietra": 0, "bacche": 1}, "carte": [], "pezzi": _lavoratori(g, 2), "punti": 0})
	var stato := {
		"giocatori": giocatori, "turno": 0, "log": [], "stagione": 1, "passato": [], "vincitore": -2,
		"plance": plance,
		"luoghi": [
			{"nome": "Bosco", "premio": {"legno": 2}, "posti": 1, "colore": "#CFE3B4", "pezzi": []},
			{"nome": "Boschetto", "premio": {"legno": 1}, "posti": 4, "colore": "#E2EDCF", "pezzi": []},
			{"nome": "Cava", "premio": {"pietra": 1}, "posti": 1, "colore": "#D9DCDF", "pezzi": []},
			{"nome": "Cespugli", "premio": {"bacche": 2}, "posti": 1, "colore": "#E6D3EC", "pezzi": []},
			{"nome": "Mercato", "costo": {"bacche": 2}, "premio": {"pietra": 1, "legno": 1}, "posti": 4, "colore": "#F2E2C0", "pezzi": []},
			{"nome": "Fiume", "testo": "Tira 2 dadi: 5-6 pietra, altrimenti legno", "posti": 1, "colore": "#CFE0F0", "pezzi": []},
		],
		"dadi": [{"facce": 6, "valore": 5, "colore": "#2E6FD8"}, {"facce": 6, "valore": 2, "colore": "#2E6FD8"}],
		"mazzo": mazzo,
		"prato": [],
	}
	for g in giocatori.size():
		stato.passato.append(false)
	_riempi_prato(stato)
	scrivi(stato, "Stagione 1: la valle si sveglia.")
	return stato

static func _lavoratori(g: int, n: int) -> Array:
	var out := []
	for i in n:
		var l := LAVORATORE.duplicate()
		l["giocatore"] = g
		out.append(l)
	return out

static func _mescola(a: Array, rng: RandomNumberGenerator) -> void:
	for i in range(a.size() - 1, 0, -1):
		var j := rng.randi_range(0, i)
		var t = a[i]
		a[i] = a[j]
		a[j] = t

func _riempi_prato(stato: Dictionary) -> void:
	while stato.prato.size() < 5 and not stato.mazzo.is_empty():
		stato.prato.append(stato.mazzo.pop_back())

static func _puo_pagare(ris: Dictionary, costo: Dictionary) -> bool:
	for k in costo:
		if int(ris.get(k, 0)) < int(costo[k]):
			return false
	return true

static func _costo_testo(costo: Dictionary) -> String:
	var parti := []
	for k in costo:
		parti.append("%d %s" % [int(costo[k]), k])
	return ", ".join(parti)

func mosse(stato: Dictionary, g: int) -> Array:
	if g != di_turno(stato) or finita(stato):
		return []
	var out := []
	var pl: Dictionary = stato.plance[g]
	if not pl.pezzi.is_empty():
		for i in stato.luoghi.size():
			var l: Dictionary = stato.luoghi[i]
			if l.pezzi.size() < int(l.posti) and _puo_pagare(pl.risorse, l.get("costo", {})):
				out.append({"testo": "Lavoratore a %s" % l.nome, "zona": "luoghi", "indice": i})
	if pl.carte.size() < MAX_VILLAGGIO:
		for j in stato.prato.size():
			var e: Dictionary = stato.prato[j]
			if _puo_pagare(pl.risorse, e.costo):
				out.append({"testo": "Costruisci %s (%s)" % [e.titolo, _costo_testo(e.costo)], "zona": "prato", "indice": j})
	if pl.pezzi.is_empty() or out.is_empty():
		out.append({"testo": "Chiudi la stagione", "passa": true})
	return out

func applica(stato: Dictionary, mossa: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(stato)
	var pl: Dictionary = stato.plance[g]
	var nome := str(stato.giocatori[g].nome)
	if mossa.has("passa"):
		stato.passato[g] = true
		scrivi(stato, "%s chiude la stagione." % nome)
	elif str(mossa.get("zona", "")) == "luoghi":
		var l: Dictionary = stato.luoghi[int(mossa.indice)]
		for k in l.get("costo", {}):
			pl.risorse[k] = int(pl.risorse[k]) - int(l.costo[k])
		l.pezzi.append(pl.pezzi.pop_back())
		if l.nome == "Fiume":
			var guadagno := {"legno": 0, "pietra": 0}
			for d in stato.dadi:
				d.valore = tira(rng, 6)
				guadagno["pietra" if int(d.valore) >= 5 else "legno"] += 1
			stato["lancio"] = int(stato.get("lancio", 0)) + 1
			for k in guadagno:
				pl.risorse[k] = int(pl.risorse[k]) + guadagno[k]
			scrivi(stato, "%s tira i dadi al Fiume: %d e %d (+%d legno, +%d pietra)." % [nome, stato.dadi[0].valore, stato.dadi[1].valore, guadagno.legno, guadagno.pietra])
		else:
			for k in l.get("premio", {}):
				pl.risorse[k] = int(pl.risorse[k]) + int(l.premio[k])
			scrivi(stato, "%s va a %s: +%s." % [nome, l.nome, _costo_testo(l.premio)])
	else:
		var e: Dictionary = stato.prato[int(mossa.indice)]
		for k in e.costo:
			pl.risorse[k] = int(pl.risorse[k]) - int(e.costo[k])
		pl.carte.append(e)
		stato.prato.remove_at(int(mossa.indice))
		_riempi_prato(stato)
		scrivi(stato, "%s costruisce %s (%d punti)." % [nome, e.titolo, int(e.punti)])
	for i in stato.plance.size():
		stato.plance[i].punti = _punti(stato.plance[i])
	_prossimo(stato)

func _prossimo(stato: Dictionary) -> void:
	var n: int = stato.giocatori.size()
	for k in range(1, n + 1):
		var g := (int(stato.turno) + k) % n
		if not stato.passato[g]:
			stato.turno = g
			return
	# tutti hanno chiuso: nuova stagione
	if int(stato.stagione) >= STAGIONI:
		var p := punteggi(stato)
		var meglio := 0
		var pari := false
		for g in n:
			if p[g] > p[meglio]:
				meglio = g
				pari = false
			elif g != meglio and p[g] == p[meglio]:
				pari = true
		stato.vincitore = -1 if pari else meglio
		scrivi(stato, "Fine dell'anno nella valle.")
		return
	stato.stagione = int(stato.stagione) + 1
	for l in stato.luoghi:
		l.pezzi = []
	for g in n:
		stato.passato[g] = false
		stato.plance[g].pezzi = _lavoratori(g, 3 if int(stato.stagione) >= 3 else 2)
	stato.turno = (int(stato.stagione) - 1) % n
	scrivi(stato, "Stagione %d: i lavoratori tornano a casa." % int(stato.stagione))

static func _punti(pl: Dictionary) -> int:
	var p := 0
	for e in pl.carte:
		p += int(e.punti)
	var avanzo := 0
	for k in pl.risorse:
		avanzo += int(pl.risorse[k])
	return p + avanzo / 3

func finita(stato: Dictionary) -> bool:
	return int(stato.get("vincitore", -2)) != -2

func punteggi(stato: Dictionary) -> Array:
	return stato.plance.map(func(pl): return _punti(pl))

func vincitore(stato: Dictionary) -> int:
	return int(stato.get("vincitore", -1))

func tutorial() -> Array:
	return [
		{"testo": "Questa è la valle: ogni luogo dà risorse a chi ci manda un lavoratore. I cerchi vuoti sono i posti liberi.", "zona": "luoghi"},
		{"testo": "Questa è la tua plancia: le tue risorse, i lavoratori ancora a casa e il villaggio che costruirai.", "zona": "plancia"},
		{"testo": "Nel prato ci sono gli edifici. In basso a sinistra c'è il costo, nel cerchio d'oro i punti.", "zona": "prato"},
		{"testo": "Al Fiume si tirano i dadi: ogni 5 o 6 vale una pietra, gli altri un legno.", "zona": "dadi"},
		{"testo": "Prova: clicca un luogo illuminato per mandarci un lavoratore.", "zona": "luoghi", "attendi": "mossa"},
		{"testo": "Visto? Il lavoratore è andato e le risorse sono arrivate sulla plancia. Clicca il riquadro dell'avversario a destra per vedere il suo villaggio."},
	]

func inglese() -> Dictionary:
	return {
		"Capanna": "Hut",
		"Orto": "Garden",
		"Granaio": "Granary",
		"Forno": "Bakery",
		"Mulino": "Mill",
		"Faro": "Lighthouse",
		"Torre": "Tower",
		"Ponte": "Bridge",
		"Locanda": "Inn",
		"Castello": "Castle",
		"Raccolto della valle": "Valley Harvest",
		"Bosco": "Forest",
		"Boschetto": "Grove",
		"Cava": "Quarry",
		"Cespugli": "Bushes",
		"Mercato": "Market",
		"Fiume": "River",
		"Tira 2 dadi: 5-6 pietra, altrimenti legno": "Roll 2 dice: 5-6 stone, otherwise wood",
		"Stagione 1: la valle si sveglia.": "Season 1: the valley wakes up.",
		"Lavoratore a %s": "Worker to %s",
		"Costruisci %s (%s)": "Build %s (%s)",
		"Chiudi la stagione": "Close the season",
		"%s chiude la stagione.": "%s closes the season.",
		"%s tira i dadi al Fiume: %d e %d (+%d legno, +%d pietra).": "%s rolls the dice at the River: %d and %d (+%d wood, +%d stone).",
		"%s va a %s: +%s.": "%s goes to %s: +%s.",
		"%s costruisce %s (%d punti).": "%s builds %s (%d points).",
		"Fine dell'anno nella valle.": "End of the year in the valley.",
		"Stagione %d: i lavoratori tornano a casa.": "Season %d: the workers go back home.",
		"Questa è la valle: ogni luogo dà risorse a chi ci manda un lavoratore. I cerchi vuoti sono i posti liberi.": "This is the valley: each place gives resources to whoever sends a worker there. The empty circles are the free spots.",
		"Questa è la tua plancia: le tue risorse, i lavoratori ancora a casa e il villaggio che costruirai.": "This is your board: your resources, the workers still at home and the village you will build.",
		"Nel prato ci sono gli edifici. In basso a sinistra c'è il costo, nel cerchio d'oro i punti.": "The buildings are in the meadow. The cost is at the bottom left, the points in the gold circle.",
		"Al Fiume si tirano i dadi: ogni 5 o 6 vale una pietra, gli altri un legno.": "At the River you roll the dice: each 5 or 6 is a stone, the others are wood.",
		"Prova: clicca un luogo illuminato per mandarci un lavoratore.": "Try it: click a lit-up place to send a worker there.",
		"Visto? Il lavoratore è andato e le risorse sono arrivate sulla plancia. Clicca il riquadro dell'avversario a destra per vedere il suo villaggio.": "See? The worker went and the resources arrived on your board. Click your opponent's box on the right to see their village.",
		"Il prato: edifici da costruire": "The meadow: buildings to build",
		"Stagione": "Season",
		"Dadi del Fiume": "River dice",
		"Edifici": "Buildings",
		"Legno": "Wood",
		"Pietra": "Stone",
		"Bacche": "Berries",
		"bacche": "berries",
		"%d legno": "%d wood",
		"%d pietra": "%d stone",
		"%d bacche": "%d berries",
		"legno": "wood",
		"pietra": "stone",
	}
