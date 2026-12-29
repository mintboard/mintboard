extends SceneTree
## Aste a dati sui giochi di prova di motore-web/prove/giochi-web: l'avversario artificiale finisce la partita e, con le
## buste chiuse, la vista non dice mai quanto hanno offerto gli altri. La parità col browser la fa motore-web/prove/parita.mjs.
##   godot --headless --path digital -s res://test/aste.gd

const Partita = preload("res://nucleo/partita.gd")
const IA = preload("res://nucleo/ia.gd")

func _init() -> void:
	var da := ProjectSettings.globalize_path("res://").path_join("../motore-web/prove/giochi-web")
	for g in DirAccess.get_directories_at(da):
		var dir := "user://prova-aste/" + g
		DirAccess.make_dir_recursive_absolute(dir)
		_scrivi(dir + "/aspetto.json", FileAccess.get_file_as_string(da.path_join(g).path_join("aspetto.json")))
		_scrivi(dir + "/regole.gd", "extends \"res://nucleo/carte_dati.gd\"\n")
		var r = load(dir + "/regole.gd").new()
		var n := int(r.info().giocatori.min)
		var p = Partita.new(r, range(n).map(func(i): return {"nome": "G%d" % (i + 1)}), 7)
		var passi := 0
		while not r.finita(p.stato) and passi < 1000:
			var t: int = p.di_turno()
			if r._p().asta.tipo == "segreta":
				var v: Dictionary = r.vista(p.stato, (t + 1) % n)
				for h in n:
					assert(h == (t + 1) % n or v.offerte[h] == null or int(v.offerte[h]) == -1, "%s: offerta segreta in vista %s" % [g, v.offerte])
			var m: Dictionary = IA.scegli(r, p.stato, t, "normale", p.rng, 30)
			assert(p.gioca(m), "%s: mossa dell'avversario non legale %s" % [g, m])
			passi += 1
		assert(r.finita(p.stato), "%s: la partita non finisce" % g)
		print("ok %s: %d mosse, punti %s" % [g, passi, r.punteggi(p.stato)])
	print("ASTE OK")
	quit(0)

func _scrivi(dove: String, testo: String) -> void:
	var f := FileAccess.open(dove, FileAccess.WRITE)
	f.store_string(testo)
	f.close()
