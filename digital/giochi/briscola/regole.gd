extends "res://nucleo/regole.gd"
## Briscola a 2 giocatori, mazzo napoletano da 40 carte. Gioco d'esempio della Digital version.

const SEMI := ["Coppe", "Denari", "Spade", "Bastoni"]
const VALORI := ["Asso", "2", "3", "4", "5", "6", "7", "Fante", "Cavallo", "Re"]
const PUNTI := {"Asso": 11, "3": 10, "Re": 4, "Cavallo": 3, "Fante": 2}
## Forza nella presa, dalla più forte: Asso, 3, Re, Cavallo, Fante, 7, 6, 5, 4, 2.
const FORZA := ["2", "4", "5", "6", "7", "Fante", "Cavallo", "Re", "3", "Asso"]

func info() -> Dictionary:
	return {"nome_en": "Briscola", "nome": "Briscola", "giocatori": {"min": 2, "max": 2},
		"descrizione_en": "The classic Italian card game with the Neapolitan deck: take the cards that are worth points and get past 60.", "descrizione": "Il classico gioco di carte italiano con il mazzo napoletano: prendi le carte che valgono e supera i 60 punti.",
		"regole_brevi_en": "Everyone has 3 cards. The face-up card under the deck sets the trump, the strongest suit.\nIn turn, each player plays one card: the highest trump takes the trick; with no trumps, the highest card of the suit led.\nThe winner of the trick draws first and leads the next one.\nValues: Ace 11, Three 10, King 4, Knight 3, Jack 2, all others 0. Out of 120 points, whoever gets more than 60 wins.", "regole_brevi": "Ognuno ha 3 carte. La carta scoperta sotto il mazzo decide la briscola, il seme più forte.\nA turno si gioca una carta: prende la briscola più alta; senza briscole, la più alta del seme giocato per primo.\nChi prende pesca per primo e gioca per primo la presa dopo.\nValori: Asso 11, Tre 10, Re 4, Cavallo 3, Fante 2, le altre 0. Su 120 punti vince chi ne fa più di 60."}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var mazzo := []
	for s in SEMI:
		for v in VALORI:
			mazzo.append({"seme": s, "valore": v})
	for i in range(mazzo.size() - 1, 0, -1):
		var j := rng.randi_range(0, i)
		var t = mazzo[i]
		mazzo[i] = mazzo[j]
		mazzo[j] = t
	var mani := [[], []]
	for k in 3:
		for g in 2:
			mani[g].append(mazzo.pop_back())
	var briscola: Dictionary = mazzo.pop_back()
	mazzo.push_front(briscola)   # la briscola scoperta è l'ultima carta del mazzo
	return {"giocatori": giocatori, "mazzo": mazzo, "briscola": briscola, "mani": mani, "in_tavola": [], "chi_ha_giocato": [],
		"prese": [[], []], "turno": 0, "apre": 0, "log": ["Briscola: %s di %s" % [briscola.valore, briscola.seme]]}

func mosse(stato: Dictionary, g: int) -> Array:
	if g != di_turno(stato) or finita(stato):
		return []
	var out := []
	var mano: Array = stato.mani[g]
	for i in mano.size():
		out.append({"tipo": "gioca", "zona": "mano", "indice": i, "testo": "Gioca %s di %s" % [mano[i].valore, mano[i].seme]})
	return out

