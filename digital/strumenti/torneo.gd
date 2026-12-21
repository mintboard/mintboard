extends SceneTree
## M66.3/M66.4: torneo headless tra due livelli dell'AI, a posti alternati (ognuno muove primo metà delle volte).
##   godot --headless --path digital -s res://strumenti/torneo.gd -- --gioco <slug> [--a difficile] [--b normale]
##        [--partite 10] [--tempo 150] [--seme 7000] [--ia res://nucleo/ia.gd]
## Una riga per partita, poi TORNEO {"a", "b", "vinte_a", "vinte_b", "pari", "partite", "secondi"}.

const Partita = preload("res://nucleo/partita.gd")
const MAX_MOSSE := 3000

func _init() -> void:
	var o := {"gioco": "", "a": "difficile", "b": "normale", "partite": "10", "tempo": "150", "seme": "7000", "ia": "res://nucleo/ia.gd"}
	var args := OS.get_cmdline_user_args()
	for i in args.size() - 1:
		if args[i].begins_with("--") and o.has(args[i].substr(2)):
			o[args[i].substr(2)] = args[i + 1]
	var script = load("res://giochi/%s/regole.gd" % o.gioco)
	if script == null:
		print("TORNEO ", JSON.stringify({"errore": "gioco non trovato"}))
		quit(1)
		return
	print("TORNEO ", JSON.stringify(gioca(script, o.a, o.b, int(o.partite), int(o.tempo), int(o.seme), load(o.ia))))
	quit()

## Il torneo: n partite a due, il livello a siede al posto k % 2. Pareggi e partite troppo lunghe non contano per nessuno.
## tarati: i pesi da provare per il livello a (M66.4); vuoto = quelli del gioco.
static func gioca(script, a: String, b: String, n: int, tempo: int, seme: int, ia = preload("res://nucleo/ia.gd"), tarati: Dictionary = {}, zitto := false) -> Dictionary:
	var inizio := Time.get_ticks_msec()
	var r := {"a": a, "b": b, "vinte_a": 0, "vinte_b": 0, "pari": 0, "partite": n}
	for k in n:
		var regole = script.new()
		var posto_a := k % 2
		var p = Partita.new(regole, [{"nome": "G1", "colore": "#888888"}, {"nome": "G2", "colore": "#888888"}], seme + k)
		var mosse := 0
		while not p.finita() and mosse < MAX_MOSSE:
			var g: int = p.di_turno()
			var m: Dictionary = ia.scegli(regole, p.stato, g, a if g == posto_a else b, p.rng, tempo, {}, "", tarati if g == posto_a else {})
			if m.is_empty() or not p.gioca(m):
				break
			mosse += 1
		var w: int = regole.vincitore(p.stato) if p.finita() else -1
		var pt: Array = regole.punteggi(p.stato)
		if w == posto_a:
			r.vinte_a += 1
		elif w >= 0:
			r.vinte_b += 1
		else:
			r.pari += 1
		if not zitto:
			print("partita %d: %s %s - %s %s%s" % [k + 1, a, str(pt[posto_a]), b, str(pt[1 - posto_a]), "" if p.finita() else " (interrotta)"])
	r["secondi"] = (Time.get_ticks_msec() - inizio) / 1000
	return r
