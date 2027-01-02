extends "res://nucleo/regole.gd"
## Regni — gioco d'esempio di M21 (R7, blocco 3), regole e nomi originali. Il genere di Kingdomino.
## Le tessere sono domino di due terreni, alcune con corone, numerate: più alto il numero, più preziosa la tessera.
## A ogni giro si scoprono 4 tessere in ordine di numero (3 in tre giocatori). Chi ha prenotato la tessera più in
## alto gioca per primo: posa la tessera prenotata nel suo regno e prenota con il suo re una tessera del giro dopo.
## Si posa accanto al castello o a un terreno uguale, dentro il regno di 5 × 5; se non si può, si scarta.
## Punti: ogni area di terreno vale (caselle × corone). In due ognuno ha due re.
## Copre: tessere speciali (domino con terreno per casella e corone, prenotazione che decide l'ordine del giro).

const TERRENI := {"campo": "#E2C46A", "bosco": "#3F7A2A", "lago": "#4A8FC2", "prato": "#8FC25A", "palude": "#6B6A4A", "miniera": "#5A4630"}
const CASTELLO := "#D9D2CA"
const LATO := 5
const DIREZIONI := [Vector2i(1, 0), Vector2i(0, 1), Vector2i(-1, 0), Vector2i(0, -1)]

func info() -> Dictionary:
	return {
		"nome_en": "Realms", "nome": "Regni", "giocatori": {"min": 2, "max": 4},
		"descrizione_en": "Book the right tile, lay it next to matching terrain: crowns multiply the areas.", "descrizione": "Prenota la tessera giusta, posala accanto al terreno uguale: le corone moltiplicano le aree.",
		"regole_brevi_en": "Each round there are 4 tiles in number order. Whoever booked the topmost tile plays first.\nOn your turn lay the tile you booked in your 5 × 5 realm, next to the castle or to matching terrain (if it does not fit, discard it), then book a tile of the next round with your king.\nTiles with a high number: more crowns, but you play later.\nEach area of one terrain is worth spaces × crowns.", "regole_brevi": "A ogni giro ci sono 4 tessere in ordine di numero. Chi ha prenotato la tessera più in alto gioca per primo.\nAl tuo turno posa la tessera prenotata nel tuo regno di 5 × 5, accanto al castello o a un terreno uguale (se non si può, si scarta), poi prenota con il tuo re una tessera del giro dopo.\nTessere col numero alto: più corone, ma giochi più tardi.\nOgni area di un terreno vale caselle × corone.",
	}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var n := giocatori.size()
	var nomi := TERRENI.keys()
	var mazzo := []
	for k in 32:
		var a: String = nomi[k % nomi.size()]
		var b: String = nomi[(k * 7 + 3) % nomi.size()] if k % 3 == 0 else a
		var cor := 0 if k < 12 else (1 if k < 24 else (2 if k < 30 else 3))
		mazzo.append({"numero": k + 1, "t": [a, b], "corone": [cor if k % 2 == 0 else 0, cor if k % 2 == 1 else 0]})
	mescola(mazzo, rng)
	var per_giro := 3 if n == 3 else 4
	mazzo = mazzo.slice(0, per_giro * {2: 6, 3: 10, 4: 8}[n])   # 12, 10 e 8 tessere a testa: il regno di 5 × 5 ne tiene 12
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "mazzo": mazzo, "per_giro": per_giro, "fila": [], "prossima": [],
		"regni": [], "ordine": [], "fase": "prenota", "finita": false}
	for g in n:
		var r := {}
		r["2,2"] = {"t": "castello", "corone": 0}
		s.regni.append(r)
	s.prossima = _scopri(s)
	# primo giro: si prenota a giro (in due ognuno due volte), poi si comincia
	for k in per_giro:
		s.ordine.append(k % n)
	s.turno = s.ordine[0]
	scrivi(s, "Prenotate le prime tessere.")
	return s