func applica(stato: Dictionary, mossa: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(stato)
	stato.erase("evento")
	var carta: Dictionary = stato.mani[g].pop_at(int(mossa.indice))
	stato.in_tavola.append(carta)
	stato.chi_ha_giocato.append(g)
	scrivi(stato, "%s gioca %s di %s" % [stato.giocatori[g].nome, carta.valore, carta.seme])
	if stato.in_tavola.size() < 2:
		stato.turno = 1 - g
		return
	var vince := _vincitore_presa(stato)
	var punti := 0
	for c in stato.in_tavola:
		punti += int(PUNTI.get(c.valore, 0))
		stato.prese[vince].append(c)
	scrivi(stato, "%s prende (%d punti)" % [stato.giocatori[vince].nome, punti])
	# il tavolo mostra ancora per un momento le due carte della presa
	stato["evento"] = {"n": stato.log.size(), "testo": "%s prende %d punti" % [stato.giocatori[vince].nome, punti], "zona": "tavola", "carte": stato.in_tavola.duplicate(true), "verso": vince}
	stato.in_tavola = []
	stato.chi_ha_giocato = []
	# pesca: prima chi ha preso, poi l'altro (l'ultima carta del mazzo è la briscola scoperta)
	for chi in [vince, 1 - vince]:
		if not stato.mazzo.is_empty():
			stato.mani[chi].append(stato.mazzo.pop_back())
	stato.turno = vince
	stato.apre = vince

func _vincitore_presa(stato: Dictionary) -> int:
	var a: Dictionary = stato.in_tavola[0]
	var b: Dictionary = stato.in_tavola[1]
	var primo: int = stato.chi_ha_giocato[0]
	var seme_b: String = stato.briscola.seme
	var b_vince := false
	if b.seme == a.seme:
		b_vince = FORZA.find(b.valore) > FORZA.find(a.valore)
	elif b.seme == seme_b:
		b_vince = true
	return stato.chi_ha_giocato[1] if b_vince else primo

func finita(stato: Dictionary) -> bool:
	return stato.mazzo.is_empty() and stato.mani[0].is_empty() and stato.mani[1].is_empty() and stato.in_tavola.is_empty()

func punteggi(stato: Dictionary) -> Array:
	var out := []
	for g in 2:
		var p := 0
		for c in stato.prese[g]:
			p += int(PUNTI.get(c.valore, 0))
		out.append(p)
	return out

## Ognuno vede la propria mano; dell'avversario solo quante carte ha; del mazzo solo quante carte restano.
func vista(stato: Dictionary, g: int) -> Dictionary:
	var v := stato.duplicate(true)
	var altro := 1 - g
	var coperte := []
	for c in v.mani[altro]:
		coperte.append({"coperta": true})
	v.mani[altro] = coperte
	return v

## Per l'AI: le carte che g non vede (mano avversaria e mazzo, tranne la briscola scoperta) si rimescolano.
func determinizza(stato: Dictionary, g: int, rng: RandomNumberGenerator) -> Dictionary:
	var s := stato.duplicate(true)
	var altro := 1 - g
	var ignote: Array = s.mani[altro].duplicate()
	var n_mano: int = ignote.size()
	var resto: Array = s.mazzo.slice(1) if not s.mazzo.is_empty() else []
	ignote.append_array(resto)
	for i in range(ignote.size() - 1, 0, -1):
		var j := rng.randi_range(0, i)
		var t = ignote[i]
		ignote[i] = ignote[j]
		ignote[j] = t
	s.mani[altro] = ignote.slice(0, n_mano)
	if not s.mazzo.is_empty():
		s.mazzo = [s.mazzo[0]] + ignote.slice(n_mano)
	return s

func inglese() -> Dictionary:
	return {
		"Coppe": "Cups",
		"Denari": "Coins",
		"Spade": "Swords",
		"Bastoni": "Batons",
		"Asso": "Ace",
		"Fante": "Jack",
		"Cavallo": "Knight",
		"Re": "King",
		"Briscola": "Briscola",
		"Briscola: %s di %s": "Trump: %s of %s",
		"Gioca %s di %s": "Play the %s of %s",
		"%s gioca %s di %s": "%s plays the %s of %s",
		"%s prende (%d punti)": "%s takes the trick (%d points)",
		"%s prende %d punti": "%s takes %d points",
		"Mazzo": "Deck",
		"Prese": "Tricks",
		"Le tue prese": "Your tricks",
	}
