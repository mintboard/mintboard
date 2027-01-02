extends "res://nucleo/regole.gd"
## Gemmario — modello COLLEZIONE (set collection, il genere di Splendor), regole e nomi originali.
## Al tuo turno: prendi 3 gemme di colori diversi, oppure 2 dello stesso colore (se in banca ce ne sono almeno 4),
## oppure compra una carta del mercato pagando il costo meno gli sconti delle carte che hai già (ogni carta dà uno
## sconto permanente di un colore). Tetto di 10 gemme. Quando qualcuno arriva a 12 punti si finisce il giro.

const GEMME := {"rubino": "#C0392B", "zaffiro": "#2E6FD8", "smeraldo": "#2E9E5B", "ambra": "#E2A02A"}
const META := 12
const TETTO := 10

func info() -> Dictionary:
	return {
		"nome_en": "Gem Trove", "nome": "Gemmario", "giocatori": {"min": 2, "max": 4},
		"descrizione_en": "Collect gems, buy cards that save you gems, be the first to reach 12 points.", "descrizione": "Raccogli gemme, compra carte che ti fanno risparmiare, arriva per primo a 12 punti.",
		"regole_brevi_en": "On your turn do one thing: take 3 gems of different colours, or 2 of the same colour if the bank has at least 4 of them, or buy a card from the market.\nEach card you buy gives you a permanent discount of one gem of its colour, and some give points.\nYou cannot hold more than 10 gems.\nWhen someone reaches 12 points the round is completed: most points wins (on a tie, fewest cards).", "regole_brevi": "Al tuo turno fai una cosa: prendi 3 gemme di colori diversi, o 2 dello stesso colore se in banca ce ne sono almeno 4, o compra una carta del mercato.\nOgni carta comprata ti dà uno sconto permanente di una gemma del suo colore, e alcune danno punti.\nNon puoi tenere più di 10 gemme.\nQuando qualcuno arriva a 12 punti si finisce il giro: vince chi ha più punti (in parità chi ha meno carte).",
	}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var colori := GEMME.keys()
	var mazzo := []
	var k := 0
	for livello in [[3, 0, 8], [5, 1, 8], [7, 2, 6], [9, 4, 4]]:   # [gemme totali di costo, punti, quante]
		for i in int(livello[2]):
			var bonus: String = colori[k % 4]
			var costo := {}
			var tot: int = livello[0]
			var j := k
			while tot > 0:
				var c: String = colori[(j + 1) % 4]
				costo[c] = int(costo.get(c, 0)) + 1
				tot -= 1
				j += 1 + (k % 2)
			mazzo.append({"titolo": bonus.capitalize(), "colore": GEMME[bonus], "bonus": bonus, "costo": costo, "punti": int(livello[1])})
			k += 1
	mescola(mazzo, rng)
	var banca := {}
	for c in GEMME:
		banca[c] = 4 if giocatori.size() == 2 else 5 + (giocatori.size() - 3)
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "mazzo": mazzo, "mercato": pesca(mazzo, 5), "banca": banca, "plance": [], "ultimo_giro": false, "finita": false, "mosse": 0}
	for g in giocatori.size():
		var r := {}
		for c in GEMME:
			r[c] = 0
		s.plance.append({"risorse": r, "carte": []})
	return s

static func sconti(pl: Dictionary) -> Dictionary:
	var sc := {}
	for c in pl.carte:
		sc[c.bonus] = int(sc.get(c.bonus, 0)) + 1
	return sc

static func puo_comprare(pl: Dictionary, carta: Dictionary) -> bool:
	var sc := sconti(pl)
	for c in carta.costo:
		if int(pl.risorse[c]) + int(sc.get(c, 0)) < int(carta.costo[c]):
			return false
	return true

