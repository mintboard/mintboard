extends "res://nucleo/regole.gd"
## Trapunta — gioco d'esempio di M21 (R7, blocco 4), regole e nomi originali. Il genere di Patchwork, per due.
## Attorno al tavolo c'è un anello di toppe di forme diverse, con una pedina. Gioca chi è più indietro sul tempo.
## Al tuo turno compri una delle 3 toppe subito dopo la pedina (paghi i bottoni, vai avanti del suo tempo, la
## pedina si sposta lì) e la cuci sulla tua coperta di 7 × 7, girata o specchiata come vuoi; oppure avanzi fino a
## superare l'altro e prendi un bottone per ogni casella. A ogni 5 caselle di tempo le toppe con bottoni rendono.
## Alla fine (tempo 25 per entrambi): bottoni meno 2 per ogni casella vuota della coperta.
## Copre: tessere a forme (poliomini: rotazione, specchio, entra_forma) e l'anello di tessere con la scelta tra le 3.

const FORME := [
	[[0, 0], [1, 0], [1, 1]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [1, 1], [1, 2]], [[0, 0], [1, 0], [0, 1], [1, 1]],
	[[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [2, 0], [2, 1]], [[0, 0], [1, 1], [1, 0], [2, 1]],
	[[0, 0], [1, 0], [2, 0], [3, 0]], [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1]],
	[[0, 0], [1, 0], [2, 0], [3, 0], [1, 1]], [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2]],
]
const COLORI := ["#C77D4A", "#6E9A5A", "#4A7FB2", "#B85A7A", "#D9B44A", "#7A6AB8"]
const LATO := 7
const FINE := 25
const RENDITE := [5, 10, 15, 20, 25]

func info() -> Dictionary:
	return {
		"nome_en": "Quilt", "nome": "Trapunta", "giocatori": {"min": 2, "max": 2},
		"descrizione_en": "Buy patches of different shapes and sew them on your blanket: time is the real currency.", "descrizione": "Compra toppe di forme diverse e cucile sulla coperta: il tempo è la vera moneta.",
		"regole_brevi_en": "Whoever is further behind on time plays.\nBuy one of the 3 patches right after the pawn: pay its buttons, move forward by its time and sew it on your blanket, turned or flipped as you like.\nOr move forward until you pass the other player: one button per space.\nEvery 5 spaces of time, patches with buttons pay out.\nAt the end: buttons minus 2 for each empty space.", "regole_brevi": "Gioca chi è più indietro sul tempo.\nCompra una delle 3 toppe subito dopo la pedina: paghi i bottoni, vai avanti del suo tempo e la cuci sulla tua coperta, girata o specchiata come vuoi.\nOppure avanza fino a superare l'altro: un bottone per ogni casella.\nOgni 5 caselle di tempo le toppe con bottoni rendono.\nAlla fine: bottoni meno 2 per ogni casella vuota.",
	}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var anello := []
	for i in FORME.size() * 2:
		var celle: Array = FORME[i % FORME.size()]
		anello.append({"celle": celle, "colore": COLORI[i % COLORI.size()], "costo": 1 + (i * 3) % 7, "tempo": 1 + (i * 2) % 5, "bottoni": (i * 7) % 3 if celle.size() >= 4 else 0})
	mescola(anello, rng)
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "anello": anello, "pedina": 0, "tempo": [0, 0], "bottoni": [5, 5],
		"coperte": [{}, {}], "rendita": [0, 0], "fase": "scegli", "scelta": {}, "ultimo": 1, "finita": false}
	scrivi(s, "Le toppe sono in cerchio: comincia %s." % giocatori[0].nome)
	return s

## Tocca a chi è più indietro sul tempo; a pari tempo a chi è arrivato per ultimo (sta sopra).
func di_turno(s: Dictionary) -> int:
	if int(s.tempo[0]) == int(s.tempo[1]):
		return int(s.ultimo)
	return 0 if int(s.tempo[0]) < int(s.tempo[1]) else 1

static func orientamenti(celle: Array) -> Array:
	var out := []
	var visti := {}
	for sp in [false, true]:
		for k in 4:
			var f := ruota_forma(specchia_forma(celle) if sp else celle, k)
			var ordinata: Array = f.map(func(c): return "%d.%d" % c)
			ordinata.sort()
			var chiave := ",".join(ordinata)
			if not visti.has(chiave):
				visti[chiave] = true
				out.append(f)
	return out

func _posizioni(coperta: Dictionary, celle: Array) -> Array:
	var out := []
	for f in orientamenti(celle):
		for y in LATO:
			for x in LATO:
				if entra_forma(f, x, y, LATO, LATO, coperta):
					out.append([f, x, y])
	return out

func _prossime(s: Dictionary) -> Array:
	var n: int = s.anello.size()
	var out := []
	for k in mini(3, n):
		out.append((int(s.pedina) + k) % n)
	return out

