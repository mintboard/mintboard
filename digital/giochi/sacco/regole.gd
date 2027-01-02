extends "res://nucleo/regole.gd"
## Sacco del mercante — modello BAG BUILDING (il genere di Orléans), regole e nomi originali.
## Ognuno ha un sacchetto di seguaci. A inizio turno ne pesca 4; li usa per attivare i luoghi (ogni luogo chiede
## certi seguaci) e con le monete recluta seguaci nuovi, che entrano nel sacchetto. A fine turno i seguaci usati e
## quelli avanzati tornano nel sacchetto. 8 turni a testa: vince chi ha più punti.

const TIPI := {
	"contadino": {"forma": "meeple", "colore": "#6BAF3A"},
	"artigiano": {"forma": "meeple", "colore": "#A0652E"},
	"studioso": {"forma": "meeple", "colore": "#2E6FD8"},
	"cavaliere": {"forma": "meeple", "colore": "#C0392B"},
}
const PREZZI := {"contadino": 2, "artigiano": 3, "studioso": 4, "cavaliere": 5}
const LUOGHI := [
	{"nome": "Campo", "serve": ["contadino"], "testo": "contadino: +2 monete", "colore": "#DCEBC4"},
	{"nome": "Laboratorio", "serve": ["artigiano", "contadino"], "testo": "artigiano + contadino: +1 merce (2 punti)", "colore": "#EBD9C4"},
	{"nome": "Scriptorium", "serve": ["studioso"], "testo": "studioso: +2 punti", "colore": "#CFDDF2"},
	{"nome": "Torneo", "serve": ["cavaliere", "studioso"], "testo": "cavaliere + studioso: +5 punti", "colore": "#F2D0CC"},
	{"nome": "Mercato", "serve": ["artigiano"], "testo": "artigiano: vendi 1 merce per 4 monete", "colore": "#F2E2C0"},
]
const TURNI := 8
const PESCA := 4

func info() -> Dictionary:
	return {
		"nome_en": "Merchant's Bag", "nome": "Sacco del mercante", "giocatori": {"min": 1, "max": 4},
		"descrizione_en": "Fill your bag with the right followers: every turn you draw, activate places and recruit new helpers.", "descrizione": "Riempi il tuo sacchetto dei seguaci giusti: ogni turno peschi, attivi i luoghi, reclute nuovi aiutanti.",
		"regole_brevi_en": "At the start of your turn draw 4 followers from your bag.\nEach place asks for certain followers: click it to use them and take the reward. You can activate several places in the same turn.\nWith coins you recruit new followers (farmer 2, craftsman 3, scholar 4, knight 5): they go into the bag.\nAt the end of the turn all followers go back into the bag. After 8 turns each the most points wins (each good is worth 2).\nRight-click the bag: see what it contains.", "regole_brevi": "A inizio turno peschi 4 seguaci dal tuo sacchetto.\nOgni luogo chiede certi seguaci: cliccalo per usarli e prendere il premio. Puoi attivare più luoghi nello stesso turno.\nCon le monete recluti seguaci nuovi (contadino 2, artigiano 3, studioso 4, cavaliere 5): entrano nel sacchetto.\nA fine turno tutti i seguaci tornano nel sacchetto. Dopo 8 turni a testa vince chi ha più punti (ogni merce vale 2).\nTasto destro sul sacchetto: guarda cosa contiene.",
	}

static func seguace(tipo: String) -> Dictionary:
	var p: Dictionary = TIPI[tipo].duplicate()
	p["tipo"] = tipo
	return p

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "sacchi": [], "estratti": [], "usati": [], "plance": [], "turni": 0, "finita": false}
	for g in giocatori.size():
		var sacco := []
		for t in ["contadino", "contadino", "contadino", "contadino", "artigiano", "artigiano", "studioso"]:
			sacco.append(seguace(t))
		mescola(sacco, rng)
		s.sacchi.append(sacco)
		s.estratti.append([])
		s.usati.append([])
		s.plance.append({"risorse": {"monete": 3, "merci": 0}, "punti": 0})
	_pesca(s, 0, rng)
	return s

func _pesca(s: Dictionary, g: int, rng: RandomNumberGenerator) -> void:
	mescola(s.sacchi[g], rng)
	s.estratti[g] = pesca(s.sacchi[g], PESCA)

func _ha(estratti: Array, serve: Array) -> Array:
	## gli indici dei seguaci che soddisfano "serve", o [] se mancano
	var presi := []
	for t in serve:
		var trovato := false
		for i in estratti.size():
			if not i in presi and estratti[i].tipo == t:
				presi.append(i)
				trovato = true
				break
		if not trovato:
			return []
	return presi

