extends "res://nucleo/regole.gd"
## Poker con la ruota: modello per i giochi con le carte francesi (52 carte), le fiches e la ruota della fortuna.
## Poker a 5 carte coperte, 2-4 giocatori, 20 fiches a testa, 6 mani. A ogni mano il mazziere gira la ruota,
## che decide la posta (o un bonus dal banco nel piatto); poi un cambio (fino a 3 carte) e un giro di puntate:
## si passa o si punta 2; dopo una puntata si vede o si lascia. Al confronto vince la combinazione più alta.
## Da trasformare: la ruota (settori ed effetti), le combinazioni, quante mani, le puntate.

const SEMI := ["Cuori", "Quadri", "Fiori", "Picche"]
const VALORI := ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"]
const COMBINAZIONI := ["Carta alta", "Coppia", "Doppia coppia", "Tris", "Scala", "Colore", "Full", "Poker", "Scala colore"]
const FICHES := 20
const MANI := 6
const PUNTATA := 2
## I settori della ruota: la posta della mano, o un bonus che il banco aggiunge al piatto.
const SETTORI := [{"testo": "Posta 1", "posta": 1}, {"testo": "Posta 2", "posta": 2}, {"testo": "Bonus +4", "posta": 1, "bonus": 4},
	{"testo": "Posta 1", "posta": 1}, {"testo": "Posta 3", "posta": 3}, {"testo": "Posta 2", "posta": 2}]

func info() -> Dictionary:
	return {"nome_en": "Wheel Poker", "nome": "Poker con la ruota", "giocatori": {"min": 2, "max": 4},
		"descrizione_en": "Five-card poker with chips: the wheel of fortune sets the stakes of every hand.", "descrizione": "Poker a 5 carte con le fiches: la ruota della fortuna decide la posta di ogni mano.",
		"regole_brevi_en": "Everyone starts with 20 chips. You play 6 hands.\nEach hand the dealer spins the wheel: it decides how many chips everyone puts in the pot (or adds a bonus from the bank).\nDraw: click up to 3 cards to discard, then Change (or Stand pat to keep them all).\nBetting: check or bet 2 chips; after a bet you call (you pay too) or fold (you lose what you put in).\nAt the showdown the best hand wins: high card, pair, two pair, three of a kind, straight, flush, full house, four of a kind, straight flush.\nMost chips after 6 hands wins.", "regole_brevi": "Ognuno parte con 20 fiches. Si giocano 6 mani.\nA ogni mano il mazziere gira la ruota: decide quante fiches mette ognuno nel piatto (o aggiunge un bonus dal banco).\nCambio: clicchi fino a 3 carte da scartare, poi Cambia (o Servito per tenerle tutte).\nPuntate: passi o punti 2 fiches; dopo una puntata vedi (paghi anche tu) o lasci (perdi quello che hai messo).\nAl confronto vince la combinazione più alta: carta alta, coppia, doppia coppia, tris, scala, colore, full, poker, scala colore.\nVince chi ha più fiches dopo 6 mani."}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var n := giocatori.size()
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "mazzo": [], "mani": [], "scarti": [], "plance": [], "piatto": {"fiche": 0},
		"ruota": {"settori": SETTORI.map(func(x): return {"testo": x.testo}), "valore": 0}, "fase": "ruota", "mazziere": 0, "mano_n": 1,
		"in_gioco": [], "messe": [], "da_agire": [], "cambiato": [], "vincente": [], "esito": "", "finita": false}
	for g in n:
		s.mani.append([])
		s.scarti.append([])
		s.plance.append({"risorse": {"fiche": FICHES}})
	scrivi(s, "Mano 1: %s gira la ruota." % giocatori[0].nome)
	return s

func _attivi(s: Dictionary) -> Array:
	return range(s.giocatori.size()).filter(func(g): return bool(s.in_gioco[g]))

func _dopo(s: Dictionary, g: int, fra: Array) -> int:
	var n: int = s.giocatori.size()
	for k in range(1, n + 1):
		if ((g + k) % n) in fra:
			return (g + k) % n
	return g

