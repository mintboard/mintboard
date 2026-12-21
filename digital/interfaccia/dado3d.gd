extends SubViewportContainer
## Un dado in 3D sul tavolo: un piccolo mondo 3D (dado, luce, camera) dentro un riquadro trasparente.
## Il risultato lo decidono le regole: il dado rotola e si ferma sulla faccia giusta (non c'è fisica che possa sbagliare).
## Solidi: d4, d6, d8, d10, d12, d20, d30 (nucleo/dadi3d.gd); il d2 e il d3 sono cubi con i numeri ripetuti, il d100
## è un d10 con 00-90, i dadi con "simboli" (Fudge, battaglia) sono cubi con le facce personalizzate.

const Dadi = preload("res://nucleo/dadi3d.gd")
const Stile = preload("res://interfaccia/stile.gd")
const SOLIDI := [4, 6, 8, 10, 12, 20, 30]

var firma := ""          # cosa è costruito ora (facce, colore, simboli): se cambia si ricostruisce
var _perno: Node3D
var _n := 6
var _lancio := ""
var _q0 := Quaternion.IDENTITY
var _giro := Vector3.UP

## Il solido che serve per quel numero di facce (0 = nessuno: si resta col dado disegnato).
static func solido_di(d: Dictionary) -> int:
	if (d.get("simboli", []) as Array).size() > 0:
		return 6
	var f := int(d.get("facce", 6))
	return int({2: 6, 3: 6, 100: 10}.get(f, f if f in SOLIDI else 0))

func _init() -> void:
	stretch = true
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	var vp := SubViewport.new()
	vp.transparent_bg = true
	vp.own_world_3d = true
	vp.msaa_3d = Viewport.MSAA_4X
	add_child(vp)
	var cam := Camera3D.new()
	cam.fov = 30
	vp.add_child(cam)
	cam.position = Vector3(0, 4.6, 2.6)
	cam.look_at_from_position(cam.position, Vector3(0, 0.25, 0))
	var luce := DirectionalLight3D.new()
	luce.rotation_degrees = Vector3(-60, 30, 0)
	luce.light_energy = 1.1
	vp.add_child(luce)
	var amb := Environment.new()
	amb.background_mode = Environment.BG_CLEAR_COLOR
	amb.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	amb.ambient_light_color = Color.WHITE
	amb.ambient_light_energy = 0.55
	var we := WorldEnvironment.new()
	we.environment = amb
	vp.add_child(we)
	_perno = Node3D.new()
	vp.add_child(_perno)

## Mostra il dado d; rot 0..1 = avanzamento del lancio (1 = fermo), lancio = firma del lancio in corso.
func mostra(d: Dictionary, rot: float, lancio: String) -> void:
	var f := JSON.stringify([d.get("facce", 6), d.get("colore", ""), d.get("simboli", [])])
	if f != firma:
		firma = f
		_costruisci(d)
	# la scritta in alto dritta verso chi guarda, con una piccola inclinazione diversa per ogni lancio
	var storto := (float(absi(hash(lancio + str(get_index()))) % 100) / 100.0 - 0.5) * 0.35
	var yaw := _yaw_leggibile(_indice(d)) + storto
	var finale := Quaternion(Basis(Vector3.UP, yaw) * Dadi.orienta(_n, _indice(d)))
	if rot >= 1.0:
		_perno.quaternion = finale
		_perno.position = Vector3.ZERO
		return
	if lancio != _lancio:
		_lancio = lancio
		_q0 = Quaternion.from_euler(Vector3(randf() * TAU, randf() * TAU, randf() * TAU))
		_giro = Vector3(randf() - 0.5, 0.3, randf() - 0.5).normalized()
	var e := 1.0 - pow(1.0 - rot, 3.0)
	_perno.quaternion = (Quaternion(_giro, (1.0 - e) * TAU * 1.5) * _q0).slerp(finale, e)
	_perno.position = Vector3(0, absf(sin(rot * PI * 2.5)) * (1.0 - rot) * 1.1, 0)

## La rotazione attorno all'asse verticale che mette dritta (verso l'alto dello schermo) la scritta della faccia k.
func _yaw_leggibile(k: int) -> float:
	if _n == 4:
		return 0.0   # d4: si legge sul vertice in alto, da qualunque lato
	for fc in Dadi.solido(_n).facce:
		if int(fc.valore) != k:
			continue
		var nrm: Vector3 = fc.n
		var su := Vector3.UP if absf(nrm.dot(Vector3.UP)) < 0.95 else Vector3.FORWARD
		var alto: Vector3 = Dadi.orienta(_n, k) * Basis.looking_at(-nrm, su).y
		var migliore := 0.0
		var meglio := -INF
		for i in 72:
			var y := TAU * i / 72.0
			var s := (Basis(Vector3.UP, y) * alto).dot(Vector3.FORWARD)
			if s > meglio:
				meglio = s
				migliore = y
		return migliore
	return 0.0

