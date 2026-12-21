extends SceneTree
## M66.1: una partita AI contro AI finita va in archivio e, rigiocata dal file, dà gli stessi punti.
##   godot --headless --path digital -s res://test/archivio.gd -- [--gioco <slug>]
const Partita = preload("res://nucleo/partita.gd")
const IA = preload("res://nucleo/ia.gd")
const Archivio = preload("res://nucleo/archivio.gd")

func _init() -> void:
	var args := OS.get_cmdline_user_args()
	var gid := args[args.find("--gioco") + 1] if "--gioco" in args else "briscola"
	var regole = load("res://giochi/%s/regole.gd" % gid).new()
	var gioc := [{"nome": "A", "colore": "#888888"}, {"nome": "B", "colore": "#888888"}]
	var p = Partita.new(regole, gioc, 4242)
	var n := 0
	while not p.finita() and n < 3000:
		p.gioca(IA.scegli(regole, p.stato, p.di_turno(), "facile", p.rng, 50))
		n += 1
	var dir := OS.get_user_data_dir().path_join("test-archivio")
	var nome := Archivio.salva(dir, {"posti": [{"tipo": "ai", "nome": "A", "livello": "facile"}, {"tipo": "ai", "nome": "B", "livello": "facile"}]}, p, regole.punteggi(p.stato))
	assert(nome.ends_with("-4242-%d.json" % n), nome)
	var d = JSON.parse_string(FileAccess.get_file_as_string(dir.path_join(nome)))
	var q = Partita.new(load("res://giochi/%s/regole.gd" % gid).new(), gioc, int(d.seme))
	assert(Archivio.rigioca(q, d) == n, "mossa rifiutata")
	var pq: Array = q.regole.punteggi(q.stato).map(func(x): return float(x))
	var pd: Array = d.punti.map(func(x): return float(x))
	assert(q.finita() and pq == pd, "punti diversi %s %s" % [pq, pd])
	assert(Archivio.salva("", {}, p, []) == "")   # senza cartella (web) non salva
	if not "--tieni" in args:
		DirAccess.remove_absolute(dir.path_join(nome))
	print("ARCHIVIO OK %s: %d mosse, punti %s, file %s" % [gid, n, str(d.punti), nome])
	quit()
