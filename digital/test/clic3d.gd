extends SceneTree
## Prova dei clic sul tavolo 3D: la mossa in due tempi di corsa-esagoni fatta cliccando sullo schermo 3D
## (il punto si proietta sul piano e torna alle coordinate del tavolo 2D).
##   godot --path digital -s res://test/clic3d.gd   (serve la finestra: il 3D non si disegna in --headless)

const Tavolo = preload("res://interfaccia/tavolo.gd")
const Tavolo3D = preload("res://interfaccia/tavolo3d.gd")
const Partita = preload("res://nucleo/partita.gd")

func _init() -> void:
	var regole = load("res://giochi/corsa-esagoni/regole.gd").new()
	var p = Partita.new(regole, [{"nome": "A"}, {"nome": "B"}], 1)
	var t = Tavolo.new()
	t.aspetto = JSON.parse_string(FileAccess.get_file_as_string("res://giochi/corsa-esagoni/aspetto.json"))
	var t3 = Tavolo3D.new(t)
	t3.size = Vector2(1280, 760)
	root.add_child(t3)
	t3.imposta(true)
	var scelta := []
	t.mossa_scelta.connect(func(m): scelta.append(m))
	t.aggiorna(regole.vista(p.stato, 0), p.mosse(0), 0, true)
	for i in 6:
		await process_frame
	assert(t.pezzi3d.size() > 0, "nessun pezzo in 3D")
	var da := _rect(t, {"zona": "tabellone", "x": -3, "y": 3})
	var a := _rect(t, {"zona": "tabellone", "x": -3, "y": 2})
	assert(da != Rect2() and a != Rect2(), "luoghi non disegnati")
	for q in [da.get_center(), a.get_center()]:
		var s: Vector2 = t3._cam.unproject_position(t3._su_piano(q))   # dove si vede sullo schermo 3D
		var back = t3._da_schermo(s)
		assert(back != null and (back as Vector2).distance_to(q) < 2.0, "proiezione sbagliata: %s → %s" % [q, back])
		for premuto in [true, false]:
			var e := InputEventMouseButton.new()
			e.button_index = MOUSE_BUTTON_LEFT
			e.pressed = premuto
			e.position = s
			t3._input_3d(e)
			await process_frame
	assert(scelta.size() == 1, "il clic sul tavolo 3D non sceglie la mossa")
	assert(p.gioca(scelta[0]), "la mossa scelta non è legale")
	print("CLIC 3D OK ", JSON.stringify(scelta[0]), " pezzi 3D: ", t.pezzi3d.size())
	quit(0)

func _rect(t, luogo: Dictionary) -> Rect2:
	for x in t._posti:
		if t._stesso(luogo, x.luogo):
			return x.rect
	return Rect2()
