extends "res://nucleo/regole.gd"
## Domino: modello per i giochi con le tessere del domino (doppio-sei, 28 tessere {"domino": [a, b]}).
## Domino a pescare, 2-4 giocatori: si attacca una tessera a un estremo della fila con lo stesso numero;
## chi non può pesca dal mucchio, e se il mucchio è finito passa. Vince chi resta senza tessere (o, a gioco
## bloccato, chi ha meno puntini) e segna i puntini rimasti agli altri.
## Da trasformare: le tessere (fino al doppio-nove, tessere con simboli), come si attaccano, il punteggio.

func info() -> Dictionary:
	return {"nome_en": "Dominoes", "nome": "Domino", "giocatori": {"min": 2, "max": 4},
		"descrizione_en": "Attach tiles to the line with the same number and be the first to run out.", "descrizione": "Attacca le tessere alla fila con lo stesso numero e resta senza tessere per primo.",
		"regole_brevi_en": "Each player draws 7 tiles (5 with 3 or 4 players). Whoever has the highest double starts.\nOn your turn attach a tile to one end of the line: the number that touches must be the same. Click the tile, then the tile at the end of the line where you want to attach it (the first or the last).\nIf you cannot, you draw from the boneyard; if the boneyard is empty, you pass.\nWhoever runs out of tiles wins. If nobody can play any more, the player with the fewest pips in hand wins.\nThe winner scores all the pips left in the other hands.\nIn the line, the top half of each tile is the one facing left.", "regole_brevi": "Ognuno pesca 7 tessere (5 in 3 o 4 giocatori). Comincia chi ha il doppio più alto.\nAl tuo turno attacchi una tessera a un estremo della fila: il numero che tocca deve essere uguale. Clicchi la tessera, poi la tessera in fondo alla fila dove la vuoi attaccare (la prima o l'ultima).\nSe non puoi, peschi dal mucchio; se il mucchio è finito, passi.\nVince chi finisce le tessere. Se nessuno può più giocare, vince chi ha meno puntini in mano.\nIl vincitore segna tutti i puntini rimasti in mano agli altri.\nNella fila la metà in alto di ogni tessera è quella rivolta a sinistra."}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var mucchio := []
	for a in 7:
		for b in range(a, 7):
			mucchio.append({"domino": [a, b]})
	mescola(mucchio, rng)
	var n := 7 if giocatori.size() == 2 else 5
	var mani := []
	for g in giocatori.size():
		mani.append(pesca(mucchio, n))
	# comincia chi ha il doppio più alto (se nessuno ne ha, il primo)
	var primo := 0
	var meglio := -1
	for g in mani.size():
		for t in mani[g]:
			if t.domino[0] == t.domino[1] and int(t.domino[0]) > meglio:
				meglio = int(t.domino[0])
				primo = g
	return {"giocatori": giocatori, "turno": primo, "log": ["Comincia %s." % giocatori[primo].nome], "mani": mani,
		"mucchio": mucchio, "linea": [], "passi": 0, "vincitore": -2, "punti": [0, 0, 0, 0].slice(0, giocatori.size()), "estremi": ""}

static func _somma(mano: Array) -> int:
	var s := 0
	for t in mano:
		s += int(t.domino[0]) + int(t.domino[1])
	return s

func mosse(stato: Dictionary, g: int) -> Array:
	if g != di_turno(stato) or finita(stato):
		return []
	var out := []
	var mano: Array = stato.mani[g]
	var linea: Array = stato.linea
	for i in mano.size():
		var t: Array = mano[i].domino
		var testo := "%d|%d" % [t[0], t[1]]
		if linea.is_empty():
			out.append({"testo": "Gioca %s" % testo, "zona": "mano", "indice": i})
			continue
		var sx := int(linea[0].domino[0])
		var dx := int(linea[-1].domino[1])
		var a_destra := int(t[0]) == dx or int(t[1]) == dx
		var a_sinistra := int(t[0]) == sx or int(t[1]) == sx
		if a_destra:
			out.append({"testo": "%s a destra" % testo, "lato": "destra", "da": {"zona": "mano", "indice": i}, "a": {"zona": "linea", "indice": linea.size() - 1}})
		# shortcut: con una sola tessera in fila i due estremi sono lo stesso posto da cliccare: si offre solo la destra
		# se la tessera entra da tutte e due le parti; per scegliere il lato servirebbero due posti separati
		if a_sinistra and not (a_destra and linea.size() == 1):
			out.append({"testo": "%s a sinistra" % testo, "lato": "sinistra", "da": {"zona": "mano", "indice": i}, "a": {"zona": "linea", "indice": 0}})
	if out.is_empty():
		if not stato.mucchio.is_empty():
			out.append({"testo": "Pesca dal mucchio", "zona": "mucchio", "indice": 0})
		else:
			out.append({"testo": "Passa", "passa": true})
	return out

