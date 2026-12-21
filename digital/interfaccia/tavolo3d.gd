extends Control
## La vista 3D del tavolo (come le versioni digitali di Dire Wolf): il tavolo 2D si disegna in un riquadro invisibile
## e diventa la superficie di un tavolo 3D visto di sbieco, con luce e ombre; i pezzi che hanno un modello
## (o una forma che ne ha uno: pedina, cubo, meeple…) stanno sopra come modelli 3D veri (componenti/modelli3d/).
## I clic sul tavolo 3D si riportano alle coordinate del tavolo 2D: regole, mosse e trascinamenti restano gli stessi.
## Con attiva = false il tavolo 2D è mostrato com'era.

const Stile = preload("res://interfaccia/stile.gd")
const LARGO := 16.0   # larghezza del piano in unità 3D

var tavolo: Control
var attiva := false
var _vp2d: SubViewport
var _cont: SubViewportContainer
var _strato: Control   # lo strato 2D sopra la scena (plance e banner)
var _dietro: TextureRect   # l'ambiente del tema dietro il tavolo 3D, scurito e sfocato (vuoto senza tema)
var _cam: Camera3D
var _piano: MeshInstance3D
var _cornice: MeshInstance3D
var _pezzi: Node3D
var _scene := {}       # modello → PackedScene, o Node3D letto dal pacchetto del link (null se manca)
var _nodi := []        # [{chiave, nodo}] riusati da un disegno all'altro

func _init(t: Control) -> void:
	tavolo = t
	size_flags_horizontal = Control.SIZE_EXPAND_FILL
	size_flags_vertical = Control.SIZE_EXPAND_FILL
	clip_contents = true
	add_child(tavolo)
	tavolo.set_anchors_preset(Control.PRESET_FULL_RECT)
	_vp2d = SubViewport.new()
	_vp2d.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	_vp2d.transparent_bg = false
	add_child(_vp2d)
	_dietro = TextureRect.new()
	_dietro.set_anchors_preset(Control.PRESET_FULL_RECT)
	_dietro.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_dietro.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_dietro.modulate = Color(0.45, 0.45, 0.45)
	_dietro.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_dietro.visible = false
	add_child(_dietro)
	_cont = SubViewportContainer.new()
	_cont.stretch = true
	_cont.visible = false
	_cont.set_anchors_preset(Control.PRESET_FULL_RECT)
	_cont.gui_input.connect(_input_3d)
	add_child(_cont)
	# plance dei giocatori e banner restano 2D sopra la scena, uguali alla vista 2D: un secondo tavolo che disegna solo quelli
	_strato = t.get_script().new()
	_strato.strato = 2
	_strato.sotto = t
	_strato.visible = false
	_strato.set_anchors_preset(Control.PRESET_FULL_RECT)
	_strato.mossa_scelta.connect(func(m): t.mossa_scelta.emit(m))
	add_child(_strato)
	var vp := SubViewport.new()
	vp.own_world_3d = true
	vp.transparent_bg = true   # dietro il tavolo si vede _dietro (ambiente del tema) o il fondo scuro
	vp.msaa_3d = Viewport.MSAA_4X
	_cont.add_child(vp)
	_cam = Camera3D.new()
	_cam.fov = 38
	vp.add_child(_cam)
	var sole := DirectionalLight3D.new()
	sole.rotation_degrees = Vector3(-58, -35, 0)
	sole.light_energy = 0.9
	sole.shadow_enabled = true
	sole.shadow_blur = 1.5
	vp.add_child(sole)
	var env := Environment.new()
	env.background_mode = Environment.BG_CLEAR_COLOR
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("#FFF4E0")
	env.ambient_light_energy = 0.4
	var we := WorldEnvironment.new()
	we.environment = env
	vp.add_child(we)
	_piano = MeshInstance3D.new()
	_piano.mesh = PlaneMesh.new()
	var mat := StandardMaterial3D.new()
	mat.albedo_texture = _vp2d.get_texture()
	mat.roughness = 0.85
	mat.albedo_color = Color(0.74, 0.74, 0.74)   # la luce schiarisce: così i colori restano quelli del tavolo 2D
	_piano.material_override = mat
	vp.add_child(_piano)
	# il bordo di legno sotto il tabellone
	_cornice = MeshInstance3D.new()
	_cornice.mesh = BoxMesh.new()
	var legno := StandardMaterial3D.new()
	legno.albedo_color = Color("#4A2E1A")
	legno.roughness = 0.7
	_cornice.material_override = legno
	vp.add_child(_cornice)
	_pezzi = Node3D.new()
	vp.add_child(_pezzi)

