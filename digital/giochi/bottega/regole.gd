extends "res://nucleo/regole.gd"
## Bottega — modello DECK BUILDING (il genere di Dominion), regole e nomi originali.
## Ognuno parte con un mazzetto di 10 carte deboli; ogni turno pesca 5 carte, gioca le azioni, usa le monete per
## comprare carte migliori dal mercato, che finiscono negli scarti e poi nel mazzo. Le carte Terra danno punti
## ma intasano il mazzo. Fine: quando finiscono le Tenute o tre pile del mercato, o dopo 20 turni a testa.

const CARTE := {
	"Rame": {"costo": 0, "monete": 1, "colore": "#B87333", "testo": "+1 moneta", "n": 40},
	"Argento": {"costo": 3, "monete": 2, "colore": "#8E9AA6", "testo": "+2 monete", "n": 30},
	"Oro": {"costo": 6, "monete": 3, "colore": "#C9A227", "testo": "+3 monete", "n": 20},
	"Podere": {"costo": 2, "punti": 1, "colore": "#5E8A3A", "testo": "1 punto", "n": 12},
	"Villa": {"costo": 5, "punti": 3, "colore": "#3F7A2A", "testo": "3 punti", "n": 10},
	"Tenuta": {"costo": 8, "punti": 6, "colore": "#2A5A1E", "testo": "6 punti", "n": 8},
	"Carretto": {"costo": 2, "azione": {"monete": 1, "carte": 1, "azioni": 1}, "colore": "#8A5A2B", "testo": "+1 carta +1 azione +1 moneta", "n": 10},
	"Mercante": {"costo": 4, "azione": {"monete": 2}, "colore": "#A0452E", "testo": "+2 monete", "n": 10},
	"Biblioteca": {"costo": 5, "azione": {"carte": 3}, "colore": "#3E6FA0", "testo": "+3 carte", "n": 10},
	"Fiera": {"costo": 5, "azione": {"monete": 2, "acquisti": 1, "azioni": 1}, "colore": "#8E3B5E", "testo": "+1 azione +1 acquisto +2 monete", "n": 10},
}
const MERCATO := ["Rame", "Argento", "Oro", "Podere", "Villa", "Tenuta", "Carretto", "Mercante", "Biblioteca", "Fiera"]
const TURNI := 20

func info() -> Dictionary:
	return {
		"nome": "Bottega", "giocatori": {"min": 2, "max": 4},
		"descrizione": "Costruisci il tuo mazzo mentre giochi: compra carte migliori, poi trasforma le monete in terre.",
		"regole_brevi": "Ogni turno hai 5 carte in mano. Puoi giocare un'azione (le carte colorate con un effetto), poi le tue monete (contano da sole) comprano una carta dal mercato.\nLe carte comprate vanno negli scarti: quando il mazzo finisce, gli scarti si mescolano e diventano il nuovo mazzo.\nPodere, Villa e Tenuta valgono punti ma in mano non fanno niente.\nLa partita finisce quando finiscono le Tenute o tre pile del mercato, o dopo 20 turni a testa: vince chi ha più punti.",
	}

static func carta(nome: String) -> Dictionary:
	var c: Dictionary = CARTE[nome].duplicate(true)
	c.erase("n")
	c["titolo"] = nome
	return c

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "mazzi": [], "mani": [], "scarti": [], "giocate": [],
		"turni": 0, "monete": 0, "azioni": 1, "acquisti": 1, "mercato": [], "finita": false}
	for nome in MERCATO:
		s.mercato.append({"nome": nome, "n": int(CARTE[nome].n)})
	for g in giocatori.size():
		var m := []
		for i in 7:
			m.append(carta("Rame"))
		for i in 3:
			m.append(carta("Podere"))
		mescola(m, rng)
		s.mazzi.append(m)
		s.mani.append([])
		s.scarti.append([])
		s.giocate.append([])
		_pesca(s, g, 5, rng)
	_conta_monete(s)
	return s

func _pesca(s: Dictionary, g: int, n: int, rng: RandomNumberGenerator) -> void:
	for i in n:
		if s.mazzi[g].is_empty():
			if s.scarti[g].is_empty():
				return
			s.mazzi[g] = s.scarti[g]
			s.scarti[g] = []
			mescola(s.mazzi[g], rng)
		s.mani[g].append(s.mazzi[g].pop_back())

## Le monete del turno: tesori in mano + bonus delle azioni giocate, meno quanto già speso.
func _conta_monete(s: Dictionary) -> void:
	var g := di_turno(s)
	var m := int(s.get("bonus", 0)) - int(s.get("spese", 0))
	for c in s.mani[g]:
		m += int(c.get("monete", 0))
	s.monete = m

