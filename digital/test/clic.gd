extends SceneTree
## Prova dei clic sul tavolo: una mossa in due tempi (pedina, poi esagono) su corsa-esagoni.
##   godot --headless --path digital -s res://test/clic.gd

const Tavolo = preload("res://interfaccia/tavolo.gd")
const Partita = preload("res://nucleo/partita.gd")

func _init() -> void:
	var regole = load("res://giochi/corsa-esagoni/regole.gd").new()
	var p = Partita.new(regole, [{"nome": "A"}, {"nome": "B"}], 1)
	var t = Tavolo.new()
	t.aspetto = JSON.parse_string(FileAccess.get_file_as_string("res://giochi/corsa-esagoni/aspetto.json"))
	t.size = Vector2(1280, 760)
	root.add_child(t)
	var scelta := []
	t.mossa_scelta.connect(func(m): scelta.append(m))
	t.aggiorna(regole.vista(p.stato, 0), p.mosse(0), 0, true)
	await process_frame
	await process_frame
	var da := _rect(t, {"zona": "tabellone", "x": -3, "y": 3})
	var a := _rect(t, {"zona": "tabellone", "x": -3, "y": 2})
	assert(da != Rect2() and a != Rect2(), "luoghi non disegnati")
	_clic(t, da.get_center())
	assert(t._scelto.get("x", 99) == -3, "primo clic non seleziona la pedina")
	await process_frame
	_clic(t, a.get_center())
	assert(scelta.size() == 1, "secondo clic non sceglie la mossa")
	assert(p.gioca(scelta[0]), "la mossa scelta non è legale")
	print("CLIC OK ", JSON.stringify(scelta[0]))
	# trascinamento: la pedina mossa ora è in -3,2; il turno passa al blu, poi torna al rosso
	t.aggiorna(regole.vista(p.stato, 1), p.mosse(1), 1, true)
	p.gioca(p.mosse(1)[0])
	t.aggiorna(regole.vista(p.stato, 0), p.mosse(0), 0, true)
	await process_frame
	assert(t._pm < 1.0, "il pezzo mosso non scivola")
	var da2 := _rect(t, {"zona": "tabellone", "x": -3, "y": 2})
	var a2 := _rect(t, {"zona": "tabellone", "x": -3, "y": 1})
	var e := InputEventMouseButton.new()
	e.button_index = MOUSE_BUTTON_LEFT
	e.pressed = true
	e.position = da2.get_center()
	t._gui_input(e)
	var mv := InputEventMouseMotion.new()
	mv.position = a2.get_center()
	t._gui_input(mv)
	await process_frame
	e = e.duplicate()
	e.pressed = false
	e.position = a2.get_center()
	t._gui_input(e)
	assert(scelta.size() == 2 and int(scelta[1].a.y) == 1, "il trascinamento non sceglie la mossa")
	print("TRASCINA OK ", JSON.stringify(scelta[1]))
	quit(0)

func _rect(t, luogo: Dictionary) -> Rect2:
	for x in t._posti:
		if t._stesso(luogo, x.luogo):
			return x.rect
	return Rect2()

func _clic(t, pt: Vector2) -> void:
	var e := InputEventMouseButton.new()
	e.button_index = MOUSE_BUTTON_LEFT
	e.pressed = true
	e.position = pt
	t._gui_input(e)
