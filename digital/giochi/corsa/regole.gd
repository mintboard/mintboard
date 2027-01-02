extends "res://nucleo/regole.gd"
## Corsa delle bestie — modello ROLL & MOVE (il genere di Magical Athlete e del Monopoly), regole e nomi originali.
## A turno si tira il dado e si avanza sul percorso; alcune caselle spingono avanti, indietro o fanno ritirare.
## Ognuno ha due "scatti" da usare prima di tirare (+2 al risultato) e una "sosta" per non muoversi.
## Vince chi arriva per primo alla casella 30.

const ARRIVO := 30
const CASELLE := {"4": "+3", "9": "ritira", "13": "-4", "17": "+2", "21": "ritira", "24": "-5", "27": "+2"}

func info() -> Dictionary:
	return {
		"nome_en": "Beast Race", "nome": "Corsa delle bestie", "giocatori": {"min": 2, "max": 8},
		"descrizione_en": "Roll, move, dodge the traps: the first to reach space 30 wins.", "descrizione": "Tira, avanza, schiva le trappole: il primo che arriva alla 30 vince.",
		"regole_brevi_en": "On your turn roll the die and move that many steps.\nOn marked spaces: +N moves you further, -N sends you back, reroll lets you roll again.\nYou have two sprints: use one before rolling to add 2 to the result.\nThe first to reach space 30 wins.\nRight-click the die: change the result (to try out situations).", "regole_brevi": "Al tuo turno tira il dado e avanza di tanti passi.\nSulle caselle segnate: +N avanzi ancora, -N torni indietro, ritira tiri ancora.\nHai due scatti: usane uno prima di tirare per aggiungere 2 al risultato.\nChi arriva per primo alla casella 30 vince.\nTasto destro sul dado: cambia il risultato (per provare le situazioni).",
	}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "posizioni": [], "plance": [], "dadi": [{"facce": 6, "valore": 1, "colore": "#F4EFE6"}],
		"segni": CASELLE.duplicate(), "vincitore": -2, "mosse": 0}
	for g in giocatori.size():
		s.posizioni.append(0)
		s.plance.append({"risorse": {"scatti": 2}})
	return s

func mosse(s: Dictionary, g: int) -> Array:
	if g != di_turno(s) or finita(s):
		return []
	var out := [{"testo": "Tira il dado", "zona": "dadi", "indice": 0}]
	if int(s.plance[g].risorse.scatti) > 0:
		out.append({"testo": "Scatto e tira (+2)", "scatto": true})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var nome := str(s.giocatori[g].nome)
	s.mosse = int(s.mosse) + 1
	lancia(s.dadi, rng)
	var passi := int(s.dadi[0].valore)
	if m.has("scatto"):
		s.plance[g].risorse.scatti = int(s.plance[g].risorse.scatti) - 1
		passi += 2
	var pos: int = mini(ARRIVO, int(s.posizioni[g]) + passi)
	scrivi(s, "%s tira %d e va alla %d." % [nome, passi, pos])
	var ancora := false
	var effetto := str(CASELLE.get(str(pos), ""))
	if effetto == "ritira":
		ancora = true
		scrivi(s, "Casella %d: %s tira ancora." % [pos, nome])
	elif effetto != "":
		pos = clampi(pos + int(effetto), 0, ARRIVO)
		scrivi(s, "Casella segnata %s: %s finisce alla %d." % [effetto, nome, pos])
	s.posizioni[g] = pos
	if pos >= ARRIVO:
		s.vincitore = g
		scrivi(s, "%s arriva al traguardo!" % nome)
	elif int(s.mosse) >= 400:
		s.vincitore = -1
	elif not ancora:
		s.turno = (g + 1) % s.giocatori.size()

func finita(s: Dictionary) -> bool:
	return int(s.get("vincitore", -2)) != -2

func vincitore(s: Dictionary) -> int:
	return int(s.vincitore)

func punteggi(s: Dictionary) -> Array:
	return s.posizioni.duplicate()

func valuta(s: Dictionary, g: int) -> float:
	var meglio := 0
	for i in s.posizioni.size():
		if i != g:
			meglio = maxi(meglio, int(s.posizioni[i]))
	return float(int(s.posizioni[g]) - meglio) + 0.8 * float(s.plance[g].risorse.scatti)

func inglese() -> Dictionary:
	return {
		"Corsa delle bestie": "Beast Race",
		"Tira il dado": "Roll the die",
		"Scatto e tira (+2)": "Sprint and roll (+2)",
		"%s tira %d e va alla %d.": "%s rolls %d: to space %d.",
		"Casella %d: %s tira ancora.": "Space %d: another roll for %s.",
		"Casella segnata %s: %s finisce alla %d.": "Marked space %s: %s to space %d.",
		"%s arriva al traguardo!": "%s reaches the finish!",
		"Clicca il dado per tirare": "Click the die to roll",
		"Scatti": "Sprints",
		"ritira": "reroll",
	}
