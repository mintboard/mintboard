extends "res://nucleo/regole.gd"
## La fiera — esempio di M32: il segnalino del primo giocatore passa a sinistra a ogni round.
## Sul banco ci sono tante merci quanti giocatori più una. Dal primo giocatore, in senso orario, ognuno ne prende una;
## l'ultima si scarta. Poi il segnalino passa a sinistra e il banco si riempie. Sei round.
## Punti: la somma dei valori delle merci, più 3 per ogni terna (stoffa, spezie e vetro). Pareggio: vince chi ha
## cominciato più tardi nel giro (ha avuto il segnalino meno volte).

const MERCI := {"stoffa": "#B5484A", "spezie": "#D08A2E", "vetro": "#3E7FA8"}
const ROUND := 6

func info() -> Dictionary:
	return {
		"nome_en": "The Fair", "nome": "La fiera", "giocatori": {"min": 2, "max": 4},
		"descrizione_en": "Whoever holds the marker chooses first; then the marker passes to the left.", "descrizione": "Chi tiene il segnalino sceglie per primo; poi il segnalino passa a sinistra.",
		"regole_brevi_en": "Starting from the first player, clockwise, everyone takes one item from the stall.\nThe last one is discarded, then the marker passes to the left.\nAfter 6 rounds: points of the goods, plus 3 for each set of cloth, spices and glass.", "regole_brevi": "Dal primo giocatore, in senso orario, ognuno prende una merce dal banco.\nL'ultima si scarta, poi il segnalino passa a sinistra.\nDopo 6 round: punti delle merci, più 3 per ogni terna stoffa, spezie e vetro.",
	}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var mazzo := []
	for merce in MERCI:
		for v in range(1, 5):
			for k in 2:
				mazzo.append({"titolo": "%s %d" % [merce.capitalize(), v], "merce": merce, "valore": v, "testo": "vale %d" % v, "colore": MERCI[merce]})
	for i in range(mazzo.size() - 1, 0, -1):
		var j := rng.randi_range(0, i)
		var t = mazzo[i]
		mazzo[i] = mazzo[j]
		mazzo[j] = t
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "mazzo": mazzo, "banco": [], "prese": [], "round": 1, "finita": false}
	for g in giocatori.size():
		s.prese.append([])
	inizia_ordine(s, 0)
	_riempi(s)
	return s

func _riempi(s: Dictionary) -> void:
	s.banco = []
	for k in s.giocatori.size() + 1:
		if not s.mazzo.is_empty():
			s.banco.append(s.mazzo.pop_back())

func mosse(s: Dictionary, g: int) -> Array:
	if g != di_turno(s) or finita(s):
		return []
	var out := []
	for i in s.banco.size():
		out.append({"testo": "Prendi %s" % str(s.banco[i].titolo).to_lower(), "zona": "banco", "indice": i})
	return out

func applica(s: Dictionary, m: Dictionary, _rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var c: Dictionary = s.banco[int(m.indice)]
	s.banco.remove_at(int(m.indice))
	s.prese[g].append(c)
	scrivi(s, "%s prende %s" % [s.giocatori[g].nome, str(c.titolo).to_lower()])
	if avanza_ordine(s):
		return
	if int(s.round) >= ROUND or s.mazzo.size() < s.giocatori.size() + 1:
		s.finita = true
		scrivi(s, "La fiera chiude: si contano le merci.")
		return
	s.round = int(s.round) + 1
	nuovo_round(s, "passa_sinistra")
	_riempi(s)

func punteggi(s: Dictionary) -> Array:
	var p := []
	for g in s.giocatori.size():
		var conte := {"stoffa": 0, "spezie": 0, "vetro": 0}
		var tot := 0
		for c in s.prese[g]:
			tot += int(c.valore)
			conte[c.merce] += 1
		p.append(tot + 3 * mini(conte.stoffa, mini(conte.spezie, conte.vetro)))
	return p

func vincitore(s: Dictionary) -> int:
	var p := punteggi(s)
	var meglio := -1
	# in parità vince chi era più in fondo al giro di chi ha cominciato
	for g in giro_da(s, int(s.get("iniziale", 0))):
		if meglio < 0 or p[g] >= p[meglio]:
			meglio = g
	return meglio

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

func cosa_fare(s: Dictionary, _g: int) -> String:
	return "prendi una merce dal banco"

func vista(s: Dictionary, _g: int) -> Dictionary:
	var v := s.duplicate(true)
	v.erase("mazzo")
	v["plance"] = []
	var pt := punteggi(s)
	for g in s.giocatori.size():
		v.plance.append({"carte": s.prese[g], "punti": pt[g], "vuota": "Nessuna merce"})
	return v

func inglese() -> Dictionary:
	return {
		"La fiera": "The Fair",
		"vale %d": "worth %d",
		"Prendi %s": "Take %s",
		"%s prende %s": "%s takes %s",
		"La fiera chiude: si contano le merci.": "The fair closes: goods are counted.",
		"prendi una merce dal banco": "take an item from the stall",
		"Nessuna merce": "No goods",
		"Round": "Round",
		"Il banco": "The stall",
		"stoffa %d": "cloth %d",
		"spezie %d": "spices %d",
		"vetro %d": "glass %d",
		"Stoffa %d": "Cloth %d",
		"Spezie %d": "Spices %d",
		"Vetro %d": "Glass %d",
		"stoffa": "cloth",
		"spezie": "spices",
		"vetro": "glass",
	}