func applica(stato: Dictionary, mossa: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(stato)
	var n: int = stato.giocatori.size()
	var nome := str(stato.giocatori[g].nome)
	if mossa.has("passa"):
		stato.passi = int(stato.passi) + 1
		scrivi(stato, "%s passa." % nome)
		if int(stato.passi) >= n:
			_fine(stato, true)
		stato.turno = (g + 1) % n
		return
	if mossa.get("zona", "") == "mucchio":
		stato.mani[g].append(stato.mucchio.pop_back())
		scrivi(stato, "%s pesca." % nome)
		return   # pesca e riprova: il turno resta suo
	stato.passi = 0
	var i := int(mossa.da.indice) if mossa.has("da") else int(mossa.indice)
	var t: Array = stato.mani[g].pop_at(i).domino.duplicate()
	if stato.linea.is_empty():
		stato.linea.append({"domino": t})
	elif mossa.lato == "destra":
		var dx := int(stato.linea[-1].domino[1])
		stato.linea.append({"domino": t if int(t[0]) == dx else [t[1], t[0]]})
	else:
		var sx := int(stato.linea[0].domino[0])
		stato.linea.push_front({"domino": t if int(t[1]) == sx else [t[1], t[0]]})
	stato.estremi = "Estremi: %d … %d" % [int(stato.linea[0].domino[0]), int(stato.linea[-1].domino[1])]
	scrivi(stato, "%s gioca %d|%d." % [nome, t[0], t[1]])
	if stato.mani[g].is_empty():
		_fine(stato, false)
	stato.turno = (g + 1) % n

## Fine della mano: vince chi ha finito le tessere (o, se bloccati, chi ha meno puntini) e segna i puntini degli altri.
func _fine(stato: Dictionary, bloccato: bool) -> void:
	var somme := []
	for m in stato.mani:
		somme.append(_somma(m))
	var w := somme.find(somme.min())
	if bloccato and somme.count(somme.min()) > 1:
		stato.vincitore = -1
		scrivi(stato, "Gioco bloccato e pari: nessuno vince.")
		return
	var tot := 0
	for k in somme.size():
		if k != w:
			tot += int(somme[k])
	stato.punti[w] = tot
	stato.vincitore = w
	scrivi(stato, "%s %s e segna %d punti." % [stato.giocatori[w].nome, "ha meno puntini" if bloccato else "finisce le tessere", tot])

func finita(stato: Dictionary) -> bool:
	return int(stato.get("vincitore", -2)) != -2

func punteggi(stato: Dictionary) -> Array:
	return stato.punti

func valuta(stato: Dictionary, g: int) -> float:
	if finita(stato):
		return 100.0 if int(stato.vincitore) == g else -100.0
	# meno tessere e meno puntini in mano è meglio
	var mio := float(stato.mani[g].size() * 10 + _somma(stato.mani[g]))
	var altri := INF
	for k in stato.mani.size():
		if k != g:
			altri = minf(altri, float(stato.mani[k].size() * 10 + _somma(stato.mani[k])))
	return altri - mio

func vincitore(stato: Dictionary) -> int:
	return int(stato.get("vincitore", -1))

## Ognuno vede le sue tessere; degli altri solo quante sono; del mucchio quante restano.
func vista(stato: Dictionary, g: int) -> Dictionary:
	var v := stato.duplicate(true)
	for k in v.mani.size():
		if k != g:
			v.mani[k] = v.mani[k].map(func(_t): return {"coperta": true})
	v.mucchio = v.mucchio.map(func(_t): return {"coperta": true})
	return v

func determinizza(stato: Dictionary, g: int, rng: RandomNumberGenerator) -> Dictionary:
	var s := stato.duplicate(true)
	var ignote: Array = s.mucchio.duplicate()
	for k in s.mani.size():
		if k != g:
			ignote.append_array(s.mani[k])
	mescola(ignote, rng)
	for k in s.mani.size():
		if k != g:
			s.mani[k] = pesca(ignote, s.mani[k].size())
	s.mucchio = ignote
	return s

func riepilogo(stato: Dictionary, g: int) -> Array:
	return [{"testo": "Mucchio", "valore": str(stato.mucchio.size())}]

func inglese() -> Dictionary:
	return {
		"Domino": "Dominoes",
		"Comincia %s.": "First to play: %s.",
		"Gioca %s": "Play %s",
		"%s a destra": "%s on the right",
		"%s a sinistra": "%s on the left",
		"Pesca dal mucchio": "Draw from the boneyard",
		"Passa": "Pass",
		"%s passa.": "%s passes.",
		"%s pesca.": "%s draws.",
		"Estremi: %d … %d": "Ends: %d … %d",
		"%s gioca %d|%d.": "%s plays %d|%d.",
		"Gioco bloccato e pari: nessuno vince.": "Blocked game and a tie: nobody wins.",
		"%s %s e segna %d punti.": "%s %s: %d points.",
		"ha meno puntini": "has fewer pips",
		"finisce le tessere": "runs out of tiles",
		"Mucchio": "Boneyard",
		"%s ha meno puntini e segna %d punti.": "%s has fewer pips: %d points.",
		"%s finisce le tessere e segna %d punti.": "%s runs out of tiles: %d points.",
	}