func imposta(on: bool) -> void:
	if on == attiva:
		return
	attiva = on
	tavolo.reparent(_vp2d if on else self, false)
	tavolo.set_anchors_preset(Control.PRESET_FULL_RECT)
	tavolo.position = Vector2.ZERO
	_cont.visible = on
	_dietro.visible = on
	if on and _dietro.texture == null:
		aggiorna_fondo()
	tavolo.vista3d = on
	tavolo.strato = 1 if on else 0
	tavolo.sopra = _strato if on else null
	_strato.visible = on
	if on:
		for k in ["aspetto", "nomi", "glossario", "intenzioni", "ultimo_attore", "evidenzia_zona", "_tuo", "_tuo_col", "_sintesi"]:
			_strato.set(k, tavolo.get(k))
		_strato.aggiorna(tavolo.vista, tavolo.legali, tavolo.io, tavolo.attivo)
	_adatta()
	tavolo.queue_redraw()

## L'ambiente sfocato per lo sfondo del 3D: rimpicciolito e riallargato (morbido), una volta sola. Senza tema: il fondo scuro.
## Dietro il tavolo 3D: l'ambiente del tema sfocato e scurito; senza tema il fondo incassato della cornice (chiaro o scuro).
func aggiorna_fondo() -> void:
	var amb := Stile.da_tema("ambiente.png")
	_dietro.modulate = Color(0.45, 0.45, 0.45) if amb else Color.WHITE
	_dietro.texture = _sfocato(amb)

func _sfocato(tex: Texture2D) -> Texture2D:
	if tex == null:
		var g := GradientTexture2D.new()
		g.fill = GradientTexture2D.FILL_RADIAL
		g.fill_from = Vector2(0.5, 0.5)
		g.fill_to = Vector2(1.15, 1.15)
		g.gradient = Gradient.new()
		g.gradient.set_color(0, Stile.ui.sunk)
		g.gradient.set_color(1, Stile.ui.sunk.darkened(0.1 if not Stile.scuro else 0.35))
		return g
	var img := tex.get_image()
	# a passi (dimezza 4 volte, poi raddoppia 3 volte): un salto unico lascia quadretti visibili sulle immagini chiare
	for i in 4:
		img.resize(maxi(8, img.get_width() / 2), maxi(8, img.get_height() / 2), Image.INTERPOLATE_BILINEAR)
	for i in 3:
		img.resize(img.get_width() * 2, img.get_height() * 2, Image.INTERPOLATE_BILINEAR)
	return ImageTexture.create_from_image(img)

func _notification(what: int) -> void:
	if what == NOTIFICATION_RESIZED:
		_adatta.call_deferred()   # la camera misura lo schermo 3D, che si ridimensiona un attimo dopo

## Piano grande come il tavolo 2D (stesse proporzioni); camera inclinata che lo inquadra tutto.
func _adatta() -> void:
	if size.x < 10 or size.y < 10:
		return
	# il tavolo si impagina alla misura dello schermo ma si disegna più fitto: le scritte sul piano inclinato restano nitide
	_vp2d.size_2d_override = Vector2i(size)
	_vp2d.size_2d_override_stretch = true
	_vp2d.size = Vector2i(size * 2.0)
	tavolo.size = size
	var alto := LARGO * size.y / size.x
	(_piano.mesh as PlaneMesh).size = Vector2(LARGO, alto)
	(_cornice.mesh as BoxMesh).size = Vector3(LARGO + 0.8, 0.5, alto + 0.8)
	_cornice.position = Vector3(0, -0.26, 0)
	var incl := deg_to_rad(34.0)   # inclinazione della vista rispetto alla verticale
	# si allontana la camera finché i quattro angoli della cornice stanno nello schermo
	var bordo := [Vector3(-1, 0, -1), Vector3(1, 0, -1), Vector3(-1, 0, 1), Vector3(1, 0, 1)].map(func(v): return v * Vector3(LARGO * 0.5 + 0.4, 0, alto * 0.5 + 0.4))
	var d := LARGO * 0.5
	for _i in 80:
		_cam.position = Vector3(0, d * cos(incl), d * sin(incl))
		_cam.look_at(Vector3.ZERO, Vector3.UP)
		var ok := true
		for v in bordo:
			var q := _cam.unproject_position(v)
			if q.x < 4 or q.y < 4 or q.x > size.x - 4 or q.y > size.y - 4 or _cam.is_position_behind(v):
				ok = false
		if ok:
			break
		d *= 1.04

