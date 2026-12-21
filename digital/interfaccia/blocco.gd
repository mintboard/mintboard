extends Control
## Un foglio per scrivere e disegnare col mouse: penna, pennarello, evidenziatore, gomma, colori, testo.
## Si usa come zona "blocco" sul tavolo e come foglietto volante (bottone "Foglietto" in partita).
## Il disegno resta su questo dispositivo: non fa parte dello stato delle regole.

signal cambiato

const STRUMENTI := {"Penna": [2.5, 1.0], "Pennarello": [7.0, 1.0], "Evidenziatore": [18.0, 0.35], "Gomma": [16.0, 1.0]}
const COLORI := ["#1B140C", "#D64541", "#2E6FD8", "#2E9E5B", "#F2C232", "#7D4FC4", "#EE8A2E", "#FFFFFF"]

var carta := Color("#FBF6EA")
var righe := false
var tratti: Array = []          # [{punti: PackedVector2Array, colore: Color, spessore: float}]
var _strumento := "Penna"
var _colore := Color(COLORI[0])
var _tratto := {}
var _barra: HFlowContainer
var _testa := 34.0          # altezza della barra degli strumenti
var _testo: TextEdit
var _bottoni := {}

func _ready() -> void:
	clip_contents = true
	mouse_filter = Control.MOUSE_FILTER_STOP
	_barra = HFlowContainer.new()
	_barra.add_theme_constant_override("h_separation", 3)
	_barra.add_theme_constant_override("v_separation", 3)
	_barra.position = Vector2(6, 4)
	add_child(_barra)
	for s in STRUMENTI:
		var b := Button.new()
		b.text = s.left(4) + "."
		b.tooltip_text = s
		b.toggle_mode = true
		b.button_pressed = s == _strumento
		b.add_theme_font_size_override("font_size", 12)
		b.pressed.connect(_scegli.bind(s))
		_barra.add_child(b)
		_bottoni[s] = b
	for c in COLORI:
		var b := Button.new()
		b.custom_minimum_size = Vector2(20, 20)
		var sb := StyleBoxFlat.new()
		sb.bg_color = Color(c)
		sb.set_corner_radius_all(10)
		sb.border_color = Color(0, 0, 0, 0.4)
		sb.set_border_width_all(1)
		for stato in ["normal", "hover", "pressed"]:
			b.add_theme_stylebox_override(stato, sb)
		b.pressed.connect(_colore_scelto.bind(c))
		_barra.add_child(b)
	var t := Button.new()
	t.text = "Aa"
	t.tooltip_text = "Scrivi del testo"
	t.toggle_mode = true
	t.add_theme_font_size_override("font_size", 12)
	t.toggled.connect(_scrivi)
	_barra.add_child(t)
	var p := Button.new()
	p.text = "Pulisci"
	p.add_theme_font_size_override("font_size", 12)
	p.pressed.connect(pulisci)
	_barra.add_child(p)
	_testo = TextEdit.new()
	_testo.visible = false
	_testo.wrap_mode = TextEdit.LINE_WRAPPING_BOUNDARY
	_testo.add_theme_color_override("font_color", Color("#1B140C"))
	_testo.add_theme_font_size_override("font_size", 18)
	var vuoto := StyleBoxEmpty.new()
	_testo.add_theme_stylebox_override("normal", vuoto)
	_testo.add_theme_stylebox_override("focus", vuoto)
	_testo.placeholder_text = "Scrivi qui…"
	add_child(_testo)
	resized.connect(_disponi)
	_barra.resized.connect(_disponi)
	_disponi()

func _disponi() -> void:
	if _barra:
		_barra.size.x = size.x - 12
		_testa = _barra.size.y + 8.0
	if _testo:
		_testo.position = Vector2(6, _testa + 2)
		_testo.size = size - Vector2(12, _testa + 8)
	queue_redraw()

func _colore_scelto(c: String) -> void:
	_colore = Color(c)
	if _strumento == "Gomma":
		_scegli("Penna")

func _scrivi(on: bool) -> void:
	_testo.visible = on

func _scegli(s: String) -> void:
	_strumento = s
	for k in _bottoni:
		_bottoni[k].button_pressed = k == s

func pulisci() -> void:
	tratti.clear()
	if _testo:
		_testo.text = ""
	queue_redraw()
	cambiato.emit()

func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), carta)
	draw_rect(Rect2(Vector2(0, 0), Vector2(size.x, _testa)), carta.darkened(0.08))
	if righe:
		var y := _testa + 28.0
		while y < size.y:
			draw_line(Vector2(8, y), Vector2(size.x - 8, y), Color(0.3, 0.5, 0.8, 0.25), 1.0)
			y += 28.0
	for t in tratti + ([_tratto] if not _tratto.is_empty() else []):
		var pts: PackedVector2Array = t.punti
		if pts.size() == 1:
			draw_circle(pts[0], t.spessore / 2, t.colore)
		elif pts.size() > 1:
			draw_polyline(pts, t.colore, t.spessore, true)
	draw_rect(Rect2(Vector2.ZERO, size), Color(0, 0, 0, 0.25), false, 1.0)

func _gui_input(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
		if e.pressed and e.position.y > _testa:
			if _strumento == "Gomma":
				_cancella(e.position)
			else:
				var st: Array = STRUMENTI[_strumento]
				_tratto = {"punti": PackedVector2Array([e.position]), "colore": Color(_colore, float(st[1])), "spessore": float(st[0])}
			accept_event()
		elif not e.pressed and not _tratto.is_empty():
			tratti.append(_tratto)
			_tratto = {}
			cambiato.emit()
		queue_redraw()
	elif e is InputEventMouseMotion and (e.button_mask & MOUSE_BUTTON_MASK_LEFT):
		if _strumento == "Gomma":
			_cancella(e.position)
		elif not _tratto.is_empty():
			_tratto.punti.append(e.position)
			queue_redraw()
		accept_event()

func _cancella(pt: Vector2) -> void:
	var r: float = STRUMENTI["Gomma"][0]
	var prima := tratti.size()
	tratti = tratti.filter(func(t): return not Array(t.punti).any(func(q): return (q as Vector2).distance_to(pt) < r))
	if tratti.size() != prima:
		queue_redraw()
		cambiato.emit()
