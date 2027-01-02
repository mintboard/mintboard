extends "res://nucleo/regole.gd"
## Duello arcano — gioco d'esempio di M22, regole e nomi originali. Il genere di Magic: The Gathering, per due.
## Ognuno ha 20 vite. All'inizio del tuo turno le tue carte si stappano e peschi. Puoi giocare una terra a turno;
## tappando una terra (la giri di lato) aggiungi un mana del suo colore alla riserva, che si svuota a fine turno.
## Con il mana lanci creature. Abilità attivate: l'Arciere si tappa per fare 1 danno; il Piromante si tappa e
## spende un mana rosso per fare 2 danni. Una creatura non ancora pronta (appena lanciata) non può tapparsi.
## Attaccare tappa la creatura: se l'altro ha una creatura stappata, la più forte para e si fanno danno a vicenda.
## Vince chi porta l'altro a 0 vite.
## Copre: TAP (carta girata di 90° per pagare o attivare, stappata a inizio turno), riserva di mana che si svuota,
## abilità attivate con costo di tap e mana, l'AI che tappa le terre solo quando le servono.

const CARTE := {
	"Foresta": {"tipo": "terra", "mana": "G", "colore": "#3F7A2A"},
	"Montagna": {"tipo": "terra", "mana": "R", "colore": "#B8392E"},
	"Lupo": {"tipo": "creatura", "costo": {"G": 1, "*": 1}, "forza": 2, "resistenza": 2, "colore": "#6E9A5A"},
	"Orso": {"tipo": "creatura", "costo": {"G": 2, "*": 1}, "forza": 3, "resistenza": 3, "colore": "#5A7A3A"},
	"Arciere": {"tipo": "creatura", "costo": {"G": 1, "*": 1}, "forza": 1, "resistenza": 1, "colore": "#8FB25A", "abilita": {"tap": true, "mana": {}, "danno": 1, "testo": "Tappa: 1 danno"}},
	"Piromante": {"tipo": "creatura", "costo": {"R": 1, "*": 2}, "forza": 1, "resistenza": 2, "colore": "#D2603A", "abilita": {"tap": true, "mana": {"R": 1}, "danno": 2, "testo": "Tappa + R: 2 danni"}},
	"Goblin": {"tipo": "creatura", "costo": {"R": 1}, "forza": 1, "resistenza": 1, "colore": "#C77D4A"},
}
const MAZZO := {"Foresta": 8, "Montagna": 8, "Lupo": 3, "Orso": 2, "Arciere": 3, "Piromante": 3, "Goblin": 3}
const MAX_TURNI := 40

func info() -> Dictionary:
	return {
		"nome_en": "Arcane Duel", "nome": "Duello arcano", "giocatori": {"min": 2, "max": 2},
		"descrizione_en": "Lands, mana and creatures: tap at the right moment and bring your opponent to zero life.", "descrizione": "Terre, mana e creature: tappa al momento giusto e porta l'avversario a zero vite.",
		"regole_brevi_en": "At the start of your turn your cards untap and you draw.\nPlay one land per turn; tap it to get one mana of its colour (unspent mana is lost at the end of the turn).\nWith mana you cast creatures. The Archer taps for 1 damage, the Pyromancer taps and spends one red for 2 damage.\nAttacking taps the creature; the other player's strongest untapped creature blocks.\nBring the other player to 0 life to win.", "regole_brevi": "A inizio turno le tue carte si stappano e peschi.\nGioca una terra a turno; tappala per avere un mana del suo colore (il mana non speso si perde a fine turno).\nCol mana lanci creature. L'Arciere si tappa per 1 danno, il Piromante si tappa e spende un rosso per 2 danni.\nAttaccare tappa la creatura; la creatura stappata più forte dell'altro para.\nVince chi porta l'altro a 0 vite.",
	}

func _carta(nome: String) -> Dictionary:
	var c: Dictionary = CARTE[nome].duplicate(true)
	c["nome"] = nome
	return c

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "vite": [20, 20], "mazzi": [[], []], "mani": [[], []], "campo": [[], []],
		"mana": [{}, {}], "terra_giocata": false, "turni": 0, "finita": false}
	for g in 2:
		for nome in MAZZO:
			for k in MAZZO[nome]:
				s.mazzi[g].append(_carta(nome))
		mescola(s.mazzi[g], rng)
		s.mani[g] = pesca(s.mazzi[g], 5)
	scrivi(s, "Il duello comincia: 20 vite a testa.")
	return s

