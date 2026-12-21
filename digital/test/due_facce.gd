extends SceneTree
## M51.6: le carte a due facce. Con finestra (serve il rendering): godot --path digital -s res://test/due_facce.gd
## Regole.gira_carta scambia le facce nello stato e due giri tornano all'inizio; sul tavolo Stile.gira_in_vista mostra
## l'altra faccia con un giro di 200 ms: a metà la carta è stretta, alla fine è disegnata l'altra faccia.

const Regole = preload("res://nucleo/regole.gd")
const Stile = preload("res://interfaccia/stile.gd")

class Foglio extends Control:
	var c: Dictionary
	func _draw() -> void:
		Stile.carta(self, Rect2(Vector2(20, 20), Vector2(160, 240)), c)

var errori := []

func _ok(cond: bool, msg: String) -> void:
	if not cond:
		errori.append(msg)

func _init() -> void:
	# nello stato
	var c := {"id": "lupo", "n": 3, "titolo": "Lupo grigio", "colore": "#C8372D", "retro": {"titolo": "Lupo mannaro", "colore": "#2E6FD8", "tipo": "Notte"}}
	var prima := c.duplicate(true)
	Regole.gira_carta(c)
	_ok(c.titolo == "Lupo mannaro" and c.colore == "#2E6FD8" and c.tipo == "Notte" and c.girata, "girata: il retro in alto")
	_ok(c.retro.titolo == "Lupo grigio" and c.retro.has("tipo") and c.retro.tipo == null, "girata: il fronte nel retro")
	Regole.gira_carta(c)
	c.erase("girata")
	_ok(c == prima, "due giri: come prima")
	var senza := {"titolo": "Una faccia"}
	Regole.gira_carta(senza)
	_ok(senza == {"titolo": "Una faccia"}, "una faccia sola: non si gira")
	_ok(not Stile.gira_in_vista(senza), "una faccia sola: niente giro in vista")
	# sul tavolo
	var vp := SubViewport.new()
	vp.size = Vector2i(200, 280)
	vp.transparent_bg = true
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	var fo := Foglio.new()
	fo.size = Vector2(200, 280)
	fo.c = {"id": "lupo", "n": 3, "titolo": "Lupo grigio", "colore": "#C8372D", "retro": {"titolo": "Lupo mannaro", "colore": "#2E6FD8"}}
	vp.add_child(fo)
	root.add_child(vp)
	var fronte := await _foto(vp, fo)
	_ok(Stile.gira_in_vista(fo.c), "gira in vista")
	await create_timer(0.09).timeout
	var meta := await _foto(vp, fo)
	await create_timer(0.25).timeout
	var retro := await _foto(vp, fo)
	_ok(_piene(meta) < _piene(fronte) * 0.6, "a metà del giro la carta è stretta (%d su %d)" % [_piene(meta), _piene(fronte)])
	_ok(_diverse(fronte, retro) > 500, "alla fine si vede l'altra faccia")
	_ok(not Stile.in_giro(), "il giro finisce in 200 ms")
	Stile.gira_in_vista(fo.c)
	await create_timer(0.3).timeout
	_ok(_diverse(fronte, await _foto(vp, fo)) < 50, "girata di nuovo: il fronte")
	await _sul_tavolo()
	if errori.is_empty():
		print("DUE FACCE OK")
	else:
		print("DUE FACCE ERRORI " + JSON.stringify(errori))
	quit(0 if errori.is_empty() else 1)

## Sul tavolo vero (briscola, le carte in mano con un retro): F col mouse sopra una carta, poi tasto destro e "Gira" nel dettaglio.
func _sul_tavolo() -> void:
	var regole = load("res://giochi/briscola/regole.gd").new()
	var p = load("res://nucleo/partita.gd").new(regole, [{"nome": "A"}, {"nome": "B"}], 1)
	var t = load("res://interfaccia/tavolo.gd").new()
	t.aspetto = JSON.parse_string(FileAccess.get_file_as_string("res://giochi/briscola/aspetto.json"))
	t.size = Vector2(1280, 760)
	root.add_child(t)
	var vista: Dictionary = regole.vista(p.stato, 0)
	var conta := [0]
	var con_retro := func(f, v):   # ogni carta con seme prende un id e un retro
		if v is Dictionary:
			if v.has("seme"):
				conta[0] += 1
				v["id"] = "c%d" % conta[0]
				v["retro"] = {"titolo": "Retro", "colore": "#2E6FD8", "seme": "", "valore": ""}
			for k in v:
				if k != "retro":
					f.call(f, v[k])
		elif v is Array:
			for x in v:
				f.call(f, x)
	con_retro.call(con_retro, vista)
	t.aggiorna(vista, p.mosse(0), 0, true)
	for i in 3:
		await process_frame
	var posto: Dictionary = {}
	for x in t._posti:
		if x.has("carta") and x.carta is Dictionary and x.carta.has("retro"):
			posto = x
			break
	_ok(not posto.is_empty(), "tavolo: una carta a due facce disegnata")
	if posto.is_empty():
		return
	var k := Stile.chiave_carta(posto.carta)
	var centro: Vector2 = (posto.rect as Rect2).get_center()
	var m := InputEventMouseMotion.new()
	m.position = centro
	t._gui_input(m)
	var f := InputEventKey.new()
	f.keycode = KEY_F
	f.pressed = true
	t._unhandled_key_input(f)
	_ok(bool(Stile.girate.get(k, {}).get("su", false)), "tavolo: F sulla carta la gira")
	var destro := InputEventMouseButton.new()
	destro.button_index = MOUSE_BUTTON_RIGHT
	destro.pressed = true
	destro.position = centro
	t._gui_input(destro)
	t.queue_redraw()
	for i in 3:
		await process_frame
	_ok(not t._dettaglio.is_empty() and t._rect_gira != Rect2(), "dettaglio: c'è Gira")
	var clic := InputEventMouseButton.new()
	clic.button_index = MOUSE_BUTTON_LEFT
	clic.pressed = true
	clic.position = t._rect_gira.get_center()
	t._gui_input(clic)
	_ok(not bool(Stile.girate.get(k, {}).get("su", true)), "dettaglio: Gira la rigira")
	_ok(not t._dettaglio.is_empty(), "dettaglio: resta aperto dopo Gira")
	t.queue_free()

func _foto(vp: SubViewport, fo: Control) -> Image:
	fo.queue_redraw()
	for i in 3:
		await process_frame
	var img := vp.get_texture().get_image()
	img.convert(Image.FORMAT_RGBA8)
	return img

func _piene(img: Image) -> int:
	var n := 0
	for y in range(0, img.get_height(), 4):
		for x in range(0, img.get_width(), 4):
			n += int(img.get_pixel(x, y).a > 0.5)
	return n

func _diverse(a: Image, b: Image) -> int:
	var n := 0
	for y in range(a.get_height()):
		for x in range(a.get_width()):
			var p := a.get_pixel(x, y)
			var q := b.get_pixel(x, y)
			n += int(absf(p.r - q.r) + absf(p.g - q.g) + absf(p.b - q.b) > 0.3)
	return n