func mosse(s: Dictionary, g: int) -> Array:
	if g != di_turno(s) or finita(s):
		return []
	var out := []
	var pl: Dictionary = s.plance[g]
	for i in s.mercato.size():
		if puo_comprare(pl, s.mercato[i]):
			out.append({"testo": "Compra %s (%d punti)" % [s.mercato[i].titolo, int(s.mercato[i].punti)], "zona": "mercato", "indice": i})
	var ho: int = pl.risorse.values().reduce(func(a, b): return a + b, 0)
	var colori := GEMME.keys()
	if ho + 3 <= TETTO:
		for salta in 4:
			var tre := colori.filter(func(c): return c != colori[salta])
			if tre.all(func(c): return int(s.banca[c]) > 0):
				out.append({"testo": "Prendi " + ", ".join(tre), "prendi": tre})
	if ho + 2 <= TETTO:
		for c in colori:
			if int(s.banca[c]) >= 4:
				out.append({"testo": "Prendi 2 %s" % c, "prendi": [c, c]})
	if out.is_empty():
		out.append({"testo": "Passa", "passa": true})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var pl: Dictionary = s.plance[g]
	var nome := str(s.giocatori[g].nome)
	s.mosse = int(s.mosse) + 1
	if m.has("prendi"):
		for c in m.prendi:
			s.banca[c] = int(s.banca[c]) - 1
			pl.risorse[c] = int(pl.risorse[c]) + 1
		scrivi(s, "%s prende %s." % [nome, ", ".join(m.prendi)])
	elif m.has("indice"):
		var carta: Dictionary = s.mercato[int(m.indice)]
		var sc := sconti(pl)
		for c in carta.costo:
			var paga := maxi(0, int(carta.costo[c]) - int(sc.get(c, 0)))
			pl.risorse[c] = int(pl.risorse[c]) - paga
			s.banca[c] = int(s.banca[c]) + paga
		pl.carte.append(carta)
		s.mercato.remove_at(int(m.indice))
		if not s.mazzo.is_empty():
			s.mercato.insert(int(m.indice), s.mazzo.pop_back())
		scrivi(s, "%s compra %s." % [nome, carta.titolo])
	var n: int = s.giocatori.size()
	if punteggi(s)[g] >= META:
		s.ultimo_giro = true
	if (bool(s.ultimo_giro) and g == n - 1) or int(s.mosse) > 600:
		s.finita = true
		scrivi(s, "Fine del giro: si contano i punti.")
		return
	s.turno = (g + 1) % n

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

func punteggi(s: Dictionary) -> Array:
	return s.plance.map(func(pl): return pl.carte.reduce(func(a, c): return a + int(c.punti), 0))

func vincitore(s: Dictionary) -> int:
	var p := punteggi(s)
	var meglio := 0
	for g in p.size():
		if p[g] > p[meglio] or (p[g] == p[meglio] and s.plance[g].carte.size() < s.plance[meglio].carte.size()):
			meglio = g
	return meglio

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := s.duplicate(true)
	var pt := punteggi(s)
	for i in v.plance.size():
		v.plance[i]["punti"] = pt[i]
		var sc := sconti(s.plance[i])
		v.plance[i]["testo"] = "sconti: " + (", ".join(sc.keys().map(func(c): return "%s %d" % [c, sc[c]])) if not sc.is_empty() else "nessuno")
	return v

func valuta(s: Dictionary, g: int) -> float:
	var p := punteggi(s)
	var meglio := -INF
	for i in p.size():
		if i != g:
			meglio = maxf(meglio, float(p[i]))
	return float(p[g]) - meglio + 0.4 * float(s.plance[g].carte.size()) + 0.1 * float(s.plance[g].risorse.values().reduce(func(a, b): return a + b, 0))

func inglese() -> Dictionary:
	return {
		"Gemmario": "Gem Trove",
		"Compra %s (%d punti)": "Buy %s (%d points)",
		"Prendi ": "Take ",
		"Prendi 2 %s": "Take 2 %s",
		"Passa": "Pass",
		"%s prende %s.": "%s takes %s.",
		"%s compra %s.": "%s buys %s.",
		"Fine del giro: si contano i punti.": "End of the round: points are counted.",
		"sconti: ": "discounts: ",
		"Mercato": "Market",
		"Banca": "Bank",
		"Carte": "Cards",
		"Rubino": "Ruby",
		"Zaffiro": "Sapphire",
		"Smeraldo": "Emerald",
		"Ambra": "Amber",
		"sconti: %s": "discounts: %s",
		"rubino": "ruby",
		"zaffiro": "sapphire",
		"smeraldo": "emerald",
		"ambra": "amber",
		"rubino %d": "ruby %d",
		"zaffiro %d": "sapphire %d",
		"smeraldo %d": "emerald %d",
		"ambra %d": "amber %d",
		"nessuno": "none",
	}
