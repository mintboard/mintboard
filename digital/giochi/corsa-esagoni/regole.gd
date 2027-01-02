extends "res://nucleo/regole.gd"
## Corsa agli esagoni: gioco d'esempio per tabellone a esagoni, pedine e mosse in due clic (da → a).
## Due giocatori, 4 pedine ciascuno sui lati opposti di un tabellone esagonale di raggio 3.
## Al tuo turno sposti una pedina su un esagono vicino libero, o su una pedina avversaria vicina per catturarla.
## Vince chi porta una pedina sul lato di partenza dell'avversario o gli cattura tutte le pedine.
## Dopo 80 mosse vince chi ha più pedine (a parità, chi è più avanti).

const R := 3
const DIREZIONI := [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]]
const LIMITE := 80

func info() -> Dictionary:
	return {
		"nome_en": "Hex Race", "nome": "Corsa agli esagoni",
		"giocatori": {"min": 2, "max": 2},
		"descrizione_en": "Take one pawn to the other side of the board before your opponent.", "descrizione": "Porta una pedina dall'altra parte del tabellone prima del tuo avversario.",
		"regole_brevi_en": "Each player has 4 pawns on their own side of the board.\nOn your turn move one pawn to a neighbouring hex: first click the pawn, then where it goes.\nIf the neighbouring hex holds an opposing pawn, you capture it.\nYou win by reaching your opponent's starting side, or by capturing all their pawns.\nThe golden hex in the centre gives no advantage: it is just the crossroads.", "regole_brevi": "Ognuno ha 4 pedine sul proprio lato del tabellone.\nAl tuo turno sposti una pedina su un esagono vicino: prima clicchi la pedina, poi dove va.\nSe l'esagono vicino ha una pedina avversaria, la catturi.\nVince chi arriva sul lato di partenza dell'avversario, o chi cattura tutte le sue pedine.\nL'esagono d'oro al centro non dà vantaggi: è solo il crocevia.",
	}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var pezzi := {}
	for q in range(-R, 1):
		pezzi["%d,%d" % [q, R]] = {"giocatore": 0}
	for q in range(0, R + 1):
		pezzi["%d,%d" % [q, -R]] = {"giocatore": 1}
	return {
		"giocatori": giocatori, "turno": 0, "log": [], "mosse": 0, "vincitore": -2,
		"pezzi": pezzi,
		"terreni": {"0,0": "#E8C46A"},
		"avanzamento": [0, 0],
	}

static func _dentro(q: int, r: int) -> bool:
	return maxi(absi(q), maxi(absi(r), absi(q + r))) <= R

## Quanto è avanti una pedina del giocatore g sulla riga r (0 = casa, 6 = traguardo).
static func _passi(g: int, r: int) -> int:
	return R - r if g == 0 else r + R

func mosse(stato: Dictionary, g: int) -> Array:
	if g != di_turno(stato) or finita(stato):
		return []
	var out := []
	var pezzi: Dictionary = stato.pezzi
	for k in pezzi:
		if int(pezzi[k].giocatore) != g:
			continue
		var c := (k as String).split(",")
		var q := int(c[0])
		var r := int(c[1])
		for d in DIREZIONI:
			var nq: int = q + d[0]
			var nr: int = r + d[1]
			if not _dentro(nq, nr):
				continue
			var dove := "%d,%d" % [nq, nr]
			if pezzi.has(dove) and int(pezzi[dove].giocatore) == g:
				continue
			var cattura := pezzi.has(dove)
			out.append({
				"testo": ("Cattura in %s" if cattura else "Muovi in %s") % dove,
				"da": {"zona": "tabellone", "x": q, "y": r},
				"a": {"zona": "tabellone", "x": nq, "y": nr},
			})
	if out.is_empty():
		out.append({"testo": "Passa (nessuna pedina può muovere)", "passa": true})
	return out

