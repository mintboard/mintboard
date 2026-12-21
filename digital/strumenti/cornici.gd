extends SceneTree
## M47.6: le cornici di carta del catalogo (Stile.STILI_CARTE) come template dell'editor di carte della dashboard.
## Con finestra (serve il rendering): godot --path digital -s res://strumenti/cornici.gd -- --scrivi
## Per ogni stile la cornice vuota a 630×880 (le unità dell'editor) → componenti/carte/cornici/<stile>.png; dove vanno
## nome, illustrazione, tipo, testo e costo si misura disegnando la carta con e senza ognuno: la differenza è il suo posto,
## il colore più frequente della differenza è il colore del testo → componenti/carte/cornici/cornici.json.

const Stile = preload("res://interfaccia/stile.gd")
const W := 630
const H := 880
const COLORI := {"classica": "#A8322A", "dominion": "#8C5A3C", "magic": "#A8322A", "hearthstone": "#B5462E", "schizzo": "#A8322A",
	"minimale": "#E86A2C", "progetto": "#3E7D3A", "scheda": "#5E8A5A", "avventura": "#8E2F3A", "fazioni": "#1F2E5A", "duello": "#B8402F",
	"due_meta": "#4A3F6B", "potenziato": "#3D5FA8", "centrale": "#6B4A2E", "luogo": "#2E6F9E"}
const NOME_LUNGO := "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM"
const TESTO_LUNGO := "Mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm mmmm"

class Foglio extends Control:
	var carta: Dictionary
	var stile_mod
	func _draw() -> void:
		stile_mod.carta(self, Rect2(Vector2.ZERO, Vector2(630, 880)), carta)

var vp: SubViewport
var fo: Foglio

func _init() -> void:
	if not "--scrivi" in OS.get_cmdline_user_args():   # scrive nel repo solo se lo chiedi
		print("Questo script riscrive componenti/carte/cornici/ (PNG e cornici.json): rilancialo con -- --scrivi")
		quit(2)
		return
	DirAccess.make_dir_recursive_absolute("res://componenti/carte/cornici")
	var magenta := Image.create(64, 64, false, Image.FORMAT_RGBA8)
	magenta.fill(Color("#FF00FF"))
	magenta.save_png("user://cornici-magenta.png")
	Stile.risorse = {"monete": {"colore": "#D9B44A", "forma": "moneta"}}
	vp = SubViewport.new()
	vp.size = Vector2i(W, H)
	vp.transparent_bg = true
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	fo = Foglio.new()
	fo.stile_mod = Stile
	fo.size = Vector2(W, H)
	vp.add_child(fo)
	root.add_child(vp)
	var nomi := {}
	for c in (JSON.parse_string(FileAccess.get_file_as_string("res://componenti/catalogo.json")) as Dictionary).get("carte", []):
		nomi[str(c.id)] = str(c.nome)
	# gli stili già nel file (anche ritoccati a mano da Design, es. la moneta dell'avventura) restano com'erano, nello stesso
	# ordine: rilanciare lo script aggiunge solo gli stili nuovi, non cancella le correzioni
	var prima: Dictionary = {}
	if FileAccess.file_exists("res://componenti/carte/cornici/cornici.json"):
		var pj = JSON.parse_string(FileAccess.get_file_as_string("res://componenti/carte/cornici/cornici.json"))
		if pj is Dictionary:
			prima = _interi(pj.get("cornici", {}))
	var out := prima.duplicate(true)
	for st in Stile.STILI_CARTE:
		var base := {"stile": st, "colore": COLORI.get(st, "#2547D0"), "titolo": " ", "testo": "", "tipo": ""}
		var vuota: Image = await _disegna(base)
		if vuota == null:
			quit(1)
			return
		vuota.save_png("res://componenti/carte/cornici/%s.png" % st)
		if prima.has(st):   # già nel file (misurato o ritoccato da Design): resta com'è, si rifà solo il PNG
			continue
		# con l'illustrazione già dentro: senza, molti stili disegnano nella finestra l'iniziale del titolo e la misura del nome la prende
		var piena_c := base.duplicate()
		piena_c["immagine"] = "user://cornici-magenta.png"
		var piena: Image = await _disegna(piena_c)
		var layout := {}
		for k in ["arte", "nome", "tipo", "testo", "costo"]:
			var c := (base if k == "arte" else piena_c).duplicate()
			match k:
				"arte": c["immagine"] = "user://cornici-magenta.png"
				"nome": c["titolo"] = NOME_LUNGO
				"tipo": c["tipo"] = "MMMMMMMMMMMMMMMMMMMMMMMM"
				"testo": c["testo"] = TESTO_LUNGO
				"costo": c["costo"] = 4
			var r = _differenza(vuota if k == "arte" else piena, await _disegna(c), k != "arte" and k != "costo")
			if r != null and k in ["nome", "tipo"]:
				# il testo lunghissimo si rimpicciolisce per stare nella fascia: dà la larghezza; l'altezza, il colore e
				# l'allineamento vengono da un testo di lunghezza normale
				var cn := piena_c.duplicate()
				cn["titolo" if k == "nome" else "tipo"] = "Drago di brace" if k == "nome" else "Creatura · Drago"
				var rn = _differenza(piena, await _disegna(cn), true)
				if rn != null:
					var cy: float = rn.y + rn.h / 2.0
					var alto := maxf(rn.h * 1.5, 28.0)
					r = rn.merged({"x": r.x, "w": r.w, "y": int(cy - alto / 2), "h": int(alto)}, true)
			# shortcut: gli stili che ridisegnano tutto quando cambia il titolo (schizzo, numerata) non si misurano così; restano a Design
			if r != null and k != "arte" and r.h > H * 0.4:
				r = null
			if r != null:
				layout[k] = r
		out[st] = {"nome": nomi.get(st, st.capitalize()), "file": "%s.png" % st, "layout": layout}
		print("%s: %s" % [st, JSON.stringify(layout)])
	var f := FileAccess.open("res://componenti/carte/cornici/cornici.json", FileAccess.WRITE)
	f.store_string(JSON.stringify({"cornici": out}, "  ", false) + "\n")
	f.close()
	print("CORNICI " + JSON.stringify({"ok": true, "stili": out.size()}))
	quit(0)