## La faccia del solido che corrisponde al valore del dado.
func _indice(d: Dictionary) -> int:
	var v = d.get("valore", 1)
	var k := int(str(v).to_int())
	if int(d.get("facce", 6)) == 100 and (d.get("simboli", []) as Array).is_empty():
		k = k / 10 + 1
	return clampi(k, 1, Dadi.solido(_n).facce.size())

func _etichetta(d: Dictionary, k: int) -> String:
	var simboli: Array = d.get("simboli", [])
	if not simboli.is_empty():
		return str(simboli[(k - 1) % simboli.size()])
	match int(d.get("facce", 6)):
		100:
			return str((k - 1) * 10).pad_zeros(2)
		2, 3:
			return str((k - 1) % int(d.facce) + 1)
	return str(k)

func _costruisci(d: Dictionary) -> void:
	for c in _perno.get_children():
		c.free()
	_n = solido_di(d)
	var col := Color(str(d.get("colore", "#F4EFE6")))
	var inchiostro := Stile.CARTA_SCURA if col.get_luminance() > 0.55 else Stile.PIANO_TESTO
	var mi := MeshInstance3D.new()
	mi.mesh = Dadi.mesh(_n)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = col
	mat.roughness = 0.35
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mi.material_override = mat
	_perno.add_child(mi)
	var sol: Dictionary = Dadi.solido(_n)
	var puntini := _n == 6 and int(d.get("facce", 6)) == 6 and (d.get("simboli", []) as Array).is_empty()
	var px: float = 0.0045 * {4: 1.0, 6: 1.25, 8: 1.0, 10: 0.9, 12: 0.9, 20: 0.7, 30: 0.55}.get(_n, 1.0)
	for fc in sol.facce:
		var nrm: Vector3 = fc.n
		var su := Vector3.UP if absf(nrm.dot(Vector3.UP)) < 0.95 else Vector3.FORWARD
		var b := Basis.looking_at(-nrm, su)
		var centro: Vector3 = fc.c * 1.004
		if puntini:
			_puntini(int(fc.valore), centro, b, inchiostro)
		elif _n == 4:
			# d4 a vertici: su ogni faccia, vicino a ogni vertice, il valore della faccia opposta a quel vertice
			# (il risultato si legge sul vertice in alto, come nei d4 veri)
			for vtx in fc.poli:
				var opposta := 0
				for g in sol.facce:
					if not (g.poli as Array).has(vtx):
						opposta = int(g.valore)
				var verso: Vector3 = ((vtx as Vector3) - fc.c).normalized()
				_scritta(_etichetta(d, opposta), fc.c.lerp(vtx, 0.5) * 1.004 + nrm * 0.004, Basis.looking_at(-nrm, verso), px * 1.05, inchiostro)
		else:
			_scritta(_etichetta(d, int(fc.valore)), centro, b, px, inchiostro)

func _scritta(t: String, pos: Vector3, b: Basis, px: float, c: Color) -> void:
	var l := Label3D.new()
	l.text = t
	l.font_size = 96 if t.length() <= 2 else 64
	l.pixel_size = px
	l.modulate = c
	l.outline_size = 0
	l.double_sided = false
	l.transform = Transform3D(b, pos)
	_perno.add_child(l)

func _puntini(v: int, centro: Vector3, b: Basis, c: Color) -> void:
	var o := 0.27
	var mappa := {1: [Vector2.ZERO], 2: [Vector2(-o, -o), Vector2(o, o)], 3: [Vector2(-o, -o), Vector2.ZERO, Vector2(o, o)],
		4: [Vector2(-o, -o), Vector2(o, -o), Vector2(-o, o), Vector2(o, o)], 5: [Vector2(-o, -o), Vector2(o, -o), Vector2.ZERO, Vector2(-o, o), Vector2(o, o)],
		6: [Vector2(-o, -o), Vector2(o, -o), Vector2(-o, 0), Vector2(o, 0), Vector2(-o, o), Vector2(o, o)]}
	var sfera := SphereMesh.new()
	sfera.radius = 0.08
	sfera.height = 0.16
	var mat := StandardMaterial3D.new()
	mat.albedo_color = c
	for q in mappa.get(v, []):
		var m := MeshInstance3D.new()
		m.mesh = sfera
		m.material_override = mat
		m.position = centro + b.x * q.x + b.y * q.y
		_perno.add_child(m)