func mosse(s: Dictionary, g: int) -> Array:
	if finita(s) or g != di_turno(s):
		return []
	var out := []
	if s.fase == "posa":
		var t: Dictionary = s.scelta
		for p in _posizioni(s.coperte[g], t.celle):
			out.append({"testo": "Cuci qui", "zona": "coperta", "x": p[1], "y": p[2], "forma": p[0]})
		return out
	for i in _prossime(s):
		var t: Dictionary = s.anello[i]
		if int(t.costo) <= int(s.bottoni[g]) and not _posizioni(s.coperte[g], t.celle).is_empty():
			out.append({"testo": "Compra la toppa (%d bottoni, %d tempo)" % [int(t.costo), int(t.tempo)], "zona": "anello", "indice": i})
	var altro := 1 - g
	var passi := mini(FINE, int(s.tempo[altro]) + 1) - int(s.tempo[g])
	out.append({"testo": "Avanza di %d (+%d bottoni)" % [maxi(1, passi), maxi(1, passi)], "avanza": true})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var nome := str(s.giocatori[g].nome)
	if m.has("avanza"):
		var passi := maxi(1, mini(FINE, int(s.tempo[1 - g]) + 1) - int(s.tempo[g]))
		s.bottoni[g] = int(s.bottoni[g]) + passi
		scrivi(s, "%s avanza di %d e prende %d %s." % [nome, passi, passi, "bottone" if passi == 1 else "bottoni"])
		_tempo(s, g, passi)
	elif m.get("zona", "") == "anello":
		var i := int(m.indice)
		s.scelta = s.anello[i]
		s.anello.remove_at(i)
		s.pedina = i % maxi(1, s.anello.size())
		s.bottoni[g] = int(s.bottoni[g]) - int(s.scelta.costo)
		s.fase = "posa"
		scrivi(s, "%s compra una toppa di %d caselle." % [nome, s.scelta.celle.size()])
	else:
		for k in celle_forma(m.forma, int(m.x), int(m.y)):
			s.coperte[g][k] = s.scelta.colore
		s.rendita[g] = int(s.rendita[g]) + int(s.scelta.bottoni)
		var dt := int(s.scelta.tempo)
		s.scelta = {}
		s.fase = "scegli"
		_tempo(s, g, dt)

## Avanza g sul tempo; passando una casella di rendita prende i bottoni delle sue toppe.
func _tempo(s: Dictionary, g: int, passi: int) -> void:
	var prima := int(s.tempo[g])
	var dopo := mini(FINE, prima + passi)
	for r in RENDITE:
		if prima < r and dopo >= r and int(s.rendita[g]) > 0:
			s.bottoni[g] = int(s.bottoni[g]) + int(s.rendita[g])
			scrivi(s, "%s riscuote %d bottoni dalle toppe." % [s.giocatori[g].nome, int(s.rendita[g])])
	s.tempo[g] = dopo
	s.ultimo = g
	if int(s.tempo[0]) >= FINE and int(s.tempo[1]) >= FINE:
		s.finita = true
		scrivi(s, "Le coperte sono finite.")

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

func punteggi(s: Dictionary) -> Array:
	return [0, 1].map(func(g): return int(s.bottoni[g]) - 2 * (LATO * LATO - s.coperte[g].size()))

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := s.duplicate(true)
	v["anello_v"] = {"pedina": int(s.pedina), "tessere": s.anello.map(func(t): return {"celle": t.celle, "colore": t.colore, "costo": t.costo, "tempo": t.tempo})}
	v["coperta_c"] = s.coperte[g]
	v["plance"] = []
	var pt := punteggi(s)
	for h in 2:
		v.plance.append({"risorse": {"bottoni": int(s.bottoni[h]), "tempo": int(s.tempo[h])}, "punti": pt[h]})
	return v

func riepilogo(s: Dictionary, g: int) -> Array:
	return [{"testo": "Il tuo tempo", "valore": "%d / %d" % [int(s.tempo[g]), FINE]}, {"testo": "Rendita delle toppe", "valore": str(s.rendita[g])}]

func inglese() -> Dictionary:
	return {
		"Trapunta": "Quilt",
		"Le toppe sono in cerchio: comincia %s.": "The patches are in a circle: first to play, %s.",
		"Cuci qui": "Sew here",
		"Compra la toppa (%d bottoni, %d tempo)": "Buy the patch (%d buttons, %d time)",
		"Avanza di %d (+%d bottoni)": "Move %d forward (+%d buttons)",
		"%s avanza di %d e prende %d %s.": "%s moves %d forward: +%d %s.",
		"%s compra una toppa di %d caselle.": "%s buys a patch of %d spaces.",
		"%s riscuote %d bottoni dalle toppe.": "%s collects %d buttons from the patches.",
		"Le coperte sono finite.": "The blankets are finished.",
		"Il tuo tempo": "Your time",
		"Rendita delle toppe": "Income from patches",
		"La tua coperta": "Your blanket",
		"Bottoni": "Buttons",
		"Tempo": "Time",
		"bottone": "button",
		"bottoni": "buttons",
	}
