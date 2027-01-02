extends "res://nucleo/regole.gd"
## Taccuino dei numeri — modello ROLL & WRITE (il genere di Railroad Ink), regole e nomi originali. Da 1 a 20 giocatori.
## Ogni round si tirano due dadi, uguali per tutti. A turno ognuno sceglie uno dei due numeri e lo scrive in una
## casella vuota del proprio foglio 4×4 (trascina il dado sulla casella, o clicca dado e poi casella).
## Punti per ogni riga e colonna: +2 per ogni coppia di numeri uguali vicini; +6 se la riga piena sale o scende
## sempre (es. 1-3-4-6). Dopo 16 round il foglio è pieno: vince chi ha più punti.

const LATO := 4

func info() -> Dictionary:
	return {
		"nome_en": "Number Notebook", "nome": "Taccuino dei numeri", "giocatori": {"min": 1, "max": 20},
		"descrizione_en": "Two dice for everyone, one sheet each: choose where to write every number.", "descrizione": "Due dadi per tutti, un foglio a testa: scegli dove scrivere ogni numero.",
		"regole_brevi_en": "Each round two dice are rolled, the same for everyone.\nOn your turn choose one of the two numbers and write it in an empty box of your sheet: drag the die onto the box.\nEach row and column gives 2 points for every pair of equal numbers side by side, and 6 points if it is full and its numbers always rise or always fall.\nAfter 16 rounds the sheets are full: most points wins.", "regole_brevi": "Ogni round si tirano due dadi, gli stessi per tutti.\nAl tuo turno scegli uno dei due numeri e scrivilo in una casella vuota del tuo foglio: trascina il dado sulla casella.\nOgni riga e colonna dà 2 punti per ogni coppia di numeri uguali vicini, e 6 punti se è piena e i numeri salgono o scendono sempre.\nDopo 16 round i fogli sono pieni: vince chi ha più punti.",
	}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "fogli": [], "round": 1, "dadi": [{"facce": 6, "valore": 1, "colore": "#D64541"}, {"facce": 6, "valore": 1, "colore": "#2E6FD8"}], "finita": false}
	for g in giocatori.size():
		var f := []
		for y in LATO:
			var riga := []
			riga.resize(LATO)
			f.append(riga)
		s.fogli.append(f)
	lancia(s.dadi, rng)
	scrivi(s, "Round 1: escono %d e %d." % [s.dadi[0].valore, s.dadi[1].valore])
	return s

func mosse(s: Dictionary, g: int) -> Array:
	if g != di_turno(s) or finita(s):
		return []
	var out := []
	var visti := []
	for d in 2:
		var v := int(s.dadi[d].valore)
		if v in visti:
			continue
		visti.append(v)
		for y in LATO:
			for x in LATO:
				if s.fogli[g][y][x] == null:
					out.append({"testo": "Scrivi %d in %d,%d" % [v, x + 1, y + 1], "da": {"zona": "dadi", "indice": d}, "a": {"zona": "foglio", "x": x, "y": y}})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var v := int(s.dadi[int(m.da.indice)].valore)
	s.fogli[g][int(m.a.y)][int(m.a.x)] = v
	var n: int = s.giocatori.size()
	if g < n - 1:
		s.turno = g + 1
		return
	if int(s.round) >= LATO * LATO:
		s.finita = true
		scrivi(s, "Fogli pieni: si contano i punti.")
		return
	s.round = int(s.round) + 1
	s.turno = 0
	lancia(s.dadi, rng)
	scrivi(s, "Round %d: escono %d e %d." % [int(s.round), s.dadi[0].valore, s.dadi[1].valore])

static func _linea(a: Array) -> int:
	var p := 0
	for i in a.size() - 1:
		if a[i] != null and a[i] == a[i + 1]:
			p += 2
	if not a.has(null):
		var sale := true
		var scende := true
		for i in a.size() - 1:
			sale = sale and int(a[i]) < int(a[i + 1])
			scende = scende and int(a[i]) > int(a[i + 1])
		if sale or scende:
			p += 6
	return p

static func punti_foglio(f: Array) -> int:
	var p := 0
	for y in LATO:
		p += _linea(f[y])
	for x in LATO:
		p += _linea(f.map(func(r): return r[x]))
	return p

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

func punteggi(s: Dictionary) -> Array:
	return s.fogli.map(func(f): return punti_foglio(f))

## Il foglio di chi guarda come tessere con il numero; gli altri giocatori come riquadri con i punti.
func vista(s: Dictionary, g: int) -> Dictionary:
	var v := s.duplicate(true)
	var chi := g if g < s.fogli.size() else 0
	v["mio_foglio"] = s.fogli[chi].map(func(r): return r.map(func(x): return {"tipo": "tessera", "colore": "#FBF6EA", "testo": str(x)} if x != null else null))
	v["plance"] = []
	for i in s.giocatori.size():
		v.plance.append({"punti": punti_foglio(s.fogli[i]), "testo": "%d caselle scritte" % s.fogli[i].reduce(func(acc, r): return acc + r.filter(func(x): return x != null).size(), 0)})
	v["round_di"] = "%d di %d" % [int(s.round), LATO * LATO]
	return v

func inglese() -> Dictionary:
	return {
		"Taccuino dei numeri": "Number Notebook",
		"Round 1: escono %d e %d.": "Round 1: %d and %d come up.",
		"Scrivi %d in %d,%d": "Write %d in %d,%d",
		"Fogli pieni: si contano i punti.": "Sheets full: points are counted.",
		"Round %d: escono %d e %d.": "Round %d: %d and %d come up.",
		"%d caselle scritte": "%d boxes filled",
		"%d di %d": "%d of %d",
		"Il tuo foglio": "Your sheet",
		"Trascina un dado su una casella": "Drag a die onto a box",
		"Round": "Round",
		"Appunti": "Notes",
	}
