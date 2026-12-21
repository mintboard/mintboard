extends SceneTree
## M66.1: rigioca una partita archiviata (nucleo/archivio.gd) e stampa la cronaca, con lo stato a ogni round.
##   godot --headless --path digital -s res://strumenti/rigioca.gd -- --gioco <slug> --file <partita.json>
## Ultima riga: RIGIOCATA {"ok", "mosse", "punti", "vince"}; ok false se una mossa non è più legale (regole cambiate).

const Partita = preload("res://nucleo/partita.gd")
const Archivio = preload("res://nucleo/archivio.gd")

var _scritte := 0
var _round := ""

func _init() -> void:
	var args := OS.get_cmdline_user_args()
	var gid := ""
	var file := ""
	for i in args.size() - 1:
		if args[i] == "--gioco":
			gid = args[i + 1]
		elif args[i] == "--file":
			file = args[i + 1]
	var d = JSON.parse_string(FileAccess.get_file_as_string(file))
	var script = load("res://giochi/%s/regole.gd" % gid)
	if not (d is Dictionary) or script == null:
		print("RIGIOCATA ", JSON.stringify({"ok": false, "errore": "partita o regole non trovate"}))
		quit(1)
		return
	var regole = script.new()
	var posti: Array = d.get("cfg", {}).get("posti", [])
	var giocatori := []
	for i in posti.size():
		var p: Dictionary = posti[i]
		var chi := str(p.get("nome", "Giocatore %d" % (i + 1)))
		if p.get("tipo", "") == "ai":
			chi += " (AI %s)" % str(p.get("livello", ""))
		giocatori.append({"nome": chi, "colore": "#888888"})
	var partita = Partita.new(regole, giocatori, int(d.seme))
	_round = str(partita.stato.get("round", ""))
	var n := Archivio.rigioca(partita, d, _dopo.bind(partita))
	var ok: bool = n == d.mosse.size()
	if not ok:
		print("MOSSA NON PIÙ LEGALE: ", str(d.mosse[n].get("testo", d.mosse[n])))
	var punti: Array = regole.punteggi(partita.stato)
	_stato(partita, "FINE")
	for g in punti.size():
		print("  %s: %s punti" % [giocatori[g].nome, str(punti[g])])
	print("RIGIOCATA ", JSON.stringify({"ok": ok, "mosse": n, "punti": punti, "vince": regole.vincitore(partita.stato)}))
	quit()

## Dopo ogni mossa: le righe nuove della cronaca e, a ogni round nuovo, lo stato di tutti.
func _dopo(partita) -> void:
	var log: Array = partita.stato.get("log", [])
	while _scritte < log.size():
		print("  ", str(log[_scritte]))
		_scritte += 1
	var r := str(partita.stato.get("round", ""))
	if r != _round:
		_round = r
		_stato(partita, "ROUND " + r)

func _stato(partita, titolo: String) -> void:
	print("\n== %s ==" % titolo)
	for g in partita.stato.giocatori.size():
		var righe: Array = partita.regole.riepilogo(partita.stato, g).map(func(x): return "%s %s" % [x.testo, x.valore])
		print("  %s: %s punti · %s" % [partita.stato.giocatori[g].nome, str(partita.regole.punteggi(partita.stato)[g]), " · ".join(righe)])