func applica(stato: Dictionary, mossa: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(stato)
	var nome := str(stato.giocatori[g].nome)
	stato.mosse = int(stato.mosse) + 1
	if mossa.has("passa"):
		scrivi(stato, "%s passa." % nome)
	else:
		var da := "%d,%d" % [int(mossa.da.x), int(mossa.da.y)]
		var a := "%d,%d" % [int(mossa.a.x), int(mossa.a.y)]
		if stato.pezzi.has(a):
			scrivi(stato, "%s cattura una pedina in %s." % [nome, a])
		else:
			scrivi(stato, "%s muove da %s a %s." % [nome, da, a])
		stato.pezzi[a] = stato.pezzi[da]
		stato.pezzi.erase(da)
	_ricalcola(stato)
	var altro := 1 - g
	if int(stato.avanzamento[g]) >= 2 * R:
		stato.vincitore = g
		scrivi(stato, "%s arriva dall'altra parte e vince!" % nome)
	elif _conta(stato, altro) == 0:
		stato.vincitore = g
		scrivi(stato, "%s ha catturato tutte le pedine avversarie!" % nome)
	elif int(stato.mosse) >= LIMITE:
		var p := punteggi(stato)
		stato.vincitore = -1 if p[0] == p[1] else (0 if p[0] > p[1] else 1)
		scrivi(stato, "Limite di %d mosse raggiunto." % LIMITE)
	stato.turno = altro

func _ricalcola(stato: Dictionary) -> void:
	var av := [0, 0]
	for k in stato.pezzi:
		var g := int(stato.pezzi[k].giocatore)
		av[g] = maxi(av[g], _passi(g, int((k as String).split(",")[1])))
	stato.avanzamento = av

func _conta(stato: Dictionary, g: int) -> int:
	return stato.pezzi.values().filter(func(p): return int(p.giocatore) == g).size()

func finita(stato: Dictionary) -> bool:
	return int(stato.get("vincitore", -2)) != -2

## Pedine × 10 + avanzamento della pedina più avanti.
func punteggi(stato: Dictionary) -> Array:
	return [_conta(stato, 0) * 10 + int(stato.avanzamento[0]), _conta(stato, 1) * 10 + int(stato.avanzamento[1])]

func valuta(stato: Dictionary, g: int) -> float:
	if finita(stato):
		var w := int(stato.vincitore)
		return 0.0 if w < 0 else (100.0 if w == g else -100.0)
	var p := punteggi(stato)
	return float(p[g] - p[1 - g])

func vincitore(stato: Dictionary) -> int:
	return int(stato.get("vincitore", -1))

func tutorial() -> Array:
	return [
		{"testo": "Questo è il tabellone: 37 esagoni. Le tue pedine rosse partono dal lato in basso.", "zona": "tabellone"},
		{"testo": "Qui vedi quanto è avanti la pedina migliore di ciascuno: chi arriva a 6 vince.", "zona": "corsa"},
		{"testo": "Per muovere: clicca una tua pedina (si illumina), poi l'esagono vicino dove vuoi andare."},
		{"testo": "Se sull'esagono vicino c'è una pedina blu, la catturi. Attento: lei può fare lo stesso con te."},
		{"testo": "Prova adesso: muovi una pedina in avanti.", "zona": "tabellone", "attendi": "mossa"},
		{"testo": "Ottimo. Ora gioca contro l'AI: tasto destro annulla la selezione, Annulla torna indietro di una mossa."},
	]

func inglese() -> Dictionary:
	return {
		"Corsa agli esagoni": "Hex Race",
		"Cattura in %s": "Capture on %s",
		"Muovi in %s": "Move to %s",
		"Passa (nessuna pedina può muovere)": "Pass (no pawn can move)",
		"%s passa.": "%s passes.",
		"%s cattura una pedina in %s.": "%s captures a pawn on %s.",
		"%s muove da %s a %s.": "%s moves from %s to %s.",
		"%s arriva dall'altra parte e vince!": "%s reaches the other side: victory!",
		"%s ha catturato tutte le pedine avversarie!": "%s has captured all the opposing pawns!",
		"Limite di %d mosse raggiunto.": "Limit of %d moves reached.",
		"Questo è il tabellone: 37 esagoni. Le tue pedine rosse partono dal lato in basso.": "This is the board: 37 hexes. Your red pawns start from the bottom side.",
		"Qui vedi quanto è avanti la pedina migliore di ciascuno: chi arriva a 6 vince.": "Here you see how far each player's best pawn is: whoever reaches 6 wins.",
		"Per muovere: clicca una tua pedina (si illumina), poi l'esagono vicino dove vuoi andare.": "To move: click one of your pawns (it lights up), then the neighbouring hex where you want to go.",
		"Se sull'esagono vicino c'è una pedina blu, la catturi. Attento: lei può fare lo stesso con te.": "If there is a blue pawn on the neighbouring hex, you capture it. Careful: it can do the same to you.",
		"Prova adesso: muovi una pedina in avanti.": "Try now: move a pawn forward.",
		"Ottimo. Ora gioca contro l'AI: tasto destro annulla la selezione, Annulla torna indietro di una mossa.": "Great. Now play against the AI: right-click clears the selection, Undo goes back one move.",
		"Avanzamento (6 = vittoria)": "Progress (6 = victory)",
	}