## Le spese possibili di g ora: creature in mano e abilità in campo (con il loro costo di mana).
func _spese(s: Dictionary, g: int) -> Array:
	var out := []
	for c in s.mani[g]:
		if c.tipo == "creatura":
			out.append(c.costo)
	for c in s.campo[g]:
		if c.has("abilita") and not tappata(c) and not c.get("pronta_dal", -1) == int(s.turni):
			out.append(c.abilita.mana)
	return out

## Tappare una terra serve solo se così si arriva a pagare qualcosa che con la riserva di ora non si paga.
func _terra_utile(s: Dictionary, g: int, terra: Dictionary) -> bool:
	var pool: Dictionary = riserva(s, g).duplicate()
	var tutto := pool.duplicate()
	for c in s.campo[g]:
		if c.tipo == "terra" and not tappata(c):
			tutto[c.mana] = int(tutto.get(c.mana, 0)) + 1
	for costo in _spese(s, g):
		if not costo.is_empty() and not basta_mana(pool, costo) and basta_mana(tutto, costo) and (costo.has(terra.mana) or costo.has("*")):
			return true
	return false

func _pronta(s: Dictionary, c: Dictionary) -> bool:
	return int(c.get("pronta_dal", -1)) != int(s.turni)

func mosse(s: Dictionary, g: int) -> Array:
	if finita(s) or g != di_turno(s):
		return []
	var out := []
	var pool := riserva(s, g)
	var viste := {}
	for i in s.mani[g].size():
		var c: Dictionary = s.mani[g][i]
		if viste.has(c.nome):
			continue
		viste[c.nome] = true
		if c.tipo == "terra" and not s.terra_giocata:
			out.append({"testo": "Gioca %s" % c.nome, "zona": "mano", "indice": i})
		elif c.tipo == "creatura" and basta_mana(pool, c.costo):
			out.append({"testo": "Lancia %s" % c.nome, "zona": "mano", "indice": i})
	for i in s.campo[g].size():
		var c: Dictionary = s.campo[g][i]
		if tappata(c):
			continue
		if c.tipo == "terra":
			if _terra_utile(s, g, c):
				out.append({"testo": "Tappa %s (+1 %s)" % [c.nome, c.mana], "zona": "campo_mio", "indice": i, "tappa": true})
		elif _pronta(s, c):
			if c.has("abilita") and puo_attivare(c, pool, c.abilita):
				out.append({"testo": "%s: %s" % [c.nome, c.abilita.testo], "zona": "campo_mio", "indice": i, "attiva": true})
			out.append({"testo": "Attacca con %s" % c.nome, "zona": "campo_mio", "indice": i, "attacca": true})
	out.append({"testo": "Fine turno", "fine": true})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var o := 1 - g
	var nome := str(s.giocatori[g].nome)
	if m.has("fine"):
		svuota_mana(s, g)   # il mana non speso si perde a fine fase
		_turno_nuovo(s, o)
		return
	if m.get("zona", "") == "mano":
		var c: Dictionary = s.mani[g].pop_at(int(m.indice))
		if c.tipo == "terra":
			s.terra_giocata = true
			scrivi(s, "%s gioca %s." % [nome, c.nome])
		else:
			paga_mana(s, g, c.costo)
			c["pronta_dal"] = int(s.turni)
			scrivi(s, "%s lancia %s." % [nome, c.nome])
		s.campo[g].append(c)
		return
	var c: Dictionary = s.campo[g][int(m.indice)]
	if m.has("tappa"):
		tappa(c)
		aggiungi_mana(s, g, c.mana)
		scrivi(s, "%s tappa %s per un mana %s." % [nome, c.nome, c.mana])
	elif m.has("attiva"):
		paga_abilita(s, g, c, c.abilita)
		s.vite[o] = int(s.vite[o]) - int(c.abilita.danno)
		scrivi(s, "%s attiva %s: %d danni." % [nome, c.nome, int(c.abilita.danno)])
	elif m.has("attacca"):
		tappa(c)
		var parata := -1
		for j in s.campo[o].size():
			var b: Dictionary = s.campo[o][j]
			if b.tipo == "creatura" and not tappata(b) and (parata < 0 or int(b.forza) > int(s.campo[o][parata].forza)):
				parata = j
		if parata < 0:
			s.vite[o] = int(s.vite[o]) - int(c.forza)
			scrivi(s, "%s attacca con %s: %d danni." % [nome, c.nome, int(c.forza)])
		else:
			var b: Dictionary = s.campo[o][parata]
			scrivi(s, "%s attacca con %s, para %s." % [nome, c.nome, b.nome])
			if int(c.forza) >= int(b.resistenza):
				s.campo[o].remove_at(parata)
			if int(b.forza) >= int(c.resistenza):
				s.campo[g].erase(c)
	if int(s.vite[o]) <= 0:
		s.finita = true
		scrivi(s, "%s vince il duello." % nome)

