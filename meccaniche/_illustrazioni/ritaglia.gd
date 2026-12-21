extends SceneTree
## Ritaglia i fogli di fogli/ nei file ritagli/<id>.png, nell'ordine di fogli.json (riga in alto da sinistra, poi riga in basso).
## I riquadri sono quasi neri su fondo bianco: le righe e colonne di separazione sono quasi tutte chiare, mentre dentro un
## riquadro ogni riga e colonna ha sempre un po' di fondo scuro. Si cercano quelle bande invece di tagliare
## a coordinate fisse (i fogli hanno misure e spazi diversi). Si ferma con errore se un foglio non ha 8 riquadri.
##   godot --headless -s template/_illustrazioni/ritaglia.gd

const CHIARO := 0.75   # luminanza sopra cui un pixel è carta bianca
const SEPARA := 0.97  # quota di pixel chiari oltre cui una riga o colonna è spazio tra i riquadri

func _init() -> void:
	var dir: String = (get_script() as Script).resource_path.get_base_dir()
	var fogli = JSON.parse_string(FileAccess.get_file_as_string(dir + "/fogli.json"))
	DirAccess.make_dir_recursive_absolute(dir + "/ritagli")
	var fatti := 0
	for nome in fogli:
		var img := Image.load_from_file(dir + "/fogli/" + nome)
		if img == null:
			_errore("%s: foglio mancante" % nome)
			return
		var ids: Array = fogli[nome]
		var riquadri := _riquadri(img)
		if riquadri.size() != 8 or ids.size() != 8:
			_errore("%s: trovati %d riquadri (servono 8 per %d template)" % [nome, riquadri.size(), ids.size()])
			return
		for i in 8:
			img.get_region(riquadri[i]).save_png("%s/ritagli/%s.png" % [dir, ids[i]])
			fatti += 1
	print("RITAGLI OK ", fatti)
	quit(0)

func _errore(t: String) -> void:
	printerr("ERRORE ", t)
	quit(1)

## Le bande di righe (o colonne) che non sono spazio bianco; si scartano quelle sottili (sbavature ai bordi).
static func _bande(quote: PackedFloat32Array, minimo: int) -> Array:
	var out := []
	var inizio := -1
	for i in quote.size() + 1:
		var dentro := i < quote.size() and quote[i] < SEPARA
		if dentro and inizio < 0:
			inizio = i
		elif not dentro and inizio >= 0:
			if i - inizio >= minimo:
				out.append([inizio, i])
			inizio = -1
	return out

## Per ogni colonna (o riga) del rettangolo r, la quota di pixel chiari.
static func _quote(img: Image, r: Rect2i, per_colonna: bool) -> PackedFloat32Array:
	var n := r.size.x if per_colonna else r.size.y
	var m := r.size.y if per_colonna else r.size.x
	var out := PackedFloat32Array()
	out.resize(n)
	for i in n:
		var c := 0
		for j in range(0, m, 2):
			var p := Vector2i(r.position.x + i, r.position.y + j) if per_colonna else Vector2i(r.position.x + j, r.position.y + i)
			if img.get_pixelv(p).get_luminance() > CHIARO:
				c += 1
		out[i] = float(c) / (m / 2.0)
	return out

## Prima le due righe di riquadri, poi in ognuna le colonne, poi per ogni riquadro il suo alto e basso esatti.
static func _riquadri(img: Image) -> Array:
	var tutto := Rect2i(Vector2i.ZERO, img.get_size())
	var out := []
	for rb in _bande(_quote(img, tutto, false), img.get_height() / 10):
		var fascia := Rect2i(0, rb[0], img.get_width(), rb[1] - rb[0])
		for cb in _bande(_quote(img, fascia, true), img.get_width() / 20):
			var col := Rect2i(cb[0], rb[0], cb[1] - cb[0], rb[1] - rb[0])
			var vert := _bande(_quote(img, col, false), col.size.y / 2)
			var y0: int = rb[0] + (vert[0][0] if vert.size() == 1 else 0)
			var y1: int = rb[0] + (vert[0][1] if vert.size() == 1 else rb[1] - rb[0])
			out.append(Rect2i(cb[0], y0, cb[1] - cb[0], y1 - y0))
	return out
