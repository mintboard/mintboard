extends SceneTree
## M36.6: due AI con due strategie del gioco, per vedere che la strategia cambia il gioco.
##   godot --headless --path digital -s res://test/strategie.gd -- --gioco vendemmia --a vino --b mercante [--partite N]
## Per ogni strategia: la media, a fine partita, della misura di ciascuna delle due strategie (valuta_strategia) e le
## vittorie. I posti si scambiano a ogni partita. Ultima riga: STRATEGIE {json}; esce con 1 se non si vede differenza.

const Partita = preload("res://nucleo/partita.gd")
const IA = preload("res://nucleo/ia.gd")

func _init() -> void:
	var args := OS.get_cmdline_user_args()
	var gid := "vendemmia"
	var a := "vino"
	var b := "mercante"
	var n := 6
	for i in args.size():
		if i + 1 >= args.size():
			continue
		match args[i]:
			"--gioco": gid = args[i + 1]
			"--a": a = args[i + 1]
			"--b": b = args[i + 1]
			"--partite": n = int(args[i + 1])
	var regole = load("res://giochi/%s/regole.gd" % gid).new()
	var dati := {}
	for st in [a, b]:
		dati[st] = {a: 0.0, b: 0.0, "vittorie": 0}
	for k in n:
		var seduti := [a, b] if k % 2 == 0 else [b, a]
		var p = Partita.new(regole, [{"nome": "A", "colore": "#888888"}, {"nome": "B", "colore": "#888888"}], 900 + k)
		var passi := 0
		while not p.finita() and passi < 800:
			var chi: int = p.di_turno()
			var m: Dictionary = IA.scegli(regole, p.stato, chi, "normale", p.rng, 120, {}, seduti[chi])
			if m.is_empty() or not p.gioca(m, [], chi):
				break
			passi += 1
		for g in 2:
			for misura in [a, b]:
				dati[seduti[g]][misura] += float(regole.valuta_strategia(p.stato, g, misura)) / n
		if p.finita() and regole.vincitore(p.stato) >= 0:
			dati[seduti[regole.vincitore(p.stato)]].vittorie += 1
	print("STRATEGIE " + JSON.stringify({"gioco": gid, "partite": n, "strategie": dati}))
	# ognuna deve stare meglio dell'altra sulla propria misura
	quit(0 if dati[a][a] > dati[b][a] and dati[b][b] > dati[a][b] else 1)