func mosse(s: Dictionary, g: int) -> Array:
	if g != di_turno(s) or finita(s):
		return []
	var out := []
	if int(s.azioni) > 0:
		for i in s.mani[g].size():
			var c: Dictionary = s.mani[g][i]
			if c.has("azione"):
				out.append({"testo": "Gioca %s" % c.titolo, "zona": "mano", "indice": i})
	if int(s.acquisti) > 0:
		for i in s.mercato.size():
			var p: Dictionary = s.mercato[i]
			if int(p.n) > 0 and int(CARTE[p.nome].costo) <= int(s.monete):
				out.append({"testo": "Compra %s (%d)" % [p.nome, int(CARTE[p.nome].costo)], "zona": "mercato", "indice": i})
	out.append({"testo": "Fine turno", "fine": true})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var nome := str(s.giocatori[g].nome)
	if m.has("fine"):
		s.scarti[g].append_array(s.mani[g])
		s.scarti[g].append_array(s.giocate[g])
		s.mani[g] = []
		s.giocate[g] = []
		_pesca(s, g, 5, rng)
		s.turni = int(s.turni) + 1
		var vuote: int = s.mercato.filter(func(p): return int(p.n) == 0).size()
		var tenute: int = s.mercato.filter(func(p): return p.nome == "Tenuta")[0].n
		if tenute == 0 or vuote >= 3 or int(s.turni) >= TURNI * s.giocatori.size():
			s.finita = true
			scrivi(s, "La partita finisce.")
			return
		s.turno = (g + 1) % s.giocatori.size()
		s.azioni = 1
		s.acquisti = 1
		s.bonus = 0
		s.spese = 0
	elif str(m.get("zona", "")) == "mano":
		var c: Dictionary = s.mani[g][int(m.indice)]
		s.mani[g].remove_at(int(m.indice))
		s.giocate[g].append(c)
		var a: Dictionary = c.azione
		s.azioni = int(s.azioni) - 1 + int(a.get("azioni", 0))
		s.acquisti = int(s.acquisti) + int(a.get("acquisti", 0))
		s.bonus = int(s.get("bonus", 0)) + int(a.get("monete", 0))
		_pesca(s, g, int(a.get("carte", 0)), rng)
		scrivi(s, "%s gioca %s." % [nome, c.titolo])
	else:
		var p: Dictionary = s.mercato[int(m.indice)]
		p.n = int(p.n) - 1
		s.scarti[g].append(carta(p.nome))
		s.spese = int(s.get("spese", 0)) + int(CARTE[p.nome].costo)
		s.acquisti = int(s.acquisti) - 1
		scrivi(s, "%s compra %s." % [nome, p.nome])
	_conta_monete(s)

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

func punteggi(s: Dictionary) -> Array:
	var out := []
	for g in s.giocatori.size():
		var p := 0
		for pila in [s.mazzi[g], s.mani[g], s.scarti[g], s.giocate[g]]:
			for c in pila:
				p += int(c.get("punti", 0))
		out.append(p)
	return out

## Ognuno vede la sua mano; il mercato si mostra come carte con il numero rimasto.
func vista(s: Dictionary, g: int) -> Dictionary:
	var v := copri(s, g, "mani")
	v["mercato_carte"] = s.mercato.map(func(p):
		var c := carta(p.nome)
		c["testo"] = "%s\nne restano %d" % [c.testo, int(p.n)]
		return c)
	v["mio_mazzo"] = s.mazzi[g].size()
	v["in_gioco"] = s.giocate[di_turno(s)]
	return v

func determinizza(s: Dictionary, g: int, rng: RandomNumberGenerator) -> Dictionary:
	var c := s.duplicate(true)
	for i in c.mazzi.size():
		mescola(c.mazzi[i], rng)
	return c

## Per l'AI: punti più la "forza" del mazzo (monete medie per carta), così compra bene anche all'inizio.
func valuta(s: Dictionary, g: int) -> float:
	var p := punteggi(s)
	var monete := 0.0
	var n := 0
	for pila in [s.mazzi[g], s.mani[g], s.scarti[g], s.giocate[g]]:
		for c in pila:
			monete += float(c.get("monete", 0)) + float(c.get("azione", {}).get("monete", 0))
			n += 1
	var meglio_altri := -INF
	for i in p.size():
		if i != g:
			meglio_altri = maxf(meglio_altri, float(p[i]))
	return float(p[g]) - meglio_altri + 3.0 * monete / maxf(1, n)
