extends SceneTree
## M68.6: nel link per gli editori il gioco arriva come pacchetto in user://giochi/<slug>/ (principale._scarica_pacchetto)
## e regole.gd si carica da lì: ia.json accanto deve dare i pesi del Difficile, senza ia.json restano quelli di base.

const Ia = preload("res://nucleo/ia.gd")

func _init() -> void:
	var sorgente := FileAccess.get_file_as_string("res://giochi/briscola/regole.gd")
	assert(sorgente != "", "manca res://giochi/briscola/regole.gd")
	var con := _gioco("zz-ia-con", sorgente, {"pesi": {"politica": 7.5, "rischio": 0.1}})
	var senza := _gioco("zz-ia-senza", sorgente, null)
	var p: Dictionary = Ia.pesi(con)
	assert(is_equal_approx(float(p.politica), 7.5) and is_equal_approx(float(p.rischio), 0.1), "ia.json del pacchetto non letto: %s" % p)
	assert(is_equal_approx(float(p.potenziale), float(Ia.PESI.potenziale)), "un peso assente in ia.json deve restare quello di base")
	assert(Ia.pesi(senza) == Ia.PESI, "senza ia.json i pesi sono quelli di base")
	for g in ["zz-ia-con", "zz-ia-senza"]:
		for f in ["regole.gd", "ia.json"]:
			DirAccess.remove_absolute("user://giochi/%s/%s" % [g, f])
		DirAccess.remove_absolute("user://giochi/" + g)
	print("IA PACCHETTO OK")
	quit()

## Come fa il pacchetto: i file scritti in user://giochi/<g>/, poi regole.gd caricato da lì.
func _gioco(g: String, sorgente: String, ia) -> Object:
	var dir := "user://giochi/" + g
	DirAccess.make_dir_recursive_absolute(dir)
	FileAccess.open(dir + "/regole.gd", FileAccess.WRITE).store_string(sorgente)
	if ia != null:
		FileAccess.open(dir + "/ia.json", FileAccess.WRITE).store_string(JSON.stringify(ia))
	var s = load(dir + "/regole.gd")
	assert(s != null and s.can_instantiate(), "regole.gd del pacchetto non si carica")
	return s.new()
