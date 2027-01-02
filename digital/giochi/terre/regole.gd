extends "res://nucleo/regole.gd"
## Terre mutevoli — gioco d'esempio di M21 (R7, blocco 3), regole e nomi originali. Il genere di Terra Mystica e 1830.
## Un campo di 9 × 7 esagoni in tre settori. Ognuno ha un terreno di casa. Al tuo turno: trasforma un esagono vicino
## alle tue case di un passo lungo il ciclo dei terreni verso il tuo (1 vanga); costruisci una casa su un esagono
## vicino del tuo terreno (2 monete); migliora un binario vicino (giallo → verde → marrone: aggiunge un collegamento
## e tiene i vecchi, 2 monete); oppure riposa (+1 moneta). A ogni turno +1 vanga e +1 moneta.
## Dopo 10 turni a testa: 2 punti a casa, i punti dei binari migliorati, 3 punti a chi ha più case in ogni settore.
## Copre: esagoni in un rettangolo (colonne/righe) con settori, terreni che cambiano col ciclo, tessere aggiornate sul
## posto che tengono i collegamenti.

const CICLO := ["pianura", "palude", "lago", "foresta", "montagna", "deserto"]
const COLORI := {"pianura": "#C9B86A", "palude": "#5A6B4A", "lago": "#4A8FC2", "foresta": "#3F7A2A", "montagna": "#9AA3A8", "deserto": "#E8A04A"}
const COLONNE := 9
const RIGHE := 7
const SETTORI := [3, 6]   # colonna dove comincia il settore successivo
const NOMI_SETTORI := ["Ovest", "Valle", "Est"]
const GRADI := ["giallo", "verde", "marrone"]
const COLORE_GRADO := {"giallo": "#E8C547", "verde": "#3E9E57", "marrone": "#7A5230"}
const TURNI := 10
const VICINI := [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1), Vector2i(1, -1), Vector2i(-1, 1)]

func info() -> Dictionary:
	return {
		"nome_en": "Shifting Lands", "nome": "Terre mutevoli", "giocatori": {"min": 2, "max": 4},
		"descrizione_en": "Change the land around you, build and improve the rails: three sectors to conquer.", "descrizione": "Cambia la terra attorno a te, costruisci e migliora i binari: tre settori da conquistare.",
		"regole_brevi_en": "Everyone has a home terrain. On your turn do one thing: turn a hex next to your houses one step towards your terrain (1 shovel), build a house on a neighbouring hex of your terrain (2 coins), improve a neighbouring rail (2 coins), or rest (+1 coin).\nEach turn you get 1 shovel and 1 coin.\nAfter 10 turns each: 2 points per house, the points of the rails you improved and 3 points to whoever has the most houses in each sector.", "regole_brevi": "Ognuno ha un terreno di casa. Al tuo turno fai una cosa: trasforma un esagono vicino alle tue case di un passo verso il tuo terreno (1 vanga), costruisci una casa su un esagono vicino del tuo terreno (2 monete), migliora un binario vicino (2 monete), oppure riposa (+1 moneta).\nOgni turno ricevi 1 vanga e 1 moneta.\nDopo 10 turni a testa: 2 punti per casa, i punti dei binari migliorati e 3 punti a chi ha più case in ogni settore.",
	}

## Le celle del rettangolo in coordinate assiali, come le disegna la zona esagoni con colonne e righe.
static func celle() -> Array:
	var out := []
	for r in RIGHE:
		for c in COLONNE:
			out.append(Vector2i(c - floori(r / 2.0), r))
	return out

static func colonna(v: Vector2i) -> int:
	return v.x + floori(v.y / 2.0)

static func settore(v: Vector2i) -> int:
	var c := colonna(v)
	return 0 if c < SETTORI[0] else (1 if c < SETTORI[1] else 2)

## Passi lungo il ciclo (nei due versi) da un terreno all'altro, e il terreno un passo più vicino.
static func distanza(a: String, b: String) -> int:
	var d := absi(CICLO.find(a) - CICLO.find(b))
	return mini(d, CICLO.size() - d)

