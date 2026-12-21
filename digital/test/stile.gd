extends SceneTree
## M20.4: due personas allo stesso tavolo, per vedere che lo stile cambia il gioco.
##   godot --headless --path digital -s res://test/stile.gd -- --gioco <slug> [--partite N]
## Per ogni persona: scorta media (risorse + mano dopo le sue mosse), punti tolti agli altri, vittorie.
## I posti si scambiano a ogni partita. Ultima riga: STILE {json}; esce con 1 se lo stile non si vede.

const Partita = preload("res://nucleo/partita.gd")
const IA = preload("res://nucleo/ia.gd")
const PERSONAS := [
	{"slug": "aggressivo", "nome": "Aggressivo", "forza": 0.6, "casualita": 0.1, "rischio": 0.7, "orizzonte_turni": 2, "interazione": 0.95},
	{"slug": "accumulatore", "nome": "Accumulatore", "forza": 0.6, "casualita": 0.05, "rischio": 0.3, "orizzonte_turni": 3, "interazione": 0.2, "accumulo": 0.9},
]

func _init() -> void:
	var args := OS.get_cmdline_user_args()
	var gid := "gemmario"
	var n := 6
	for i in args.size():
		if args[i] == "--gioco" and i + 1 < args.size():
			gid = args[i + 1]
		elif args[i] == "--partite" and i + 1 < args.size():
			n = int(args[i + 1])
	var regole = load("res://giochi/%s/regole.gd" % gid).new()
	var dati := {}
	for p in PERSONAS:
		dati[p.slug] = {"scorta": 0.0, "mosse": 0, "colpi": 0.0, "vittorie": 0}
	for k in n:
		var seduti := [PERSONAS[k % 2], PERSONAS[(k + 1) % 2]]
		var p = Partita.new(regole, [{"nome": "A", "colore": "#888888"}, {"nome": "B", "colore": "#888888"}], 500 + k)
		var passi := 0
		while not p.finita() and passi < 600:
			var chi: int = p.di_turno()
			var prima: Array = regole.punteggi(p.stato)
			var m: Dictionary = IA.scegli(regole, p.stato, chi, "normale", p.rng, 120, seduti[chi])
			if m.is_empty() or not p.gioca(m, [], chi):
				break
			var dopo: Array = regole.punteggi(p.stato)
			var d: Dictionary = dati[seduti[chi].slug]
			d.mosse += 1
			d.scorta += IA.scorta(p.stato, chi)
			d.colpi += maxf(0.0, float(prima[1 - chi]) - float(dopo[1 - chi]))
			passi += 1
		if p.finita() and regole.vincitore(p.stato) >= 0:
			dati[seduti[regole.vincitore(p.stato)].slug].vittorie += 1
	for s in dati:
		dati[s].scorta = snappedf(dati[s].scorta / maxi(1, dati[s].mosse), 0.01)
	print("STILE " + JSON.stringify({"gioco": gid, "partite": n, "personas": dati}))
	quit(0 if dati.accumulatore.scorta != dati.aggressivo.scorta or dati.accumulatore.colpi != dati.aggressivo.colpi else 1)
