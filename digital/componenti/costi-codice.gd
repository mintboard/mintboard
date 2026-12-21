extends SceneTree
## M48.2/M48.3: i costi generati dal codice, nello stile dei dischi D12 (specifiche di Design): numeri 0-9 e X, forme, colori pieni.
## Con finestra (serve il rendering): godot --path digital -s res://componenti/costi-codice.gd
## Più i segnalini del primo…sesto giocatore (richiesta dell'Orchestratore, M48), tra le risorse.
## Scrive componenti/costi/<id>.png a 512 px e aggiorna costi.json (le voci "codice": true si rifanno da capo, le altre restano).

const LATO := 1024                 # si disegna al doppio e si riduce a 512: in GLES3 il 2D non ha MSAA
const D := LATO * 0.765            # diametro del disco
const BORDO := Color("#0B2042")
const BASE := Color("#3A4B8C")     # numeri e forme
const BIANCO := Color("#FFFFFF")
const COLORI := [["rosso", "Rosso", "#D64545"], ["arancio", "Arancio", "#F08A24"], ["giallo", "Giallo", "#F2C230"], ["verde", "Verde", "#3FA35B"],
	["blu", "Blu", "#2F6FD6"], ["viola", "Viola", "#7B4FC9"], ["rosa", "Rosa", "#E86A9A"], ["marrone", "Marrone", "#8A5A3B"],
	["grigio", "Grigio", "#8A93A3"], ["nero", "Nero", "#1E2230"], ["bianco", "Bianco", "#F4EFE6"], ["turchese", "Turchese", "#26A8A4"]]
const FORME := [["cerchio", "Cerchio"], ["quadrato", "Quadrato"], ["triangolo", "Triangolo"], ["rettangolo", "Rettangolo"], ["rombo", "Rombo"],
	["pentagono", "Pentagono"], ["esagono", "Esagono"], ["stella", "Stella"], ["croce", "Croce"], ["cuore", "Cuore"]]
const SINONIMI := {"cerchio": ["tondo", "cerchio"], "quadrato": ["quadro"], "rombo": ["diamante", "losanga"], "stella": ["star"], "croce": ["più", "plus"],
	"cuore": ["vita", "salute"], "x": ["variabile", "qualsiasi"]}

class Foglio extends Control:
	var disegna: Callable
	func _draw() -> void:
		disegna.call(self)

var vp: SubViewport
var fo: Foglio
var font: FontVariation

func _init() -> void:
	font = FontVariation.new()
	font.base_font = load("res://fonts/schibsted-grotesk-latin-600-normal.woff2")
	font.variation_embolden = 0.9   # il font arriva a 600: ispessito verso l'800 chiesto da Design
	vp = SubViewport.new()
	vp.size = Vector2i(LATO, LATO)
	vp.transparent_bg = true
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	fo = Foglio.new()
	fo.size = Vector2(LATO, LATO)
	vp.add_child(fo)
	root.add_child(vp)
	var voci := []
	for n in ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "X"]:
		var id := "numero-%s" % n.to_lower()
		await _numero(n, id)
		voci.append({"id": id, "nome": "Numero %s" % n, "file": id + ".png", "sinonimi": [n.to_lower()] + SINONIMI.get(n.to_lower(), []), "stile": null, "codice": true})
	for f in FORME:
		var id := "forma-%s" % f[0]
		await _salva(func(ci): _disco(ci, BASE); _forma(ci, f[0], BIANCO), id)
		voci.append({"id": id, "nome": f[1], "file": id + ".png", "sinonimi": ["forma"] + SINONIMI.get(f[0], []), "stile": null, "codice": true})
	for c in COLORI:
		var id := "colore-%s" % c[0]
		await _salva(func(ci): _disco(ci, Color(c[2])), id)
		voci.append({"id": id, "nome": c[1], "file": id + ".png", "sinonimi": ["colore", c[0]], "stile": null, "codice": true})
	var p := "res://componenti/costi/costi.json"
	var j: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(p))
	var resto := (j.get("costi", []) as Array).filter(func(v): return not v.get("codice", false))
	j["costi"] = resto + voci
	var fw := FileAccess.open(p, FileAccess.WRITE)
	fw.store_string(JSON.stringify(j, "  ", false) + "\n")
	fw.close()
	await _giocatori()
	print("COSTI-CODICE " + JSON.stringify({"ok": true, "generati": voci.size(), "totale": (j.costi as Array).size()}))
	quit(0)

func _cattura(f: Callable) -> Image:
	fo.disegna = f
	fo.queue_redraw()
	for i in 4:
		await process_frame
	var img := vp.get_texture().get_image()
	img.convert(Image.FORMAT_RGBA8)
	return img

func _salva(f: Callable, id: String, lib := "costi") -> void:
	var img := await _cattura(f)
	img.resize(512, 512, Image.INTERPOLATE_LANCZOS)
	img.save_png("res://componenti/%s/%s.png" % [lib, id])

## Il disco D12: bordo blu notte 7,5% del diametro, smusso interno 4% (fondo schiarito del 12%), fondo.
func _disco(ci: CanvasItem, fondo: Color) -> void:
	var c := Vector2(LATO, LATO) / 2
	ci.draw_circle(c, D / 2, BORDO, true, -1.0, true)
	ci.draw_circle(c, D / 2 - D * 0.075, fondo.lerp(Color.WHITE, 0.12), true, -1.0, true)
	ci.draw_circle(c, D / 2 - D * 0.115, fondo, true, -1.0, true)