static func verso(a: String, b: String) -> String:
	var i := CICLO.find(a)
	var avanti: String = CICLO[(i + 1) % CICLO.size()]
	return avanti if distanza(avanti, b) < distanza(a, b) else CICLO[posmod(i - 1, CICLO.size())]

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "giro": 0, "terreno": {}, "case": {}, "binari": {}, "casa": [], "vanghe": [], "monete": [], "finita": false}
	var tutte := celle()
	for v in tutte:
		s.terreno[_id(v)] = CICLO[rng.randi() % CICLO.size()]
	# i binari: tessere gialle con due collegamenti opposti (lati 0..5), sparse nel campo
	var libere := tutte.duplicate()
	mescola(libere, rng)
	for k in 6:
		var a := rng.randi() % 3
		s.binari[_id(libere[k])] = {"grado": 0, "lati": [a, a + 3]}
	var case_iniziali := [Vector2i(1, 1), Vector2i(7 - 3, 5), Vector2i(7 - 0, 1), Vector2i(1 - 2, 5)]
	for g in giocatori.size():
		s.casa.append(CICLO[g])
		s.vanghe.append(1)
		s.monete.append(2)
		var v: Vector2i = case_iniziali[g]
		s.terreno[_id(v)] = CICLO[g]
		s.binari.erase(_id(v))
		s.case[_id(v)] = g
	scrivi(s, "Ognuno parte da una casa sul suo terreno.")
	return s

func _vicine(s: Dictionary, g: int) -> Array:
	var out := {}
	for k in s.case:
		if int(s.case[k]) != g:
			continue
		var v := _v(k)
		for d in VICINI:
			var w: Vector2i = v + d
			if s.terreno.has(_id(w)) and not s.case.has(_id(w)):
				out[_id(w)] = true
	return out.keys()

func mosse(s: Dictionary, g: int) -> Array:
	if finita(s) or g != di_turno(s):
		return []
	var out := []
	for k in _vicine(s, g):
		var v := _v(k)
		var t: String = s.terreno[k]
		if s.binari.has(k):
			var b: Dictionary = s.binari[k]
			if int(b.grado) < GRADI.size() - 1 and int(s.monete[g]) >= 2:
				out.append({"testo": "Migliora il binario a %s (2 monete)" % GRADI[int(b.grado) + 1], "zona": "campo", "x": v.x, "y": v.y, "migliora": true})
			continue
		if t == s.casa[g]:
			if int(s.monete[g]) >= 2:
				out.append({"testo": "Costruisci una casa (2 monete)", "zona": "campo", "x": v.x, "y": v.y, "costruisci": true})
		elif int(s.vanghe[g]) >= 1:
			out.append({"testo": "Trasforma %s in %s (1 vanga)" % [t, verso(t, s.casa[g])], "zona": "campo", "x": v.x, "y": v.y, "trasforma": true})
	out.append({"testo": "Riposa (+1 moneta)", "riposa": true})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var nome := str(s.giocatori[g].nome)
	var k := "%d,%d" % [int(m.get("x", 0)), int(m.get("y", 0))]
	if m.has("trasforma"):
		var prima: String = s.terreno[k]
		s.terreno[k] = verso(prima, s.casa[g])
		s.vanghe[g] = int(s.vanghe[g]) - 1
		scrivi(s, "%s trasforma %s in %s (%s)." % [nome, prima, s.terreno[k], NOMI_SETTORI[settore(_v(k))]])
	elif m.has("costruisci"):
		s.case[k] = g
		s.monete[g] = int(s.monete[g]) - 2
		scrivi(s, "%s costruisce una casa (%s)." % [nome, NOMI_SETTORI[settore(_v(k))]])
	elif m.has("migliora"):
		var b: Dictionary = s.binari[k]
		b.grado = int(b.grado) + 1
		# il binario nuovo tiene i collegamenti di prima e ne aggiunge uno
		for l in 6:
			if not (l in b.lati):
				b.lati.append(l)
				break
		s.monete[g] = int(s.monete[g]) - 2
		s["punti_binari"] = s.get("punti_binari", {})
		s.punti_binari[str(g)] = int(s.punti_binari.get(str(g), 0)) + int(b.grado)
		scrivi(s, "%s migliora un binario a %s (%d collegamenti)." % [nome, GRADI[int(b.grado)], b.lati.size()])
	else:
		s.monete[g] = int(s.monete[g]) + 1
		scrivi(s, "%s riposa." % nome)
	var n: int = s.giocatori.size()
	s.turno = (g + 1) % n
	if int(s.turno) == 0:
		s.giro = int(s.giro) + 1
		if int(s.giro) >= TURNI:
			s.finita = true
			scrivi(s, "Le terre si fermano: si contano i punti.")
			return
	s.vanghe[s.turno] = int(s.vanghe[s.turno]) + 1
	s.monete[s.turno] = int(s.monete[s.turno]) + 1

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

