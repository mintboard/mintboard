extends "res://nucleo/regole.gd"
## Carovane — modello DRAFT (il genere di 7 Wonders e 7 Wonders Duel), regole e nomi originali.
## Tre round. In ogni round ognuno riceve 5 carte merce; a turno ognuno ne tiene una e passa le altre al vicino
## (a sinistra nei round 1 e 3, a destra nel 2), finché le mani finiscono.
## Punti: i punti scritti sulle carte, +6 per ogni set di quattro merci diverse, +4 a chi ha più carte di una merce.

const MERCI := {"Seta": "#B03A6E", "Spezie": "#C9762B", "Sale": "#8E9AA6", "Incenso": "#6E5A9A"}
const MANO := 5
const ROUND := 3

func info() -> Dictionary:
	return {
		"nome_en": "Caravans", "nome": "Carovane", "giocatori": {"min": 2, "max": 7},
		"descrizione_en": "Pick a card, pass the rest: build the richest caravan without giving your neighbours too much.", "descrizione": "Scegli una carta, passa le altre: componi la carovana più ricca senza regalare troppo ai vicini.",
		"regole_brevi_en": "Each round you get 5 cards. On your turn keep one (click it): the others go to your neighbour.\nIn rounds 1 and 3 cards go to the left, in round 2 to the right.\nEach card has points; each set of four different goods is worth 6 extra points; whoever has the most cards of a good takes 4 points.\nAfter three rounds the most points wins.", "regole_brevi": "In ogni round ricevi 5 carte. Al tuo turno tienine una (cliccala): le altre passano al vicino.\nNei round 1 e 3 le carte vanno a sinistra, nel round 2 a destra.\nOgni carta ha dei punti; ogni set di quattro merci diverse vale 6 punti in più; chi ha più carte di una merce prende 4 punti.\nDopo tre round vince chi ha più punti.",
	}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var mazzo := []
	for m in MERCI:
		for valore in [0, 0, 1, 1, 1, 2, 2, 3, 3, 4] + [0, 1, 1, 2, 2, 3, 3, 4, 1, 2] + [0, 1, 2, 3, 1, 2, 0, 1, 2, 3]:
			mazzo.append({"titolo": m, "colore": MERCI[m], "punti": valore, "testo": m})
	mescola(mazzo, rng)
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "mazzo": mazzo, "mani": [], "carovane": [], "round": 1, "scelte": 0, "finita": false}
	for g in giocatori.size():
		s.mani.append(pesca(mazzo, MANO))
		s.carovane.append([])
	return s

func mosse(s: Dictionary, g: int) -> Array:
	if g != di_turno(s) or finita(s):
		return []
	var out := []
	for i in s.mani[g].size():
		var c: Dictionary = s.mani[g][i]
		out.append({"testo": "Tieni %s (%d)" % [c.titolo, int(c.punti)], "zona": "mano", "indice": i})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var n: int = s.giocatori.size()
	var c: Dictionary = s.mani[g][int(m.indice)]
	s.mani[g].remove_at(int(m.indice))
	s.carovane[g].append(c)
	scrivi(s, "%s tiene %s." % [s.giocatori[g].nome, c.titolo])
	if g < n - 1:
		s.turno = g + 1
		return
	# tutti hanno scelto: le mani passano
	s.turno = 0
	if s.mani[0].is_empty():
		if int(s.round) >= ROUND:
			s.finita = true
			scrivi(s, "Le carovane partono: si contano i punti.")
			return
		s.round = int(s.round) + 1
		for i in n:
			s.mani[i] = pesca(s.mazzo, MANO)
		scrivi(s, "Round %d: nuove carte." % int(s.round))
		return
	var verso := 1 if int(s.round) % 2 == 1 else -1
	var nuove := []
	for i in n:
		nuove.append(s.mani[posmod(i - verso, n)])
	s.mani = nuove

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

func punteggi(s: Dictionary) -> Array:
	var n: int = s.giocatori.size()
	var p := []
	var conte := []
	for g in n:
		var c := {}
		var tot := 0
		for k in MERCI:
			c[k] = 0
		for carta in s.carovane[g]:
			c[carta.titolo] += 1
			tot += int(carta.punti)
		tot += 6 * c.values().min()
		p.append(tot)
		conte.append(c)
	for k in MERCI:
		var meglio := 0
		for g in n:
			meglio = maxi(meglio, int(conte[g][k]))
		var chi := range(n).filter(func(g): return int(conte[g][k]) == meglio)
		if meglio > 0 and chi.size() == 1:
			p[chi[0]] += 4
	return p

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := copri(s, g, "mani")
	var pt := punteggi(s)
	v["plance"] = []
	for i in s.giocatori.size():
		v.plance.append({"carte": s.carovane[i], "punti": pt[i], "vuota": "Carovana vuota"})
	v["round_di"] = "%d di %d" % [int(s.round), ROUND]
	return v

## L'AI non vede le mani degli altri: le immagina rimescolando le carte che non conosce.
func determinizza(s: Dictionary, g: int, rng: RandomNumberGenerator) -> Dictionary:
	var c := s.duplicate(true)
	var ignote: Array = c.mazzo.duplicate()
	for i in c.mani.size():
		if i != g:
			ignote.append_array(c.mani[i])
	mescola(ignote, rng)
	for i in c.mani.size():
		if i != g:
			var k: int = c.mani[i].size()
			c.mani[i] = ignote.slice(0, k)
			ignote = ignote.slice(k)
	c.mazzo = ignote
	return c

func inglese() -> Dictionary:
	return {
		"Carovane": "Caravans",
		"Tieni %s (%d)": "Keep %s (%d)",
		"%s tiene %s.": "%s keeps %s.",
		"Le carovane partono: si contano i punti.": "The caravans set off: points are counted.",
		"Round %d: nuove carte.": "Round %d: new cards.",
		"Carovana vuota": "Empty caravan",
		"%d di %d": "%d of %d",
		"Seta": "Silk",
		"Spezie": "Spices",
		"Sale": "Salt",
		"Incenso": "Incense",
		"Round": "Round",
	}