func mosse(s: Dictionary, g: int) -> Array:
	if g != di_turno(s) or finita(s):
		return []
	var out := []
	var pl: Dictionary = s.plance[g]
	for i in LUOGHI.size():
		var l: Dictionary = LUOGHI[i]
		if _ha(s.estratti[g], l.serve).is_empty():
			continue
		if l.nome == "Mercato" and int(pl.risorse.merci) == 0:
			continue
		out.append({"testo": "Attiva %s" % l.nome, "zona": "luoghi", "indice": i})
	for t in PREZZI:
		if int(pl.risorse.monete) >= int(PREZZI[t]):
			out.append({"testo": "Recluta %s (%d)" % [t, int(PREZZI[t])], "recluta": t})
	out.append({"testo": "Fine turno", "fine": true})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var pl: Dictionary = s.plance[g]
	var nome := str(s.giocatori[g].nome)
	if m.has("fine"):
		s.sacchi[g].append_array(s.estratti[g])
		s.sacchi[g].append_array(s.usati[g])
		s.estratti[g] = []
		s.usati[g] = []
		s.turni = int(s.turni) + 1
		if int(s.turni) >= TURNI * s.giocatori.size():
			s.finita = true
			scrivi(s, "Fine della partita.")
			return
		s.turno = (g + 1) % s.giocatori.size()
		_pesca(s, int(s.turno), rng)
	elif m.has("recluta"):
		pl.risorse.monete = int(pl.risorse.monete) - int(PREZZI[m.recluta])
		s.usati[g].append(seguace(str(m.recluta)))
		scrivi(s, "%s recluta un %s." % [nome, m.recluta])
	else:
		var l: Dictionary = LUOGHI[int(m.indice)]
		var presi := _ha(s.estratti[g], l.serve)
		presi.sort()
		presi.reverse()
		for i in presi:
			s.usati[g].append(s.estratti[g][i])
			s.estratti[g].remove_at(i)
		match l.nome:
			"Campo": pl.risorse.monete = int(pl.risorse.monete) + 2
			"Laboratorio": pl.risorse.merci = int(pl.risorse.merci) + 1
			"Scriptorium": pl.punti = int(pl.punti) + 2
			"Torneo": pl.punti = int(pl.punti) + 5
			"Mercato":
				pl.risorse.merci = int(pl.risorse.merci) - 1
				pl.risorse.monete = int(pl.risorse.monete) + 4
		scrivi(s, "%s attiva %s." % [nome, l.nome])

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

func punteggi(s: Dictionary) -> Array:
	return s.plance.map(func(p): return int(p.punti) + 2 * int(p.risorse.merci))

## Il sacchetto si vede in ordine (il contenuto si conosce, l'ordine no); i luoghi mostrano i seguaci richiesti.
func vista(s: Dictionary, g: int) -> Dictionary:
	var v := s.duplicate(true)
	for sacco in v.sacchi:
		sacco.sort_custom(func(a, b): return str(a.tipo) < str(b.tipo))
	v["luoghi"] = LUOGHI.map(func(l): return {"nome": l.nome, "testo": l.testo, "colore": l.colore, "pezzi": l.serve.map(func(t): return seguace(t)), "posti": 0})
	var t := di_turno(s)
	v["miei_estratti"] = s.estratti[t] if t == g else s.estratti[g]
	for i in v.plance.size():
		v.plance[i]["punti"] = punteggi(s)[i]
		v.plance[i]["pezzi"] = s.usati[i]
		v.plance[i]["testo"] = "%d nel sacchetto" % s.sacchi[i].size()
	v["turno_di"] = "%d di %d" % [int(s.turni) / s.giocatori.size() + 1, TURNI]
	return v

func determinizza(s: Dictionary, g: int, rng: RandomNumberGenerator) -> Dictionary:
	var c := s.duplicate(true)
	for sacco in c.sacchi:
		mescola(sacco, rng)
	return c

func inglese() -> Dictionary:
	return {
		"Campo": "Field",
		"contadino: +2 monete": "farmer: +2 coins",
		"Laboratorio": "Workshop",
		"artigiano + contadino: +1 merce (2 punti)": "craftsman + farmer: +1 good (2 points)",
		"Scriptorium": "Scriptorium",
		"studioso: +2 punti": "scholar: +2 points",
		"Torneo": "Tournament",
		"cavaliere + studioso: +5 punti": "knight + scholar: +5 points",
		"Mercato": "Market",
		"artigiano: vendi 1 merce per 4 monete": "craftsman: sell 1 good for 4 coins",
		"Sacco del mercante": "Merchant's Bag",
		"Attiva %s": "Activate %s",
		"Recluta %s (%d)": "Recruit %s (%d)",
		"Fine turno": "End turn",
		"Fine della partita.": "End of the game.",
		"%s recluta un %s.": "%s recruits: %s.",
		"%s attiva %s.": "%s activates %s.",
		"%d nel sacchetto": "%d in the bag",
		"%d di %d": "%d of %d",
		"Il tuo sacchetto": "Your bag",
		"Seguaci pescati": "Followers drawn",
		"Turno": "Turn",
		"Monete": "Coins",
		"Merci": "Goods",
		"contadino": "farmer",
		"artigiano": "craftsman",
		"studioso": "scholar",
		"cavaliere": "knight",
		"monete": "coins",
	}