func mosse(stato: Dictionary, g: int) -> Array:
	if g != di_turno(stato) or finita(stato):
		return []
	var s := stato
	match str(s.fase):
		"ruota":
			return [{"testo": "Gira la ruota", "zona": "ruota", "indice": 0}]
		"cambio":
			var out := []
			if s.scarti[g].size() < 3:
				for i in s.mani[g].size():
					out.append({"testo": "Scarta %s di %s" % [s.mani[g][i].valore, s.mani[g][i].seme], "zona": "mano", "indice": i})
			var k: int = s.scarti[g].size()
			out.append({"testo": "Servito" if k == 0 else "Cambia %d cart%s" % [k, "a" if k == 1 else "e"], "cambia": true})
			return out
		"puntata":
			var mia := int(s.messe[g])
			var massimo := int(s.messe.max())
			var cassa := int(s.plance[g].risorse.fiche)
			if mia >= massimo:
				var out := [{"testo": "Passa", "azione": "passa"}]
				if cassa >= PUNTATA:
					out.append({"testo": "Punta %d" % PUNTATA, "azione": "punta"})
				return out
			return [{"testo": "Vedi (%d)" % mini(massimo - mia, cassa), "azione": "vedi"}, {"testo": "Lascia", "azione": "lascia"}]
	return []

func _paga(s: Dictionary, g: int, n: int) -> void:
	var x := mini(n, int(s.plance[g].risorse.fiche))
	s.plance[g].risorse.fiche = int(s.plance[g].risorse.fiche) - x
	s.piatto.fiche = int(s.piatto.fiche) + x
	s.messe[g] = int(s.messe[g]) + x

