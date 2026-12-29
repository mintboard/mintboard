extends SceneTree
## Gioca i giochi a dati su Godot e scrive ogni stato: parita.mjs li confronta con il motore web.
## godot --headless --path digital -s <questo file> -- <cartella dei giochi> <file da scrivere> <partite>
func _init() -> void:
	var a := OS.get_cmdline_user_args()
	var f := FileAccess.open(a[1], FileAccess.WRITE)
	for g in DirAccess.get_directories_at(a[0]):
		for seme in int(a[2]):
			var r = load(a[0].path_join(g).path_join("regole.gd")).new()
			var rng := RandomNumberGenerator.new()
			rng.seed = seme * 7919 + 1
			var gi: Dictionary = r.info().giocatori
			var n := int(gi.min) + seme % (int(gi.max) - int(gi.min) + 1)
			var s: Dictionary = r.setup(range(n).map(func(i): return {"nome": "G%d" % (i + 1)}), rng)
			var passi := []
			while not r.finita(s) and passi.size() < 3000:
				var m: Array = r.mosse(s, r.di_turno(s))
				var k := (((passi.size() + 1) * 2654435761 + seme * 97) >> 9) % m.size()
				if m[k].get("azione") == "blocca" and passi.size() % 2:   # i dadi si tengono e si liberano all'infinito: una volta su due si va avanti
					k = range(m.size()).filter(func(i): return m[i].azione != "blocca")[0] if m.any(func(x): return x.azione != "blocca") else k
				var prima := s.duplicate(true)
				prima.log = prima.log.slice(-2)   # il registro intero si confronta alla fine
				r.applica(s, m[k], rng)
				passi.append({"prima": prima, "mosse": m, "scelta": k})
			f.store_line(JSON.stringify({"gioco": g, "seme": seme * 7919 + 1, "n": n, "passi": passi, "fine": s, "punti": r.punteggi(s), "vince": r.vincitore(s)}))
	quit()