## Il JSON letto dà numeri decimali (92 → 92.0): si rimettono interi, così riscrivere il file non cambia nulla.
static func _interi(v):
	if v is Dictionary:
		for k in v:
			v[k] = _interi(v[k])
	elif v is Array:
		for i in v.size():
			v[i] = _interi(v[i])
	elif v is float and v == floorf(v):
		return int(v)
	return v

func _disegna(c: Dictionary) -> Image:
	fo.carta = c
	fo.queue_redraw()
	for i in 4:
		await process_frame
	var img := vp.get_texture().get_image()
	img.convert(Image.FORMAT_RGBA8)
	return img

## Il riquadro dei pixel che cambiano (in unità dell'editor) e, per i testi, il colore più frequente tra quelli cambiati
## e l'allineamento (centrato se il riquadro sta a metà carta).
func _differenza(a: Image, b: Image, con_colore: bool):
	var box := Rect2i()
	var primo := true
	var conta := {}
	for y in range(0, H, 2):
		for x in range(0, W, 2):
			var p := a.get_pixel(x, y)
			var q := b.get_pixel(x, y)
			if maxf(absf(p.r - q.r), maxf(absf(p.g - q.g), maxf(absf(p.b - q.b), absf(p.a - q.a)))) > 0.12:
				box = Rect2i(x, y, 2, 2) if primo else box.expand(Vector2i(x + 2, y + 2))
				primo = false
				if con_colore:
					var k := Color(snappedf(q.r, 0.125), snappedf(q.g, 0.125), snappedf(q.b, 0.125)).to_html(false)
					conta[k] = int(conta.get(k, 0)) + 1
	if primo:
		return null
	var r := {"x": box.position.x, "y": box.position.y, "w": box.size.x, "h": box.size.y}
	if con_colore and not conta.is_empty():
		var migliore := ""
		for k in conta:
			if migliore == "" or conta[k] > conta[migliore]:
				migliore = k
		r["colore"] = "#" + migliore
		if absf(box.get_center().x - W / 2.0) < W * 0.04:
			r["allinea"] = "centro"
	return r