func applica(s: Dictionary, mossa: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var nome := str(s.giocatori[g].nome)
	match str(s.fase):
		"ruota":
			var k := rng.randi_range(0, SETTORI.size() - 1)
			var st: Dictionary = SETTORI[k]
			s.ruota.valore = k
			s.vincente = []
			s.esito = ""
			s.in_gioco = s.plance.map(func(pl): return int(pl.risorse.fiche) > 0)
			s.messe = s.plance.map(func(_pl): return 0)
			s.mazzo = []
			for se in SEMI:
				for v in VALORI:
					s.mazzo.append({"seme": se, "valore": v})
			mescola(s.mazzo, rng)
			for p in _attivi(s):
				_paga(s, p, int(st.posta))
				s.mani[p] = pesca(s.mazzo, 5)
				s.scarti[p] = []
			s.piatto.fiche = int(s.piatto.fiche) + int(st.get("bonus", 0))
			s.messe = s.plance.map(func(_pl): return 0)   # la posta non conta come puntata
			s.cambiato = []
			scrivi(s, "La ruota dice %s: nel piatto %d fiches." % [st.testo, int(s.piatto.fiche)])
			s.fase = "cambio"
			s.turno = _dopo(s, int(s.mazziere), _attivi(s))
		"cambio":
			if mossa.has("cambia"):
				var k: int = s.scarti[g].size()
				s.mani[g].append_array(pesca(s.mazzo, k))
				s.scarti[g] = []
				s.cambiato.append(g)
				scrivi(s, "%s %s." % [nome, "è servito" if k == 0 else "cambia %d carte" % k])
				var mancano := _attivi(s).filter(func(p): return not (p in s.cambiato))
				if mancano.is_empty():
					s.fase = "puntata"
					s.da_agire = _ordine(s, int(s.mazziere))
					s.turno = s.da_agire[0]
				else:
					s.turno = _dopo(s, g, mancano)
			else:
				s.scarti[g].append(s.mani[g].pop_at(int(mossa.indice)))
		"puntata":
			s.da_agire.erase(g)
			match str(mossa.azione):
				"passa":
					scrivi(s, "%s passa." % nome)
				"punta":
					_paga(s, g, PUNTATA)
					scrivi(s, "%s punta %d." % [nome, PUNTATA])
					s.da_agire = _ordine(s, g).filter(func(p): return p != g)
				"vedi":
					_paga(s, g, int(s.messe.max()) - int(s.messe[g]))
					scrivi(s, "%s vede." % nome)
				"lascia":
					s.in_gioco[g] = false
					scrivi(s, "%s lascia." % nome)
			var vivi := _attivi(s)
			if vivi.size() == 1:
				_vince(s, vivi, "gli altri hanno lasciato")
			elif s.da_agire.is_empty():
				_confronto(s)
			else:
				s.turno = s.da_agire[0]

## I giocatori ancora in gioco, in ordine a partire da quello dopo g.
func _ordine(s: Dictionary, g: int) -> Array:
	var n: int = s.giocatori.size()
	return range(1, n + 1).map(func(k): return (g + k) % n).filter(func(p): return bool(s.in_gioco[p]))

func _confronto(s: Dictionary) -> void:
	var meglio := []
	var top := []
	for p in _attivi(s):
		var v := valuta_mano(s.mani[p])
		scrivi(s, "%s: %s." % [s.giocatori[p].nome, COMBINAZIONI[v[0]]])
		if top.is_empty() or _maggiore(v, top):
			top = v
			meglio = [p]
		elif v == top:
			meglio.append(p)
	_vince(s, meglio, COMBINAZIONI[top[0]])

func _vince(s: Dictionary, chi: Array, come: String) -> void:
	var tot := int(s.piatto.fiche)
	for i in chi.size():
		s.plance[chi[i]].risorse.fiche = int(s.plance[chi[i]].risorse.fiche) + tot / chi.size() + (tot % chi.size() if i == 0 else 0)
	s.piatto.fiche = 0
	s.vincente = s.mani[chi[0]].duplicate(true)
	s.esito = "%s vince %d fiches (%s)" % [" e ".join(chi.map(func(p): return str(s.giocatori[p].nome))), tot, come]
	scrivi(s, s.esito + ".")
	s.mano_n = int(s.mano_n) + 1
	var con_fiches := range(s.giocatori.size()).filter(func(p): return int(s.plance[p].risorse.fiche) > 0)
	if int(s.mano_n) > MANI or con_fiches.size() <= 1:
		s.finita = true
		scrivi(s, "Fine della partita.")
		return
	s.mazziere = _dopo(s, int(s.mazziere), con_fiches)
	s.fase = "ruota"
	s.turno = s.mazziere
	s.mani = s.mani.map(func(_m): return [])
	scrivi(s, "Mano %d: %s gira la ruota." % [int(s.mano_n), s.giocatori[s.mazziere].nome])

static func _maggiore(a: Array, b: Array) -> bool:
	for i in mini(a.size(), b.size()):
		if a[i] != b[i]:
			return a[i] > b[i]
	return false

## La forza di 5 carte: [combinazione (indice in COMBINAZIONI), poi i valori che decidono gli spareggi].
static func valuta_mano(carte: Array) -> Array:
	var v := carte.map(func(c): return VALORI.find(str(c.valore)) + 2)
	var conta := {}
	for x in v:
		conta[x] = int(conta.get(x, 0)) + 1
	var gruppi := conta.keys()
	gruppi.sort_custom(func(a, b): return conta[a] > conta[b] or (conta[a] == conta[b] and a > b))
	var colore: bool = carte.all(func(c): return c.seme == carte[0].seme)
	var ordinati := v.duplicate()
	ordinati.sort()
	var scala: bool = conta.size() == 5 and (ordinati[4] - ordinati[0] == 4 or ordinati == [2, 3, 4, 5, 14])
	var alta: int = (5 if ordinati == [2, 3, 4, 5, 14] else ordinati[4])
	var forme := gruppi.map(func(x): return conta[x])
	var cat := 0
	if scala and colore: cat = 8
	elif forme[0] == 4: cat = 7
	elif forme == [3, 2]: cat = 6
	elif colore: cat = 5
	elif scala: cat = 4
	elif forme[0] == 3: cat = 3
	elif forme == [2, 2, 1]: cat = 2
	elif forme[0] == 2: cat = 1
	return [cat, alta] if scala else [cat] + gruppi

func finita(stato: Dictionary) -> bool:
	return bool(stato.get("finita", false))

func punteggi(stato: Dictionary) -> Array:
	return stato.plance.map(func(pl): return int(pl.risorse.fiche))

## Ognuno vede le sue carte; degli altri solo quante sono (si vedono le carte di chi vince la mano, in "vincente").
func vista(stato: Dictionary, g: int) -> Dictionary:
	var v := stato.duplicate(true)
	for k in v.mani.size():
		if k != g:
			v.mani[k] = v.mani[k].map(func(_c): return {"coperta": true})
	v.mazzo = []
	v["miei_scarti"] = v.scarti[g]
	return v

func determinizza(stato: Dictionary, g: int, rng: RandomNumberGenerator) -> Dictionary:
	var s := stato.duplicate(true)
	var ignote: Array = s.mazzo.duplicate()
	for k in s.mani.size():
		if k != g:
			ignote.append_array(s.mani[k])
	mescola(ignote, rng)
	for k in s.mani.size():
		if k != g:
			s.mani[k] = pesca(ignote, s.mani[k].size())
	s.mazzo = ignote
	return s

func riepilogo(stato: Dictionary, g: int) -> Array:
	return [{"testo": "Mano", "valore": "%d di %d" % [mini(int(stato.mano_n), MANI), MANI]}, {"testo": "Mazziere", "valore": str(stato.giocatori[int(stato.mazziere)].nome)}]

func inglese() -> Dictionary:
	return {
		"Cuori": "Hearts",
		"Quadri": "Diamonds",
		"Fiori": "Clubs",
		"Picche": "Spades",
		"Carta alta": "High card",
		"Coppia": "Pair",
		"Doppia coppia": "Two pair",
		"Tris": "Three of a kind",
		"Scala": "Straight",
		"Colore": "Flush",
		"Full": "Full house",
		"Poker": "Four of a kind",
		"Scala colore": "Straight flush",
		"Posta 1": "Stake 1",
		"Posta 2": "Stake 2",
		"Bonus +4": "Bonus +4",
		"Posta 3": "Stake 3",
		"Poker con la ruota": "Wheel Poker",
		"Mano 1: %s gira la ruota.": "Hand 1: the wheel goes to %s.",
		"Gira la ruota": "Spin the wheel",
		"Scarta %s di %s": "Discard the %s of %s",
		"Servito": "Stand pat",
		"Passa": "Check",
		"Punta %d": "Bet %d",
		"Vedi (%d)": "Call (%d)",
		"Lascia": "Fold",
		"La ruota dice %s: nel piatto %d fiches.": "The wheel says %s: %d chips in the pot.",
		"è servito": "stands pat",
		"cambia %d carte": "changes %d cards",
		"%s passa.": "%s checks.",
		"%s punta %d.": "%s bets %d.",
		"%s vede.": "%s calls.",
		"%s lascia.": "%s folds.",
		"gli altri hanno lasciato": "the others folded",
		"%s vince %d fiches (%s)": "%s wins %d chips (%s)",
		"Fine della partita.": "End of the game.",
		"Mano %d: %s gira la ruota.": "Hand %d: the wheel goes to %s.",
		"Mano": "Hand",
		"%d di %d": "%d of %d",
		"Mazziere": "Dealer",
		"Ruota della fortuna": "Wheel of fortune",
		"Piatto": "Pot",
		"Da cambiare": "To change",
		"Fiches": "Chips",
		"Cambia %d carta": "Change %d card",
		"Cambia %d carte": "Change %d cards",
		"%s è servito.": "%s stands pat.",
		"%s cambia %d carte.": "%s changes %d cards.",
	}
