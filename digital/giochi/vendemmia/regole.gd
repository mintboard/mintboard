extends "res://nucleo/regole.gd"
## Vendemmia — esempio di M32: l'ordine dell'anno si sceglie su un tracciato del risveglio (il genere di Viticulture).
## Ogni anno ha due fasi.
## Risveglio: dal primo giocatore, in senso orario, ognuno mette il suo gallo su una riga libera del tracciato.
##   Le righe alte danno un bonus migliore, ma chi è più in basso nella fila gioca dopo.
## Lavoro: si gioca nell'ordine delle righe (riga 1 per prima). A turno ognuno mette un lavoratore su un'azione libera,
##   finché i lavoratori finiscono. Le azioni hanno pochi posti: chi gioca prima sceglie meglio.
## A fine anno il segnalino del primo giocatore passa a sinistra (decide chi sceglie per primo la riga). Cinque anni:
## vince chi ha più punti; in parità chi ha più lire.

const RIGHE := [
	{"testo": "nessun bonus", "bonus": {}},
	{"testo": "+1 lira", "bonus": {"lire": 1}},
	{"testo": "+1 uva", "bonus": {"uva": 1}},
	{"testo": "+2 lire", "bonus": {"lire": 2}},
	{"testo": "+1 punto", "bonus": {"punti": 1}},
	{"testo": "+1 uva e +1 lira", "bonus": {"uva": 1, "lire": 1}},
]
const AZIONI := [
	{"nome": "Vendemmia", "testo": "+2 uva", "colore": "#7E9A4E"},
	{"nome": "Pigiatura", "testo": "2 uva → 1 vino", "colore": "#8E3B5A"},
	{"nome": "Vendita", "testo": "1 vino → 3 punti", "colore": "#C99A3A"},
	{"nome": "Mercato", "testo": "+2 lire", "colore": "#6F8FA8"},
	{"nome": "Ordine", "testo": "3 lire → 2 punti", "colore": "#9A7B5A"},
]
const ANNI := 5
const LAVORATORI := 2

func info() -> Dictionary:
	return {
		"nome_en": "Grape Harvest", "nome": "Vendemmia", "giocatori": {"min": 2, "max": 4},
		"descrizione_en": "The earlier you wake up, the earlier you choose: but late sleepers get a better bonus.", "descrizione": "Prima ti svegli, prima scegli l'azione: ma chi dorme di più prende un bonus migliore.",
		"regole_brevi_en": "Wake-up: in turn put your rooster on a free row. The lower the row, the better the bonus, but the later you play.\nWork: in row order put one worker at a time on a free action.\nAfter 5 years the most points wins.", "regole_brevi": "Risveglio: a turno metti il gallo su una riga libera. Più in basso è la riga, migliore il bonus, ma giochi più tardi.\nLavoro: nell'ordine delle righe metti un lavoratore alla volta su un'azione libera.\nDopo 5 anni vince chi ha più punti.",
	}

func setup(giocatori: Array, _rng: RandomNumberGenerator) -> Dictionary:
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "anno": 1, "fase": "risveglio", "finita": false,
		"righe": [], "riga": [], "posti": [], "lavoratori": [], "uva": [], "vino": [], "lire": [], "punti": []}
	for r in RIGHE:
		s.righe.append(-1)
	for a in AZIONI:
		s.posti.append([])
	for g in giocatori.size():
		for k in ["riga"]:
			s[k].append(-1)
		for k in ["uva", "vino", "punti"]:
			s[k].append(0)
		s.lire.append(2)
		s.lavoratori.append(LAVORATORI)
	inizia_ordine(s, 0)
	return s

func _posti_azione(s: Dictionary) -> int:
	return maxi(1, (s.giocatori.size() + 1) / 2)

func _puo(s: Dictionary, g: int, a: int) -> bool:
	if s.posti[a].size() >= _posti_azione(s):
		return false
	match a:
		1: return int(s.uva[g]) >= 2
		2: return int(s.vino[g]) >= 1
		4: return int(s.lire[g]) >= 3
	return true

