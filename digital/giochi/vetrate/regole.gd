extends "res://nucleo/regole.gd"
## Vetrate — modello ASTRATTO DI PIAZZAMENTO E DRAFT (il genere di Sagrada e Azul), regole e nomi originali.
## Al centro c'è un mercato di vetri colorati pescati dal sacchetto. A turno prendi un vetro e lo metti nella tua
## vetrata 5×4: mai accanto (in orizzontale o verticale) a un vetro dello stesso colore; il primo va sul bordo,
## gli altri devono toccarne uno già messo (anche in diagonale). Quando nel mercato resta un vetro, si scarta e si
## ripesca. Punti: 1 per vetro, 5 per riga piena senza colori ripetuti, 4 per colonna piena senza ripetuti.

const COLORI := {"rosso": "#C0392B", "blu": "#2E6FD8", "verde": "#2E9E5B", "giallo": "#F2C232", "viola": "#7D4FC4"}
const COL := 5
const RIG := 4
const ROUND := 10

func info() -> Dictionary:
	return {
		"nome_en": "Stained Glass", "nome": "Vetrate", "giocatori": {"min": 1, "max": 4},
		"descrizione_en": "Take coloured glass from the market and build your window without ever putting two equal colours side by side.", "descrizione": "Prendi vetri colorati dal mercato e componi la tua vetrata senza mai accostare due colori uguali.",
		"regole_brevi_en": "On your turn take a piece of glass from the market and put it in your window (drag it onto the space).\nNever next to glass of the same colour, horizontally or vertically.\nThe first piece goes on the edge; the others must touch a piece already placed, even diagonally.\nIf you cannot place any glass, you pass. When one piece is left in the market, the round ends and the market is refilled from the bag.\nPoints: 1 per piece, 5 for each full row with no repeated colours, 4 for each full column with no repeats. Ten rounds.", "regole_brevi": "Al tuo turno prendi un vetro dal mercato e mettilo nella tua vetrata (trascinalo sulla casella).\nMai accanto, in orizzontale o in verticale, a un vetro dello stesso colore.\nIl primo vetro va sul bordo; gli altri devono toccare un vetro già messo, anche in diagonale.\nSe non puoi mettere nessun vetro passi. Quando nel mercato resta un vetro, il round finisce e il mercato si riempie dal sacchetto.\nPunti: 1 per vetro, 5 per ogni riga piena senza colori ripetuti, 4 per ogni colonna piena senza ripetuti. Dieci round.",
	}

static func vetro(c: String) -> Dictionary:
	return {"forma": "cubo", "colore": COLORI[c], "nome": c}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var sacco := []
	for c in COLORI:
		for i in 18:
			sacco.append(vetro(c))
	mescola(sacco, rng)
	var s := {"giocatori": giocatori, "turno": 0, "primo": 0, "log": [], "sacco": sacco, "mercato": [], "vetrate": [], "round": 1, "finita": false, "passi": 0}
	for g in giocatori.size():
		var v := []
		for y in RIG:
			var r := []
			r.resize(COL)
			v.append(r)
		s.vetrate.append(v)
	_riempi(s)
	return s

func _riempi(s: Dictionary) -> void:
	s.mercato = pesca(s.sacco, 2 * s.giocatori.size() + 2)

static func _vuota(v: Array) -> bool:
	return v.all(func(r): return r.all(func(x): return x == null))

static func puo(v: Array, x: int, y: int, colore: String) -> bool:
	if v[y][x] != null:
		return false
	for d in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
		var nx: int = x + d.x
		var ny: int = y + d.y
		if nx >= 0 and ny >= 0 and nx < COL and ny < RIG and v[ny][nx] != null and v[ny][nx].nome == colore:
			return false
	if _vuota(v):
		return x == 0 or y == 0 or x == COL - 1 or y == RIG - 1
	for dy in [-1, 0, 1]:
		for dx in [-1, 0, 1]:
			var nx: int = x + dx
			var ny: int = y + dy
			if (dx != 0 or dy != 0) and nx >= 0 and ny >= 0 and nx < COL and ny < RIG and v[ny][nx] != null:
				return true
	return false