## Dal tavolo 2D (pixel) al piano 3D e ritorno.
func _su_piano(c: Vector2) -> Vector3:
	return Vector3(c.x / size.x - 0.5, 0, c.y / size.y - 0.5) * Vector3(LARGO, 0, LARGO * size.y / size.x)

func _da_schermo(p: Vector2) -> Variant:
	var o := _cam.project_ray_origin(p)
	var dr := _cam.project_ray_normal(p)
	if absf(dr.y) < 1e-4:
		return null
	var hit := o + dr * (-o.y / dr.y)
	var alto := LARGO * size.y / size.x
	return Vector2((hit.x / LARGO + 0.5) * size.x, (hit.z / alto + 0.5) * size.y)

func _input_3d(e: InputEvent) -> void:
	if not attiva or not e is InputEventMouse:
		return
	var q = _da_schermo((e as InputEventMouse).position)
	if q == null:
		return
	var e2: InputEventMouse = e.duplicate()
	e2.position = q
	e2.global_position = q
	_vp2d.push_input(e2, true)

func _process(_d: float) -> void:
	if not attiva:
		return
	var lista: Array = tavolo.pezzi3d
	var px := LARGO / size.x
	for i in lista.size():
		var e: Dictionary = lista[i]
		var mod := str(e.modello)
		var chiave := mod + str(e.colore)
		if i >= _nodi.size() or _nodi[i].chiave != chiave:
			if i < _nodi.size():
				_nodi[i].nodo.queue_free()
			var n := _crea(mod, Color(str(e.colore)))
			if i < _nodi.size():
				_nodi[i] = {"chiave": chiave, "nodo": n}
			else:
				_nodi.append({"chiave": chiave, "nodo": n})
		var nodo: Node3D = _nodi[i].nodo
		nodo.visible = true
		nodo.position = _su_piano(e.c) + Vector3(0, float(e.get("su", 0.0)) * px, 0)
		nodo.scale = Vector3.ONE * float(e.r) * 2.2 * px
		nodo.rotation = Vector3(0, -deg_to_rad(float(e.get("angolo", 0.0))), 0)
	for i in range(lista.size(), _nodi.size()):
		_nodi[i].nodo.visible = false

## M59.1b: nel motore web i modelli arrivano col pacchetto come .glb grezzi; GLTFDocument li legge a runtime.
## Il nodo letto fa da stampo: ogni pezzo ne è una copia. null se il file non c'è.
func _glb(p: String) -> Node:
	if not p.begins_with("user://") or not FileAccess.file_exists(p):
		return null
	var doc := GLTFDocument.new()
	var st := GLTFState.new()
	return doc.generate_scene(st) if doc.append_from_file(p, st) == OK else null

func _crea(mod: String, col: Color) -> Node3D:
	if not _scene.has(mod):
		var f := "res://componenti/modelli3d/%s.glb" % mod
		_scene[mod] = load(f) if ResourceLoader.exists(f) else _glb(preload("res://nucleo/regole.gd").risolvi(f))
	var radice := Node3D.new()
	_pezzi.add_child(radice)
	if _scene[mod] == null:
		return radice
	var inst: Node = _scene[mod].instantiate() if _scene[mod] is PackedScene else (_scene[mod] as Node).duplicate()
	radice.add_child(inst)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = col
	mat.roughness = 0.55
	for m in inst.find_children("*", "MeshInstance3D", true, false):
		(m as MeshInstance3D).material_override = mat
	return radice