func mosse(s: Dictionary, g: int) -> Array:
	if g != di_turno(s) or finita(s):
		return []
	var out := []
	if s.fase == "risveglio":
		for i in RIGHE.size():
			if int(s.righe[i]) < 0:
				out.append({"testo": "Svegliati alla riga %d (%s)" % [i + 1, RIGHE[i].testo], "zona": "risveglio", "indice": i})
	else:
		for a in AZIONI.size():
			if _puo(s, g, a):
				out.append({"testo": "%s (%s)" % [AZIONI[a].nome, AZIONI[a].testo], "zona": "azioni", "indice": a})
		if out.is_empty():
			out.append({"testo": "Riposa (il lavoratore torna a casa)", "riposa": true})
	return out

func applica(s: Dictionary, m: Dictionary, _rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var nome := str(s.giocatori[g].nome)
	if s.fase == "risveglio":
		var i := int(m.indice)
		s.righe[i] = g
		s.riga[g] = i
		for k in RIGHE[i].bonus:
			s[k][g] = int(s[k][g]) + int(RIGHE[i].bonus[k])
		scrivi(s, "%s si sveglia alla riga %d (%s)" % [nome, i + 1, RIGHE[i].testo])
		if not avanza_ordine(s):
			# il lavoro si gioca nell'ordine delle righe: riga 1 per prima
			s.fase = "lavoro"
			nuovo_round(s, "tracciato", {"posizioni": s.riga, "verso": 1, "segnalino": false})
			scrivi(s, "Si lavora in quest'ordine: %s" % ", ".join(s.ordine.map(func(o): return str(s.giocatori[o].nome))))
		return
	s.lavoratori[g] = int(s.lavoratori[g]) - 1
	if m.has("riposa"):
		scrivi(s, "%s riposa" % nome)
	else:
		var a := int(m.indice)
		s.posti[a].append(g)
		match a:
			0: s.uva[g] = int(s.uva[g]) + 2
			1:
				s.uva[g] = int(s.uva[g]) - 2
				s.vino[g] = int(s.vino[g]) + 1
			2:
				s.vino[g] = int(s.vino[g]) - 1
				s.punti[g] = int(s.punti[g]) + 3
			3: s.lire[g] = int(s.lire[g]) + 2
			4:
				s.lire[g] = int(s.lire[g]) - 3
				s.punti[g] = int(s.punti[g]) + 2
		scrivi(s, "%s manda un lavoratore a %s (%s)" % [nome, AZIONI[a].nome.to_lower(), AZIONI[a].testo])
	# il prossimo nell'ordine del lavoro che ha ancora lavoratori (il giro ricomincia finché ne restano)
	var ordine: Array = s.ordine
	for k in range(1, ordine.size() + 1):
		var pos := (int(s.pos_ordine) + k) % ordine.size()
		if int(s.lavoratori[int(ordine[pos])]) > 0:
			s.pos_ordine = pos
			s.turno = int(ordine[pos])
			return
	_fine_anno(s)

func _fine_anno(s: Dictionary) -> void:
	if int(s.anno) >= ANNI:
		s.finita = true
		scrivi(s, "La vendemmia è finita: si contano i punti.")
		return
	s.anno = int(s.anno) + 1
	s.fase = "risveglio"
	for i in RIGHE.size():
		s.righe[i] = -1
	for a in AZIONI.size():
		s.posti[a] = []
	for g in s.giocatori.size():
		s.riga[g] = -1
		s.lavoratori[g] = LAVORATORI
	# chi sceglie per primo la riga: il segnalino passa a sinistra
	nuovo_round(s, "passa_sinistra")
	scrivi(s, "Anno %d: ci si sveglia" % int(s.anno))

## M36.6: le strategie che un giocatore AI può seguire, e come si misurano.
func strategie() -> Array:
	return [
		{"id": "vino", "nome": "Vinificatore", "descrizione": "Uva in vino, vino in punti: pigiatura e vendita"},
		{"id": "mercante", "nome": "Mercante", "descrizione": "Lire al mercato, poi ordini da 2 punti"},
		{"id": "risveglio", "nome": "Dormiglione", "descrizione": "Righe basse del risveglio per i bonus, gioca dopo"},
	]

func valuta_strategia(s: Dictionary, g: int, id: String) -> float:
	match id:
		"vino": return float(s.vino[g]) * 2.0 + float(s.uva[g]) * 0.5 + float(s.punti[g])
		"mercante": return float(s.lire[g]) * 0.7 + float(s.punti[g])
		"risveglio": return float(s.riga[g]) if int(s.riga[g]) >= 0 else 0.0
	return 0.0

func punteggi(s: Dictionary) -> Array:
	return s.punti.duplicate()

func vincitore(s: Dictionary) -> int:
	var meglio := -1
	for g in s.giocatori.size():
		if meglio < 0 or int(s.punti[g]) > int(s.punti[meglio]) or (int(s.punti[g]) == int(s.punti[meglio]) and int(s.lire[g]) > int(s.lire[meglio])):
			meglio = g
	return meglio

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

func cosa_fare(s: Dictionary, _g: int) -> String:
	return "metti il gallo su una riga del risveglio: più in basso, più bonus, ma giochi dopo" if s.fase == "risveglio" else "manda un lavoratore su un'azione libera"

func vista(s: Dictionary, _g: int) -> Dictionary:
	var v := s.duplicate(true)
	v["tracciato_risveglio"] = []
	for i in RIGHE.size():
		var chi := int(s.righe[i])
		v.tracciato_risveglio.append({"nome": "Riga %d" % (i + 1), "testo": RIGHE[i].testo, "colore": "#E8DCC0", "posti": 1,
			"pezzi": [] if chi < 0 else [{"forma": "segnalino", "giocatore": chi}]})
	v["tabellone_azioni"] = []
	for a in AZIONI.size():
		v.tabellone_azioni.append({"nome": AZIONI[a].nome, "testo": AZIONI[a].testo, "colore": AZIONI[a].colore, "posti": _posti_azione(s),
			"pezzi": s.posti[a].map(func(o): return {"forma": "meeple", "giocatore": o})})
	v["plance"] = []
	for g in s.giocatori.size():
		v.plance.append({"risorse": {"uva": int(s.uva[g]), "vino": int(s.vino[g]), "lire": int(s.lire[g]), "lavoratori": int(s.lavoratori[g])}, "punti": int(s.punti[g])})
	return v

func inglese() -> Dictionary:
	return {
		"nessun bonus": "no bonus",
		"+1 lira": "+1 lira",
		"+1 uva": "+1 grape",
		"+2 lire": "+2 lire",
		"+1 punto": "+1 point",
		"+1 uva e +1 lira": "+1 grape and +1 lira",
		"Vendemmia": "Harvest",
		"+2 uva": "+2 grapes",
		"Pigiatura": "Pressing",
		"2 uva → 1 vino": "2 grapes → 1 wine",
		"Vendita": "Sale",
		"1 vino → 3 punti": "1 wine → 3 points",
		"Mercato": "Market",
		"Ordine": "Order",
		"3 lire → 2 punti": "3 lire → 2 points",
		"Svegliati alla riga %d (%s)": "Wake up on row %d (%s)",
		"Riposa (il lavoratore torna a casa)": "Rest (the worker goes home)",
		"%s si sveglia alla riga %d (%s)": "%s wakes up on row %d (%s)",
		"Si lavora in quest'ordine: %s": "Working order: %s",
		"%s riposa": "%s rests",
		"%s manda un lavoratore a %s (%s)": "%s sends a worker to %s (%s)",
		"La vendemmia è finita: si contano i punti.": "The harvest is over: points are counted.",
		"Anno %d: ci si sveglia": "Year %d: wake-up time",
		"Vinificatore": "Winemaker",
		"Mercante": "Merchant",
		"Dormiglione": "Late sleeper",
		"metti il gallo su una riga del risveglio: più in basso, più bonus, ma giochi dopo": "put your rooster on a wake-up row: the lower, the bigger the bonus, but you play later",
		"manda un lavoratore su un'azione libera": "send a worker to a free action",
		"Riga %d": "Row %d",
		"Anno": "Year",
		"Tracciato del risveglio": "Wake-up track",
		"Azioni": "Actions",
		"Uva": "Grapes",
		"Vino": "Wine",
		"Lire": "Lire",
		"Lavoratori": "Workers",
		"ordine": "Order",
		"vendemmia": "Harvest",
		"mercato": "Market",
		"pigiatura": "Pressing",
		"vendita": "Sale",
	}