## Inizio turno: le carte di chi gioca si stappano e pesca (senza carte da pescare perde).
func _turno_nuovo(s: Dictionary, g: int) -> void:
	s.turno = g
	s.turni = int(s.turni) + 1
	s.terra_giocata = false
	stappa_tutte(s.campo[g])
	if s.mazzi[g].is_empty() or int(s.turni) >= MAX_TURNI:
		s.finita = true
		scrivi(s, "Il duello finisce.")
		return
	s.mani[g].append(s.mazzi[g].pop_back())

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

func punteggi(s: Dictionary) -> Array:
	return [int(s.vite[0]), int(s.vite[1])]

func _per_tavolo(campo: Array) -> Array:
	return campo.map(func(c): return {"titolo": c.nome, "colore": c.colore, "tappata": tappata(c),
		"testo": ("mana %s" % c.mana) if c.tipo == "terra" else ("%d/%d%s" % [int(c.forza), int(c.resistenza), (" · " + c.abilita.testo) if c.has("abilita") else ""])})

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := copri(s, g, "mani")
	for h in 2:
		for c in v.mani[h]:
			if c is Dictionary and c.has("nome"):
				c["titolo"] = c.nome
	v["campo_mio"] = _per_tavolo(s.campo[g])
	v["campo_altro"] = _per_tavolo(s.campo[1 - g])
	v["plance"] = []
	for h in 2:
		var ris := {"vite": int(s.vite[h])}
		for k in riserva(s, h):
			ris["mana " + k] = int(riserva(s, h)[k])
		v.plance.append({"risorse": ris, "punti": int(s.vite[h])})
	return v

## Per l'AI: la mano dell'altro e i mazzi si rimescolano (le carte in campo si vedono).
func determinizza(s: Dictionary, g: int, rng: RandomNumberGenerator) -> Dictionary:
	var t := s.duplicate(true)
	var o := 1 - g
	var pool: Array = t.mani[o] + t.mazzi[o]
	mescola(pool, rng)
	t.mani[o] = pool.slice(0, t.mani[o].size())
	t.mazzi[o] = pool.slice(t.mani[o].size())
	mescola(t.mazzi[g], rng)
	return t

func riepilogo(s: Dictionary, g: int) -> Array:
	var pool := riserva(s, g)
	return [{"testo": "La tua riserva", "valore": " ".join(pool.keys().map(func(k): return "%s×%d" % [k, int(pool[k])])) if not pool.is_empty() else "vuota"}, {"testo": "Turno", "valore": str(int(s.turni) + 1)}]

func inglese() -> Dictionary:
	return {
		"Tappa: 1 danno": "Tap: 1 damage",
		"Tappa + R: 2 danni": "Tap + R: 2 damage",
		"Duello arcano": "Arcane Duel",
		"Il duello comincia: 20 vite a testa.": "The duel begins: 20 lives each.",
		"Gioca %s": "Play %s",
		"Lancia %s": "Cast %s",
		"Tappa %s (+1 %s)": "Tap %s (+1 %s)",
		"Attacca con %s": "Attack with %s",
		"Fine turno": "End turn",
		"%s gioca %s.": "%s plays %s.",
		"%s lancia %s.": "%s casts %s.",
		"%s tappa %s per un mana %s.": "%s taps %s for one %s mana.",
		"%s attiva %s: %d danni.": "%s activates %s: %d damage.",
		"%s attacca con %s: %d danni.": "%s attacks with %s: %d damage.",
		"%s attacca con %s, para %s.": "%s attacks with %s, blocked by %s.",
		"%s vince il duello.": "%s wins the duel.",
		"Il duello finisce.": "The duel ends.",
		"mana %s": "mana %s",
		"mana ": "mana ",
		"La tua riserva": "Your pool",
		"Turno": "Turn",
		"Foresta": "Forest",
		"Montagna": "Mountain",
		"Lupo": "Wolf",
		"Orso": "Bear",
		"Arciere": "Archer",
		"Piromante": "Pyromancer",
		"Goblin": "Goblin",
		"In gioco, avversario": "In play, opponent",
		"In gioco, tu": "In play, you",
		"La tua mano": "Your hand",
		"Vite": "Lives",
		"vuota": "empty",
		"rosso": "red",
		"verde": "green",
		"campo": "field",
	}