## Le forme bianche, lato al 46% del diametro, centrate (il triangolo sul baricentro, per l'occhio).
func _forma(ci: CanvasItem, k: String, col: Color) -> void:
	var c := Vector2(LATO, LATO) / 2
	var s := D * 0.46
	var pt := PackedVector2Array()
	match k:
		"cerchio":
			ci.draw_circle(c, s / 2, col, true, -1.0, true)
			return
		"quadrato": pt = _rett(c, s * 0.86, s * 0.86)
		"rettangolo": pt = _rett(c, s, s * 0.6)
		"rombo": pt = PackedVector2Array([c + Vector2(0, -s / 2), c + Vector2(s * 0.36, 0), c + Vector2(0, s / 2), c + Vector2(-s * 0.36, 0)])
		"triangolo": pt = _poligono(c + Vector2(0, s * 0.06), s * 0.58, 3)
		"pentagono": pt = _poligono(c + Vector2(0, s * 0.03), s / 2, 5)
		"esagono": pt = _poligono(c, s / 2, 6, PI / 6)
		"stella":
			for i in 10:
				var a := -PI / 2 + i * PI / 5
				pt.append(c + Vector2(cos(a), sin(a)) * (s / 2 if i % 2 == 0 else s * 0.2) + Vector2(0, s * 0.03))
		"croce":
			var b := s * 0.32
			for v in [[-b, -s], [b, -s], [b, -b], [s, -b], [s, b], [b, b], [b, s], [-b, s], [-b, b], [-s, b], [-s, -b], [-b, -b]]:
				pt.append(c + Vector2(v[0], v[1]) * 0.5)
		"cuore":
			for i in 64:
				var t := TAU * i / 64.0
				pt.append(c + Vector2(16 * pow(sin(t), 3), -(13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) - 2) * s / 34)
	ci.draw_colored_polygon(pt, col)

func _rett(c: Vector2, w: float, h: float) -> PackedVector2Array:
	return PackedVector2Array([c + Vector2(-w, -h) / 2, c + Vector2(w, -h) / 2, c + Vector2(w, h) / 2, c + Vector2(-w, h) / 2])

func _poligono(c: Vector2, r: float, n: int, fase := 0.0) -> PackedVector2Array:
	var pt := PackedVector2Array()
	for i in n:
		var a := -PI / 2 + fase + i * TAU / n
		pt.append(c + Vector2(cos(a), sin(a)) * r)
	return pt

## Il numero: altezza delle maiuscole al 48% del diametro, centrato sul riquadro dei pixel e alzato del 2% (centro ottico).
## Prima prova a 200 px per misurare la cifra, poi la scala e la posizione giuste.
func _numero(n: String, id: String, fondo := BASE, segno := BIANCO, lib := "costi") -> void:
	var prova := await _cattura(func(ci): ci.draw_string(font, Vector2(100, 500), n, HORIZONTAL_ALIGNMENT_LEFT, -1, 400, BIANCO))
	var r := prova.get_used_rect()
	var dim := 400.0 * (D * 0.48) / r.size.y
	var k := dim / 400.0
	var pos := Vector2(LATO / 2.0 - (r.position.x - 100 + r.size.x / 2.0) * k, LATO / 2.0 - D * 0.02 - (r.position.y - 500 + r.size.y / 2.0) * k)
	await _salva(func(ci): _disco(ci, fondo); ci.draw_string(font, pos, n, HORIZONTAL_ALIGNMENT_LEFT, -1, int(round(dim)), segno), id, lib)

## I segnalini giocatore: disco nel colore del giocatore con 1°…6°. I bottoni di Design (D16, giocatore-N) diventano la variante "bottone".
const GIOCATORI := [["primo", "Primo", "#D64545"], ["secondo", "Secondo", "#2F6FD6"], ["terzo", "Terzo", "#3FA35B"],
	["quarto", "Quarto", "#F2C230"], ["quinto", "Quinto", "#7B4FC9"], ["sesto", "Sesto", "#F08A24"]]
func _giocatori() -> void:
	var voci := []
	for i in GIOCATORI.size():
		var g = GIOCATORI[i]
		var id := "%s-giocatore" % g[0]
		await _numero("%d°" % (i + 1), id, Color(g[2]), BORDO if g[0] == "quarto" else BIANCO, "risorse")   # sul giallo il segno blu notte, come sul bianco
		voci.append({"id": id, "nome": "%s giocatore" % g[1], "file": id + ".png", "sinonimi": ["segnalino %s giocatore" % g[0], "%s giocatore" % g[0], "%d°" % (i + 1), "giocatore %d" % (i + 1), "giocatore"], "stile": null, "codice": true})
	var p := "res://componenti/risorse/risorse.json"
	var j: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(p))
	var lista := (j.get("risorse", []) as Array).filter(func(v): return not v.get("codice", false))
	for v in lista:
		var n := str(v.id).trim_prefix("giocatore-")
		if str(v.id).begins_with("giocatore-") and n.is_valid_int() and int(n) >= 1 and int(n) <= 6 and v.get("stile") == null:
			v["id"] = "%s-giocatore" % GIOCATORI[int(n) - 1][0]
			v["stile"] = "bottone"
	j["risorse"] = lista + voci
	var fw := FileAccess.open(p, FileAccess.WRITE)
	fw.store_string(JSON.stringify(j, "  ", false) + "\n")
	fw.close()
