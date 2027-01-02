extends "res://nucleo/regole.gd"
## Il trono vacante — modello CONTROLLO DEL TERRITORIO (il genere di The King is Dead), regole e nomi originali.
## Sei regioni, ognuna con un valore. A turno metti un tuo seguace in una regione (al massimo 5 per regione),
## oppure spendi 2 seguaci per scacciarne uno avversario da una regione dove hai almeno 2 seguaci.
## Quando tutti hanno finito i seguaci, ogni regione dà il suo valore a chi ne ha di più e metà al secondo.

const REGIONI := [
	{"nome": "Altopiano", "valore": 4, "colore": "#E6D3B0"},
	{"nome": "Porto", "valore": 6, "colore": "#C9DDEB"},
	{"nome": "Foresta", "valore": 3, "colore": "#CFE3B4"},
	{"nome": "Capitale", "valore": 8, "colore": "#E9C9C2"},
	{"nome": "Paludi", "valore": 2, "colore": "#D3D9C0"},
	{"nome": "Miniere", "valore": 5, "colore": "#D9D2CA"},
]
const MAX_REGIONE := 5

func info() -> Dictionary:
	return {
		"nome_en": "The Vacant Throne", "nome": "Il trono vacante", "giocatori": {"min": 2, "max": 4},
		"descrizione_en": "Six regions, few followers: place them where they count and drive out opponents at the right moment.", "descrizione": "Sei regioni, pochi seguaci: piazzali dove contano e scaccia gli avversari al momento giusto.",
		"regole_brevi_en": "On your turn put one of your followers in a region (at most 5 per region): click the region.\nOr spend 2 followers to drive out an opposing one from a region where you have at least 2.\nWhen everyone has run out of followers, in each region whoever has the most takes the region's value and the second takes half (ties are split).\nMost points wins.", "regole_brevi": "Al tuo turno metti un tuo seguace in una regione (al massimo 5 per regione): clicca la regione.\nOppure spendi 2 seguaci per scacciarne uno avversario da una regione dove ne hai almeno 2.\nQuando tutti hanno finito i seguaci, in ogni regione chi ne ha di più prende il valore della regione e il secondo la metà (in parità si divide).\nVince chi ha più punti.",
	}

func _seguaci_iniziali(n: int) -> int:
	return {2: 12, 3: 10, 4: 8}.get(n, 8)

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "regioni": [], "riserva": [], "finita": false}
	for r in REGIONI:
		s.regioni.append([])   # per ogni regione: indici dei giocatori presenti
	for g in giocatori.size():
		s.riserva.append(_seguaci_iniziali(giocatori.size()))
	return s

func mosse(s: Dictionary, g: int) -> Array:
	if g != di_turno(s) or finita(s):
		return []
	var out := []
	if int(s.riserva[g]) > 0:
		for i in REGIONI.size():
			if s.regioni[i].size() < MAX_REGIONE:
				out.append({"testo": "Seguace in %s" % REGIONI[i].nome, "zona": "regioni", "indice": i})
	if int(s.riserva[g]) >= 2:
		for i in REGIONI.size():
			if s.regioni[i].count(g) >= 2:
				for o in s.giocatori.size():
					if o != g and o in s.regioni[i]:
						out.append({"testo": "Scaccia %s da %s (-2 seguaci)" % [s.giocatori[o].nome, REGIONI[i].nome], "scaccia": i, "chi": o})
	if out.is_empty():
		out.append({"testo": "Passa", "passa": true})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var nome := str(s.giocatori[g].nome)
	if m.has("scaccia"):
		var i := int(m.scaccia)
		s.regioni[i].erase(int(m.chi))
		s.riserva[g] = int(s.riserva[g]) - 2
		scrivi(s, "%s scaccia un seguace di %s da %s." % [nome, s.giocatori[int(m.chi)].nome, REGIONI[i].nome])
	elif m.has("indice"):
		s.regioni[int(m.indice)].append(g)
		s.riserva[g] = int(s.riserva[g]) - 1
		scrivi(s, "%s manda un seguace in %s." % [nome, REGIONI[int(m.indice)].nome])
	if s.riserva.all(func(x): return int(x) == 0) or (m.has("passa") and _tutti_bloccati(s)):
		s.finita = true
		scrivi(s, "Il trono ha un nuovo signore: si contano le regioni.")
		return
	var n: int = s.giocatori.size()
	for k in range(1, n + 1):
		var o := (g + k) % n
		if int(s.riserva[o]) > 0:
			s.turno = o
			return
	s.turno = (g + 1) % n

func _tutti_bloccati(s: Dictionary) -> bool:
	return s.regioni.all(func(r): return r.size() >= MAX_REGIONE) or s.riserva.all(func(x): return int(x) == 0)

## Punti delle regioni: maggioranza = valore, secondo = metà; in parità si divide (per difetto).
func punteggi(s: Dictionary) -> Array:
	var p := []
	p.resize(s.giocatori.size())
	p.fill(0)
	for i in REGIONI.size():
		var conte := {}
		for g in s.regioni[i]:
			conte[g] = int(conte.get(g, 0)) + 1
		var livelli := conte.values()
		livelli.sort()
		livelli.reverse()
		var valore: int = REGIONI[i].valore
		if livelli.is_empty():
			continue
		var primi := conte.keys().filter(func(k): return conte[k] == livelli[0])
		for k in primi:
			p[k] += valore / primi.size()
		if primi.size() == 1:
			var resto := livelli.filter(func(x): return x < livelli[0])
			if not resto.is_empty():
				var secondi := conte.keys().filter(func(k): return conte[k] == resto[0])
				for k in secondi:
					p[k] += (valore / 2) / secondi.size()
	return p

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := s.duplicate(true)
	v["mappa"] = []
	for i in REGIONI.size():
		var r: Dictionary = REGIONI[i]
		v.mappa.append({"nome": r.nome, "testo": "Vale %d · secondo %d" % [r.valore, r.valore / 2], "colore": r.colore, "posti": MAX_REGIONE,
			"pezzi": s.regioni[i].map(func(o): return {"forma": "cubo", "giocatore": o})})
	v["plance"] = []
	var pt := punteggi(s)
	for i in s.giocatori.size():
		v.plance.append({"risorse": {"seguaci": int(s.riserva[i])}, "punti": pt[i]})
	return v

func inglese() -> Dictionary:
	return {
		"Altopiano": "Highlands",
		"Porto": "Harbour",
		"Foresta": "Forest",
		"Capitale": "Capital",
		"Paludi": "Marshes",
		"Miniere": "Mines",
		"Il trono vacante": "The Vacant Throne",
		"Seguace in %s": "Follower to %s",
		"Scaccia %s da %s (-2 seguaci)": "Drive %s out of %s (-2 followers)",
		"Passa": "Pass",
		"%s scaccia un seguace di %s da %s.": "%s drives out a follower (%s) from %s.",
		"%s manda un seguace in %s.": "%s sends a follower to %s.",
		"Il trono ha un nuovo signore: si contano le regioni.": "The throne has a new lord: regions are counted.",
		"Vale %d · secondo %d": "Worth %d · second %d",
		"Le regioni": "The regions",
		"Seguaci in riserva": "Followers in reserve",
	}
