extends SceneTree
## M66.4/M69: la taratura. I passi restano nei limiti, i pesi in ia.json accanto a regole.gd arrivano al difficile;
## M69: promozione solo da 55%, controlli finali (Normale: non regressione), lega, e uno sfidante peggiore non viene mai promosso.
##   godot --headless --path digital -s res://test/allena.gd

const IA = preload("res://nucleo/ia.gd")
const Allena = preload("res://strumenti/allena.gd")

func _init() -> void:
	assert(Allena._sposta("politica", 0.0, false) == 0.0 and Allena._sposta("orizzonte", 400.0, true) == 800.0, "passi")
	assert(Allena._sposta("orizzonte", 800.0, true) == 800.0 and Allena._sposta("rischio", 0.9, true) == 1.0, "limiti")
	# ia.json accanto a regole.gd (un gioco copiato in una cartella di prova)
	var dir := OS.get_user_data_dir().path_join("test-allena")
	DirAccess.make_dir_recursive_absolute(dir)
	var f := FileAccess.open(dir.path_join("regole.gd"), FileAccess.WRITE)
	f.store_string(FileAccess.get_file_as_string("res://giochi/sorte/regole.gd"))
	f.close()
	f = FileAccess.open(dir.path_join("ia.json"), FileAccess.WRITE)
	f.store_string(JSON.stringify({"pesi": {"politica": 3.0, "orizzonte": 120}}))
	f.close()
	var p: Dictionary = IA.pesi(load(dir.path_join("regole.gd")).new())
	assert(p.politica == 3.0 and p.orizzonte == 120.0 and p.rischio == IA.PESI.rischio, "pesi da ia.json: %s" % p)
	assert(IA.pesi(load("res://giochi/sorte/regole.gd").new()) == IA.PESI, "senza ia.json: i pesi di base")
	for x in ["regole.gd", "ia.json"]:
		DirAccess.remove_absolute(dir.path_join(x))
	DirAccess.remove_absolute(dir)
	# M69: le regole di promozione e i controlli finali
	assert(not Allena.promuovi(0.54) and Allena.promuovi(0.55), "promozione solo da 55%")
	assert(not Allena.decidi(0.5, 10, 5, []).tenuti, "non batte il campione iniziale: non si salva")
	assert(Allena.decidi(0.7, 3, 5, []).controllo == "normale", "contro il Normale regredisce (3 con il vecchio a 5): non si salva")
	assert(Allena.decidi(0.7, 4, 5, []).tenuti and Allena.decidi(0.7, 5, 5, []).tenuti, "contro il Normale il vecchio meno 1 basta (gioco di fortuna)")
	assert(not Allena.decidi(0.7, 9, 9, [0.8, 0.45]).tenuti, "perde contro un membro della lega: non si salva")
	assert(Allena.decidi(0.6, 8, 9, [0.5, 0.9]).tenuti, "tutti i controlli passati: si salva")
	# uno sfidante peggiore non viene mai promosso: su miccia il Facile contro il Difficile perde tutte le coppie
	var miccia = load("res://giochi/miccia/regole.gd")
	var q := Allena.sfida(miccia, {"livello": "facile"}, {"pesi": IA.PESI}, 2, 20, 500)
	assert(not Allena.promuovi(q), "sfidante peggiore promosso: %d%%" % roundi(q * 100))
	# la lega: i campioni passati da lega/ (gli ultimi LEGA_MAX) e gli archetipi del gioco
	var lega := OS.get_user_data_dir().path_join("test-lega")
	DirAccess.make_dir_recursive_absolute(lega)
	for v in [1, 2, 3, 4]:
		var lf := FileAccess.open(lega.path_join("v%d.json" % v), FileAccess.WRITE)
		lf.store_string(JSON.stringify({"versione": v, "pesi": IA.PESI}))
		lf.close()
	var passati: Array = Allena.leggi_lega(lega)
	assert(passati.size() == Allena.LEGA_MAX and passati[0].versione == 4, "lega: gli ultimi campioni, il più recente primo")
	for v in [1, 2, 3, 4]:
		DirAccess.remove_absolute(lega.path_join("v%d.json" % v))
	DirAccess.remove_absolute(lega)
	# un giro breve: ogni promosso ha almeno il 55%, e senza promossi restano i pesi di partenza
	var r: Dictionary = Allena.allena(miccia, 1, 1, 20, 9100)
	for s in r.storia:
		assert(not s.promosso or float(s.q) >= 0.55, "promosso sotto soglia: %s" % s)
	assert(r.pesi.has_all(IA.PESI.keys()) and (r.tenuti or r.pesi == r.partenza), "pesi completi; se non si salva restano quelli di partenza")
	assert(int(r.versione) == (2 if r.tenuti else 1), "la versione sale solo se si salva")
	print("ALLENA OK: sfidante peggiore %d%%, giro breve %s (%s)" % [roundi(q * 100), "salvato" if r.tenuti else "non salvato", r.motivo])
	quit()