func punteggi(s: Dictionary) -> Array:
	var n: int = s.giocatori.size()
	var p := []
	p.resize(n)
	p.fill(0)
	var per_settore := [{}, {}, {}]
	for k in s.case:
		var g := int(s.case[k])
		p[g] += 2
		var st: Dictionary = per_settore[settore(_v(k))]
		st[g] = int(st.get(g, 0)) + 1
	for g in n:
		p[g] += int(s.get("punti_binari", {}).get(str(g), 0))
	for st in per_settore:
		if st.is_empty():
			continue
		var top: int = st.values().max()
		var primi: Array = st.keys().filter(func(g): return st[g] == top)
		if primi.size() == 1:
			p[primi[0]] += 3
	return p

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := s.duplicate(true)
	v["colori_t"] = {}
	for k in s.terreno:
		v.colori_t[k] = COLORI[s.terreno[k]]
	v["pezzi_t"] = {}
	for k in s.binari:
		var b: Dictionary = s.binari[k]
		v.pezzi_t[k] = {"forma": "esagono", "colore": COLORE_GRADO[GRADI[int(b.grado)]], "simbolo": ["cerchio", "rombo", "stella"][int(b.grado)]}
	for k in s.case:
		v.pezzi_t[k] = {"forma": "casa", "giocatore": int(s.case[k])}
	v["plance"] = []
	var pt := punteggi(s)
	for h in s.giocatori.size():
		v.plance.append({"risorse": {"vanghe": int(s.vanghe[h]), "monete": int(s.monete[h])}, "punti": pt[h]})
	return v

func riepilogo(s: Dictionary, g: int) -> Array:
	return [{"testo": "Turno", "valore": "%d / %d" % [int(s.giro) + 1, TURNI]}, {"testo": "Il tuo terreno", "valore": str(s.casa[g])}]

func inglese() -> Dictionary:
	return {
		"Ovest": "West",
		"Valle": "Valley",
		"Est": "East",
		"Terre mutevoli": "Shifting Lands",
		"Ognuno parte da una casa sul suo terreno.": "Everyone starts from a house on their own terrain.",
		"Migliora il binario a %s (2 monete)": "Improve the rail to %s (2 coins)",
		"Costruisci una casa (2 monete)": "Build a house (2 coins)",
		"Trasforma %s in %s (1 vanga)": "Turn %s into %s (1 shovel)",
		"Riposa (+1 moneta)": "Rest (+1 coin)",
		"%s trasforma %s in %s (%s).": "%s turns %s into %s (%s).",
		"%s costruisce una casa (%s).": "%s builds a house (%s).",
		"%s migliora un binario a %s (%d collegamenti).": "%s improves a rail to %s (%d links).",
		"%s riposa.": "%s rests.",
		"Le terre si fermano: si contano i punti.": "The lands come to rest: points are counted.",
		"Turno": "Turn",
		"Il tuo terreno": "Your terrain",
		"Vanghe": "Shovels",
		"Monete": "Coins",
		"marrone": "brown",
		"pianura": "plains",
		"palude": "swamp",
		"lago": "lake",
		"foresta": "forest",
		"montagna": "mountain",
		"deserto": "desert",
		"giallo": "yellow",
		"verde": "green",
		"monete": "coins",
		"campo": "field",
	}
