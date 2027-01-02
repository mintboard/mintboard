extends "res://nucleo/regole.gd"
## Spingi la sorte — modello PUSH YOUR LUCK (il genere di Can't Stop e Flip 7), regole e nomi originali.
## Al tuo turno tiri due dadi quante volte vuoi: la somma si accumula "in ballo". Se esce un 1 perdi quanto hai in
## ballo e il turno passa; con due 1 perdi anche metà del banco. Fermati per mettere in banco quanto hai in ballo.
## Con almeno 10 in ballo puoi lanciare la moneta: testa raddoppia e metti in banco, croce perdi tutto in ballo.
## Vince chi arriva a 100.

const META := 100

func info() -> Dictionary:
	return {
		"nome_en": "Push Your Luck", "nome": "Spingi la sorte", "giocatori": {"min": 2, "max": 10},
		"descrizione_en": "Roll again or stop? Every roll can send you flying or make you lose it all.", "descrizione": "Tira ancora o fermati? Ogni lancio può farti volare o farti perdere tutto.",
		"regole_brevi_en": "On your turn roll the two dice as many times as you like: the total is at stake.\nIf a 1 comes up you lose what is at stake and pass; with two 1s you also lose half the points in your bank.\nStop to bank what is at stake.\nWith at least 10 at stake you can flip the coin: heads doubles it and banks it, tails loses it all.\nThe first to reach 100 banked points wins.", "regole_brevi": "Al tuo turno tira i due dadi quante volte vuoi: la somma va in ballo.\nSe esce un 1 perdi quello che hai in ballo e passi; con due 1 perdi anche metà dei punti in banco.\nFermati per mettere in banco quello che hai in ballo.\nCon almeno 10 in ballo puoi lanciare la moneta: testa raddoppia e metti in banco, croce perdi tutto il ballo.\nVince il primo che arriva a 100 punti in banco.",
	}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "banco": [], "ballo": 0, "vincitore": -2, "mosse": 0,
		"dadi": [{"facce": 6, "valore": 6, "colore": "#F4EFE6"}, {"facce": 6, "valore": 6, "colore": "#F4EFE6"}], "moneta": {}}
	for g in giocatori.size():
		s.banco.append(0)
	return s

func mosse(s: Dictionary, g: int) -> Array:
	if g != di_turno(s) or finita(s):
		return []
	var out := [{"testo": "Tira i dadi", "zona": "dadi", "indice": 0}]
	if int(s.ballo) > 0:
		out.append({"testo": "Fermati (+%d in banco)" % int(s.ballo), "ferma": true})
	if int(s.ballo) >= 10:
		out.append({"testo": "Testa o croce: raddoppia o perdi", "zona": "moneta", "indice": 0})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var nome := str(s.giocatori[g].nome)
	s.mosse = int(s.mosse) + 1
	var passa := false
	if m.has("ferma"):
		s.banco[g] = int(s.banco[g]) + int(s.ballo)
		scrivi(s, "%s si ferma: +%d (banco %d)." % [nome, int(s.ballo), int(s.banco[g])])
		passa = true
	elif str(m.get("zona", "")) == "moneta":
		var f := moneta(rng)
		s.moneta = {"valore": f, "lancio": int(s.moneta.get("lancio", 0)) + 1}
		if f == "testa":
			s.banco[g] = int(s.banco[g]) + 2 * int(s.ballo)
			scrivi(s, "%s lancia la moneta: testa! +%d in banco." % [nome, 2 * int(s.ballo)])
		else:
			scrivi(s, "%s lancia la moneta: croce, perde %d." % [nome, int(s.ballo)])
		passa = true
	else:
		lancia(s.dadi, rng)
		var a := int(s.dadi[0].valore)
		var b := int(s.dadi[1].valore)
		if a == 1 and b == 1:
			s.banco[g] = int(s.banco[g]) / 2
			scrivi(s, "%s tira due 1: perde il ballo e metà del banco." % nome)
			passa = true
		elif a == 1 or b == 1:
			scrivi(s, "%s tira %d e %d: c'è un 1, perde %d." % [nome, a, b, int(s.ballo)])
			passa = true
		else:
			s.ballo = int(s.ballo) + a + b
			scrivi(s, "%s tira %d e %d: in ballo %d." % [nome, a, b, int(s.ballo)])
	if int(s.banco[g]) >= META:
		s.vincitore = g
		scrivi(s, "%s arriva a %d e vince!" % [nome, int(s.banco[g])])
		return
	if int(s.mosse) > 1500:
		s.vincitore = -1
		return
	if passa:
		s.ballo = 0
		s.turno = (g + 1) % s.giocatori.size()

func finita(s: Dictionary) -> bool:
	return int(s.get("vincitore", -2)) != -2

func vincitore(s: Dictionary) -> int:
	return int(s.vincitore)

func punteggi(s: Dictionary) -> Array:
	return s.banco.duplicate()

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := s.duplicate(true)
	v["plance"] = s.banco.map(func(b): return {"punti": int(b)})
	v["traguardi"] = s.banco.map(func(b): return mini(20, int(b) / 5))
	v["in_ballo"] = "%d" % int(s.ballo)
	return v

func valuta(s: Dictionary, g: int) -> float:
	var meglio := 0
	for i in s.banco.size():
		if i != g:
			meglio = maxi(meglio, int(s.banco[i]))
	var mio := int(s.banco[g]) + (int(s.ballo) if di_turno(s) == g else 0) * 0.6
	return float(mio - meglio)

func inglese() -> Dictionary:
	return {
		"Spingi la sorte": "Push Your Luck",
		"Tira i dadi": "Roll the dice",
		"Fermati (+%d in banco)": "Stop (+%d in the bank)",
		"Testa o croce: raddoppia o perdi": "Heads or tails: double or lose",
		"%s si ferma: +%d (banco %d).": "%s stops: +%d (bank %d).",
		"%s lancia la moneta: testa! +%d in banco.": "%s flips the coin: heads! +%d in the bank.",
		"%s lancia la moneta: croce, perde %d.": "%s flips the coin: tails, %d lost.",
		"%s tira due 1: perde il ballo e metà del banco.": "%s rolls two 1s: the stake and half the bank are lost.",
		"%s tira %d e %d: c'è un 1, perde %d.": "%s rolls %d and %d: there is a 1, %d lost.",
		"%s tira %d e %d: in ballo %d.": "%s rolls %d and %d: %d at stake.",
		"%s arriva a %d e vince!": "%s reaches %d: victory!",
		"Banco ÷ 5 (20 = 100 punti, vittoria)": "Bank ÷ 5 (20 = 100 points, victory)",
		"Clicca i dadi per tirare": "Click the dice to roll",
		"Moneta": "Coin",
		"In ballo": "At stake",
		"testa": "heads",
		"croce": "tails",
	}