func _scopri(s: Dictionary) -> Array:
	var f := pesca(s.mazzo, int(s.per_giro))
	f.sort_custom(func(a, b): return int(a.numero) < int(b.numero))
	for t in f:
		t["re"] = -1
	return f

static func libera(regno: Dictionary, v: Vector2i) -> bool:
	return v.x >= 0 and v.y >= 0 and v.x < LATO and v.y < LATO and not regno.has(_id(v))

## Si può posare se una delle due caselle tocca il castello o un terreno uguale.
static func tocca(regno: Dictionary, v: Vector2i, terreno: String) -> bool:
	for d in DIREZIONI:
		var c = regno.get(_id(v + d))
		if c is Dictionary and (str(c.t) == "castello" or str(c.t) == terreno):
			return true
	return false

func _posizioni(regno: Dictionary, t: Dictionary) -> Array:
	var out := []
	for y in LATO:
		for x in LATO:
			var a := Vector2i(x, y)
			for d in DIREZIONI:
				var b: Vector2i = a + d
				if libera(regno, a) and libera(regno, b) and (tocca(regno, a, t.t[0]) or tocca(regno, b, t.t[1])):
					out.append([a, d])
	return out

func mosse(s: Dictionary, g: int) -> Array:
	if finita(s) or g != di_turno(s):
		return []
	var out := []
	if s.fase == "posa":
		var t: Dictionary = _mia_tessera(s, g)
		var nomi_dir := ["a destra", "in basso", "a sinistra", "in alto"]
		for p in _posizioni(s.regni[g], t):
			out.append({"testo": "Posa %s qui, %s %s" % [t.t[0], t.t[1], nomi_dir[DIREZIONI.find(p[1])]], "zona": "regno", "x": p[0].x, "y": p[0].y, "dir": DIREZIONI.find(p[1])})
		if out.is_empty():
			out.append({"testo": "Scarta la tessera (non entra)", "scarta": true})
		return out
	for i in s.prossima.size():
		if int(s.prossima[i].re) < 0:
			out.append({"testo": "Prenota la tessera %d" % int(s.prossima[i].numero), "zona": "prossima", "indice": i})
	return out

## La tessera della fila corrente prenotata da g che tocca posare ora (la prima ancora non posata).
func _mia_tessera(s: Dictionary, g: int) -> Dictionary:
	for t in s.fila:
		if int(t.re) == g and not t.get("posata", false):
			return t
	return {}

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var nome := str(s.giocatori[g].nome)
	if m.has("scarta"):
		var persa: Dictionary = _mia_tessera(s, g)
		persa["posata"] = true
		scrivi(s, "%s non può posare e scarta la tessera." % nome)
		s.fase = "prenota" if not s.prossima.is_empty() else "posa"
		if s.prossima.is_empty():
			_avanti(s)
		return
	if m.get("zona", "") == "regno":
		var t: Dictionary = _mia_tessera(s, g)
		var a := Vector2i(int(m.x), int(m.y))
		var b: Vector2i = a + DIREZIONI[int(m.dir)]
		s.regni[g][_id(a)] = {"t": t.t[0], "corone": int(t.corone[0])}
		s.regni[g][_id(b)] = {"t": t.t[1], "corone": int(t.corone[1])}
		t["posata"] = true
		scrivi(s, "%s posa la tessera %d." % [nome, int(t.numero)])
		if s.prossima.is_empty():
			_avanti(s)
		else:
			s.fase = "prenota"
		return
	s.prossima[int(m.indice)].re = g
	scrivi(s, "%s prenota la tessera %d." % [nome, int(s.prossima[int(m.indice)].numero)])
	_avanti(s)