func mosse(s: Dictionary, g: int) -> Array:
	if g != di_turno(s) or finita(s):
		return []
	var out := []
	var v: Array = s.vetrate[g]
	var visti := []
	for i in s.mercato.size():
		var c: String = s.mercato[i].nome
		if c in visti:
			continue   # vetri dello stesso colore sono equivalenti: basta il primo
		visti.append(c)
		for y in RIG:
			for x in COL:
				if puo(v, x, y, c):
					out.append({"testo": "Vetro %s in %d,%d" % [c, x + 1, y + 1], "da": {"zona": "mercato", "indice": i}, "a": {"zona": "vetrata", "x": x, "y": y}})
	if out.is_empty():
		out.append({"testo": "Passa (nessun vetro si può mettere)", "passa": true})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var n: int = s.giocatori.size()
	if m.has("passa"):
		s.passi = int(s.passi) + 1
		scrivi(s, "%s passa." % s.giocatori[g].nome)
	else:
		s.passi = 0
		var v: Dictionary = s.mercato[int(m.da.indice)]
		s.mercato.remove_at(int(m.da.indice))
		s.vetrate[g][int(m.a.y)][int(m.a.x)] = v
		scrivi(s, "%s mette un vetro %s." % [s.giocatori[g].nome, v.nome])
	s.turno = (g + 1) % n
	if s.mercato.size() <= 1 or int(s.passi) >= n:
		s.passi = 0
		if int(s.round) >= ROUND or s.sacco.size() < 2 * n + 2:
			s.finita = true
			scrivi(s, "Fine: si contano le vetrate.")
			return
		s.round = int(s.round) + 1
		s.primo = (int(s.primo) + 1) % n
		s.turno = s.primo
		_riempi(s)
		scrivi(s, "Round %d." % int(s.round))

static func punti(v: Array) -> int:
	var p := 0
	for r in v:
		p += r.filter(func(x): return x != null).size()
		if not r.has(null) and _diversi(r):
			p += 5
	for x in COL:
		var c := v.map(func(r): return r[x])
		if not c.has(null) and _diversi(c):
			p += 4
	return p

static func _diversi(a: Array) -> bool:
	var nomi := a.map(func(x): return x.nome)
	for i in nomi.size():
		if nomi.find(nomi[i]) != i:
			return false
	return true

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

func punteggi(s: Dictionary) -> Array:
	return s.vetrate.map(func(v): return punti(v))

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := s.duplicate(true)
	v["mia_vetrata"] = s.vetrate[g if g < s.vetrate.size() else 0]
	v["plance"] = []
	for i in s.giocatori.size():
		v.plance.append({"punti": punti(s.vetrate[i]), "pezzi": [], "testo": "%d vetri" % s.vetrate[i].reduce(func(acc, r): return acc + r.filter(func(x): return x != null).size(), 0)})
	v["round_di"] = "%d di %d" % [int(s.round), ROUND]
	return v

func determinizza(s: Dictionary, g: int, rng: RandomNumberGenerator) -> Dictionary:
	var c := s.duplicate(true)
	mescola(c.sacco, rng)
	return c

func inglese() -> Dictionary:
	return {
		"Vetrate": "Stained Glass",
		"Vetro %s in %d,%d": "%s glass in %d,%d",
		"Passa (nessun vetro si può mettere)": "Pass (no glass can be placed)",
		"%s passa.": "%s passes.",
		"%s mette un vetro %s.": "%s places a piece of glass: %s.",
		"Fine: si contano le vetrate.": "The end: windows are counted.",
		"Round %d.": "Round %d.",
		"%d vetri": "%d pieces of glass",
		"%d di %d": "%d of %d",
		"Vetri": "Glass",
		"Mercato: trascina un vetro nella tua vetrata": "Market: drag a piece of glass to your window",
		"La tua vetrata": "Your window",
		"Round": "Round",
		"rosso": "red",
		"blu": "blue",
		"verde": "green",
		"giallo": "yellow",
		"viola": "purple",
	}