## Il prossimo nell'ordine; finito il giro, la fila prenotata diventa la corrente e l'ordine lo danno le prenotazioni.
func _avanti(s: Dictionary) -> void:
	s.ordine.pop_front()
	if s.ordine.is_empty():
		if s.prossima.is_empty():
			s.finita = true
			scrivi(s, "Le tessere sono finite: si contano le aree.")
			return
		s.fila = s.prossima
		s.prossima = _scopri(s) if not s.mazzo.is_empty() else []
		s.ordine = s.fila.map(func(t): return int(t.re))
	s.turno = s.ordine[0]
	s.fase = "posa" if not s.fila.is_empty() else "prenota"

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

## Ogni area unita dello stesso terreno: caselle × corone.
static func punti_regno(regno: Dictionary) -> int:
	var visti := {}
	var tot := 0
	for k in regno:
		if visti.has(k) or str(regno[k].t) == "castello":
			continue
		var pila := [k]
		var caselle := 0
		var corone := 0
		visti[k] = true
		while not pila.is_empty():
			var c: String = pila.pop_back()
			caselle += 1
			corone += int(regno[c].corone)
			for d in DIREZIONI:
				var w := _id(_v(c) + d)
				if regno.has(w) and not visti.has(w) and str(regno[w].t) == str(regno[k].t):
					visti[w] = true
					pila.append(w)
		tot += caselle * corone
	return tot

func punteggi(s: Dictionary) -> Array:
	return s.regni.map(func(r): return punti_regno(r))

func _per_fila(f: Array) -> Array:
	return f.map(func(t): return {"terreni": [TERRENI[t.t[0]], TERRENI[t.t[1]]], "corone": t.corone, "numero": t.numero, "re": -1 if t.get("posata", false) else int(t.re)})

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := s.duplicate(true)
	v["fila_v"] = _per_fila(s.fila)
	v["prossima_v"] = _per_fila(s.prossima)
	v["regno_c"] = {}
	v["regno_p"] = {}
	for k in s.regni[g]:
		var c: Dictionary = s.regni[g][k]
		v.regno_c[k] = CASTELLO if str(c.t) == "castello" else TERRENI[c.t]
		if str(c.t) == "castello":
			v.regno_p[k] = {"forma": "casa", "giocatore": g}
		elif int(c.corone) > 0:
			v.regno_p[k] = {"forma": "segnalino", "colore": "#E8C547", "pila": int(c.corone)}
	v["plance"] = []
	var pt := punteggi(s)
	for h in s.giocatori.size():
		v.plance.append({"risorse": {"caselle": s.regni[h].size() - 1}, "punti": pt[h]})
	return v

func riepilogo(s: Dictionary, g: int) -> Array:
	return [{"testo": "Tessere nel mazzo", "valore": str(s.mazzo.size())}, {"testo": "Ora", "valore": "posa" if s.fase == "posa" else "prenota"}]

func inglese() -> Dictionary:
	return {
		"Regni": "Realms",
		"Prenotate le prime tessere.": "Book the first tiles.",
		"a destra": "to the right",
		"in basso": "below",
		"a sinistra": "to the left",
		"in alto": "above",
		"Posa %s qui, %s %s": "Lay %s here, %s %s",
		"Scarta la tessera (non entra)": "Discard the tile (it does not fit)",
		"Prenota la tessera %d": "Book tile %d",
		"%s non può posare e scarta la tessera.": "%s has no room: tile discarded.",
		"%s posa la tessera %d.": "%s lays tile %d.",
		"%s prenota la tessera %d.": "%s books tile %d.",
		"Le tessere sono finite: si contano le aree.": "The tiles have run out: areas are counted.",
		"Tessere nel mazzo": "Tiles in the deck",
		"Ora": "Now",
		"Questo giro": "This round",
		"Prossimo giro": "Next round",
		"Il tuo regno": "Your realm",
		"Caselle": "Spaces",
		"prato": "meadow",
		"posa": "lay",
		"prenota": "book",
		"campo": "field",
		"bosco": "forest",
		"lago": "lake",
		"palude": "swamp",
		"miniera": "mine",
		"castello": "castle",
	}
