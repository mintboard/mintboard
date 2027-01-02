extends RefCounted
## Lo stile della Digital version: tema dell'interfaccia e disegno delle carte (napoletane, francesi, del gioco).
## Una carta è un Dictionary: {seme, valore} per i mazzi classici, {titolo, testo, colore, costo} per le carte del gioco,
## {coperta: true} per una carta di cui si vede solo il dorso (con "dorso": immagine, il suo; altrimenti quello del mazzo).

const Lingua = preload("res://interfaccia/lingua.gd")

# ---------- la cornice (richiesta 22): gli stessi colori dello studio (dashboard/public/style.css), chiaro e scuro ----------
const CHIARO := {"bg": Color("#FFFFFF"), "surface": Color("#FFFFFF"), "sunk": Color("#F4F4F5"), "hover": Color("#F0F0F1"), "active": Color("#EBEBEC"),
	"border": Color("#E7E7E9"), "border_strong": Color("#D4D4D8"), "text": Color("#0B0B0C"), "muted": Color("#636369"), "faint": Color("#8E8E94"),
	"ink": Color("#0B0B0C"), "on_ink": Color("#FFFFFF"), "accent": Color("#0A7B63"), "accent_soft": Color("#E6F7F1"),
	"accent_hover": Color("#086652"), "accent_active": Color("#06523F"), "on_accent": Color("#FFFFFF"),   # M65: menta al posto del menta
	"ok": Color("#3D7A12"), "ok_soft": Color("#EEF6E7"), "warn": Color("#A16207"), "warn_soft": Color("#FBF5E6"), "err": Color("#B91C1C"), "err_soft": Color("#FDEEEE"),
	"scrim": Color(0, 0, 0, 0.35), "ombra": Color(0.043, 0.043, 0.047, 0.16)}
const SCURO := {"bg": Color("#0B0B0C"), "surface": Color("#141416"), "sunk": Color("#18181B"), "hover": Color("#1C1C1F"), "active": Color("#232327"),
	"border": Color("#242428"), "border_strong": Color("#34343A"), "text": Color("#EDEDEF"), "muted": Color("#A0A0A8"), "faint": Color("#76767E"),
	"ink": Color("#EDEDEF"), "on_ink": Color("#0B0B0C"), "accent": Color("#5EE0B4"), "accent_soft": Color("#10241D"),
	"accent_hover": Color("#7DE8C4"), "accent_active": Color("#43C99C"), "on_accent": Color("#0B0B0C"),
	"ok": Color("#9ED36A"), "ok_soft": Color("#16220F"), "warn": Color("#E2B85C"), "warn_soft": Color("#241E10"), "err": Color("#F08A8A"), "err_soft": Color("#2A1515"),
	"scrim": Color(0, 0, 0, 0.35), "ombra": Color(0, 0, 0, 0.7)}
static var ui: Dictionary = CHIARO   # la tavolozza attiva: l'unica fonte dei colori dell'interfaccia
static var scuro := false

# ---------- il piano (mondo del gioco): non cambia con chiaro/scuro ----------
const PIANO_TESTO := Color("#F4EFE6")
const PIANO_TENUE := Color("#B8B0A2")
const PIANO_ORO := Color("#E2B84A")
const FONDO_TAVOLO := Color("#15120F")   # il piano quando il gioco non ha tema
const PIANO_PANNELLO := Color(0.09, 0.075, 0.06, 0.92)
const CARTA_SCURA := Color("#1B140C")   # inchiostro carta: testo sulle carte chiare, fondo delle carte scure
const SEMI_NAP := {"Coppe": Color("#C0392B"), "Denari": Color("#C9962B"), "Spade": Color("#2E5E9E"), "Bastoni": Color("#3E7D3A")}
const SEMI_FR := {"Cuori": Color("#C0142B"), "Quadri": Color("#C0142B"), "Fiori": Color("#151515"), "Picche": Color("#151515")}

## I caratteri dello studio: Schibsted Grotesk per il testo, Geist Mono per numeri e Label.
static func font_ui(peso := 400) -> Font:
	return font("schibsted-grotesk-latin-%d-normal" % peso)

static func font_mono(peso := 400) -> Font:
	return font("geist-mono-latin-%d-normal" % peso)

## Una volta all'avvio: il carattere di base diventa Schibsted Grotesk (anche per ciò che il motore scrive sul piano);
## i simboli che non ha (★ ⚔) arrivano dal carattere di Godot.
static var _base_pronta := false
static func prepara_caratteri() -> void:
	if _base_pronta:
		return
	_base_pronta = true
	var godot := ThemeDB.fallback_font
	var ff := _carica_font("res://fonts/schibsted-grotesk-latin-400-normal.woff2")
	if ff:
		ff.fallbacks = [godot]
		ThemeDB.fallback_font = ff

## Il file grezzo (in sviluppo); nell'export il font c'è solo come risorsa importata.
static func _carica_font(p: String) -> FontFile:
	if FileAccess.file_exists(p):
		var ff := FontFile.new()
		if ff.load_dynamic_font(p) == OK:
			return ff
	if ResourceLoader.exists(p):
		var res = load(p)
		if res is FontFile:
			return (res as FontFile).duplicate()   # una copia: i fallbacks non toccano la risorsa condivisa
	return null

static func imposta_scuro(on: bool) -> void:
	scuro = on
	ui = _tavolozza(SCURO if on else CHIARO)

# ---------- la veste (M76): "interfaccia": "<id>" in aspetto.json, catalogo componenti/interfacce/ ----------
const VESTI := "res://componenti/interfacce/"
static var veste := {}       # la voce di interfacce.json; vuota = Mintboard, piatta come sempre
static var materiale := {}   # la voce di materiali.json: il fondo dietro ai pannelli, anche senza veste

## Dopo il caricamento del gioco; un id sconosciuto (o un catalogo che manca) resta Mintboard, mai un errore.
static func scegli_veste(id: String, id_materiale := "") -> void:
	veste = _voce("interfacce.json", "vesti", id)
	materiale = _voce("materiali.json", "materiali", id_materiale)
	imposta_scuro(scuro)

static func _voce(file: String, lista: String, id: String) -> Dictionary:
	if id == "" or not FileAccess.file_exists(VESTI + file):
		return {}
	var d = JSON.parse_string(FileAccess.get_file_as_string(VESTI + file))
	for v in (d.get(lista, []) if d is Dictionary else []):
		if v is Dictionary and str(v.get("id", "")) == id:
			return v
	return {}

## Un valore {chiaro, scuro} del catalogo nel modo di adesso.
static func _modo(d, senza: Color) -> Color:
	return Color(str(d.get("scuro" if scuro else "chiaro", ""))) if d is Dictionary and d.has("scuro" if scuro else "chiaro") else senza

static func _img_pezzo(nome: String) -> Texture2D:
	var p: Dictionary = (veste.get("pezzi", {}) as Dictionary).get(nome, {})
	var file := str(p.get("file_scuro", p.get("file", ""))) if scuro else str(p.get("file", ""))
	return texture(VESTI + "%s/%s" % [veste.id, file]) if file != "" else null

## L'immagine che si ripete dietro ai pannelli: il materiale scelto, se no la trama della veste. null = fondo piatto.
static func fondo() -> Texture2D:
	return texture(VESTI + "materiali/" + str(materiale.file)) if not materiale.is_empty() else _img_pezzo("trama")

static var _medie := {}
## Il colore al centro di un'immagine: i riquadri piatti disegnati a mano prendono questo e si accordano con la veste.
static func _centro_di(tex: Texture2D, senza: Color) -> Color:
	if tex == null:
		return senza
	if not _medie.has(tex):
		var i := tex.get_image()
		if i.is_compressed():
			i.decompress()
		var m := i.get_region(Rect2i(i.get_size() / 4, i.get_size() / 2))
		m.resize(1, 1, Image.INTERPOLATE_LANCZOS if m.get_width() < 2 else Image.INTERPOLATE_BILINEAR)
		_medie[tex] = Color(m.get_pixel(0, 0), 1.0)
	return _medie[tex]

## La tavolozza con la veste: superfici dal centro dei pezzi, testo e tinte dal catalogo. Tutto ciò che legge Stile.ui si veste così.
static func _tavolozza(base: Dictionary) -> Dictionary:
	if veste.is_empty():
		return base
	var u := base.duplicate()
	u.surface = _centro_di(_img_pezzo("pannello"), base.surface)
	u.bg = u.surface
	u.sunk = _centro_di(_img_pezzo("incassato"), base.sunk)
	u.text = _modo(veste.get("testo"), base.text)
	u.muted = u.text.lerp(u.surface, 0.2)
	u.faint = u.text.lerp(u.surface, 0.3)
	u.hover = u.surface.lerp(u.text, 0.1)
	u.active = u.surface.lerp(u.text, 0.16)
	u.border = u.surface.lerp(u.text, 0.22)
	u.border_strong = u.surface.lerp(u.text, 0.42)
	var primario: Dictionary = (veste.get("tinte", {}) as Dictionary).get("primario", {})
	u.ink = _modo(primario, base.ink)
	u.on_ink = _modo(primario.get("testo"), base.on_ink)
	if not scuro:   # il menta sulle superfici colorate resta leggibile (4,5:1)
		u.accent = base.accent_hover
		u.accent_hover = base.accent_active
	return u

## Il pezzo della veste come scatola a nove parti; null se la veste non lo ha. contenuto: i margini del testo, se diversi dal catalogo.
static func _pezzo(nome: String, contenuto := [], tinta := Color.WHITE) -> StyleBoxTexture:
	var tex := _img_pezzo(nome)
	if tex == null:
		return null
	var p: Dictionary = veste.pezzi[nome]
	var b := StyleBoxTexture.new()
	b.texture = tex
	b.modulate_color = tinta
	var m: Array = p.get("margini", [0, 0, 0, 0])
	var c: Array = contenuto if not contenuto.is_empty() else p.get("contenuto", m)
	for i in 4:
		b.set_texture_margin([SIDE_LEFT, SIDE_TOP, SIDE_RIGHT, SIDE_BOTTOM][i], float(m[i]))
		b.set_content_margin([SIDE_LEFT, SIDE_TOP, SIDE_RIGHT, SIDE_BOTTOM][i], float(c[i]))
	return b

## Mette i pezzi della veste nel tema già pronto: quello che la veste non ha resta piatto, con i colori della tavolozza.
static func _vesti(t: Theme) -> void:
	var metti := func(stato: String, tipo: String, b: StyleBox) -> void:
		if b:
			t.set_stylebox(stato, tipo, b)
	for k in ["PanelContainer", "Panel", "Sollevato", "PopupPanel"]:
		metti.call("panel", k, _pezzo("pannello"))
	metti.call("panel", "PopupMenu", _pezzo("pannello", [20, 18, 20, 18]))
	metti.call("panel", "Dialogo", _pezzo("dialogo"))
	metti.call("panel", "Foglietto", _pezzo("foglietto"))
	metti.call("panel", "Barra", _pezzo("incassato", [16, 0, 16, 0]))   # bassa: la cornice sottile lascia posto ai bottoni
	metti.call("panel", "Segmentate", _pezzo("incassato", [7, 7, 7, 7]))
	metti.call("panel", "Chip", _pezzo("scheda", [10, 3, 10, 3]))
	metti.call("panel", "Pillola", _pezzo("scheda", [12, 5, 12, 5]))
	metti.call("panel", "PillolaTurno", _pezzo("bottone", [12, 5, 12, 5], ui.surface.lerp(ui.accent, 0.35)))
	metti.call("panel", "TooltipPanel", _pezzo("didascalia"))
	t.set_color("font_color", "TooltipLabel", _modo((veste.get("pezzi", {}) as Dictionary).get("didascalia", {}).get("testo"), ui.on_ink))
	for k in ["LineEdit", "OptionButton", "TextEdit"]:
		for st in ["normal", "hover", "pressed"]:
			metti.call(st, k, _pezzo("incassato", [16, 10, 16, 10]))
	var tinte: Dictionary = veste.get("tinte", {})
	var stati := {"normal": 0.0, "hover": 0.12, "pressed": -0.12, "hover_pressed": -0.12, "disabled": 0.0}
	for k in ["Button", "Piccolo", "Icona", "Primario", "PrimarioPiccolo"]:
		var tn: Dictionary = tinte.get("primario" if k.begins_with("Primario") else "bottone", {})
		var tinta := _modo(tn, ui.surface)
		for st in stati:
			var x: float = stati[st]
			var c := tinta.lightened(x) if x > 0 else tinta.darkened(-x)
			var y := 6 if k in ["Piccolo", "Icona", "PrimarioPiccolo"] else 10
			var lato := 9 if k == "Icona" else 13 if y == 6 else 18
			var giu := 2 if x < 0 else 0   # premuto: 2 px più in basso
			metti.call(st, k, _pezzo("bottone-icona" if k == "Icona" else "bottone", [lato, y + giu, lato, y - giu], Color(c, 0.45 if st == "disabled" else 1.0)))
		var testo := _modo(tn.get("testo"), ui.text)
		for c in ["font_color", "font_focus_color", "font_pressed_color", "font_hover_pressed_color", "font_hover_color"]:
			t.set_color(c, k, testo)
		for c in ["icon_normal_color", "icon_focus_color", "icon_pressed_color", "icon_hover_color"]:
			t.set_color(c, k, Color.WHITE)
		t.set_color("font_disabled_color", k, Color(testo, 0.55))
	for st in stati:
		metti.call(st, "TabAttiva", _pezzo("scheda", [8, 5, 8, 5]))
		var piatta := StyleBoxFlat.new()   # larga come quella attiva; 8 px, perché la cornice toglie posto sul telefono
		piatta.bg_color = Color(ui.hover, 1.0 if st == "hover" else 0.0)
		piatta.set_corner_radius_all(4)
		piatta.content_margin_left = 8
		piatta.content_margin_right = 8
		piatta.content_margin_top = 5
		piatta.content_margin_bottom = 5
		t.set_stylebox(st, "Tab", piatta)
	metti.call("panel", "PillolaInk", _pezzo("bottone", [14, 7, 14, 7], ui.ink))

static func _box(bg: Color, bordo: Color, raggio: int, mx := 16, my := 8) -> StyleBoxFlat:
	var b := StyleBoxFlat.new()
	b.bg_color = bg
	b.border_color = bordo
	b.set_border_width_all(1 if bordo.a > 0 else 0)
	b.set_corner_radius_all(raggio)
	b.content_margin_left = mx
	b.content_margin_right = mx
	b.content_margin_top = my
	b.content_margin_bottom = my
	b.anti_aliasing = true
	return b

## L'anello del focus: menta, 2 px, a 2 px di distanza.
static func _anello(raggio: int) -> StyleBoxFlat:
	var b := StyleBoxFlat.new()
	b.draw_center = false
	b.border_color = _modo(veste.get("focus"), ui.accent)
	b.set_border_width_all(2)
	b.set_expand_margin_all(2)
	b.set_corner_radius_all(raggio + 2 if veste.is_empty() else mini(raggio, 9) + 2)
	return b

## Il Theme della Digital version, dalla tavolozza attiva (Stile.ui): gli stessi componenti dello studio.
static func tema() -> Theme:
	var u := ui
	var t := Theme.new()
	t.default_font = font_ui(400)
	t.default_font_size = 16
	t.set_stylebox("panel", "PanelContainer", _box(u.surface, u.border, 14, 16, 14))
	t.set_stylebox("panel", "Panel", _box(u.surface, u.border, 14, 16, 14))
	# bottoni: default (superficie e bordo deciso), Primario (inchiostro), Ghost, Barra (piccolo), Icona
	var varianti := {
		"Button": [u.surface, u.border_strong, u.hover, u.text, 99, 18, 10],
		"Primario": [u.ink, u.ink, u.ink.lerp(u.bg, 0.14), u.on_ink, 99, 18, 10],
		"Ghost": [Color(0, 0, 0, 0), Color(0, 0, 0, 0), u.hover, u.muted, 99, 13, 6],
		"Piccolo": [u.surface, u.border_strong, u.hover, u.text, 99, 13, 6],
		"PrimarioPiccolo": [u.ink, u.ink, u.ink.lerp(u.bg, 0.14), u.on_ink, 99, 13, 6],
		"Icona": [Color(0, 0, 0, 0), u.border_strong, u.hover, u.text, 9, 9, 6],
		"Tab": [Color(0, 0, 0, 0), Color(0, 0, 0, 0), u.hover, u.muted, 99, 13, 5],
		"TabAttiva": [u.surface, Color(0, 0, 0, 0), u.surface, u.text, 99, 13, 5],
	}
	for k in varianti:
		var d: Array = varianti[k]
		if k != "Button":
			t.set_type_variation(k, "Button")
		t.set_stylebox("normal", k, _box(d[0], d[1], d[4], d[5], d[6]))
		t.set_stylebox("hover", k, _box(d[2], d[1] if k != "Ghost" else d[2], d[4], d[5], d[6]))
		t.set_stylebox("pressed", k, _box(d[2], d[1] if k != "Ghost" else d[2], d[4], d[5], d[6]))
		t.set_stylebox("hover_pressed", k, _box(d[2], d[1] if k != "Ghost" else d[2], d[4], d[5], d[6]))
		var dis := _box(d[0], d[1], d[4], d[5], d[6])
		dis.bg_color.a *= 0.4
		dis.border_color.a *= 0.4
		t.set_stylebox("disabled", k, dis)
		t.set_stylebox("focus", k, _anello(d[4]))
		var testo: Color = d[3]
		for c in ["font_color", "font_focus_color", "font_pressed_color", "font_hover_pressed_color"]:
			t.set_color(c, k, testo)
		t.set_color("font_hover_color", k, u.text if k in ["Ghost", "Tab"] else testo)
		t.set_color("font_disabled_color", k, Color(testo, 0.4))
		t.set_font("font", k, font_ui(500))
		t.set_font_size("font_size", k, 14 if k in ["Piccolo", "PrimarioPiccolo", "Ghost", "Tab", "TabAttiva"] else 15)
	t.set_stylebox("panel", "Segmentate", _box(u.sunk, Color(0, 0, 0, 0), 99, 3, 3))
	t.set_type_variation("Segmentate", "PanelContainer")
	# il pannello sopra l'illustrazione: superficie piena con l'ombra sollevata
	var sol := _box(u.surface, u.border, 14, 16, 12)
	sol.shadow_color = u.ombra
	sol.shadow_size = 18
	sol.shadow_offset = Vector2(0, 8)
	t.set_stylebox("panel", "Sollevato", sol)
	t.set_type_variation("Sollevato", "PanelContainer")
	t.set_stylebox("panel", "Barra", _box(u.bg, Color(0, 0, 0, 0), 0, 16, 0))
	t.set_type_variation("Barra", "PanelContainer")
	t.set_stylebox("panel", "Incassato", _box(u.sunk, Color(0, 0, 0, 0), 0, 14, 14))
	t.set_type_variation("Incassato", "PanelContainer")
	t.set_stylebox("panel", "Chip", _box(u.sunk, Color(0, 0, 0, 0), 99, 10, 3))
	t.set_type_variation("Chip", "PanelContainer")
	t.set_stylebox("panel", "Pillola", _box(Color(0, 0, 0, 0), u.border, 99, 12, 5))
	t.set_type_variation("Pillola", "PanelContainer")
	t.set_stylebox("panel", "PillolaTurno", _box(Color(0, 0, 0, 0), u.text, 99, 12, 5))
	t.set_type_variation("PillolaTurno", "PanelContainer")
	t.set_stylebox("panel", "PillolaInk", _box(u.ink, u.ink, 99, 14, 7))
	t.set_type_variation("PillolaInk", "PanelContainer")
	var dlg := _box(u.surface, u.border, 16, 24, 22)
	dlg.shadow_color = u.ombra
	dlg.shadow_size = 24
	dlg.shadow_offset = Vector2(0, 12)
	t.set_stylebox("panel", "Dialogo", dlg)
	t.set_type_variation("Dialogo", "PanelContainer")
	t.set_stylebox("panel", "PopupMenu", _box(u.surface, u.border, 12, 6, 6))
	var pp := _box(u.surface, u.border, 12, 12, 8)
	pp.shadow_color = u.ombra
	pp.shadow_size = 18
	pp.shadow_offset = Vector2(0, 8)
	t.set_stylebox("panel", "PopupPanel", pp)
	t.set_stylebox("hover", "PopupMenu", _box(u.hover, Color(0, 0, 0, 0), 8, 8, 4))
	for c in ["font_color", "font_hover_color"]:
		t.set_color(c, "PopupMenu", u.text)
	t.set_color("font_disabled_color", "PopupMenu", u.faint)
	t.set_font("font", "PopupMenu", font_ui(400))
	t.set_font_size("font_size", "PopupMenu", 14)
	# testi
	t.set_color("font_color", "Label", u.text)
	t.set_color("default_color", "RichTextLabel", u.text)
	t.set_font("normal_font", "RichTextLabel", font_ui(400))
	t.set_font("bold_font", "RichTextLabel", font_ui(500))
	t.set_font("mono_font", "RichTextLabel", font_mono(400))
	t.set_type_variation("Attenuato", "Label")
	t.set_color("font_color", "Attenuato", u.muted)
	t.set_type_variation("Tenue", "Label")
	t.set_color("font_color", "Tenue", u.faint)
	t.set_type_variation("Etichetta", "Label")   # la Label dello studio: mono 500 maiuscola, tenue
	t.set_font("font", "Etichetta", font_mono(500))
	t.set_font_size("font_size", "Etichetta", 12)
	t.set_color("font_color", "Etichetta", u.faint)
	t.set_type_variation("SuInk", "Label")
	t.set_color("font_color", "SuInk", u.on_ink)
	t.set_type_variation("Mono", "Label")
	t.set_font("font", "Mono", font_mono(500))
	t.set_type_variation("Titolo", "Label")
	t.set_font("font", "Titolo", font_ui(600))
	# campi e menu a tendina
	for k in ["LineEdit", "OptionButton", "TextEdit"]:
		t.set_stylebox("normal", k, _box(u.surface, u.border_strong, 10, 12, 9))
		t.set_stylebox("hover", k, _box(u.surface, u.border_strong, 10, 12, 9))
		t.set_stylebox("pressed", k, _box(u.surface, u.border_strong, 10, 12, 9))
		t.set_stylebox("focus", k, _box(Color(0, 0, 0, 0), u.accent, 10, 12, 9))
		for c in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
			t.set_color(c, k, u.text)
		t.set_color("font_placeholder_color", k, u.faint)
		t.set_color("caret_color", k, u.accent)
		t.set_color("selection_color", k, u.accent_soft)
	t.set_type_variation("Codice", "LineEdit")
	t.set_font("font", "Codice", font_mono(400))
	t.set_color("font_color", "CheckButton", u.text)
	t.set_color("font_hover_color", "CheckButton", u.text)
	t.set_color("font_pressed_color", "CheckButton", u.text)
	t.set_stylebox("focus", "CheckButton", _anello(9))
	t.set_color("font_color", "TooltipLabel", u.on_ink)
	t.set_stylebox("panel", "TooltipPanel", _box(u.ink, u.ink, 8, 10, 6))
	t.set_stylebox("separator", "HSeparator", _linea(u.border))
	t.set_constant("separation", "HSeparator", 1)
	t.set_type_variation("Foglietto", "PanelContainer")
	if not veste.is_empty():
		_vesti(t)
	if fondo():   # l'area attorno al tavolo: si vede la trama
		var vuoto := StyleBoxEmpty.new()
		vuoto.set_content_margin_all(14)
		t.set_stylebox("panel", "Incassato", vuoto)
	return t

## Un rettangolo con gli angoli arrotondati, come poligono (per immagini e cornici ritagliate).
static func arrotondato(r: Rect2, raggio: float) -> PackedVector2Array:
	var pts := PackedVector2Array()
	var centri := [r.position + Vector2(raggio, raggio), Vector2(r.end.x - raggio, r.position.y + raggio), r.end - Vector2(raggio, raggio), Vector2(r.position.x + raggio, r.end.y - raggio)]
	for k in 4:
		for a in 7:
			var th := PI + k * 0.5 * PI + a / 6.0 * 0.5 * PI
			pts.append(centri[k] + Vector2(cos(th), sin(th)) * raggio)
	return pts

static func _linea(c: Color) -> StyleBoxLine:
	var l := StyleBoxLine.new()
	l.color = c
	l.thickness = 1
	return l

static func etichetta(padre: Node, testo: String, dim := 16, colore = null, variante := "") -> Label:
	var l := Label.new()
	l.text = testo
	l.add_theme_font_size_override("font_size", dim)
	if colore != null:
		l.add_theme_color_override("font_color", colore)
	if variante != "":
		l.theme_type_variation = variante
	padre.add_child(l)
	return l

## variante: "" (default), "Primario", "Ghost", "Piccolo", "PrimarioPiccolo", "Icona".
static func bottone(padre: Node, testo: String, azione: Callable, primario = false) -> Button:
	var b := Button.new()
	b.text = testo
	b.focus_mode = Control.FOCUS_ALL   # i comandi prendono il focus (anello menta); i gesti sul piano no
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	b.custom_minimum_size.y = 36
	b.size_flags_vertical = Control.SIZE_SHRINK_CENTER   # nelle barre non si allunga all'altezza della riga
	if primario is bool and primario:
		b.theme_type_variation = "Primario"
	elif primario is String:
		b.theme_type_variation = primario
	b.pressed.connect(preload("res://interfaccia/suoni.gd").suona.bind("bottone"))
	b.pressed.connect(azione)
	padre.add_child(b)
	return b

# ---------- carte ----------

## Lo stile delle carte del gioco (aspetto.json → "carte": {"stile": ..., "dorso": {colore, immagine}}); una carta
## può avere il suo "stile". Stili: classica · dominion · magic · hearthstone · schizzo (a mano) · minimale.
## Campi letti: titolo, testo, tipo (riga del tipo), colore, immagine, costo (numero o risorse), punti, attacco, difesa,
## icone (etichette in alto: nomi di risorse o simboli), requisito, attributi ({nome: valore}), potere_colore,
## abilita ([{icona, testo, colore}]), fazione, valore, valore2, citta ([da, a]), catena.
## Altri stili: progetto · scheda · avventura · fazioni · numerata · duello · biglietto · due_meta · potenziato.
## due_meta (Gloomhaven, War of the Ring): iniziativa, sopra, sotto, perdita_sopra, perdita_sotto, livello.
## potenziato (Mage Knight): testo (effetto base), potenziato (effetto forte), colore_potenziato, di_lato.
const STILI_CARTE := ["classica", "dominion", "magic", "hearthstone", "schizzo", "minimale", "progetto", "scheda", "avventura", "fazioni", "numerata", "duello", "biglietto", "due_meta", "potenziato", "centrale", "bordi", "luogo", "illustrata"]
static var stile_carte := "classica"
static var semi_tradizionali := true   # false: un gioco a dati con semi suoi, anche se uno si chiama «Fiori» o «Spade»
static var carte_a_dati := false   # M81.4: carte di un gioco a dati senza uno stile scelto: numero grande, o il nome se non c'è numero
static var carte_finite := false   # M30.3: aspetto.json "carte": {"finite": true}, le immagini sono carte già impaginate (mockup)
static var veloce := false   # animazioni rapide (interruttore in partita)
static var vista3d = null    # vista 3D scelta in partita (null = quella di aspetto.json)
static var dorso := {}
## La trasformazione di chi disegna (una carta ruotata nel ventaglio o posata storta): le rotazioni interne delle carte
## (angoli capovolti, foglio storto) si compongono con questa invece di sostituirla. Chi ruota la rimette a IDENTITY.
static var trasf := Transform2D.IDENTITY
## M51.6: carte a due facce ({"retro": {immagine, nome, testo, …}}): chi guarda le gira in vista (F, Gira nel dettaglio).
## chiave della carta → {su: il retro è in alto, t0: ms d'inizio del giro di 200 ms}. Le regole girano la carta nello stato con gira_carta.
static var girate := {}
const GIRO_MS := 200.0
static func chiave_carta(c: Dictionary) -> String:
	var v: Dictionary = c.get("_it", c)
	return "%s#%s" % [v.get("id", v.get("titolo", v.get("nome", ""))), v.get("n", "")]
static func gira_in_vista(c: Dictionary) -> bool:
	if not c.get("retro") is Dictionary:
		return false
	var k := chiave_carta(c)
	girate[k] = {"su": not bool(girate.get(k, {}).get("su", false)), "t0": Time.get_ticks_msec() - (0.0 if not veloce else GIRO_MS)}
	return true
## Una carta si sta girando: chi la disegna ridisegna a ogni frame.
static func in_giro() -> bool:
	var ora := Time.get_ticks_msec()
	return girate.values().any(func(g): return ora - float(g.t0) < GIRO_MS)
static var _testo_verde := false   # la faccia potenziata di una carta a due facce: il testo si scrive in verde
static var _titolo_verde := ""     # e il titolo
const VERDE_FATTO := "#1F8A4C"

## Richiesta 17 (Dixit, Modern Art): l'immagine riempie la carta con un bordo sottile; al più una fascia piccola in basso
## ("artista" o il titolo) e un'icona in un angolo ("icona_tipo"). Senza immagine: il colore con la figura di ripiego.
static func _carta_illustrata(ci: CanvasItem, r: Rect2, c: Dictionary, col: Color, tex: Texture2D, alfa: float, f: Font) -> void:
	var w := r.size.x
	_rett(ci, r, Color("#14110E", alfa), w * 0.06)
	var dentro := r.grow(-w * 0.035)
	if tex:
		_immagine_in(ci, tex, dentro, alfa)
	else:
		_poligono_sfumato(ci, _punti_rett(dentro, w * 0.04), Color(col.lightened(0.15), alfa), Color(col.darkened(0.35), alfa))
		_ripiego = _simbolo_ripiego(c)
		simbolo_seme(ci, _ripiego if _ripiego != "" else "stella", dentro.get_center(), w * 0.22, Color(PIANO_TESTO, 0.5 * alfa))
	var fascia := str(c.get("artista", c.get("titolo", "")))
	var dim_f := _adatta(f, fascia, dentro.size.x * 0.85, int(w * 0.075))
	if fascia != "" and dim_f >= 11:   # sotto gli 11 px la fascia sparisce invece di rimpicciolire
		var fr := Rect2(Vector2(dentro.position.x, dentro.end.y - dim_f * 1.9), Vector2(dentro.size.x, dim_f * 1.9))
		_rett(ci, fr, Color(0, 0, 0, 0.55 * alfa), w * 0.02)
		_testo_c(ci, f, fascia, fr.get_center(), dim_f, Color(PIANO_TESTO, alfa))
	if str(c.get("icona_tipo", "")) != "":
		var qi := dentro.position + Vector2(w * 0.1, w * 0.1)
		_tondo(ci, qi, w * 0.075, Color(CARTA_SCURA, 0.85 * alfa), alfa)
		simbolo_seme(ci, str(c.icona_tipo), qi, w * 0.042, Color(PIANO_TESTO, alfa))
static func _ruota(ci: CanvasItem, pos: Vector2, ang: float, scala := Vector2.ONE) -> void:
	ci.draw_set_transform_matrix(trasf * Transform2D(ang, scala, 0.0, pos))
static func _ripristina(ci: CanvasItem) -> void:
	ci.draw_set_transform_matrix(trasf)

## Disegna una carta nel rettangolo r. evidenzia: bordo dorato (carta giocabile).
static func carta(ci: CanvasItem, r: Rect2, c: Dictionary, evidenzia := false, alfa := 1.0) -> void:
	if c.get("retro") is Dictionary:   # M51.6: la faccia in vista; a metà del giro (200 ms, si stringe in larghezza) cambia
		var gi: Dictionary = girate.get(chiave_carta(c), {"su": false, "t0": -1e9})
		var p := clampf((Time.get_ticks_msec() - float(gi.t0)) / GIRO_MS, 0.0, 1.0)
		var faccia := c.duplicate()
		faccia.erase("retro")
		if bool(gi.su) == (p >= 0.5):
			for k in c.retro:   # null = campo che c'è solo sull'altra faccia (Regole.gira_carta)
				if c.retro[k] == null:
					faccia.erase(k)
				else:
					faccia[k] = c.retro[k]
		if p >= 1.0:
			carta(ci, r, faccia, evidenzia, alfa)
			return
		var sx := maxf(absf(cos(p * PI)), 0.02)
		var prima_g := trasf
		trasf = trasf * Transform2D(0.0, Vector2(sx, 1.0), 0.0, Vector2(r.get_center().x * (1.0 - sx), 0.0))
		ci.draw_set_transform_matrix(trasf)
		carta(ci, r, faccia, evidenzia, alfa)
		trasf = prima_g
		ci.draw_set_transform_matrix(trasf)
		return
	# richiesta 17: "orizzontale": true (meraviglie di 7 Wonders Duel, indovina di Quacks) disegna la carta girata di 90°
	if bool(c.get("orizzontale", false)):
		var prima := trasf
		var cc := r.get_center()
		trasf = trasf * Transform2D(-PI / 2, cc) * Transform2D(0.0, -cc)
		ci.draw_set_transform_matrix(trasf)
		var c2 := c.duplicate()
		c2.erase("orizzontale")
		carta(ci, Rect2(cc - Vector2(r.size.y, r.size.x) / 2, Vector2(r.size.y, r.size.x)) if r.size.x > r.size.y else r, c2, evidenzia, alfa)
		trasf = prima
		ci.draw_set_transform_matrix(trasf)
		return
	# M22: "tappata": true, la carta in gioco girata di 90° in senso orario (Magic): ha pagato un costo o attivato un'abilità
	if bool(c.get("tappata", false)):
		var prima_t := trasf
		var ct := r.get_center()
		trasf = trasf * Transform2D(PI / 2, ct) * Transform2D(0.0, -ct)
		ci.draw_set_transform_matrix(trasf)
		var c4 := c.duplicate()
		c4.erase("tappata")
		carta(ci, r, c4, evidenzia, alfa)
		trasf = prima_t
		ci.draw_set_transform_matrix(trasf)
		return
	# richiesta 17: carta a due facce (Slay the Spire): "retro" è la faccia potenziata; con "girata": true si vede quella,
	# con il testo cambiato in verde
	if bool(c.get("girata", false)) and c.get("retro") is Dictionary:
		var c3 := c.duplicate()
		c3.merge(c.retro, true)
		c3.erase("girata")
		c3.erase("retro")
		_testo_verde = true
		_titolo_verde = str(c3.get("titolo", ""))
		carta(ci, r, c3, evidenzia, alfa)
		_testo_verde = false
		_titolo_verde = ""
		# il segno della faccia girata: una fascia verde di 2 px lungo il bordo alto
		_rett(ci, Rect2(r.position + Vector2(r.size.x * 0.08, 0), Vector2(r.size.x * 0.84, 2)), Color(VERDE_FATTO, alfa), 1)
		return
	var f := ThemeDB.fallback_font
	var raggio := r.size.x * 0.08
	var stile_c := str(c.get("stile", stile_carte))
	# hearthstone (arco), schizzo (foglio storto), fazioni (angoli tagliati) e centrale (quadrata) disegnano da soli sagoma e ombra
	var sagoma := r.size.x >= 120 and stile_c in ["hearthstone", "schizzo", "fazioni", "centrale"] and not bool(c.get("coperta", false)) and str(c.get("titolo", "")) != "" and not c.has("seme") and not c.get("domino") is Array
	if not sagoma:
		_rett(ci, Rect2(r.position + Vector2(3, 5), r.size), Color(0, 0, 0, 0.35 * alfa), raggio)
	if bool(c.get("coperta", false)):
		var tex_dorso := texture(str(c.get("dorso", dorso.get("immagine", ""))))   # M53.8: il dorso della carta (per regola) vince su quello del mazzo
		if tex_dorso:
			_rett(ci, r, Color("#1B140C", alfa), raggio)
			_immagine_in(ci, tex_dorso, r.grow(-r.size.x * 0.04), alfa)
			return
		if c.has("indizi"):
			_carta_coperta_indizi(ci, r, c, alfa)
			return
		var cd := Color(str(dorso.get("colore", "#7A1F24")))
		_rett(ci, r, Color(cd, alfa), raggio)
		var dentro := r.grow(-r.size.x * 0.09)
		_rett(ci, dentro, Color(cd.darkened(0.25), alfa), raggio * 0.6)
		var passo := r.size.x * 0.16
		var x := dentro.position.x
		while x < dentro.end.x:
			ci.draw_line(Vector2(x, dentro.position.y), Vector2(minf(x + dentro.size.y * 0.5, dentro.end.x), dentro.position.y + minf(dentro.size.y, (dentro.end.x - x) * 2)), Color(PIANO_ORO, 0.25 * alfa), 1.5)
			x += passo
		ci.draw_rect(dentro, Color(PIANO_ORO, 0.6 * alfa), false, 2.0)
		return
	if not sagoma:
		_rett(ci, r, Color("#FBF6EA", alfa), raggio)
		ci.draw_rect(r.grow(-r.size.x * 0.05), Color(0, 0, 0, 0.12 * alfa), false, 1.0)
	if c.get("domino") is Array:
		_domino(ci, r, c.domino, alfa)
		return
	var seme := str(c.get("seme", ""))
	var valore := str(c.get("valore", ""))
	var col: Color
	if SEMI_NAP.has(seme) and semi_tradizionali:
		col = SEMI_NAP[seme]
		_napoletana(ci, r, seme, valore, Color(col, alfa), f)
	elif SEMI_FR.has(seme) and semi_tradizionali:
		col = SEMI_FR[seme]
		_indice(ci, r, valore, Color(col, alfa), f)
		_simbolo(ci, seme, r.get_center(), r.size.x * 0.22, Color(col, alfa))
	else:
		col = Color(str(c.get("colore", "#2E6FD8")))
		var tex := texture(str(c.get("immagine", "")))
		if tex and bool(c.get("finita", carte_finite)):
			# M30.3: una carta già finita (mockup del designer) si mostra intera: niente ritaglio sui bordi, niente fasce sopra
			_rett(ci, r, Color("#1B140C", alfa), raggio)
			var ts := tex.get_size()
			var k := minf(r.size.x / ts.x, r.size.y / ts.y)
			ci.draw_texture_rect(tex, Rect2(r.get_center() - ts * k / 2.0, ts * k), false, Color(1, 1, 1, alfa))
			_sovrapposizioni(ci, r, c, alfa)
		elif carte_a_dati and not tex and not c.has("stile"):
			_carta_a_dati(ci, r, c, col, alfa, f)
		elif stile_c == "illustrata":
			_carta_illustrata(ci, r, c, col, tex, alfa, f)
			_sovrapposizioni(ci, r, c, alfa)
		elif stile_c in STILI_CARTE and (str(c.get("titolo", "")) != "" or c.has("valore") or c.has("citta") or c.has("numero")):
			_ripiego = _simbolo_ripiego(c)   # la figura da mettere nella finestra se la carta non ha illustrazione
			if r.size.x < 120 and not stile_c in ["numerata", "biglietto", "centrale", "bordi", "minimale"]:
				_carta_piccola(ci, r, c, stile_c, col, tex, alfa)   # in mano, piccola: il testo si legge sulla carta ingrandita
			else:
				_carta_stile(ci, r, c, stile_c, col, tex, alfa, f)
			_sovrapposizioni(ci, r, c, alfa)
		elif tex and str(c.get("titolo", "")) == "":
			# carta tutta illustrata: l'immagine copre la carta
			_immagine_in(ci, tex, r.grow(-r.size.x * 0.05), alfa)
		else:
			var testa := Rect2(r.position, Vector2(r.size.x, r.size.y * 0.2))
			_rett(ci, testa, Color(col, alfa), raggio)
			ci.draw_string(f, testa.position + Vector2(8, testa.size.y * 0.68), str(c.get("titolo", "")), HORIZONTAL_ALIGNMENT_LEFT, r.size.x - 34, int(r.size.x * 0.11), Color(1, 1, 1, alfa))
			if c.get("costo") is Dictionary:
				# costo in risorse (stile Everdell): icone e numeri in basso a sinistra
				var rr := r.size.x * 0.065
				var x0 := r.position.x + r.size.x * 0.06
				var y0 := r.end.y - rr * 1.8
				for k in c.costo:
					risorsa(ci, Vector2(x0 + rr, y0), rr, str(k))
					ci.draw_string(f, Vector2(x0 + rr * 2.2, y0 + rr * 0.5), str(c.costo[k]), HORIZONTAL_ALIGNMENT_LEFT, -1, int(rr * 1.6), Color(0.15, 0.13, 0.12, alfa))
					x0 += rr * 3.6
			elif c.has("costo"):
				ci.draw_circle(r.position + Vector2(r.size.x - 16, testa.size.y / 2), 12, Color("#1B1B1F", alfa))
				ci.draw_string(f, r.position + Vector2(r.size.x - 26, testa.size.y / 2 + 6), str(c.costo), HORIZONTAL_ALIGNMENT_CENTER, 20, 15, Color(1, 1, 1, alfa))
			var y_testo := testa.end.y + 20
			if tex:
				var arte := Rect2(Vector2(r.position.x + r.size.x * 0.07, testa.end.y + r.size.y * 0.03), Vector2(r.size.x * 0.86, r.size.y * 0.42))
				_immagine_in(ci, tex, arte, alfa)
				y_testo = arte.end.y + 18
			ci.draw_multiline_string(f, Vector2(r.position.x + 10, y_testo), str(c.get("testo", "")), HORIZONTAL_ALIGNMENT_LEFT, r.size.x - 20, int(r.size.x * 0.095), -1, Color(0.15, 0.13, 0.12, alfa))
			if c.has("punti"):
				# punti vittoria in basso a destra
				var pc := r.end - Vector2(r.size.x * 0.13, r.size.x * 0.13)
				ci.draw_circle(pc, r.size.x * 0.1, Color("#E2B84A", alfa))
				ci.draw_arc(pc, r.size.x * 0.1, 0, TAU, 24, Color("#8A6A1A", alfa), 1.5, true)
				var tp := str(c.punti)
				var dp := int(r.size.x * 0.12)
				ci.draw_string(f, pc + Vector2(-f.get_string_size(tp, HORIZONTAL_ALIGNMENT_LEFT, -1, dp).x / 2, dp * 0.36), tp, HORIZONTAL_ALIGNMENT_LEFT, -1, dp, Color("#1B140C", alfa))
	# M58.2: la fazione della carta (carte.json → opzioni) colora il bordo; un pastello chiaro tiene la tinta ma si satura e scurisce, per staccare dal fondo
	if c.has("fazione_colore"):
		var cf := Color.from_string(str(c.fazione_colore), Color.TRANSPARENT)
		var sbf := StyleBoxFlat.new()
		sbf.draw_center = false
		sbf.border_color = Color(Color.from_hsv(cf.h, maxf(cf.s, 0.5), 0.6) if cf.get_luminance() > 0.6 else cf, alfa * cf.a)
		sbf.set_border_width_all(maxi(2, int(r.size.x * 0.035)))
		sbf.set_corner_radius_all(int(raggio))
		sbf.anti_aliasing = true
		ci.draw_style_box(sbf, r)
	if evidenzia:
		var sb := StyleBoxFlat.new()
		sb.draw_center = false
		sb.border_color = Color(ui.accent, alfa)
		sb.set_border_width_all(4)
		sb.set_corner_radius_all(int(raggio + 3))
		sb.anti_aliasing = true
		ci.draw_style_box(sb, r.grow(4))

## Il tema visivo del gioco (aspetto.json → "tema": "<id>", asset in digital/temi/<id>/). Vuoto = nessun tema.
static var tema_visivo := ""

## Richiesta 21: con "tema": "su-misura" la voce è giochi/<g>/tema/tema.json e "riserva" è il tema del catalogo per gli
## asset che il gioco non ha ancora. Per i temi del catalogo tema_voce è la loro voce di temi.json.
static var tema_voce := {}
static var tema_riserva := ""

## Il percorso di un asset del tema: per "su-misura" prima la cartella tema/ del gioco (PNG o JPG), poi la riserva.
static func percorso_tema(nome: String) -> String:
	if tema_visivo == "":
		return ""
	if tema_visivo != "su-misura":
		return "res://temi/%s/%s" % [tema_visivo, nome]
	for p in [base.path_join("tema/" + nome), base.path_join("tema/" + nome.get_basename() + ".jpg")]:
		if FileAccess.file_exists(p) or ResourceLoader.exists(p):
			return p
	return "res://temi/%s/%s" % [tema_riserva, nome] if tema_riserva != "" else ""

## Un asset del tema ("ambiente.png", "ritagli/terreni-prato.png"…); null se non c'è tema o il file manca ancora.
static func da_tema(nome: String) -> Texture2D:
	var p := percorso_tema(nome)
	return texture(p) if p != "" else null

## Il velo scuro da stendere su un'immagine del tema perché il testo avorio del tavolo resti leggibile:
## nullo sulle immagini scure, fino a 0.6 su quelle chiare (un marmo bianco). Calcolato una volta per immagine.
static var _veli := {}
static func velo(tex: Texture2D, minimo := 0.0) -> float:
	if not _veli.has(tex):
		var img := tex.get_image()
		img.resize(24, 24)
		var l := 0.0
		for y in 24:
			for x in 24:
				l += img.get_pixel(x, y).get_luminance()
		_veli[tex] = l / 576.0
	return clampf((float(_veli[tex]) - 0.3) * 1.3, minimo, 0.6)

## L'immagine del terreno di una casella: il valore è il nome di un terreno del tema ("prato"), non un colore "#hex".
static func terreno(v) -> Texture2D:
	return da_tema("ritagli/terreni-%s.png" % v) if v is String and not (v as String).begins_with("#") else null

## La figura di ripiego di una carta senza illustrazione, dal suo tipo e dal titolo.
static var _ripiego := ""
static func _simbolo_ripiego(c: Dictionary) -> String:
	var t := ("%s %s" % [str(c.get("tipo", "")), str(c.get("_it", c).get("titolo", ""))]).to_lower()
	for regola in [["edific|costru|casa|ponte|mulino|locanda|faro|capanna|forno|torre|fabbrica", "torre"], ["creatura|animal|drago|bestia|uccell", "zampa"],
			["potere|magia|incantes|spirito", "stella"], ["luogo|città|citta|regione|terra", "montagna"], ["evento|stagion", "luna"],
			["attacc|arma|guerra|battaglia", "scudo"], ["nave|mare|porto", "barca"], ["oro|tesoro|moneta|mercante", "forziere"]]:
		for parola in str(regola[0]).split("|"):
			if t.contains(parola):
				return str(regola[1])
	return "stella"

## Un rettangolo arrotondato riempito con una trama che si ripete (il materiale delle plance del tema), lato del motivo in px.
## Serve texture_repeat attivo sul CanvasItem.
static func rett_trama(ci: CanvasItem, r: Rect2, tex: Texture2D, raggio: float, lato := 256.0) -> void:
	var pts := PackedVector2Array()
	var rg := minf(raggio, minf(r.size.x, r.size.y) / 2)
	for k in 4:
		var c: Vector2 = [r.position + Vector2(r.size.x - rg, rg), r.end - Vector2(rg, rg), r.position + Vector2(rg, r.size.y - rg), r.position + Vector2(rg, rg)][k]
		for i in 7:
			var a := -PI / 2 + PI / 2 * (k + i / 6.0)
			pts.append(c + Vector2(cos(a), sin(a)) * rg)
	var uv := PackedVector2Array()
	for p in pts:
		uv.append((p - r.position) / lato)
	ci.draw_colored_polygon(pts, Color.WHITE, uv, tex)

static func _rett(ci: CanvasItem, r: Rect2, c: Color, raggio: float) -> void:
	var sb := StyleBoxFlat.new()
	sb.bg_color = c
	sb.set_corner_radius_all(int(raggio))
	sb.anti_aliasing = true
	ci.draw_style_box(sb, r)

static func _indice(ci: CanvasItem, r: Rect2, valore: String, col: Color, f: Font) -> void:
	var corto: String = {"Asso": "A", "Fante": "F", "Cavallo": "C", "Re": "R", "JOLLY": "J"}.get(valore, valore)
	var dim := int(r.size.x * 0.2)
	ci.draw_string(f, r.position + Vector2(r.size.x * 0.07, r.size.x * 0.24), corto, HORIZONTAL_ALIGNMENT_LEFT, -1, dim, col)
	ci.draw_string(f, r.end - Vector2(r.size.x * 0.07 + f.get_string_size(corto, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x, r.size.x * 0.08), corto, HORIZONTAL_ALIGNMENT_LEFT, -1, dim, col)

## Carta napoletana disegnata: indice agli angoli, simbolo del seme al centro, figure con la lettera e una cornice.
static func _napoletana(ci: CanvasItem, r: Rect2, seme: String, valore: String, col: Color, f: Font) -> void:
	_indice(ci, r, valore, col, f)
	var centro := r.get_center()
	var k := r.size.x * 0.2
	if valore in ["Fante", "Cavallo", "Re"]:
		var cornice := r.grow(-r.size.x * 0.16)
		cornice.position.y += r.size.y * 0.04
		cornice.size.y -= r.size.y * 0.08
		ci.draw_rect(cornice, Color(col, 0.10), true)
		ci.draw_rect(cornice, Color(col, 0.7), false, 2.0)
		var lettera: String = {"Fante": "F", "Cavallo": "C", "Re": "R"}[valore]
		var dim := int(r.size.x * 0.42)
		ci.draw_string(f, centro + Vector2(-f.get_string_size(lettera, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x / 2, dim * 0.1), lettera, HORIZONTAL_ALIGNMENT_LEFT, -1, dim, col)
		_simbolo(ci, seme, centro + Vector2(0, r.size.y * 0.24), k * 0.55, col)
		return
	var n := 1 if valore == "Asso" else int(valore) if valore.is_valid_int() else 1
	if n == 1:
		_simbolo(ci, seme, centro, k * 1.25, col)
		return
	var colonne := 1 if n <= 3 else 2
	var righe := ceili(float(n) / colonne)
	var area := r.grow(-r.size.x * 0.24)
	var i := 0
	for rr in righe:
		for cc in colonne:
			if i >= n:
				break
			var pos := Vector2(area.position.x + area.size.x * ((cc + 0.5) / colonne), area.position.y + area.size.y * ((rr + 0.5) / righe))
			if colonne == 2 and n % 2 == 1 and rr == righe - 1:
				pos.x = centro.x
			_simbolo(ci, seme, pos, k * (0.62 if n > 3 else 0.75), col)
			i += 1

## I semi disegnati con forme semplici (italiani e francesi).
static func _simbolo(ci: CanvasItem, seme: String, c: Vector2, k: float, col: Color) -> void:
	match seme:
		"Denari":
			ci.draw_circle(c, k * 0.62, col)
			ci.draw_circle(c, k * 0.44, Color("#FBF6EA"))
			ci.draw_circle(c, k * 0.28, col)
		"Coppe":
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-k * 0.55, -k * 0.55), c + Vector2(k * 0.55, -k * 0.55), c + Vector2(k * 0.3, k * 0.05), c + Vector2(-k * 0.3, k * 0.05)]), col)
			ci.draw_rect(Rect2(c + Vector2(-k * 0.07, 0), Vector2(k * 0.14, k * 0.45)), col)
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-k * 0.35, k * 0.62), c + Vector2(k * 0.35, k * 0.62), c + Vector2(k * 0.15, k * 0.42), c + Vector2(-k * 0.15, k * 0.42)]), col)
		"Spade":
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(0, -k * 0.75), c + Vector2(k * 0.12, -k * 0.6), c + Vector2(k * 0.12, k * 0.3), c + Vector2(-k * 0.12, k * 0.3), c + Vector2(-k * 0.12, -k * 0.6)]), col)
			ci.draw_rect(Rect2(c + Vector2(-k * 0.4, k * 0.3), Vector2(k * 0.8, k * 0.12)), col)
			ci.draw_rect(Rect2(c + Vector2(-k * 0.08, k * 0.42), Vector2(k * 0.16, k * 0.3)), col)
		"Bastoni":
			ci.draw_line(c + Vector2(-k * 0.35, k * 0.7), c + Vector2(k * 0.35, -k * 0.7), col, k * 0.28, true)
			for t in [-0.4, 0.0, 0.4]:
				ci.draw_circle(c + Vector2(k * t * 0.5, -k * t), k * 0.17, col)
		"Cuori":
			ci.draw_circle(c + Vector2(-k * 0.28, -k * 0.15), k * 0.33, col)
			ci.draw_circle(c + Vector2(k * 0.28, -k * 0.15), k * 0.33, col)
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-k * 0.6, -k * 0.02), c + Vector2(k * 0.6, -k * 0.02), c + Vector2(0, k * 0.65)]), col)
		"Quadri":
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(0, -k * 0.7), c + Vector2(k * 0.48, 0), c + Vector2(0, k * 0.7), c + Vector2(-k * 0.48, 0)]), col)
		"Picche":
			ci.draw_circle(c + Vector2(-k * 0.28, k * 0.12), k * 0.32, col)
			ci.draw_circle(c + Vector2(k * 0.28, k * 0.12), k * 0.32, col)
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-k * 0.58, k * 0.05), c + Vector2(k * 0.58, k * 0.05), c + Vector2(0, -k * 0.68)]), col)
			ci.draw_colored_polygon(PackedVector2Array([c + Vector2(0, k * 0.2), c + Vector2(k * 0.22, k * 0.68), c + Vector2(-k * 0.22, k * 0.68)]), col)
		"Fiori":
			for o in [Vector2(0, -0.32), Vector2(-0.3, 0.08), Vector2(0.3, 0.08)]:
				ci.draw_circle(c + o * k, k * 0.27, col)
			ci.draw_colored_polygon(PackedVector2Array([c, c + Vector2(k * 0.2, k * 0.68), c + Vector2(-k * 0.2, k * 0.68)]), col)

# ---------- immagini del gioco ----------

## Cartella del gioco in corso: le immagini si scrivono relative a questa (es. "immagini/drago.png", "asset/finali/carta.png").
static var base := "res://"
static var _texture := {}

## Carica un'immagine del gioco come texture (con cache). Funziona sia in Godot sia nel gioco esportato:
## i file sono copiati con l'importatore "keep", quindi si leggono così come sono.
static func texture(percorso: String) -> Texture2D:
	if percorso == "":
		return null
	var p := preload("res://nucleo/regole.gd").risolvi(percorso if percorso.contains("://") else base.path_join(percorso))   # M59.1: catalogo dal pacchetto
	if not _texture.has(p):
		var tex: Texture2D = null
		if FileAccess.file_exists(p):
			var dati := FileAccess.get_file_as_bytes(p)
			var img := Image.new()
			# M59.1: nel pacchetto del link le immagini grandi sono webp con il nome di prima: il formato lo dicono i byte
			var est := "webp" if dati.size() > 12 and dati.slice(8, 12).get_string_from_ascii() == "WEBP" else p.get_extension().to_lower()
			var err := ERR_FILE_UNRECOGNIZED
			match est:
				"png": err = img.load_png_from_buffer(dati)
				"jpg", "jpeg": err = img.load_jpg_from_buffer(dati)
				"webp": err = img.load_webp_from_buffer(dati)
				"svg": err = img.load_svg_from_buffer(dati)
			if err == OK:
				img.generate_mipmaps()
				tex = ImageTexture.create_from_image(img)
		elif ResourceLoader.exists(p):
			tex = load(p)   # nell'export (web) le immagini importate (temi, componenti) ci sono solo come risorse
		_texture[p] = tex
	return _texture[p]

## L'immagine dentro il rettangolo, riempiendolo senza deformarla (ritaglia i bordi in eccesso).
static func _immagine_in(ci: CanvasItem, tex: Texture2D, r: Rect2, alfa := 1.0) -> void:
	var ts := tex.get_size()
	var k := maxf(r.size.x / ts.x, r.size.y / ts.y)
	var vis := r.size / k
	var src := Rect2((ts - vis) / 2, vis)
	ci.draw_texture_rect_region(tex, r, src, Color(1, 1, 1, alfa))

# ---------- pedine, segnalini e tessere ----------

## Le risorse del gioco, da aspetto.json: {"legno": {"colore": "#8B5A2B", "forma": "tronco", "etichetta": "Legno", "immagine": "..."}}.
static var risorse := {}

## Il contorno di una forma (per il pezzo e per la sua ombra).
static func _contorno(forma: String, c: Vector2, r: float) -> PackedVector2Array:
	var pts := PackedVector2Array()
	match forma:
		"cubo":
			for v in [Vector2(-0.8, -0.8), Vector2(0.8, -0.8), Vector2(0.8, 0.8), Vector2(-0.8, 0.8)]:
				pts.append(c + v * r)
		"stella":
			for i in 10:
				var a := -PI / 2 + TAU * i / 10
				pts.append(c + Vector2(cos(a), sin(a)) * (r if i % 2 == 0 else r * 0.45))
		"esagono":
			for i in 6:
				var a := -PI / 2 + TAU * i / 6
				pts.append(c + Vector2(cos(a), sin(a)) * r)
		"gemma":
			for v in [Vector2(0, -1), Vector2(0.75, -0.35), Vector2(0.5, 0.8), Vector2(-0.5, 0.8), Vector2(-0.75, -0.35)]:
				pts.append(c + v * r)
		"goccia":
			for i in 24:
				var a := TAU * i / 24
				var v := Vector2(cos(a), sin(a)) * 0.72 + Vector2(0, 0.22)
				if v.y < -0.2:
					v.x *= clampf((v.y + 1.0) / 0.8, 0.0, 1.0)
				pts.append(c + v * r)
			pts.insert(18, c + Vector2(0, -1) * r)
		"tronco":
			for i in 12:
				var a := PI / 2 + PI * i / 11
				pts.append(c + Vector2(-0.6 + cos(a) * 0.35, sin(a) * 0.5) * r)
			for i in 12:
				var a := -PI / 2 + PI * i / 11
				pts.append(c + Vector2(0.6 + cos(a) * 0.35, sin(a) * 0.5) * r)
		"casa":
			for v in [Vector2(-0.75, 0.9), Vector2(0.75, 0.9), Vector2(0.75, -0.15), Vector2(0, -0.95), Vector2(-0.75, -0.15)]:
				pts.append(c + v * r)
		"citta":
			for v in [Vector2(-1, 0.9), Vector2(1, 0.9), Vector2(1, -0.25), Vector2(0.25, -0.25), Vector2(0.25, -0.6), Vector2(-0.38, -1.15), Vector2(-1, -0.6)]:
				pts.append(c + v * r)
		"strada":
			for v in [Vector2(-1.35, -0.2), Vector2(1.35, -0.2), Vector2(1.35, 0.2), Vector2(-1.35, 0.2)]:
				pts.append(c + v * r)
		"treno":
			for v in [Vector2(-1.3, -0.42), Vector2(1.3, -0.42), Vector2(1.3, 0.42), Vector2(-1.3, 0.42)]:
				pts.append(c + v * r)
		"nave":
			for v in [Vector2(-1.2, 0), Vector2(-0.85, -0.45), Vector2(0.85, -0.45), Vector2(1.35, 0), Vector2(0.85, 0.45), Vector2(-0.85, 0.45)]:
				pts.append(c + v * r)
		"meeple":
			for v in [Vector2(0, -1), Vector2(0.3, -0.85), Vector2(0.32, -0.5), Vector2(0.95, -0.25), Vector2(0.9, 0.05), Vector2(0.4, 0.05), Vector2(0.75, 0.95), Vector2(0.15, 0.95), Vector2(0, 0.55), Vector2(-0.15, 0.95), Vector2(-0.75, 0.95), Vector2(-0.4, 0.05), Vector2(-0.9, 0.05), Vector2(-0.95, -0.25), Vector2(-0.32, -0.5), Vector2(-0.3, -0.85)]:
				pts.append(c + v * r)
		_:   # pedina, disco, moneta: cerchio
			for i in 32:
				var a := TAU * i / 32
				pts.append(c + Vector2(cos(a), sin(a)) * r)
	return pts

## Un pezzo visto dall'alto: {forma, colore, testo, immagine, angolo (gradi)}. Forme: pedina, disco, moneta, cubo,
## stella, esagono, meeple, gemma, goccia, tronco, casa, citta, strada, treno, nave, dado (con facce e valore).
static func pezzo(ci: CanvasItem, centro: Vector2, r: float, p: Dictionary, evidenzia := false) -> void:
	# richiesta 17 (Hive): "pila": N (non "livelli", che è Santorini), i pezzi sotto si vedono come bordi sfalsati, un po' più scuri
	if int(p.get("pila", 1)) > 1:
		var sotto := p.duplicate()
		for k in ["pila", "testo", "simbolo", "segno"]:
			sotto.erase(k)
		for k in range(mini(int(p.pila), 5) - 1, 0, -1):
			sotto["colore"] = Color(str(p.get("colore", "#D64541"))).darkened(0.12 * k).to_html()
			pezzo(ci, centro + Vector2(r * 0.14, r * 0.2) * k, r, sotto)
		var sopra := p.duplicate()
		sopra.erase("pila")
		pezzo(ci, centro, r, sopra, evidenzia)
		return
	var forma: String = {"segnalino": "disco", "cilindro": "disco", "lavoratore": "meeple", "vagone": "treno"}.get(str(p.get("forma", "pedina")), str(p.get("forma", "pedina")))
	if forma == "dado" or p.has("facce"):
		dado(ci, centro, r * 1.7, p, evidenzia)
		return
	if forma == "poliomino":
		poliomino(ci, centro, r * 2.2, p, evidenzia)
		return
	var col := Color(str(p.get("colore", "#D64541")))
	var modello := str(p.get("modello", ""))
	if modello != "" and _modello(ci, centro, r, modello, col, evidenzia):
		return
	var bordo := col.darkened(0.45)
	var tex := texture(str(p.get("immagine", "")))
	# il pezzo si disegna attorno all'origine, ruotato di "angolo"; l'ombra resta in basso a destra sullo schermo
	var ang := deg_to_rad(float(p.get("angolo", 0.0)))
	_ruota(ci, centro, ang)
	var c := Vector2.ZERO
	var spost := Vector2(r * 0.12, r * 0.18).rotated(-ang)
	if tex:
		ci.draw_circle(c + spost, r * 0.95, Color(0, 0, 0, 0.3))
		_immagine_in(ci, tex, Rect2(c - Vector2(r, r), Vector2(r, r) * 2))
	else:
		var pts := _contorno(forma, c, r)
		var ombra := PackedVector2Array()
		for v in pts:
			ombra.append(v + spost)
		ci.draw_colored_polygon(ombra, Color(0, 0, 0, 0.3))
		ci.draw_colored_polygon(pts, col)
		ci.draw_polyline(pts + PackedVector2Array([pts[0]]), bordo, 2.0, true)
		match forma:
			"pedina":
				ci.draw_circle(c + Vector2(0, -r * 0.08), r * 0.5, col.lightened(0.18))
				ci.draw_arc(c + Vector2(0, -r * 0.08), r * 0.5, 0, TAU, 30, bordo, 1.5, true)
			"disco", "moneta":
				ci.draw_arc(c, r * 0.65, 0, TAU, 30, col.lightened(0.3), 2.0, true)
			"fiche":   # gettone da poker: tacche bianche sul bordo e anello interno
				for q in 6:
					ci.draw_arc(c, r * 0.86, TAU * q / 6.0, TAU * q / 6.0 + 0.4, 6, PIANO_TESTO, r * 0.22)
				ci.draw_arc(c, r * 0.58, 0, TAU, 30, Color("#F4EFE6", 0.8), 1.5, true)
			"cubo":
				ci.draw_line(c + Vector2(-0.8, -0.8) * r, c + Vector2(-0.55, -0.55) * r, col.lightened(0.3), 2.0)
				ci.draw_rect(Rect2(c - Vector2(0.55, 0.55) * r, Vector2(1.1, 1.1) * r), col.lightened(0.12))
			"gemma":
				ci.draw_polyline(PackedVector2Array([c + Vector2(-0.75, -0.35) * r, c + Vector2(0, -0.1) * r, c + Vector2(0.75, -0.35) * r]), col.lightened(0.35), 1.5, true)
				ci.draw_line(c + Vector2(0, -0.1) * r, c + Vector2(0, 0.8) * r, col.lightened(0.2), 1.5)
			"goccia":
				ci.draw_circle(c + Vector2(-0.25, 0.1) * r, r * 0.14, Color(1, 1, 1, 0.45))
			"tronco":
				ci.draw_arc(c + Vector2(0.6, 0) * r, r * 0.3, 0, TAU, 20, bordo, 1.5, true)
				ci.draw_arc(c + Vector2(0.6, 0) * r, r * 0.14, 0, TAU, 16, bordo, 1.0, true)
			"casa":
				ci.draw_rect(Rect2(c + Vector2(-0.18, 0.35) * r, Vector2(0.36, 0.55) * r), bordo)
			"citta":
				ci.draw_line(c + Vector2(-1, -0.25) * r, c + Vector2(0.25, -0.25) * r, bordo, 1.5)
				ci.draw_rect(Rect2(c + Vector2(-0.75, 0.3) * r, Vector2(0.3, 0.6) * r), bordo)
				ci.draw_rect(Rect2(c + Vector2(0.4, 0.3) * r, Vector2(0.3, 0.6) * r), bordo)
			"strada":
				ci.draw_line(c + Vector2(-1.1, 0) * r, c + Vector2(1.1, 0) * r, col.lightened(0.35), 1.0)
			"treno":
				for k in 3:
					ci.draw_rect(Rect2(c + Vector2(-1.05 + k * 0.75, -0.24) * r, Vector2(0.55, 0.48) * r), col.lightened(0.25))
			"pianeta":
				ci.draw_circle(c + Vector2(r, r) * 0.12, r * 0.85, col.darkened(0.25))
				ci.draw_circle(c - Vector2(r, r) * 0.15, r * 0.6, col)
				ci.draw_circle(c - Vector2(r, r) * 0.38, r * 0.2, col.lightened(0.45))
			"nave":
				ci.draw_circle(c, r * 0.2, bordo)
				ci.draw_line(c + Vector2(-0.8, 0) * r, c + Vector2(0.9, 0) * r, col.lightened(0.3), 1.5)
	_ripristina(ci)
	c = centro
	if str(p.get("simbolo", "")) != "":
		# la figura al centro della tessera (gli insetti di Hive)
		simbolo_seme(ci, str(p.simbolo), c, r * 0.42, PIANO_TESTO if col.get_luminance() < 0.55 else CARTA_SCURA)
	var t := str(p.get("testo", ""))
	if t != "":
		var f := ThemeDB.fallback_font
		var dim := int(r * 0.9)
		var w := f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x
		ci.draw_string(f, c + Vector2(-w / 2, dim * 0.35), t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim, PIANO_TESTO if col.get_luminance() < 0.55 else CARTA_SCURA)
	var sg := str(p.get("segno", ""))
	if sg != "" and r >= 7.0:   # M71.3: il numero del giocatore, piccolo e in alto a destra, leggibile su ogni colore
		var q := c + Vector2(r * 0.72, -r * 0.72)
		var rs := maxf(6.0, r * 0.42)
		ci.draw_circle(q, rs, CARTA_SCURA)
		ci.draw_arc(q, rs, 0, TAU, 24, PIANO_TESTO, 1.2, true)
		var fs := ThemeDB.fallback_font
		var ds := int(rs * 1.35)
		var ws := fs.get_string_size(sg, HORIZONTAL_ALIGNMENT_LEFT, -1, ds).x
		ci.draw_string(fs, q + Vector2(-ws / 2, ds * 0.36), sg, HORIZONTAL_ALIGNMENT_LEFT, -1, ds, PIANO_TESTO)
	if evidenzia:
		ci.draw_arc(c, r * 1.25, 0, TAU, 40, ui.accent, 3.0, true)

## Una tessera del domino in verticale: due metà con i puntini (0-6), {"domino": [a, b]}.
static func _domino(ci: CanvasItem, r: Rect2, v: Array, alfa: float) -> void:
	var t := Rect2(r.position + Vector2(r.size.x * 0.04, 0), Vector2(r.size.x * 0.92, r.size.y))
	_rett(ci, t, Color("#F7F1E3", alfa), t.size.x * 0.12)
	var meta := t.size.y / 2
	ci.draw_line(t.position + Vector2(t.size.x * 0.12, meta), t.position + Vector2(t.size.x * 0.88, meta), Color("#8A7A60", alfa), 2.0)
	ci.draw_circle(t.position + Vector2(t.size.x / 2, meta), t.size.x * 0.05, Color("#C9A64A", alfa))
	var mappa := _PUNTI.duplicate()
	mappa[0] = []
	for h in 2:
		var c := t.position + Vector2(t.size.x / 2, meta * (h + 0.5))
		for q in mappa.get(int(v[h]) if h < v.size() else 0, []):
			ci.draw_circle(c + (q as Vector2) * minf(t.size.x, meta) * 0.27, minf(t.size.x, meta) * 0.08, Color("#1B140C", alfa))

# ---------- dadi ----------

const _PUNTI := {1: [Vector2(0, 0)], 2: [Vector2(-1, -1), Vector2(1, 1)], 3: [Vector2(-1, -1), Vector2(0, 0), Vector2(1, 1)],
	4: [Vector2(-1, -1), Vector2(1, -1), Vector2(-1, 1), Vector2(1, 1)], 5: [Vector2(-1, -1), Vector2(1, -1), Vector2(0, 0), Vector2(-1, 1), Vector2(1, 1)],
	6: [Vector2(-1, -1), Vector2(1, -1), Vector2(-1, 0), Vector2(1, 0), Vector2(-1, 1), Vector2(1, 1)]}

## Un dado di lato l: {facce: 2|3|4|6|8|10|12|20|100 (o altro: tondo), valore (il d100 percentuale: 00, 10, … 90), colore, simboli: ["", "⚔", ...] (facce personalizzate)}.
## Il d6 mostra i puntini, gli altri il numero. inclina ruota il dado (per l'animazione del lancio).
static func dado(ci: CanvasItem, c: Vector2, l: float, d: Dictionary, evidenzia := false, inclina := 0.0) -> void:
	var facce := int(d.get("facce", 6))
	var col := Color(str(d.get("colore", "#F4EFE6")))
	var inchiostro := CARTA_SCURA if col.get_luminance() > 0.55 else PIANO_TESTO
	var bordo := col.darkened(0.4)
	var r := l * 0.5
	var valore = d.get("valore", facce)
	var simboli: Array = d.get("simboli", [])
	if simboli.size() and typeof(valore) in [TYPE_INT, TYPE_FLOAT] and int(valore) >= 1 and int(valore) <= simboli.size():
		valore = simboli[int(valore) - 1]
	var pts := PackedVector2Array()
	var giri := {4: 3, 8: 4, 12: 5, 20: 6}
	if facce in [3, 6]:   # il d3 è un cubo con 1-3 due volte
		for v in [Vector2(-1, -1), Vector2(1, -1), Vector2(1, 1), Vector2(-1, 1)]:
			pts.append(c + v.rotated(inclina) * r * 0.82)
	elif facce in [10, 100]:   # aquilone (il d100 ha la stessa forma)
		for v in [Vector2(0, -1), Vector2(0.85, -0.12), Vector2(0, 0.95), Vector2(-0.85, -0.12)]:
			pts.append(c + v.rotated(inclina) * r)
	elif giri.has(facce):
		var n: int = giri[facce]
		for i in n:
			var ang := -PI / 2 + TAU * i / n + inclina
			pts.append(c + Vector2(cos(ang), sin(ang)) * r * (1.15 if facce == 4 else 1.0) + (Vector2(0, r * 0.2) if facce == 4 else Vector2.ZERO))
	else:
		for i in 28:
			pts.append(c + Vector2(cos(TAU * i / 28), sin(TAU * i / 28)) * r * 0.95)
	var ombra := PackedVector2Array()
	for v in pts:
		ombra.append(v + Vector2(r * 0.1, r * 0.16))
	ci.draw_colored_polygon(ombra, Color(0, 0, 0, 0.32))
	ci.draw_colored_polygon(pts, col)
	ci.draw_polyline(pts + PackedVector2Array([pts[0]]), bordo, 2.0, true)
	# spigoli interni: danno il volume ai poliedri
	match facce:
		8:
			ci.draw_line(pts[1], pts[3], Color(bordo, 0.6), 1.5, true)
		20:
			ci.draw_polyline(PackedVector2Array([pts[1], pts[3], pts[5], pts[1]]), Color(bordo, 0.55), 1.5, true)
		12:
			var dentro := PackedVector2Array()
			for v in pts:
				dentro.append(c + (v - c) * 0.55)
			ci.draw_polyline(dentro + PackedVector2Array([dentro[0]]), Color(bordo, 0.5), 1.5, true)
			for i in 5:
				ci.draw_line(dentro[i], pts[i], Color(bordo, 0.5), 1.2, true)
		10, 100:
			var k := c + Vector2(0, r * 0.35).rotated(inclina)
			ci.draw_polyline(PackedVector2Array([pts[1], k, pts[3]]), Color(bordo, 0.55), 1.5, true)
			ci.draw_line(k, pts[2], Color(bordo, 0.55), 1.5, true)
	var f := ThemeDB.fallback_font
	if facce == 6 and typeof(valore) in [TYPE_INT, TYPE_FLOAT] and _PUNTI.has(int(valore)):
		for v in _PUNTI[int(valore)]:
			ci.draw_circle(c + (v as Vector2).rotated(inclina) * r * 0.45, r * 0.13, inchiostro)
	else:
		var t := str(valore)
		var dim := int(r * (0.75 if facce in [4, 8, 10, 100] else 0.85) * (0.8 if t.length() > 1 else 1.0))
		var w := f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x
		var dy := r * 0.2 if facce == 4 else (-r * 0.05 if facce in [10, 100] else 0.0)
		ci.draw_string(f, c + Vector2(-w / 2, dim * 0.36 + dy), t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim, inchiostro)
		if t in ["6", "9"]:
			ci.draw_line(c + Vector2(-w / 2, dim * 0.5 + dy), c + Vector2(w / 2, dim * 0.5 + dy), inchiostro, 1.5)
	if evidenzia:
		ci.draw_arc(c, r * 1.3, 0, TAU, 40, ui.accent, 3.0, true)

# ---------- risorse ----------

## L'icona di una risorsa (dalla tabella risorse; se manca, un cubo grigio con l'iniziale).
static var contorno := false   # M51.5 (Design): i pezzi delle risorse col filo bianco di 1 px (nel chip scuro della plancia)
static func risorsa(ci: CanvasItem, c: Vector2, r: float, nome: String) -> void:
	var def: Dictionary = risorse.get(nome, {})
	var p := {"forma": def.get("forma", "cubo"), "colore": def.get("colore", "#9A9A9A"), "immagine": def.get("immagine", "")}
	if def.is_empty():
		p["testo"] = nome.left(1).to_upper()
	if tema_visivo != "":
		# sotto il segnalino del tema un dischetto chiaro con filetto d'oro: si stacca da qualunque fondo
		ci.draw_circle(c, r * 1.12, Color(PIANO_TESTO, 0.22))
		ci.draw_arc(c, r * 1.12, 0, TAU, 24, Color(PIANO_ORO, 0.35), 1.5, true)
	pezzo(ci, c, r, p)
	if contorno:
		filo_bianco(ci, c, r, p)

## Il filo bianco di 1 px appena fuori dal bordo scuro di un pezzo (si disegna dopo il pezzo): la sagoma allargata di 1,5 px.
static func filo_bianco(ci: CanvasItem, c: Vector2, r: float, p: Dictionary) -> void:
	var forma: String = {"segnalino": "disco", "cilindro": "disco", "lavoratore": "meeple", "vagone": "treno"}.get(str(p.get("forma", "pedina")), str(p.get("forma", "pedina")))
	if str(p.get("modello", "")) != "" or str(p.get("immagine", "")) != "" or forma in ["dado", "poliomino"]:
		ci.draw_arc(c, r + 1.5, 0, TAU, 32, Color.WHITE, 1.0, true)   # le miniature e le immagini: un cerchio
		return
	_ruota(ci, c, deg_to_rad(float(p.get("angolo", 0.0))))
	var pts := _contorno(forma, Vector2.ZERO, r + 1.5)
	ci.draw_polyline(pts + PackedVector2Array([pts[0]]), Color.WHITE, 1.0, true)
	_ripristina(ci)

## Una riga di risorse con il numero accanto: {"legno": 3, "pietra": 1}. Restituisce la larghezza usata.
static func riga_risorse(ci: CanvasItem, pos: Vector2, r: float, valori: Dictionary, col_testo := PIANO_TESTO, salta_zeri := false) -> float:
	var f := ThemeDB.fallback_font
	var x := pos.x
	var dim := int(r * 1.3)
	for k in valori:
		if salta_zeri and int(valori[k]) == 0:
			continue
		risorsa(ci, Vector2(x + r, pos.y), r, str(k))
		var t := str(valori[k])
		if tema_visivo != "":
			var tw := f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x
			_rett(ci, Rect2(Vector2(x + r * 2.3 - 5, pos.y - dim * 0.62), Vector2(tw + 10, dim * 1.24)), PIANO_PANNELLO, 8)
		ci.draw_string(f, Vector2(x + r * 2.3, pos.y + dim * 0.36), t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim, col_testo)
		x += r * 2.5 + f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x + r * 0.9
	return x - pos.x

# ---------- pezzi 3D (le miniature dei modelli Blender della sandbox) ----------

## Un pezzo 3D: la miniatura grigia di componenti/pezzi/<modello>.png colorata con il colore del pezzo (o del
## giocatore). I modelli sono quelli del catalogo (componenti/catalogo.md): meeple, animali, edifici, veicoli…
static func _modello(ci: CanvasItem, c: Vector2, r: float, modello: String, col: Color, evidenzia: bool) -> bool:
	var tex := texture("res://componenti/pezzi/%s.png" % modello)
	if tex == null:
		return false
	var lato := r * 2.5
	_ruota(ci, c + Vector2(r * 0.15, r * 0.95), 0.0, Vector2(1.0, 0.35))
	ci.draw_circle(Vector2.ZERO, r * 0.95, Color(0, 0, 0, 0.28))
	_ripristina(ci)
	# il grigio della miniatura (≈ 0,62) moltiplicato per il colore lo scurirebbe: si schiarisce prima
	var tinta := Color(minf(col.r * 1.55, 1.6), minf(col.g * 1.55, 1.6), minf(col.b * 1.55, 1.6), col.a)
	ci.draw_texture_rect(tex, Rect2(c - Vector2(lato, lato) / 2, Vector2(lato, lato)), false, tinta)
	if evidenzia:
		ci.draw_arc(c, r * 1.3, 0, TAU, 40, ui.accent, 3.0, true)
	return true

# ---------- sacchetto, moneta, clessidra ----------

## Il sacchetto dei giochi di bag building: n = quanti pezzi contiene.
static func sacchetto(ci: CanvasItem, c: Vector2, r: float, colore: Color, n: int, evidenzia := false) -> void:
	var pts := PackedVector2Array()
	for i in 25:
		var a := PI * 0.05 + PI * 0.9 * i / 24.0
		pts.append(c + Vector2(cos(a) * r, sin(a) * r * 0.85 + r * 0.05))
	pts.append(c + Vector2(-r * 0.45, -r * 0.55))
	pts.append(c + Vector2(-r * 0.3, -r * 0.8))
	pts.append(c + Vector2(r * 0.3, -r * 0.8))
	pts.append(c + Vector2(r * 0.45, -r * 0.55))
	var ombra := PackedVector2Array()
	for v in pts:
		ombra.append(v + Vector2(r * 0.08, r * 0.1))
	ci.draw_colored_polygon(ombra, Color(0, 0, 0, 0.3))
	ci.draw_colored_polygon(pts, colore)
	ci.draw_polyline(pts + PackedVector2Array([pts[0]]), colore.darkened(0.4), 2.0, true)
	ci.draw_line(c + Vector2(-r * 0.42, -r * 0.5), c + Vector2(r * 0.42, -r * 0.5), Color("#E9D8A6"), 3.0)
	ci.draw_circle(c + Vector2(r * 0.42, -r * 0.5), r * 0.07, Color("#E9D8A6"))
	var f := ThemeDB.fallback_font
	var t := str(n)
	var dim := int(r * 0.55)
	ci.draw_string(f, c + Vector2(-f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x / 2, r * 0.35), t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim, Color(1, 1, 1, 0.9))
	if evidenzia:
		ci.draw_arc(c, r * 1.15, 0, TAU, 40, ui.accent, 3.0, true)

## Una moneta: faccia "testa" o "croce"; giro 0..1 la fa ruotare (animazione del lancio).
static func moneta(ci: CanvasItem, c: Vector2, r: float, faccia: String, giro := 1.0, colore := Color("#D9B44A")) -> void:
	var sx := absf(cos(giro * PI * 7.0)) if giro < 1.0 else 1.0
	var alto := sin(giro * PI) * r * 1.2 if giro < 1.0 else 0.0
	_ruota(ci, c + Vector2(0, -alto), 0.0, Vector2(maxf(0.08, sx), 1.0))
	ci.draw_circle(Vector2(r * 0.1, r * 0.14 + alto), r, Color(0, 0, 0, 0.28))
	ci.draw_circle(Vector2.ZERO, r, colore)
	ci.draw_arc(Vector2.ZERO, r, 0, TAU, 40, colore.darkened(0.4), 2.0, true)
	ci.draw_arc(Vector2.ZERO, r * 0.8, 0, TAU, 40, colore.darkened(0.2), 1.5, true)
	var f := ThemeDB.fallback_font
	var t := "T" if faccia == "testa" else ("C" if faccia == "croce" else faccia.left(1).to_upper())
	var dim := int(r * 0.9)
	ci.draw_string(f, Vector2(-f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x / 2, dim * 0.36), t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim, colore.darkened(0.55))
	_ripristina(ci)

## Una clessidra alta h: resta = frazione di sabbia ancora sopra (1 = appena girata, 0 = finita).
static func clessidra(ci: CanvasItem, c: Vector2, h: float, resta: float, scorre := true) -> void:
	var w := h * 0.55
	var legno := Color("#7A4E2A")
	var vetro := Color(0.85, 0.92, 1.0, 0.25)
	var sabbia := PIANO_ORO
	ci.draw_rect(Rect2(c + Vector2(-w * 0.6, -h / 2 - h * 0.06), Vector2(w * 1.2, h * 0.07)), legno)
	ci.draw_rect(Rect2(c + Vector2(-w * 0.6, h / 2 - h * 0.01), Vector2(w * 1.2, h * 0.07)), legno)
	var sopra := PackedVector2Array([c + Vector2(-w / 2, -h / 2), c + Vector2(w / 2, -h / 2), c + Vector2(w * 0.05, -h * 0.02), c + Vector2(-w * 0.05, -h * 0.02)])
	var sotto := PackedVector2Array([c + Vector2(-w * 0.05, h * 0.02), c + Vector2(w * 0.05, h * 0.02), c + Vector2(w / 2, h / 2), c + Vector2(-w / 2, h / 2)])
	ci.draw_colored_polygon(sopra, vetro)
	ci.draw_colored_polygon(sotto, vetro)
	resta = clampf(resta, 0.0, 1.0)
	if resta > 0.0:   # sabbia in alto: triangolo che si abbassa
		var k := sqrt(resta)
		var y := -h * 0.02 - (h * 0.48) * k
		ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-w / 2 * k, y), c + Vector2(w / 2 * k, y), c + Vector2(0, -h * 0.02)]), sabbia)
		if scorre:
			ci.draw_line(c + Vector2(0, -h * 0.02), c + Vector2(0, h / 2), sabbia, 2.0)
	if resta < 1.0:   # mucchio in basso
		var k2 := sqrt(1.0 - resta)
		ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-w / 2, h / 2), c + Vector2(w / 2, h / 2), c + Vector2(0, h / 2 - h * 0.45 * k2)]), sabbia)
	ci.draw_polyline(sopra + PackedVector2Array([sopra[0]]), Color(1, 1, 1, 0.6), 1.5, true)
	ci.draw_polyline(sotto + PackedVector2Array([sotto[0]]), Color(1, 1, 1, 0.6), 1.5, true)

# ---------- stili delle carte ----------


static func _testo_c(ci: CanvasItem, f: Font, t: String, c: Vector2, dim: int, col: Color) -> void:
	if dim <= 0 or t == "":
		return
	if _titolo_verde != "" and t == _titolo_verde:
		col = Color(VERDE_FATTO, col.a)   # il titolo della faccia potenziata
	var w := f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x
	ci.draw_string(f, c + Vector2(-w / 2, (f.get_ascent(dim) - f.get_descent(dim)) / 2), t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim, col)

## Un numero dentro un gettone disegnato come oggetto (A5): cerchio, gemma (costo), moneta, spada (attacco).
static func _gettone(ci: CanvasItem, f: Font, c: Vector2, raggio: float, fondo: Color, testo: String, alfa: float, forma := "cerchio") -> void:
	match forma:
		"gemma":
			_gemma(ci, c, raggio, fondo, alfa)
		"spada":
			_tondo(ci, c, raggio, fondo, alfa)
			_spada(ci, c, raggio * 0.8, Color(fondo.darkened(0.55), 0.45 * alfa))
		"rombo":
			var pr := PackedVector2Array([c + Vector2(0, -raggio * 1.15), c + Vector2(raggio * 1.15, 0), c + Vector2(0, raggio * 1.15), c + Vector2(-raggio * 1.15, 0)])
			ci.draw_colored_polygon(pr, Color(fondo, alfa))
			ci.draw_polyline(pr + PackedVector2Array([pr[0]]), Color(fondo.darkened(0.4), alfa), 2.0, true)
		_:
			_tondo(ci, c, raggio, fondo, alfa, forma == "moneta")
	_numero(ci, f, testo, c, int(raggio * 1.15), alfa)

## Spada (attacco) e scudo (difesa) disegnati, con il numero sopra.
static func _spada(ci: CanvasItem, c: Vector2, s: float, col: Color) -> void:
	_ruota(ci, c, -PI / 4)
	var lama := PackedVector2Array([Vector2(-s * 0.13, s * 0.4), Vector2(-s * 0.13, -s * 0.75), Vector2(0, -s), Vector2(s * 0.13, -s * 0.75), Vector2(s * 0.13, s * 0.4)])
	ci.draw_colored_polygon(lama, col)
	ci.draw_polyline(lama + PackedVector2Array([lama[0]]), Color(col.darkened(0.5), col.a), maxf(1.0, s * 0.05), true)
	ci.draw_rect(Rect2(Vector2(-s * 0.45, s * 0.4), Vector2(s * 0.9, s * 0.16)), col.darkened(0.3))
	ci.draw_rect(Rect2(Vector2(-s * 0.08, s * 0.56), Vector2(s * 0.16, s * 0.4)), col.darkened(0.45))
	_ripristina(ci)

## Lo scudo: bordo curvo, luce in alto, contorno scuro, filetto chiaro dentro e ombra.
static func _scudo(ci: CanvasItem, c: Vector2, s: float, col: Color) -> void:
	var forma := [Vector2(-0.8, -0.85), Vector2(0, -0.72), Vector2(0.8, -0.85), Vector2(0.8, -0.15), Vector2(0.76, 0.25), Vector2(0.6, 0.56), Vector2(0.32, 0.83), Vector2(0, 1), Vector2(-0.32, 0.83), Vector2(-0.6, 0.56), Vector2(-0.76, 0.25), Vector2(-0.8, -0.15)]
	var pts := PackedVector2Array()
	var ombra := PackedVector2Array()
	var dentro := PackedVector2Array()
	for q in forma:
		pts.append(c + q * s)
		ombra.append(c + q * s + Vector2(0, maxf(1.5, s * 0.08)))
		dentro.append(c + q * s * 0.78)
	ci.draw_colored_polygon(ombra, Color(0, 0, 0, 0.35 * col.a))
	_poligono_sfumato(ci, pts, Color(col.lightened(0.25), col.a), Color(col.darkened(0.25), col.a))
	ci.draw_polyline(pts + PackedVector2Array([pts[0]]), Color(col.darkened(0.55), col.a), maxf(1.5, s * 0.08), true)
	ci.draw_polyline(dentro + PackedVector2Array([dentro[0]]), Color(col.lightened(0.4), 0.6 * col.a), 1.0, true)

## Una linea "a mano": tremolante ma sempre uguale (il tremolio dipende dal seme), con lo spessore del pennarello
## che cambia lungo il tratto.
static func _linea_mano(ci: CanvasItem, a: Vector2, b: Vector2, col: Color, w: float, seme: int) -> void:
	var n := maxi(3, int(a.distance_to(b) / 10.0))
	var nor := (b - a).normalized().orthogonal()
	var prima := a + nor * sin(seme * 1.7) * 1.6
	for i in range(1, n + 1):
		var t := float(i) / n
		var q := a.lerp(b, t) + nor * sin(t * 9.0 + seme * 1.7) * 1.6
		ci.draw_line(prima, q, col, w * (0.75 + 0.5 * absf(sin(t * 5.0 + seme))), true)
		prima = q

static func _rett_mano(ci: CanvasItem, r: Rect2, col: Color, w: float, seme: int) -> void:
	_linea_mano(ci, r.position, Vector2(r.end.x, r.position.y), col, w, seme)
	_linea_mano(ci, Vector2(r.end.x, r.position.y), r.end, col, w, seme + 1)
	_linea_mano(ci, r.end, Vector2(r.position.x, r.end.y), col, w, seme + 2)
	_linea_mano(ci, Vector2(r.position.x, r.end.y), r.position, col, w, seme + 3)

static func _costo_carta(ci: CanvasItem, f: Font, c: Dictionary, pos: Vector2, raggio: float, fondo: Color, alfa: float, forma := "cerchio") -> void:
	if c.get("costo") is Dictionary:
		var x := pos.x - raggio
		for k in c.costo:
			risorsa(ci, Vector2(x + raggio * 0.6, pos.y), raggio * 0.6, str(k))
			ci.draw_string(f, Vector2(x + raggio * 1.3, pos.y + raggio * 0.45), str(c.costo[k]), HORIZONTAL_ALIGNMENT_LEFT, -1, int(raggio * 1.1), Color(CARTA_SCURA, alfa))
			x += raggio * 2.3
	elif c.has("costo"):
		_gettone(ci, f, pos, raggio, fondo, str(c.costo), alfa, forma)

static func _carta_stile(ci: CanvasItem, r: Rect2, c: Dictionary, stile: String, col: Color, tex: Texture2D, alfa: float, f: Font) -> void:
	var w := r.size.x
	var h := r.size.y
	var p := r.position
	var titolo := str(c.get("titolo", ""))
	var testo := str(c.get("testo", ""))
	var tipo := Lingua.g(str(c.get("tipo", "")))   # si scrive tradotto, si riconosce com'è nelle regole
	var dim_t := int(w * 0.1)
	var dim_x := int(w * 0.085)
	# i caratteri della famiglia dello stile (A1); gli stili non ancora ridisegnati usano il carattere del testo per tutto
	var ft := font_stile(stile, 0)
	var fn := font_stile(stile, 2)
	f = font_stile(stile, 1)
	var dx := int(w * 0.06)       # testo (13 px minimo sulla carta da 300 px dell'anteprima: A2)
	var dx_min := int(w * 0.045)
	match stile:
		"classica":
			# carta euro moderna (7 Wonders, Splendor): cornice a tre livelli, nome su un nastro, gemma del costo,
			# finestra grande, testo su pergamena, scudo dei punti
			_cornice(ci, r, col, alfa, "carta")
			var arte := Rect2(p + Vector2(w * 0.075, h * 0.155), Vector2(w * 0.85, h * 0.47))
			_finestra(ci, arte, tex, col.darkened(0.45), alfa, w * 0.025)
			var nastro := Rect2(p + Vector2(w * 0.12, h * 0.045), Vector2(w * 0.76, h * 0.085))
			_nastro(ci, nastro, Color("#F3E7CB"), alfa, h * 0.01)
			_testo_c(ci, ft, titolo, nastro.get_center() - Vector2(0, h * 0.006), _adatta(ft, titolo, nastro.size.x * 0.8, int(w * 0.1)), Color(CARTA_SCURA, alfa))
			if tipo != "":
				var dt := int(w * 0.045)
				var lt := f.get_string_size(tipo.to_upper(), HORIZONTAL_ALIGNMENT_LEFT, -1, dt).x + w * 0.08
				var pill := Rect2(Vector2(arte.get_center().x - lt / 2, arte.end.y - h * 0.02), Vector2(lt, h * 0.04))
				_rett(ci, pill, Color(col.darkened(0.55), alfa), h * 0.02)
				_testo_c(ci, f, tipo.to_upper(), pill.get_center(), dt, Color(PIANO_TESTO, alfa))
			var box := Rect2(p + Vector2(w * 0.075, h * 0.65), Vector2(w * 0.85, h * 0.295))
			_riquadro_testo(ci, box, col, alfa, w * 0.025)
			_scrivi_testo(ci, f, testo, box.grow_individual(0, 0, -w * 0.1 if c.has("punti") else 0.0, 0), dx, dx_min, CARTA_SCURA, alfa)
			if c.get("costo") is Dictionary:
				var n := (c.costo as Dictionary).size()
				var pill := Rect2(arte.position + Vector2(w * 0.03, w * 0.03), Vector2(n * w * 0.15 + w * 0.02, w * 0.11))
				_rett(ci, pill, Color("#F3E7CB", 0.92 * alfa), w * 0.05)
				_costo_carta(ci, fn, c, pill.position + Vector2(w * 0.07, pill.size.y / 2), w * 0.05, col, alfa)
			elif c.has("costo"):
				_gettone(ci, fn, p + Vector2(w * 0.12, h * 0.085), w * 0.095, Color("#3E7FD6"), str(c.costo), alfa, "gemma")
			if c.has("punti"):
				_scudo_punti(ci, fn, p + Vector2(w * 0.86, h * 0.9), w * 0.085, Color("#C99A2E"), str(c.punti), alfa)
			if str(c.get("simbolo", "")) != "":
				# il seme nell'angolo (Root): un tondo del colore del seme con il simbolo, in alto a destra
				var qs := p + Vector2(w * 0.88, h * 0.085)
				_tondo(ci, qs, w * 0.075, Color(str(c.get("colore_seme", col.to_html()))), alfa)
				simbolo_seme(ci, str(c.simbolo), qs, w * 0.042, Color(PIANO_TESTO, alfa))
			if str(c.get("icona_tipo", "")) != "":
				# richieste 16 e 17: l'icona del tipo (o d'angolo libera: tipo d'asta, settore) in basso a sinistra
				var qi := p + Vector2(w * 0.13, h * 0.9)
				_tondo(ci, qi, w * 0.07, Color(CARTA_SCURA, alfa), alfa)
				simbolo_seme(ci, str(c.icona_tipo), qi, w * 0.04, Color(PIANO_TESTO, alfa))
			if str(c.get("colore_bordo", "")) != "":
				# richiesta 16 (Bang!): il colore del bordo per famiglia (marrone si scarta, blu resta in gioco)
				_bordo(ci, r, Color(Color(str(c.colore_bordo)), alfa), w * 0.05, maxi(2, int(w * 0.035)))
		"luogo":
			# carta-luogo (Brass): fondo pieno del colore della zona, icona del luogo, nome grande, poche righe sotto
			_poligono_sfumato(ci, _punti_rett(r, w * 0.05), Color(col.lightened(0.12), alfa), Color(col.darkened(0.2), alfa))
			_materia(ci, _punti_rett(r, w * 0.05), r, "carta", alfa)
			_bordo(ci, r, Color(col.darkened(0.6), alfa), w * 0.05, 2)
			_bordo(ci, r.grow(-w * 0.05), Color(PIANO_TESTO, 0.55 * alfa), w * 0.03, 2)
			var ic := p + Vector2(w * 0.5, h * 0.3)
			var icone: Array = c.get("icone", [])
			_tondo(ci, ic, w * 0.2, col.darkened(0.25), alfa)
			if not icone.is_empty():
				_icona(ci, fn, ic, w * 0.13, str(icone[0]), alfa)
			elif str(c.get("simbolo", "")) != "":
				simbolo_seme(ci, str(c.simbolo), ic, w * 0.12, Color(PIANO_TESTO, alfa))
			_numero(ci, ft, titolo.to_upper(), p + Vector2(w * 0.5, h * 0.58), _adatta(ft, titolo.to_upper(), w * 0.84, int(w * 0.15)), alfa)
			_scrivi_testo(ci, f, testo, Rect2(p + Vector2(w * 0.1, h * 0.66), Vector2(w * 0.8, h * 0.2)), dx, dx_min, PIANO_TESTO, alfa, 0.0, true)
			if tipo != "":
				_testo_c(ci, ft, tipo.to_upper(), p + Vector2(w * 0.5, h * 0.92), _adatta(ft, tipo.to_upper(), w * 0.8, int(w * 0.05)), Color(PIANO_TESTO, 0.8 * alfa))
			if c.has("costo") and not c.get("costo") is Dictionary:
				_gettone(ci, fn, p + Vector2(w * 0.14, h * 0.09), w * 0.08, Color("#D9B44A"), str(c.costo), alfa, "moneta")
			if c.has("punti"):
				_gettone(ci, fn, p + Vector2(w * 0.86, h * 0.09), w * 0.08, PIANO_ORO, str(c.punti), alfa)
		"dominion":
			# Dominion: nome su un cartiglio di pergamena, finestra grande (55%) con il filo d'oro, testo centrato su
			# pergamena, moneta d'oro del costo in basso a sinistra, la riga del tipo su un nastro in basso
			_cornice(ci, r, col, alfa, "carta")
			var arte := Rect2(p + Vector2(w * 0.08, h * 0.125), Vector2(w * 0.84, h * 0.5))
			_finestra(ci, arte, tex, col.darkened(0.45), alfa)
			_bordo(ci, arte.grow(2), Color(PIANO_ORO, alfa), 0, 2)
			_cartiglio(ci, Rect2(p + Vector2(w * 0.13, h * 0.035), Vector2(w * 0.74, h * 0.072)), alfa)
			_testo_c(ci, ft, titolo, p + Vector2(w * 0.5, h * 0.069), _adatta(ft, titolo, w * 0.6, int(w * 0.085)), Color(CARTA_SCURA, alfa))
			var box := Rect2(p + Vector2(w * 0.08, h * 0.645), Vector2(w * 0.84, h * 0.215))
			_riquadro_testo(ci, box, col, alfa, w * 0.02)
			_scrivi_testo(ci, f, testo, box, dx, dx_min, CARTA_SCURA, alfa, 0.06, true)
			var banda := Rect2(p + Vector2(w * 0.25, h * 0.885), Vector2(w * 0.5, h * 0.055))
			_nastro(ci, banda, Color("#F3E7CB"), alfa, h * 0.006)
			_testo_c(ci, f, tipo.to_upper(), banda.get_center() - Vector2(0, h * 0.003), _adatta(f, tipo.to_upper(), banda.size.x * 0.92, int(w * 0.045)), Color(CARTA_SCURA, alfa))
			if c.get("costo") is Dictionary:
				_costo_carta(ci, fn, c, p + Vector2(w * 0.1, h * 0.915), w * 0.04, col, alfa)
			elif c.has("costo"):
				_gettone(ci, fn, p + Vector2(w * 0.12, h * 0.91), w * 0.085, Color("#D9B44A"), str(c.costo), alfa, "moneta")
			if c.has("punti"):
				_scudo_punti(ci, fn, p + Vector2(w * 0.88, h * 0.91), w * 0.07, Color("#3F7A2A"), str(c.punti), alfa)
		"magic":
			# cornice spessa di pietra del colore della carta; nome e tipo su lastre in rilievo più larghe della finestra;
			# costo in gemme a destra del nome; riquadro del testo smussato; forza/costituzione in una scheggia
			_cornice(ci, r, col, alfa, "pietra")
			var chiara := col.lerp(PIANO_TESTO, 0.72)
			var nome := Rect2(p + Vector2(w * 0.045, h * 0.04), Vector2(w * 0.91, h * 0.075))
			_lastra(ci, nome, chiara, alfa)
			# il costo come gemme tonde in fila a destra del nome: un numero grigio, poi una gemma per ogni risorsa colorata
			var gemme := []
			if c.get("costo") is Dictionary:
				for k in c.costo:
					var cg := Color(str(risorse.get(k, {}).get("colore", col.to_html())))
					if int(c.costo[k]) > 4:
						gemme.append([cg, str(c.costo[k])])
					else:
						for n in int(c.costo[k]):
							gemme.append([cg, ""])
			elif c.has("costo"):
				gemme.append([Color("#B8B0A2"), str(c.costo)])
			var gr := nome.size.y * 0.36
			var lc := gemme.size() * gr * 2.15 + (w * 0.02 if gemme.size() > 0 else 0.0)
			for i in gemme.size():
				_gettone(ci, fn, Vector2(nome.end.x - w * 0.03 - gr - (gemme.size() - 1 - i) * gr * 2.15, nome.get_center().y), gr, gemme[i][0], gemme[i][1], alfa)
			_testo_s(ci, ft, titolo, nome.position.x + w * 0.035, nome.get_center().y, _adatta(ft, titolo, nome.size.x - lc - w * 0.06, int(w * 0.075)), Color(CARTA_SCURA, alfa))
			var arte := Rect2(p + Vector2(w * 0.075, h * 0.125), Vector2(w * 0.85, h * 0.45))
			_finestra(ci, arte, tex, col.darkened(0.5), alfa, w * 0.01)
			var riga := Rect2(Vector2(nome.position.x, arte.end.y + h * 0.01), Vector2(nome.size.x, h * 0.06))
			_lastra(ci, riga, chiara, alfa)
			_testo_s(ci, ft, tipo, riga.position.x + w * 0.035, riga.get_center().y, _adatta(ft, tipo, riga.size.x - w * 0.07 - riga.size.y, int(w * 0.052)), Color(CARTA_SCURA, alfa))
			# il simbolo d'espansione a destra della barra del tipo, nel colore della rarità
			var col_rar: Color = Color({"comune": "#1B1B1F", "non comune": "#A7AFB5", "rara": "#D9B44A", "mitica": "#E8742A"}.get(str(c.get("rarita", "rara")), "#D9B44A"))
			var qe := Vector2(riga.end.x - w * 0.055, riga.get_center().y)
			simbolo_seme(ci, str(c.get("espansione", "stella")), qe + Vector2(0, 1.5), riga.size.y * 0.34, Color(0, 0, 0, 0.5 * alfa))
			simbolo_seme(ci, str(c.get("espansione", "stella")), qe, riga.size.y * 0.34, Color(col_rar, alfa))
			var box := Rect2(Vector2(arte.position.x, riga.end.y + h * 0.012), Vector2(arte.size.x, p.y + h * (0.89 if c.has("attacco") or c.has("difesa") or c.has("punti") else 0.935) - riga.end.y - h * 0.012))
			var smusso := _smussato(box, w * 0.03)
			ci.draw_colored_polygon(smusso, Color(Color("#F4ECDA").lerp(col, 0.06), alfa))
			_materia(ci, smusso, box, "carta", alfa)
			ci.draw_polyline(smusso + PackedVector2Array([smusso[0]]), Color(col.darkened(0.55), alfa), 1.5, true)
			var pt := c.has("attacco") or c.has("difesa")
			_scrivi_testo(ci, f, testo, box, int(w * 0.064), dx_min, CARTA_SCURA, alfa)
			if pt:
				var fd := Rect2(p + Vector2(w * 0.68, h * 0.885), Vector2(w * 0.25, h * 0.07))
				var scheggia := _smussato(fd, fd.size.y * 0.3)
				var ombra := PackedVector2Array()
				for q in scheggia:
					ombra.append(q + Vector2(0, 2))
				ci.draw_colored_polygon(ombra, Color(0, 0, 0, 0.35 * alfa))
				_poligono_sfumato(ci, scheggia, Color(chiara.lightened(0.2), alfa), Color(chiara.darkened(0.12), alfa))
				ci.draw_polyline(scheggia + PackedVector2Array([scheggia[0]]), Color(col.darkened(0.6), alfa), 1.5, true)
				_testo_c(ci, fn, "%s/%s" % [str(c.get("attacco", 0)), str(c.get("difesa", 0))], fd.get_center(), int(w * 0.075), Color(CARTA_SCURA, alfa))
			if c.has("punti"):
				_scudo_punti(ci, fn, p + Vector2(w * 0.13, h * 0.925), w * 0.055, Color("#C99A2E"), str(c.punti), alfa)   # dentro la cornice, fuori dal riquadro
		"hearthstone":
			# carta dei giochi digitali: sagoma ad arco, ovale con la cornice d'oro spessa, nastro del nome che attraversa la
			# carta, gemma del costo sfaccettata, spada e scudo grandi in basso; tutto rotondo e gonfio
			var esterno := _forma_arco(r, h * 0.2, w * 0.1)
			var ombra := PackedVector2Array()
			for q in esterno:
				ombra.append(q + Vector2(3, 5))
			ci.draw_colored_polygon(ombra, Color(0, 0, 0, 0.35 * alfa))
			ci.draw_colored_polygon(esterno, Color("#33281F", alfa))
			var cr := r.grow(-w * 0.035)
			var corpo := _forma_arco(cr, h * 0.19, w * 0.075)
			var pietra := col.lerp(Color("#C9B79A"), 0.55)
			_poligono_sfumato(ci, corpo, Color(pietra.lightened(0.15), alfa), Color(pietra.darkened(0.2), alfa))
			_materia(ci, corpo, cr, "pietra", alfa)
			var ca := p + Vector2(w * 0.5, h * 0.3)
			var rx := w * 0.32
			var ry := h * 0.235
			var t_low := str(c.get("tipo", "")).to_lower()
			if t_low.contains("magia") or t_low.contains("incantesimo"):
				# le carte magia: ritratto rettangolare con i bordi di pergamena
				var rit := Rect2(ca - Vector2(rx, ry * 0.9), Vector2(rx, ry * 0.9) * 2)
				_rett(ci, rit.grow(w * 0.035), Color("#E9D8B0", alfa), w * 0.03)
				_materia(ci, _punti_rett(rit.grow(w * 0.035), w * 0.03), rit.grow(w * 0.035), "carta", alfa)
				_bordo(ci, rit.grow(w * 0.035), Color("#7A5A2A", alfa), w * 0.03, 2)
				_finestra(ci, rit, tex, Color("#2A2018"), alfa, w * 0.015)
			else:
				ci.draw_colored_polygon(_ellisse(ca + Vector2(0, 3), rx + w * 0.045, ry + w * 0.045), Color(0, 0, 0, 0.35 * alfa))
				_poligono_sfumato(ci, _ellisse(ca, rx + w * 0.045, ry + w * 0.045), Color("#F6D77A", alfa), Color("#8A6A1A", alfa))
				ci.draw_polyline(_chiuso(_ellisse(ca, rx + w * 0.045, ry + w * 0.045)), Color("#4A3610", alfa), 1.5, true)
				var ovale := _ellisse(ca, rx, ry)
				ci.draw_colored_polygon(ovale, Color("#2A2018", alfa))
				if tex:
					_immagine_forma(ci, tex, ovale, Rect2(ca - Vector2(rx, ry), Vector2(rx, ry) * 2), alfa)
				for i in 6:
					ci.draw_polyline(_chiuso(_ellisse(ca, rx - i, ry - i)), Color(0, 0, 0, 0.3 * (1.0 - i / 6.0) * alfa), 1.0, true)
				ci.draw_polyline(_chiuso(_ellisse(ca, rx + 1, ry + 1)), Color(PIANO_TESTO, 0.7 * alfa), 1.0, true)
			var box := Rect2(p + Vector2(w * 0.13, h * 0.645), Vector2(w * 0.74, h * 0.205))
			_riquadro_testo(ci, box, col, alfa, w * 0.05)
			_scrivi_testo(ci, f, testo, box, dx, dx_min, CARTA_SCURA, alfa)
			var nastro := Rect2(p + Vector2(w * 0.1, h * 0.515), Vector2(w * 0.8, h * 0.085))
			_nastro(ci, nastro, col.darkened(0.05), alfa, h * 0.02)
			_numero(ci, ft, titolo, nastro.get_center() - Vector2(0, h * 0.014), _adatta(ft, titolo, nastro.size.x * 0.88, int(w * 0.09)), alfa)
			# la gemma della rarità al centro sotto il nastro (comune, rara, epica, leggendaria)
			var rarita := {"comune": "#D8D8D8", "rara": "#2E6FD8", "epica": "#9B4FD0", "leggendaria": "#F08A24"}
			_gemma(ci, Vector2(p.x + w * 0.5, nastro.end.y + h * 0.016), w * 0.035, Color(rarita.get(str(c.get("rarita", "comune")), "#D8D8D8")), alfa)
			if str(c.get("tribu", "")) != "":   # la targhetta della tribù in basso al centro
				var targa := Rect2(p + Vector2(w * 0.3, h * 0.87), Vector2(w * 0.4, h * 0.05))
				_lastra(ci, targa, Color("#4A3A2C"), alfa)
				_testo_c(ci, ft, str(c.tribu), targa.get_center(), _adatta(ft, str(c.tribu), targa.size.x * 0.85, int(w * 0.05)), Color(PIANO_TESTO, alfa))
			if c.has("costo") and not c.get("costo") is Dictionary:
				_gettone(ci, fn, p + Vector2(w * 0.14, h * 0.085), w * 0.135, Color("#2E6FD8"), str(c.costo), alfa, "gemma")
			if c.has("attacco"):
				_gettone(ci, fn, p + Vector2(w * 0.15, h * 0.9), w * 0.12, Color("#E2B84A"), str(c.attacco), alfa, "spada")
			if c.has("difesa"):   # la salute: goccia rossa
				_goccia(ci, p + Vector2(w * 0.85, h * 0.9), w * 0.13, Color("#C0392B"), alfa)
				_numero(ci, fn, str(c.difesa), p + Vector2(w * 0.85, h * 0.91), int(w * 0.12), alfa)
			if c.has("punti"):
				_gettone(ci, fn, p + Vector2(w * 0.86, h * 0.085), w * 0.1, PIANO_ORO, str(c.punti), alfa, "moneta")
		"schizzo":
			# carta disegnata a mano col pennarello: foglio chiaro, bordi tremolanti, titolo spesso
			# prototipo fatto a mano: foglio ingiallito un po' storto, contorni a pennarello, nastro adesivo su un angolo
			var seme := absi(titolo.hash()) % 97
			var cc := r.get_center()
			ci.draw_set_transform_matrix(trasf * Transform2D(deg_to_rad(-1.5 + 3.0 * (seme % 7) / 6.0), cc) * Transform2D(0.0, -cc))
			_rett(ci, Rect2(p + Vector2(3, 4), r.size), Color(0, 0, 0, 0.25 * alfa), w * 0.03)
			var foglio := _punti_rett(r, w * 0.03)
			_poligono_sfumato(ci, foglio, Color("#FBF4DF", alfa), Color("#F0E2BD", alfa))
			_materia(ci, foglio, r, "carta", alfa * 1.3)
			var penna := col.darkened(0.35)
			if str(c.get("colore_tipo", "")) != "":
				# richiesta 16: il colore del tipo come fascia a pennarello lungo il bordo sinistro (come la classica ha il seme)
				_rett(ci, Rect2(p + Vector2(w * 0.045, h * 0.04), Vector2(w * 0.05, h * 0.92)), Color(Color(str(c.colore_tipo)), 0.85 * alfa), w * 0.02)
			_rett_mano(ci, r.grow(-w * 0.045), Color(penna, alfa), 2.6, seme)
			_testo_s(ci, ft, titolo, p.x + w * 0.1, p.y + h * 0.1, _adatta(ft, titolo, w * (0.6 if c.has("costo") else 0.78), int(w * 0.14)), Color(penna, alfa))
			_linea_mano(ci, p + Vector2(w * 0.1, h * 0.155), p + Vector2(w * 0.7, h * 0.155), Color(penna, alfa), 2.2, seme + 9)
			var arte := Rect2(p + Vector2(w * 0.1, h * 0.19), Vector2(w * 0.8, h * 0.46))
			if tex:
				_immagine_in(ci, tex, arte, alfa)
			else:
				for k in 7:   # tratteggio al posto del disegno
					_linea_mano(ci, arte.position + Vector2(arte.size.x * k / 7.0, arte.size.y), arte.position + Vector2(arte.size.x * (k + 1) / 7.0, 0), Color(col, 0.3 * alfa), 1.5, seme + k)
			_rett_mano(ci, arte, Color(CARTA_SCURA, 0.85 * alfa), 2.0, seme + 11)
			_scrivi_testo(ci, f, testo, Rect2(p + Vector2(w * 0.07, h * 0.67), Vector2(w * 0.86, h * 0.21)), int(w * 0.072), int(w * 0.05), CARTA_SCURA, alfa)
			if c.has("costo") and not c.get("costo") is Dictionary:
				var qc := p + Vector2(w * 0.84, h * 0.1)
				ci.draw_arc(qc, w * 0.075, 0.3, TAU + 0.1, 24, Color(penna, alfa), 2.4, true)
				_testo_c(ci, fn, str(c.costo), qc, int(w * 0.11), Color(penna, alfa))
			var basso := []
			if c.has("attacco"):
				basso.append(["spada", str(c.attacco)])
			if c.has("punti"):
				basso.append(["punti", str(c.punti)])
			if c.has("difesa"):
				basso.append(["scudo", str(c.difesa)])
			for i in basso.size():
				var q := p + Vector2(w * (0.5 + (i - (basso.size() - 1) / 2.0) * 0.3), h * 0.925)
				match basso[i][0]:
					"spada":
						_spada(ci, q - Vector2(w * 0.06, 0), w * 0.045, Color(penna, alfa))
					"scudo":
						_scudo(ci, q - Vector2(w * 0.06, 0), w * 0.035, Color(penna, alfa))
					_:
						ci.draw_arc(q - Vector2(w * 0.06, 0), w * 0.035, 0, TAU, 16, Color(penna, alfa), 2.0, true)
				_testo_c(ci, fn, basso[i][1], q + Vector2(w * 0.03, 0), int(w * 0.1), Color(penna, alfa))
			# il nastro adesivo semitrasparente sull'angolo in alto a destra
			var nc := p + Vector2(w * 0.9, h * 0.025)
			var ax := Vector2(cos(0.6), sin(0.6))
			var ay := ax.orthogonal()
			var lx := w * 0.17
			var ly := h * 0.03
			var nastro := PackedVector2Array([nc - ax * lx - ay * ly, nc + ax * lx - ay * ly, nc + ax * (lx - w * 0.01) - ay * ly * 0.3, nc + ax * lx + ay * ly, nc - ax * lx + ay * ly, nc - ax * (lx - w * 0.012) + ay * ly * 0.2])
			ci.draw_colored_polygon(nastro, Color("#F3E6A8", 0.55 * alfa))
			ci.draw_polyline(nastro + PackedVector2Array([nastro[0]]), Color(1, 1, 1, 0.35 * alfa), 1.0, true)
			_ripristina(ci)
		"progetto":
			# carta-progetto da tableau (come Ark Nova, Terraforming Mars, Everdell): costo in un riquadro in alto a sinistra,
			# icone-etichetta in alto a destra, fascia del titolo, requisito, illustrazione, riquadro dell'effetto, punti in basso
			var cr := _cornice(ci, r, Color("#E9DEC6"), alfa, "carta")
			var fascia := Rect2(Vector2(cr.position.x, p.y + h * 0.035), Vector2(cr.size.x, h * 0.085))
			_poligono_sfumato(ci, _punti_rett(fascia, 0.5), Color(col.lightened(0.12), alfa), Color(col.darkened(0.18), alfa))
			ci.draw_line(Vector2(fascia.position.x, fascia.end.y), fascia.end, Color(col.darkened(0.55), alfa), 1.5)
			var icone: Array = c.get("icone", [])
			_numero(ci, ft, titolo, Vector2(p.x + w * 0.25 + (w * (0.7 - 0.1 * icone.size())) / 2, fascia.get_center().y), _adatta(ft, titolo, w * (0.68 - 0.1 * icone.size()), int(w * 0.08)), alfa)
			for i in icone.size():
				_icona(ci, fn, Vector2(p.x + w * (0.885 - i * 0.1), fascia.get_center().y), w * 0.042, str(icone[i]), alfa)
			# il riquadro dorato del costo con il bordo inciso
			var box_costo := Rect2(p + Vector2(w * 0.035, h * 0.015), Vector2(w * 0.2, w * 0.2))
			_rett(ci, Rect2(box_costo.position + Vector2(0, 2), box_costo.size), Color(0, 0, 0, 0.35 * alfa), w * 0.03)
			_poligono_sfumato(ci, _punti_rett(box_costo, w * 0.03), Color("#F4D57E", alfa), Color("#B3842A", alfa))
			_bordo(ci, box_costo, Color("#5A3E0E", alfa), w * 0.03, 2)
			_bordo(ci, box_costo.grow(-w * 0.014), Color("#7A5714", 0.8 * alfa), w * 0.02)
			_bordo(ci, box_costo.grow(-w * 0.014 - 1), Color(1, 1, 1, 0.55 * alfa), w * 0.02)
			if c.get("costo") is Dictionary:
				var yy := box_costo.position.y + w * 0.055
				for k in c.costo:
					risorsa(ci, Vector2(box_costo.position.x + w * 0.06, yy), w * 0.032, str(k))
					_testo_s(ci, fn, str(c.costo[k]), box_costo.position.x + w * 0.105, yy, int(w * 0.06), Color(CARTA_SCURA, alfa))
					yy += w * 0.065
			elif c.has("costo"):
				_testo_c(ci, fn, str(c.costo), box_costo.get_center(), int(w * 0.12), Color(CARTA_SCURA, alfa))
			var y0 := h * 0.135
			if str(c.get("requisito", "")) != "":
				# il requisito su un'etichetta rossa a bandiera
				var rq := Rect2(p + Vector2(w * 0.25, h * 0.13), Vector2(w * 0.5, h * 0.048))
				var bandiera := PackedVector2Array([rq.position, Vector2(rq.end.x, rq.position.y), Vector2(rq.end.x - rq.size.y * 0.4, rq.get_center().y), rq.end, Vector2(rq.position.x, rq.end.y)])
				_poligono_sfumato(ci, bandiera, Color("#C9473A", alfa), Color("#8E2A20", alfa))
				_testo_s(ci, f, str(c.requisito), rq.position.x + w * 0.03, rq.get_center().y, _adatta(f, str(c.requisito), rq.size.x - w * 0.08, int(w * 0.048)), Color(PIANO_TESTO, alfa))
				y0 = h * 0.19
			var arte := Rect2(p + Vector2(w * 0.07, y0), Vector2(w * 0.86, h * (0.64 - y0 / h)))
			_finestra(ci, arte, tex, col.lerp(Color("#F3ECDC"), 0.45), alfa)
			ci.draw_rect(arte, Color(CARTA_SCURA, 0.6 * alfa), false, 1.0)
			var effetto := Rect2(Vector2(p.x + w * 0.07, arte.end.y + h * 0.02), Vector2(w * 0.86, p.y + h * 0.875 - arte.end.y - h * 0.02))
			_riquadro_testo(ci, effetto, col, alfa, w * 0.025)
			_scrivi_testo(ci, f, testo, effetto, dx, dx_min, CARTA_SCURA, alfa)
			_testo_s(ci, ft, tipo, p.x + w * 0.08, p.y + h * 0.925, _adatta(ft, tipo, w * 0.55, int(w * 0.055)), Color(col.darkened(0.45), alfa))
			if c.has("punti"):
				_ovale(ci, fn, p + Vector2(w * 0.83, h * 0.922), w * 0.11, h * 0.04, col, str(c.punti), alfa)
		"scheda":
			# Wingspan: colonna a sinistra su fondo carta con le icone grandi del costo, nome in corsivo, illustrazione su
			# fondo bianco senza cornice, fascia del potere con l'angolo smussato del colore del tipo
			var cr := _cornice(ci, r, Color("#EFE8D8"), alfa, "carta")
			var colonna := Rect2(cr.position + Vector2(w * 0.015, w * 0.015), Vector2(w * 0.23, h * 0.62))
			_rett(ci, colonna, Color(col.lerp(Color("#F6F0E2"), 0.72), alfa), w * 0.03)
			_bordo(ci, colonna, Color(col.darkened(0.2), 0.5 * alfa), w * 0.03)
			var yy := colonna.position.y + w * 0.08
			if c.get("costo") is Dictionary:
				for k in c.costo:
					for n in int(c.costo[k]):
						risorsa(ci, Vector2(colonna.position.x + w * 0.065 + (n % 2) * w * 0.1, yy + int(n / 2) * w * 0.1), w * 0.042, str(k))
					yy += w * 0.1 * ceili(int(c.costo[k]) / 2.0) + w * 0.03
			elif c.has("costo"):
				# richiesta 17 (Race for the Galaxy): "forma_costo" dà la forma per tipo, cerchio per i mondi, rombo per gli sviluppi
				var fc := str(c.get("forma_costo", "moneta"))
				_gettone(ci, fn, Vector2(colonna.get_center().x, yy + w * 0.02), w * 0.07, Color(str(c.get("colore_costo", "#D9B44A"))), str(c.costo), alfa, fc)
				yy += w * 0.18
			var attr: Dictionary = c.get("attributi", {})
			for k in attr:
				_testo_s(ci, f, "%s %s" % [str(k), str(attr[k])], colonna.position.x + w * 0.025, yy, _adatta(f, "%s %s" % [str(k), str(attr[k])], colonna.size.x - w * 0.04, int(w * 0.045)), Color(CARTA_SCURA, alfa))
				yy += w * 0.075
			if c.has("punti"):
				_ovale(ci, fn, Vector2(colonna.get_center().x, colonna.end.y - w * 0.09), w * 0.085, w * 0.06, col.darkened(0.1), str(c.punti), alfa)
			_testo_s(ci, ft, titolo, p.x + w * 0.29, p.y + h * 0.075, _adatta(ft, titolo, w * 0.64, int(w * 0.085)), Color(CARTA_SCURA, alfa))
			var arte := Rect2(p + Vector2(w * 0.29, h * 0.12), Vector2(w * 0.65, h * 0.5))
			_rett(ci, arte, Color(1, 1, 1, alfa), w * 0.02)
			if tex:
				_immagine_forma(ci, tex, _punti_rett(arte, w * 0.02), arte, alfa)
			var potere := Rect2(p + Vector2(w * 0.06, h * 0.675), Vector2(w * 0.88, h * 0.265))
			var pc := Color(str(c.get("potere_colore", col.to_html())))
			var smusso := PackedVector2Array([potere.position + Vector2(w * 0.08, 0), Vector2(potere.end.x, potere.position.y), potere.end, Vector2(potere.position.x, potere.end.y), potere.position + Vector2(0, w * 0.08)])
			ci.draw_colored_polygon(smusso, Color(pc.lerp(Color("#F7EFDC"), 0.55), alfa))
			_materia(ci, smusso, potere, "carta", alfa)
			ci.draw_polyline(_chiuso(smusso), Color(pc.darkened(0.4), alfa), 1.5, true)
			_scrivi_testo(ci, f, testo, potere, dx, dx_min, CARTA_SCURA, alfa)
		"avventura":
			# Slay the Spire: bordo scuro spesso, finestra ad arco a punta (attacco) o ovale (potere), globo luminoso del
			# costo, nastro del nome che sporge dai lati
			_rett(ci, r, Color("#15100D", alfa), w * 0.06)
			var cr := r.grow(-w * 0.05)
			var corpo := _punti_rett(cr, w * 0.04)
			_poligono_sfumato(ci, corpo, Color(col.lightened(0.05), alfa), Color(col.darkened(0.45), alfa))
			_materia(ci, corpo, cr, "pietra", alfa)
			_bordo(ci, cr, Color(1, 1, 1, 0.15 * alfa), w * 0.04)
			var fin := Rect2(p + Vector2(w * 0.13, h * 0.17), Vector2(w * 0.74, h * 0.4))
			var t_low := str(c.get("tipo", "")).to_lower()
			var forma := PackedVector2Array()
			if t_low.contains("attacc"):
				for i in 13:   # arco a punta: due archi che si incontrano in cima
					var t := i / 12.0
					forma.append(Vector2(lerpf(fin.position.x, fin.get_center().x, t), fin.position.y + fin.size.y * 0.3 * (1.0 - sin(t * PI / 2))))
				for i in range(1, 13):
					var t := i / 12.0
					forma.append(Vector2(lerpf(fin.get_center().x, fin.end.x, t), fin.position.y + fin.size.y * 0.3 * (1.0 - cos(t * PI / 2))))
				forma.append(fin.end)
				forma.append(Vector2(fin.position.x, fin.end.y))
			elif t_low.contains("poter"):
				forma = _ellisse(fin.get_center(), fin.size.x / 2, fin.size.y / 2)
			else:
				forma = _punti_rett(fin, w * 0.03)
			ci.draw_colored_polygon(forma, Color("#211A16", alfa))
			if tex:
				_immagine_forma(ci, tex, forma, fin, alfa)
			ci.draw_polyline(_chiuso(forma), Color("#C9A24A", alfa), 3.0, true)
			ci.draw_polyline(_chiuso(forma), Color(PIANO_TESTO, 0.6 * alfa), 1.0, true)
			var nastro := Rect2(p + Vector2(w * 0.03, h * 0.065), Vector2(w * 0.94, h * 0.075))
			_nastro(ci, nastro, col.lightened(0.2), alfa, h * 0.008)
			_numero(ci, ft, titolo, nastro.get_center() - Vector2(0, h * 0.004), _adatta(ft, titolo, nastro.size.x * 0.7, int(w * 0.085)), alfa)
			if tipo != "":
				var etich := Rect2(Vector2(p.x + w * 0.32, fin.end.y + h * 0.018), Vector2(w * 0.36, h * 0.045))
				_lastra(ci, etich, Color("#3A2E28"), alfa)
				_testo_c(ci, f, tipo, etich.get_center(), int(w * 0.045), Color(PIANO_TESTO, alfa))
			var box := Rect2(p + Vector2(w * 0.1, h * 0.67), Vector2(w * 0.8, h * 0.25))
			_rett(ci, box, Color(0, 0, 0, 0.28 * alfa), w * 0.04)
			_scrivi_testo(ci, f, testo, box, dx, dx_min, PIANO_TESTO, alfa, 0.06, true)
			if c.has("costo") and not c.get("costo") is Dictionary:
				var gc := p + Vector2(w * 0.11, h * 0.075)
				for i in 6:   # alone luminoso del globo
					ci.draw_circle(gc, w * (0.095 + 0.012 * (6 - i)), Color("#FF9A3C", 0.06 * alfa))
				_gettone(ci, fn, gc, w * 0.09, Color("#E8742A"), str(c.costo), alfa)
		"fazioni":
			# Star Realms, Dune Imperium: cornice tecnica di metallo scuro con gli angoli tagliati, segno della fazione in un
			# esagono, abilità in riquadri impilati con l'icona a sinistra e la linea luminosa del colore della fazione
			var esterno := _smussato(r, w * 0.07)
			var om := PackedVector2Array()
			for q in esterno:
				om.append(q + Vector2(3, 5))
			ci.draw_colored_polygon(om, Color(0, 0, 0, 0.35 * alfa))
			ci.draw_colored_polygon(esterno, Color("#0B0E13", alfa))
			var cr := r.grow(-w * 0.03)
			var corpo := _smussato(cr, w * 0.055)
			_poligono_sfumato(ci, corpo, Color("#2C3542", alfa), Color("#121820", alfa))
			_materia(ci, corpo, cr, "metallo", alfa * 1.4)
			ci.draw_polyline(_chiuso(corpo), Color(col.lightened(0.25), 0.8 * alfa), 1.5, true)
			var arte := Rect2(p + Vector2(w * 0.07, h * 0.055), Vector2(w * 0.86, h * 0.39))
			var fa := _smussato(arte, w * 0.04)
			ci.draw_colored_polygon(fa, Color(col.darkened(0.6), alfa))
			if tex:
				_immagine_forma(ci, tex, fa, arte, alfa)
			ci.draw_polyline(_chiuso(fa), Color(col.lightened(0.2), alfa), 1.5, true)
			if str(c.get("fazione", "")) != "":
				var ec := p + Vector2(w * 0.15, h * 0.1)
				var esa := PackedVector2Array()
				for i in 6:
					esa.append(ec + Vector2(cos(TAU * i / 6), sin(TAU * i / 6)) * w * 0.085)
				ci.draw_colored_polygon(_chiuso(esa), Color(0, 0, 0, 0.4 * alfa))
				_poligono_sfumato(ci, esa, Color(col.lightened(0.25), alfa), Color(col.darkened(0.3), alfa))
				ci.draw_polyline(_chiuso(esa), Color(col.lightened(0.5), alfa), 1.5, true)
				_numero(ci, f, str(c.fazione).left(2), ec, int(w * 0.08), alfa)
			if c.has("costo") and not c.get("costo") is Dictionary:
				_gettone(ci, fn, p + Vector2(w * 0.86, h * 0.1), w * 0.085, Color("#D9B44A"), str(c.costo), alfa, "moneta")
			var icone: Array = c.get("icone", [])
			for i in icone.size():   # le icone sul lato sinistro (dove puoi mandare un agente, ecc.)
				_icona(ci, fn, p + Vector2(w * 0.15, h * (0.21 + i * 0.075)), w * 0.045, str(icone[i]), alfa)
			var barra := Rect2(p + Vector2(w * 0.07, h * 0.455), Vector2(w * 0.86, h * 0.065))
			ci.draw_rect(barra, Color("#0B0E13", 0.9 * alfa))
			ci.draw_line(Vector2(barra.position.x, barra.end.y), barra.end, Color(col.lightened(0.3), alfa), 2.0)
			_testo_c(ci, ft, titolo.to_upper(), barra.get_center(), _adatta(ft, titolo.to_upper(), barra.size.x * 0.9, int(w * 0.07)), Color(PIANO_TESTO, alfa))
			var abil: Array = c.get("abilita", [{"testo": testo}] if testo != "" else [])
			var yy := p.y + h * 0.545
			var hb := (h * 0.39) / maxf(1, abil.size()) - h * 0.015
			for a in abil:
				var ab: Dictionary = a if a is Dictionary else {"testo": str(a)}
				var ac := Color(str(ab.get("colore", col.to_html())))
				var riq := Rect2(Vector2(p.x + w * 0.07, yy), Vector2(w * 0.86, hb))
				var rs := _smussato(riq, w * 0.025)
				_poligono_sfumato(ci, rs, Color(ac.darkened(0.55), 0.95 * alfa), Color(ac.darkened(0.75), 0.95 * alfa))
				ci.draw_polyline(_chiuso(rs), Color(ac, 0.5 * alfa), 1.0, true)
				ci.draw_line(riq.position + Vector2(2, w * 0.025), Vector2(riq.position.x + 2, riq.end.y - w * 0.025), Color(ac.lightened(0.3), 0.35 * alfa), 7.0)
				ci.draw_line(riq.position + Vector2(2, w * 0.025), Vector2(riq.position.x + 2, riq.end.y - w * 0.025), Color(ac.lightened(0.4), alfa), 2.5)
				if str(ab.get("icona", "")) != "":
					_icona(ci, fn, riq.position + Vector2(w * 0.1, hb / 2), minf(w * 0.055, hb * 0.35), str(ab.icona), alfa)
				_scrivi_testo(ci, f, str(ab.get("testo", "")), Rect2(riq.position + Vector2(w * 0.17, 0), Vector2(riq.size.x - w * 0.19, hb)), dx, dx_min, PIANO_TESTO, alfa, 0.03)
				yy += hb + h * 0.015
		"numerata":
			# The Crew, Scout: il numero gigantesco (60% dell'altezza), il motivo del seme in trasparenza sul fondo; con due
			# numeri la metà bassa è capovolta, con un taglio diagonale
			# con la base del mazzo (aspetto.json → carte.base, mazzi-digitali.md) il fronte è quell'immagine tinta del seme
			var base_tex := texture(str(c.get("base", base_carte)))
			if base_tex and not c.has("valore2"):
				_numerata_base(ci, r, c, col, base_tex, alfa, fn)
				return
			var scuro := bool(c.get("speciale", false)) and col.get_luminance() < 0.3   # le carte speciali scure (briscola, razzi): fondo scuro, numero chiaro
			var chiaro := col.lightened(0.08) if scuro else col.lerp(Color("#FBF6EA"), 0.84)
			var ink := PIANO_TESTO if scuro else col.darkened(0.15)
			var simbolo := str(c.get("simbolo", ""))
			_poligono_sfumato(ci, _punti_rett(r, w * 0.06), Color(chiaro.lightened(0.05), alfa), Color(chiaro.darkened(0.04), alfa))
			if tex:
				_immagine_in(ci, tex, r.grow(-w * 0.05), 0.15 * alfa)
			else:
				for y in range(1, 12):   # il motivo: rombi in trasparenza
					for x in range(1, 8):
						var q := p + Vector2(w * (x - 0.5 * (y % 2)) / 7.0, h * y / 12.0)
						ci.draw_colored_polygon(PackedVector2Array([q + Vector2(0, -6), q + Vector2(5, 0), q + Vector2(0, 6), q + Vector2(-5, 0)]), Color(col, 0.08 * alfa))
			_bordo(ci, r.grow(-w * 0.045), Color(col, alfa), w * 0.04, 3)
			_bordo(ci, r, Color(col.darkened(0.4), alfa), w * 0.06)
			var v1 := str(c.get("valore", titolo))
			if c.has("valore2"):
				var c2 := Color(str(c.get("colore2", col.to_html())))
				var taglio := PackedVector2Array([p + Vector2(w * 0.045, h * 0.62), p + Vector2(w * 0.955, h * 0.4), r.end - Vector2(w * 0.045, h * 0.03), Vector2(p.x + w * 0.045, r.end.y - h * 0.03)])
				ci.draw_colored_polygon(taglio, Color(c2.lerp(Color("#FBF6EA"), 0.7), alfa))
				ci.draw_line(taglio[0], taglio[1], Color(col, alfa), 3.0, true)
				_testo_c(ci, fn, v1, p + Vector2(w * 0.36, h * 0.26), _adatta(fn, v1, w * 0.6, int(h * 0.4)), Color(col.darkened(0.15), alfa))
				_ruota(ci, p + Vector2(w * 0.64, h * 0.74), PI)
				_testo_c(ci, fn, str(c.valore2), Vector2.ZERO, _adatta(fn, str(c.valore2), w * 0.6, int(h * 0.4)), Color(c2.darkened(0.25), alfa))
				_ripristina(ci)
			else:
				if v1 != "":
					_testo_c(ci, fn, v1, p + Vector2(w * 0.5, h * 0.5), _adatta(fn, v1, w * 0.8, int(h * 0.8)), Color(ink, alfa))
				elif simbolo != "":
					simbolo_seme(ci, simbolo, p + Vector2(w * 0.5, h * 0.5), w * 0.3, Color(ink, alfa))
				for i in 2:   # gli angoli opposti: numero e, sotto, il simbolo del seme
					_ruota(ci, p + (Vector2(w * 0.15, h * 0.09) if i == 0 else Vector2(w * 0.85, h * 0.91)), 0.0 if i == 0 else PI)
					_testo_c(ci, fn, v1, Vector2.ZERO, int(w * 0.12), Color(ink, alfa))
					if simbolo != "":
						simbolo_seme(ci, simbolo, Vector2(0, w * 0.13), w * 0.04, Color(ink, alfa))
					_ripristina(ci)
		"duello":
			# 7 Wonders Duel: fascia in alto del colore del tipo con le icone grandi dell'effetto, costo in gettoni impilati
			# a sinistra, illustrazione, nome su un nastro in basso
			var cr := _cornice(ci, r, Color("#D9CCAE"), alfa, "carta")
			var fascia := Rect2(cr.position, Vector2(cr.size.x, h * 0.2))
			_poligono_sfumato(ci, _punti_rett(fascia, w * 0.03), Color(col.lightened(0.15), alfa), Color(col.darkened(0.2), alfa))
			ci.draw_line(Vector2(fascia.position.x, fascia.end.y), fascia.end, Color(col.darkened(0.6), alfa), 2.0)
			var icone: Array = c.get("icone", [])
			for i in icone.size():
				_icona(ci, fn, Vector2(p.x + w * (0.5 + (i - (icone.size() - 1) / 2.0) * 0.2), fascia.get_center().y), w * 0.075, str(icone[i]), alfa)
			if icone.is_empty():
				_scrivi_testo(ci, f, testo, fascia, dx, dx_min, PIANO_TESTO, alfa)
			var arte := Rect2(p + Vector2(w * 0.21, h * 0.245), Vector2(w * 0.72, h * 0.59))
			_finestra(ci, arte, tex, col.lerp(PIANO_TESTO, 0.6), alfa, w * 0.02)
			if c.get("costo") is Dictionary:
				var yy := p.y + h * 0.29
				for k in c.costo:
					for n in int(c.costo[k]):
						_tondo(ci, Vector2(p.x + w * 0.115, yy), w * 0.055, Color("#EFE6D2"), alfa)
						risorsa(ci, Vector2(p.x + w * 0.115, yy), w * 0.038, str(k))
						yy += w * 0.13
			elif c.has("costo"):
				_gettone(ci, fn, p + Vector2(w * 0.115, h * 0.3), w * 0.065, Color("#D9B44A"), str(c.costo), alfa, "moneta")
			var nastro := Rect2(p + Vector2(w * 0.24, h * 0.865), Vector2(w * 0.66, h * 0.06))
			_nastro(ci, nastro, Color("#F3E7CB"), alfa, h * 0.006)
			_testo_c(ci, ft, titolo.to_upper(), nastro.get_center() - Vector2(0, h * 0.003), _adatta(ft, titolo.to_upper(), nastro.size.x * 0.9, int(w * 0.055)), Color(CARTA_SCURA, alfa))
			if str(c.get("catena", "")) != "":
				_gettone(ci, fn, p + Vector2(w * 0.115, h * 0.895), w * 0.055, Color("#8E9AA6"), str(c.catena).left(1), alfa)
		"biglietto":
			# Ticket to Ride: una piccola mappa con le due città come cerchi pieni, la linea tratteggiata, i punti grandi
			var cr := _cornice(ci, r, Color("#E6D3A8"), alfa, "carta")
			var citta: Array = c.get("citta", [titolo, ""])
			_testo_c(ci, ft, " – ".join(PackedStringArray(citta)).to_upper(), p + Vector2(w * 0.5, h * 0.075), _adatta(ft, " – ".join(PackedStringArray(citta)).to_upper(), w * 0.8, int(w * 0.065)), Color(CARTA_SCURA, alfa))
			var mappa := Rect2(p + Vector2(w * 0.08, h * 0.13), Vector2(w * 0.84, h * 0.62))
			_rett(ci, mappa, Color("#BFD6D8", alfa), w * 0.02)
			var terra := PackedVector2Array()   # una costa ondulata, sempre uguale
			for i in 48:
				var a := TAU * i / 48
				terra.append(mappa.get_center() + Vector2(cos(a) * mappa.size.x * 0.44, sin(a) * mappa.size.y * 0.44) * (1.0 + 0.07 * sin(a * 5.0) + 0.04 * sin(a * 11.0)))
			_poligono_sfumato(ci, terra, Color("#EFE3BF", alfa), Color("#DCCB98", alfa))
			ci.draw_polyline(_chiuso(terra), Color("#8FB3B8", alfa), 1.5, true)
			_bordo(ci, mappa, Color(CARTA_SCURA, 0.5 * alfa), w * 0.02)
			var a1 := mappa.position + mappa.size * Vector2(0.27, 0.28)
			var b1 := mappa.position + mappa.size * Vector2(0.72, 0.7)
			for k in 14:
				if k % 2 == 0:
					ci.draw_line(a1.lerp(b1, k / 14.0), a1.lerp(b1, (k + 1) / 14.0), Color(col, alfa), 4.0, true)
			for q in [a1, b1]:
				_tondo(ci, q, w * 0.045, Color("#C0392B"), alfa)
			_numero(ci, f, str(citta[0]), a1 - Vector2(0, w * 0.1), int(w * 0.065), alfa)
			if citta.size() > 1:
				_numero(ci, f, str(citta[1]), b1 + Vector2(0, w * 0.11), int(w * 0.065), alfa)
			if c.has("punti"):
				_gettone(ci, fn, p + Vector2(w * 0.78, h * 0.86), w * 0.11, PIANO_ORO, str(c.punti), alfa)
		"due_meta":
			# Gloomhaven: cornice di pietra incisa del colore della classe, le due metà su pergamena scura con il titolo
			# dell'azione in Cinzel, fascia centrale illustrata con l'iniziativa
			_cornice(ci, r, col, alfa, "pietra")
			_numero(ci, ft, titolo, p + Vector2(w * 0.5, h * 0.06), _adatta(ft, titolo, w * 0.66, int(w * 0.075)), alfa)
			if c.has("livello"):
				_gettone(ci, fn, p + Vector2(w * 0.1, h * 0.06), w * 0.05, col.darkened(0.2), str(c.livello), alfa)
			for meta in [["sopra", h * 0.105], ["sotto", h * 0.625]]:
				var box := Rect2(p + Vector2(w * 0.07, meta[1]), Vector2(w * 0.86, h * 0.27))
				_poligono_sfumato(ci, _punti_rett(box, w * 0.025), Color("#3D3126", alfa), Color("#251C15", alfa))
				_materia(ci, _punti_rett(box, w * 0.025), box, "carta", alfa)
				_bordo(ci, box, Color(PIANO_ORO, 0.5 * alfa), w * 0.025)
				var righe := str(c.get(meta[0], "")).split("\n")
				_testo_c(ci, ft, righe[0], box.position + Vector2(box.size.x / 2, box.size.y * 0.22), _adatta(ft, righe[0], box.size.x * 0.85, int(w * 0.065)), Color(Color("#E8C872"), alfa))
				if righe.size() > 1:
					_scrivi_testo(ci, f, "\n".join(righe.slice(1)), Rect2(box.position + Vector2(0, box.size.y * 0.36), Vector2(box.size.x, box.size.y * 0.6)), dx, dx_min, PIANO_TESTO, alfa, 0.06, true)
				if bool(c.get("perdita_" + meta[0], false)):
					# la metà si perde: segno in basso a destra del riquadro
					var q: Vector2 = box.end - Vector2(w * 0.08, w * 0.08)
					_tondo(ci, q, w * 0.045, Color("#5A4636"), alfa)
					ci.draw_line(q - Vector2(w, w) * 0.022, q + Vector2(w, w) * 0.022, Color(PIANO_TESTO, alfa), 2.0)
					ci.draw_line(q + Vector2(-w, w) * 0.022, q + Vector2(w, -w) * 0.022, Color(PIANO_TESTO, alfa), 2.0)
			var fascia := Rect2(p + Vector2(w * 0.05, h * 0.39), Vector2(w * 0.9, h * 0.22))
			_finestra(ci, fascia, tex, col.darkened(0.3), alfa)
			var ri := h * 0.055
			_tondo(ci, fascia.get_center(), ri, Color("#2A2018"), alfa)
			ci.draw_arc(fascia.get_center(), ri * 0.9, 0, TAU, 32, Color(PIANO_ORO, alfa), 2.0, true)
			var ini := str(c.get("iniziativa", ""))
			_numero(ci, fn, ini, fascia.get_center(), _adatta(fn, ini, ri * 1.5, int(ri * 1.05)), alfa)
		"potenziato":
			# Mage Knight: il riquadro potenziato ha il bagliore del colore del mana (bordo luminoso e velo), la nota
			# "di lato" in una striscia stretta in fondo
			_cornice(ci, r, col.darkened(0.35), alfa, "pietra")
			var arte := Rect2(p + Vector2(w * 0.075, h * 0.05), Vector2(w * 0.85, h * 0.33))
			_finestra(ci, arte, tex, col.darkened(0.5), alfa, w * 0.015)
			var nome := Rect2(p + Vector2(w * 0.05, h * 0.355), Vector2(w * 0.9, h * 0.065))
			_lastra(ci, nome, col.lerp(PIANO_TESTO, 0.72), alfa)
			_testo_c(ci, ft, titolo, nome.get_center(), _adatta(ft, titolo, nome.size.x * 0.88, int(w * 0.07)), Color(CARTA_SCURA, alfa))
			var base := Rect2(p + Vector2(w * 0.075, h * 0.445), Vector2(w * 0.85, h * 0.2))
			_riquadro_testo(ci, base, col, alfa, w * 0.025)
			_scrivi_testo(ci, f, testo, base, dx, dx_min, CARTA_SCURA, alfa, 0.06, true)
			var cp := Color(str(c.get("colore_potenziato", col.to_html())))
			var forte := Rect2(p + Vector2(w * 0.075, h * 0.67), Vector2(w * 0.85, h * 0.2))
			for i in range(6, 0, -1):   # il bagliore del mana
				_bordo(ci, forte.grow(i), Color(cp.lightened(0.3), 0.12 * (1.0 - i / 7.0) * alfa), w * 0.025 + i, 2)
			_riquadro_testo(ci, forte, cp, alfa, w * 0.025)
			_rett(ci, forte, Color(cp, 0.1 * alfa), w * 0.025)
			_bordo(ci, forte, Color(cp, alfa), w * 0.025, 2)
			_gemma(ci, forte.position + Vector2(w * 0.01, w * 0.01), w * 0.04, cp, alfa)
			_scrivi_testo(ci, f, str(c.get("potenziato", "")), forte, dx, dx_min, CARTA_SCURA, alfa, 0.06, true)
			if str(c.get("di_lato", "")) != "":
				var striscia := Rect2(p + Vector2(w * 0.2, h * 0.895), Vector2(w * 0.6, h * 0.045))
				_rett(ci, striscia, Color(0, 0, 0, 0.45 * alfa), h * 0.0225)
				_testo_c(ci, f, Lingua.t("di lato: %s") % str(c.di_lato), striscia.get_center(), _adatta(f, Lingua.t("di lato: %s") % str(c.di_lato), striscia.size.x * 0.9, int(w * 0.045)), Color(PIANO_TESTO, alfa))
		"centrale":
			# Power Grid: carta quadrata, numero enorme in un riquadro in alto a sinistra, consumo e resa come icone grandi
			# con i numeri, fondo del colore della risorsa con la sfumatura
			var lq := minf(w, h)
			var q := Rect2(p + Vector2((w - lq) / 2, (h - lq) / 2), Vector2(lq, lq))
			_rett(ci, Rect2(q.position + Vector2(3, 5), q.size), Color(0, 0, 0, 0.35 * alfa), lq * 0.04)
			var cr := _cornice(ci, q, col, alfa, "metallo")
			var arte := Rect2(cr.position + Vector2(lq * 0.05, lq * 0.05), Vector2(cr.size.x - lq * 0.1, lq * 0.58))
			_finestra(ci, arte, tex, col.darkened(0.4), alfa, lq * 0.02)
			var nb := Rect2(q.position + Vector2(lq * 0.05, lq * 0.05), Vector2(lq * 0.3, lq * 0.22))
			_rett(ci, Rect2(nb.position + Vector2(0, 2), nb.size), Color(0, 0, 0, 0.35 * alfa), lq * 0.03)
			_poligono_sfumato(ci, _punti_rett(nb, lq * 0.03), Color("#FBF6EA", alfa), Color("#D9D0BE", alfa))
			_bordo(ci, nb, Color(CARTA_SCURA, alfa), lq * 0.03, 2)
			_testo_c(ci, fn, str(c.get("numero", "")), nb.get_center(), _adatta(fn, str(c.get("numero", "")), nb.size.x * 0.85, int(lq * 0.2)), Color(CARTA_SCURA, alfa))
			var banda := Rect2(cr.position + Vector2(lq * 0.05, lq * 0.67), Vector2(cr.size.x - lq * 0.1, lq * 0.2))
			_rett(ci, banda, Color(0, 0, 0, 0.45 * alfa), lq * 0.03)
			var x0 := banda.position.x + lq * 0.08
			for k in c.get("consumo", {}):
				risorsa(ci, Vector2(x0, banda.get_center().y), lq * 0.055, str(k))
				_numero(ci, fn, "×%s" % str(c.consumo[k]), Vector2(x0 + lq * 0.11, banda.get_center().y), int(lq * 0.08), alfa)
				x0 += lq * 0.24
			_testo_c(ci, fn, "→", Vector2(banda.get_center().x + lq * 0.06, banda.get_center().y), int(lq * 0.08), Color(PIANO_TESTO, 0.7 * alfa))
			var casa := Vector2(banda.end.x - lq * 0.13, banda.get_center().y)
			var tetto := PackedVector2Array([casa + Vector2(-lq * 0.075, lq * 0.065), casa + Vector2(lq * 0.075, lq * 0.065), casa + Vector2(lq * 0.075, -lq * 0.02), casa + Vector2(0, -lq * 0.085), casa + Vector2(-lq * 0.075, -lq * 0.02)])
			_poligono_sfumato(ci, tetto, Color("#F4EFE6", alfa), Color("#C9BFAE", alfa))
			ci.draw_polyline(_chiuso(tetto), Color(CARTA_SCURA, alfa), 1.5, true)
			_testo_c(ci, fn, str(c.get("resa", "")), casa + Vector2(0, lq * 0.01), int(lq * 0.08), Color(CARTA_SCURA, alfa))
		"bordi":
			# Innovation: le quattro posizioni delle icone sono tessere quadrate stampate con il bordo, il colore della carta
			# deciso, l'età in un tondo in alto: così il ventaglio ne scopre una parte
			var cr := _cornice(ci, r, col.darkened(0.05), alfa, "carta")
			var icone: Dictionary = c.get("icone", {})
			var posti := {"as": Vector2(w * 0.15, h * 0.1), "bs": Vector2(w * 0.15, h * 0.885), "bc": Vector2(w * 0.5, h * 0.885), "bd": Vector2(w * 0.85, h * 0.885)}
			for k in posti:
				var tess := Rect2(p + posti[k] - Vector2(w, w) * 0.1, Vector2(w, w) * 0.2)
				_rett(ci, Rect2(tess.position + Vector2(0, 2), tess.size), Color(0, 0, 0, 0.35 * alfa), w * 0.025)
				if icone.has(k) and str(icone[k]) != "":
					_poligono_sfumato(ci, _punti_rett(tess, w * 0.025), Color("#FBF6EA", alfa), Color("#DDD3C0", alfa))
					_bordo(ci, tess, Color(CARTA_SCURA, alfa), w * 0.025, 2)
					_bordo(ci, tess.grow(-w * 0.02), Color(col, 0.6 * alfa), w * 0.015)
					_testo_c(ci, f, str(icone[k]), tess.get_center(), int(w * 0.11), Color(col.darkened(0.45), alfa))
				else:   # posizione vuota: la tessera è stampata in scuro
					_rett(ci, tess, Color(col.darkened(0.45), alfa), w * 0.025)
					_bordo(ci, tess, Color(CARTA_SCURA, alfa), w * 0.025, 2)
			_numero(ci, ft, titolo, p + Vector2(w * 0.5, h * 0.1), _adatta(ft, titolo, w * 0.42, int(w * 0.085)), alfa)
			if c.has("eta"):
				_gettone(ci, fn, p + Vector2(w * 0.85, h * 0.1), w * 0.08, col.darkened(0.35), str(c.eta), alfa)
			var box := Rect2(p + Vector2(w * 0.075, h * 0.19), Vector2(w * 0.85, h * 0.6))
			_riquadro_testo(ci, box, col, alfa, w * 0.025)
			_scrivi_testo(ci, f, testo, box, dx, dx_min, CARTA_SCURA, alfa)
		_:
			# minimale (Love Letter, Sushi Go): colore pieno senza cornice, titolo enorme, la figura scontornata al centro,
			# numeri grandi negli angoli, un solo dettaglio di colore contrastante. Il vuoto è il design.
			# l'illustrazione si fonde con la carta: se ha un fondo piatto, la carta prende quel colore (pieno, senza sfumatura)
			var piatto := fondo_piatto(tex) if tex else Color(0, 0, 0, 0)
			if piatto.a > 0:
				col = piatto
				_rett(ci, r, Color(col, alfa), w * 0.06)
			else:
				_poligono_sfumato(ci, _punti_rett(r, w * 0.06), Color(col.lightened(0.05), alfa), Color(col.darkened(0.07), alfa))
			_bordo(ci, r, Color(col.darkened(0.3), alfa), w * 0.06)
			var lum := col.srgb_to_linear().get_luminance()   # bianco o nero secondo il contrasto vero (WCAG)
			var ink := CARTA_SCURA if (lum + 0.05) / 0.06 > 1.05 / (lum + 0.05) else PIANO_TESTO
			var accento := Color.from_hsv(fmod(col.h + 0.5, 1.0), 0.75, 0.98)
			var dt := _adatta(ft, titolo, w * 0.84, int(w * 0.15))
			ci.draw_string(ft, p + Vector2(w * 0.08, h * 0.05 + ft.get_ascent(dt)), titolo, HORIZONTAL_ALIGNMENT_LEFT, -1, dt, Color(ink, alfa))
			_rett(ci, Rect2(p + Vector2(w * 0.08, h * 0.07 + ft.get_height(dt)), Vector2(w * 0.16, maxf(3, h * 0.012))), Color(accento, alfa), 2)
			var arte := Rect2(p + Vector2(w * 0.12, h * 0.23), Vector2(w * 0.76, h * 0.43))
			if tex:
				_immagine_contenuta(ci, tex, arte, alfa)
			else:
				ci.draw_circle(arte.get_center(), w * 0.24, Color(col.lightened(0.2), alfa))
			_scrivi_testo(ci, f, testo, Rect2(p + Vector2(w * 0.12, h * 0.68), Vector2(w * 0.76, h * 0.15)), dx, dx_min, ink, alfa, 0.0)
			var dn := int(w * 0.16)
			if c.get("costo") is Dictionary:
				_costo_carta(ci, fn, c, p + Vector2(w * 0.12, h * 0.92), w * 0.05, col, alfa)
			elif c.has("costo"):
				ci.draw_string(fn, p + Vector2(w * 0.07, h * 0.96), str(c.costo), HORIZONTAL_ALIGNMENT_LEFT, -1, dn, Color(ink, alfa))
			if c.has("punti"):
				ci.draw_string(fn, p + Vector2(w * 0.07, h * 0.96), str(c.punti), HORIZONTAL_ALIGNMENT_RIGHT, w * 0.86, dn, Color(ink, alfa))

## Un'icona-etichetta su una carta: una risorsa del gioco se il nome è tra le risorse, altrimenti un tondo con il
## simbolo o le prime lettere (es. "⚔", "+2", "Mare").
static func _icona(ci: CanvasItem, f: Font, c: Vector2, r: float, nome: String, alfa: float) -> void:
	if risorse.has(nome):
		risorsa(ci, c, r, nome)
		return
	_tondo(ci, c, r, Color("#3A3028"), alfa)
	ci.draw_arc(c, r * 0.92, 0, TAU, 24, Color(PIANO_ORO, 0.8 * alfa), 1.5, true)
	# un'icona, non un'etichetta: il simbolo o al massimo una lettera ("Uccelli" → U), il nome intero sta nei dati
	var segno := nome if nome.length() <= 2 else nome.left(1).to_upper()
	_testo_c(ci, f, segno, c, int(r * (1.1 if segno.length() <= 1 else 0.8)), Color(1, 1, 1, alfa))

## La dimensione del testo che entra in larghezza (i titoli lunghi si rimpiccioliscono invece di essere tagliati).
static func _adatta(f: Font, t: String, larghezza: float, dim: int) -> int:
	while dim > 7 and f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x > larghezza:
		dim -= 1
	return dim

# ---------- le regole comuni delle carte (richiesta 11 del design: caratteri, cornice a tre livelli, finestra, gettoni, materia) ----------

## I caratteri (OFL, in fonts/): [titoli, testo, numeri] per famiglia; ogni stile delle carte ha la sua famiglia.
const FAMIGLIE := {
	"fiaba": ["fraunces-latin-700-italic", "alegreya-latin-400-normal", "fraunces-latin-600-normal"],
	"epico": ["cinzel-latin-700-normal", "crimson-pro-latin-400-normal", "cinzel-latin-700-normal"],
	"digitale": ["lilita-one-latin-400-normal", "nunito-latin-700-normal", "lilita-one-latin-400-normal"],
	"tecnico": ["barlow-condensed-latin-700-normal", "barlow-latin-400-normal", "barlow-condensed-latin-700-normal"],
	"mano": ["patrick-hand-latin-400-normal", "patrick-hand-latin-400-normal", "patrick-hand-latin-400-normal"],
	"moderno": ["archivo-black-latin-400-normal", "archivo-latin-400-normal", "archivo-black-latin-400-normal"],
}
const FAMIGLIA_STILE := {"classica": "fiaba", "dominion": "fiaba", "scheda": "fiaba", "progetto": "fiaba",
	"magic": "epico", "potenziato": "epico", "due_meta": "epico", "hearthstone": "digitale", "avventura": "digitale",
	"fazioni": "tecnico", "centrale": "tecnico", "bordi": "tecnico", "schizzo": "mano",
	"minimale": "moderno", "numerata": "moderno", "duello": "moderno", "biglietto": "moderno", "luogo": "tecnico"}
static var _font := {}

## Un carattere di fonts/ (nome del file senza .woff2); i simboli che non ha (★ ⚔) li prende dal carattere di base.
static func font(nome: String) -> Font:
	if not _font.has(nome):
		var ff := _carica_font("res://fonts/%s.woff2" % nome)
		if ff:
			ff.fallbacks = [ThemeDB.fallback_font]
			_font[nome] = ff
		else:
			_font[nome] = ThemeDB.fallback_font
	return _font[nome]

## ruolo: 0 titoli, 1 testo, 2 numeri.
static func font_stile(stile: String, ruolo: int) -> Font:
	return font(FAMIGLIE[FAMIGLIA_STILE.get(stile, "fiaba")][ruolo])

## I punti di un rettangolo arrotondato (poligono convesso, per riempirlo di sfumature e trame).
static func _punti_rett(r: Rect2, raggio: float, passi := 6) -> PackedVector2Array:
	var pts := PackedVector2Array()
	var rg := clampf(raggio, 0.5, minf(r.size.x, r.size.y) / 2)
	for k in 4:
		var c: Vector2 = [r.position + Vector2(r.size.x - rg, rg), r.end - Vector2(rg, rg), r.position + Vector2(rg, r.size.y - rg), r.position + Vector2(rg, rg)][k]
		for i in passi + 1:
			var a := -PI / 2 + PI / 2 * (k + float(i) / passi)
			var q := c + Vector2(cos(a), sin(a)) * rg
			if pts.is_empty() or pts[-1].distance_to(q) > 0.01:   # punti doppi (raggio = metà del lato): la triangolazione fallisce
				pts.append(q)
	if pts.size() > 3 and pts[0].distance_to(pts[-1]) <= 0.01:
		pts.remove_at(pts.size() - 1)
	return pts

static func _ellisse(c: Vector2, rx: float, ry: float, n := 40) -> PackedVector2Array:
	var pts := PackedVector2Array()
	for i in n:
		pts.append(c + Vector2(cos(TAU * i / n) * rx, sin(TAU * i / n) * ry))
	return pts

static func _chiuso(pts: PackedVector2Array) -> PackedVector2Array:
	return pts + PackedVector2Array([pts[0]])

## Un poligono con la luce in alto e l'ombra in basso (sfumatura verticale).
static func _poligono_sfumato(ci: CanvasItem, pts: PackedVector2Array, alto: Color, basso: Color) -> void:
	var y0 := INF
	var y1 := -INF
	for q in pts:
		y0 = minf(y0, q.y)
		y1 = maxf(y1, q.y)
	var cols := PackedColorArray()
	for q in pts:
		cols.append(alto.lerp(basso, (q.y - y0) / maxf(1.0, y1 - y0)))
	ci.draw_polygon(pts, cols)

static func _bordo(ci: CanvasItem, r: Rect2, col: Color, raggio: float, larghezza := 1) -> void:
	var sb := StyleBoxFlat.new()
	sb.draw_center = false
	sb.border_color = col
	sb.set_border_width_all(larghezza)
	sb.set_corner_radius_all(int(maxf(raggio, 0)))
	sb.anti_aliasing = true
	ci.draw_style_box(sb, r)

## L'immagine in cover dentro un poligono qualunque (finestra arrotondata, ovale): box = il riquadro da coprire.
static func _immagine_forma(ci: CanvasItem, tex: Texture2D, pts: PackedVector2Array, box: Rect2, alfa := 1.0) -> void:
	var ts := tex.get_size()
	var k := maxf(box.size.x / ts.x, box.size.y / ts.y)
	var orig := (ts - box.size / k) / 2
	var uv := PackedVector2Array()
	for q in pts:
		uv.append((orig + (q - box.position) / k) / ts)
	ci.draw_colored_polygon(pts, Color(1, 1, 1, alfa), uv, tex)

## Il colore del fondo di un'immagine se è piatto (i bordi tutti quasi uguali), altrimenti trasparente.
## Calcolato una volta per immagine; serve allo stile minimale per far fondere la figura con la carta.
static var _piatti := {}
static func fondo_piatto(tex: Texture2D) -> Color:
	if not _piatti.has(tex):
		var img := tex.get_image()
		if img.is_compressed():
			img.decompress()
		var n := 0
		var somma := Vector3.ZERO
		var px := []
		var lw := img.get_width()
		var lh := img.get_height()
		for i in 24:   # 24 punti per lato, a 2 px dal bordo
			for q in [Vector2i(int((lw - 1) * i / 23.0), 2), Vector2i(int((lw - 1) * i / 23.0), lh - 3), Vector2i(2, int((lh - 1) * i / 23.0)), Vector2i(lw - 3, int((lh - 1) * i / 23.0))]:
				var cc := img.get_pixelv(q)
				px.append(cc)
				somma += Vector3(cc.r, cc.g, cc.b)
				n += 1
		var media := somma / n
		var scarto := 0.0
		for cc in px:
			scarto = maxf(scarto, Vector3(cc.r, cc.g, cc.b).distance_to(media))
		_piatti[tex] = Color(media.x, media.y, media.z) if scarto < 0.12 else Color(0, 0, 0, 0)
	return _piatti[tex]

## L'immagine intera (contain), centrata: per le figure scontornate.
static func _immagine_contenuta(ci: CanvasItem, tex: Texture2D, r: Rect2, alfa := 1.0) -> void:
	var ts := tex.get_size()
	var k := minf(r.size.x / ts.x, r.size.y / ts.y)
	ci.draw_texture_rect(tex, Rect2(r.get_center() - ts * k / 2, ts * k), false, Color(1, 1, 1, alfa))

## La materia (A6): carta, pietra o metallo, una trama di rumore generata una volta e stesa al 6-10%.
static var _trame := {}
static func _trama(tipo: String) -> Texture2D:
	if not _trame.has(tipo):
		var img := Image.create(160, 240, false, Image.FORMAT_RGB8)
		var n := FastNoiseLite.new()
		n.seed = 3
		n.frequency = {"carta": 0.2, "pietra": 0.035, "metallo": 0.05}.get(tipo, 0.2)
		n.fractal_octaves = 5 if tipo == "pietra" else 3
		var rng := RandomNumberGenerator.new()
		rng.seed = 5
		for y in 240:
			for x in 160:
				var v := n.get_noise_2d(x * 0.15, y * 4.0) if tipo == "metallo" else n.get_noise_2d(x, y)
				if tipo == "carta":
					v = v * 0.5 + rng.randf_range(-0.5, 0.5)
				var g := clampf(0.5 + v * 0.5, 0, 1)
				img.set_pixel(x, y, Color(g, g, g))
		_trame[tipo] = ImageTexture.create_from_image(img)
	return _trame[tipo]

static func _materia(ci: CanvasItem, pts: PackedVector2Array, box: Rect2, tipo: String, alfa := 1.0) -> void:
	var uv := PackedVector2Array()
	for q in pts:
		uv.append((q - box.position) / box.size)
	ci.draw_colored_polygon(pts, Color(1, 1, 1, {"carta": 0.08, "pietra": 0.1, "metallo": 0.08}.get(tipo, 0.08) * alfa), uv, _trama(tipo))

## La cornice a tre livelli (A3): bordo esterno scuro, cornice del colore con luce e ombra (e la materia), luce sul filo.
## Restituisce il rettangolo della cornice, dentro cui stanno finestra e testo.
static func _cornice(ci: CanvasItem, r: Rect2, col: Color, alfa: float, materia := "") -> Rect2:
	var rg := r.size.x * 0.04
	_rett(ci, r, Color(col.darkened(0.72), alfa), rg)
	var cr := r.grow(-r.size.x * 0.03)
	var pts := _punti_rett(cr, rg * 0.8)
	_poligono_sfumato(ci, pts, Color(col.lightened(0.15), alfa), Color(col.darkened(0.15), alfa))
	if materia != "":
		_materia(ci, pts, cr, materia, alfa)
	_bordo(ci, cr, Color(1, 1, 1, 0.18 * alfa), rg * 0.8)
	return cr

## La finestra dell'illustrazione (A4): l'immagine in cover, incassata (ombra interna), con il filetto chiaro intorno.
static func _finestra(ci: CanvasItem, a: Rect2, tex: Texture2D, fondo: Color, alfa: float, raggio := 0.0) -> void:
	_rett(ci, a, Color(fondo, alfa), raggio)
	if tex == null and _ripiego != "":
		# carta senza illustrazione: l'icona del suo tipo, grande e tenue sul colore (mai un rettangolo vuoto)
		simbolo_seme(ci, _ripiego, a.get_center(), minf(a.size.x, a.size.y) * 0.3, Color(fondo.lightened(0.45), 0.5 * alfa))
	if tex:
		if raggio > 0:
			_immagine_forma(ci, tex, _punti_rett(a, raggio), a, alfa)
		else:
			_immagine_in(ci, tex, a, alfa)
	var n := clampi(int(a.size.x * 0.03), 2, 8)
	for i in n:
		_bordo(ci, a.grow(-i), Color(0, 0, 0, 0.32 * (1.0 - float(i) / n) * alfa), raggio - i)
	_bordo(ci, a.grow(1), Color(PIANO_TESTO, 0.75 * alfa), raggio + 1)

## Il riquadro del testo (A7): pergamena chiara velata della tinta della carta, materia, contorno e filetto chiaro.
static func _riquadro_testo(ci: CanvasItem, box: Rect2, col: Color, alfa: float, raggio: float) -> void:
	_rett(ci, box, Color(Color("#F7EFDC").lerp(col, 0.05), alfa), raggio)
	_materia(ci, _punti_rett(box, raggio), box, "carta", alfa)
	_bordo(ci, box, Color(CARTA_SCURA, 0.35 * alfa), raggio)
	_bordo(ci, box.grow(-2), Color(1, 1, 1, 0.55 * alfa), raggio - 2)

## Il testo di una carta dentro un riquadro: si rimpicciolisce fino a dim_min per entrare; a sinistra se supera
## due righe, centrato se è breve; centrato in verticale.
static func _scrivi_testo(ci: CanvasItem, f: Font, testo: String, box: Rect2, dim_max: int, dim_min: int, col: Color, alfa: float, margine := 0.06, centrato := false) -> void:
	if testo == "":
		return
	if _testo_verde:
		col = Color(VERDE_FATTO)   # la faccia potenziata
	var dentro := box.grow(-box.size.x * margine)
	var dim := dim_max
	var sz := f.get_multiline_string_size(testo, HORIZONTAL_ALIGNMENT_LEFT, dentro.size.x, dim)
	while dim > dim_min and sz.y > dentro.size.y:
		dim -= 1
		sz = f.get_multiline_string_size(testo, HORIZONTAL_ALIGNMENT_LEFT, dentro.size.x, dim)
	if dim < 10:
		return   # niente testo sotto 10 px sullo schermo: l'effetto si legge sulla carta ingrandita
	var righe := roundi(sz.y / f.get_height(dim))
	var y := dentro.position.y + maxf(0, (dentro.size.y - sz.y) / 2) + f.get_ascent(dim)
	ci.draw_multiline_string(f, Vector2(dentro.position.x, y), testo, HORIZONTAL_ALIGNMENT_LEFT if righe > 2 and not centrato else HORIZONTAL_ALIGNMENT_CENTER, dentro.size.x, dim, -1 if sz.y <= dentro.size.y + 1 else maxi(1, int(dentro.size.y / f.get_height(dim))), Color(col, alfa))

## Un numero di costo o punti (A2): chiaro con il contorno scuro, si stacca da qualunque fondo.
static func _numero(ci: CanvasItem, f: Font, t: String, c: Vector2, dim: int, alfa: float, col := PIANO_TESTO) -> void:
	if dim <= 0 or t == "":
		return
	var pos := c + Vector2(-f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x / 2, (f.get_ascent(dim) - f.get_descent(dim)) / 2)
	ci.draw_string_outline(f, pos, t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim, maxi(3, int(dim * 0.16)), Color(CARTA_SCURA, alfa))
	ci.draw_string(f, pos, t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim, Color(col, alfa))

## Testo a sinistra, centrato in verticale su cy.
static func _testo_s(ci: CanvasItem, f: Font, t: String, x: float, cy: float, dim: int, col: Color, larghezza := -1.0) -> void:
	if _titolo_verde != "" and t == _titolo_verde:
		col = Color(VERDE_FATTO, col.a)
	ci.draw_string(f, Vector2(x, cy + (f.get_ascent(dim) - f.get_descent(dim)) / 2), t, HORIZONTAL_ALIGNMENT_LEFT, larghezza, dim, col)

## Un tondo con la luce in alto, il bordo e l'ombra (base dei gettoni); moneta = con l'anello inciso.
static func _tondo(ci: CanvasItem, c: Vector2, r: float, col: Color, alfa: float, moneta := false) -> void:
	ci.draw_circle(c + Vector2(0, maxf(1.5, r * 0.08)), r, Color(0, 0, 0, 0.35 * alfa))
	ci.draw_circle(c, r, Color(col.darkened(0.45), alfa))
	_poligono_sfumato(ci, _ellisse(c, r * 0.88, r * 0.88, 32), Color(col.lightened(0.3), alfa), Color(col.darkened(0.15), alfa))
	if moneta:
		ci.draw_arc(c, r * 0.7, 0, TAU, 32, Color(col.darkened(0.3), alfa), maxf(1.0, r * 0.06), true)
		ci.draw_arc(c, r * 0.64, 0, TAU, 32, Color(col.lightened(0.4), 0.7 * alfa), 1.0, true)
	ci.draw_arc(c, r * 0.76, -2.6, -1.5, 10, Color(1, 1, 1, 0.45 * alfa), maxf(1.0, r * 0.08), true)

## Una gemma sfaccettata (il costo): sei facce illuminate dall'alto a sinistra, la tavola chiara al centro, un riflesso.
static func _gemma(ci: CanvasItem, c: Vector2, r: float, col: Color, alfa: float) -> void:
	var pts := PackedVector2Array()
	for i in 6:
		pts.append(c + Vector2(cos(-PI / 2 + TAU * i / 6), sin(-PI / 2 + TAU * i / 6)) * r)
	var ombra := PackedVector2Array()
	for q in pts:
		ombra.append(q + Vector2(0, maxf(1.5, r * 0.08)))
	ci.draw_colored_polygon(ombra, Color(0, 0, 0, 0.35 * alfa))
	for i in 6:
		var luce := (cos(-PI / 2 + TAU * (i + 0.5) / 6 + PI * 0.75) + 1) / 2
		ci.draw_colored_polygon(PackedVector2Array([c, pts[i], pts[(i + 1) % 6]]), Color(col.darkened(0.35).lerp(col.lightened(0.35), luce), alfa))
	var tavola := PackedVector2Array()
	for q in pts:
		tavola.append(c + (q - c) * 0.5)
	ci.draw_colored_polygon(tavola, Color(col.lightened(0.12), 0.85 * alfa))
	ci.draw_polyline(pts + PackedVector2Array([pts[0]]), Color(col.darkened(0.6), alfa), maxf(1.5, r * 0.08), true)
	ci.draw_circle(c + Vector2(-0.28, -0.42) * r, r * 0.1, Color(1, 1, 1, 0.55 * alfa))

## L'ovale dei punti (carte progetto) e lo scudo con il numero.
static func _ovale(ci: CanvasItem, f: Font, c: Vector2, rx: float, ry: float, col: Color, testo: String, alfa: float) -> void:
	ci.draw_colored_polygon(_ellisse(c + Vector2(0, 2), rx, ry), Color(0, 0, 0, 0.35 * alfa))
	ci.draw_colored_polygon(_ellisse(c, rx, ry), Color(col.darkened(0.5), alfa))
	_poligono_sfumato(ci, _ellisse(c, rx * 0.9, ry * 0.86), Color(col.lightened(0.25), alfa), Color(col.darkened(0.15), alfa))
	_numero(ci, f, testo, c, int(ry * 1.25), alfa)

static func _scudo_punti(ci: CanvasItem, f: Font, c: Vector2, s: float, col: Color, testo: String, alfa: float) -> void:
	_scudo(ci, c, s, Color(col, alfa))
	_numero(ci, f, testo, c - Vector2(0, s * 0.08), int(s * 1.05), alfa)

## Un nastro (il nome): corpo un po' curvo con luce e ombra, le code piegate dietro ai lati.
static func _nastro(ci: CanvasItem, r: Rect2, col: Color, alfa: float, curva := 0.0) -> void:
	var h := r.size.y
	for s in [-1, 1]:
		var x0: float = r.position.x if s < 0 else r.end.x
		var y0 := r.position.y + h * 0.3
		var y1 := r.end.y + h * 0.3
		ci.draw_colored_polygon(PackedVector2Array([Vector2(x0 - s * h * 0.3, y0), Vector2(x0 + s * h * 0.75, y0), Vector2(x0 + s * h * 0.45, (y0 + y1) / 2), Vector2(x0 + s * h * 0.75, y1), Vector2(x0 - s * h * 0.3, y1)]), Color(col.darkened(0.3), alfa))
		ci.draw_colored_polygon(PackedVector2Array([Vector2(x0, r.end.y), Vector2(x0, y1), Vector2(x0 + s * h * 0.3, r.end.y)]), Color(col.darkened(0.55), alfa))
	var pts := PackedVector2Array()
	var cols := PackedColorArray()
	for i in 13:
		pts.append(Vector2(lerpf(r.position.x, r.end.x, i / 12.0), r.position.y - curva * sin(PI * i / 12.0)))
		cols.append(Color(col.lightened(0.18), alfa))
	for i in range(12, -1, -1):
		pts.append(Vector2(lerpf(r.position.x, r.end.x, i / 12.0), r.end.y - curva * sin(PI * i / 12.0)))
		cols.append(Color(col.darkened(0.12), alfa))
	ci.draw_polygon(pts, cols)
	ci.draw_polyline(pts + PackedVector2Array([pts[0]]), Color(col.darkened(0.5), alfa), 1.2, true)

## Un cartiglio di pergamena (il nome nelle carte Dominion): fascia chiara con i due rotoli alle estremità.
static func _cartiglio(ci: CanvasItem, r: Rect2, alfa: float) -> void:
	var perg := Color("#F3E7CB")
	_rett(ci, Rect2(r.position + Vector2(0, 2), r.size), Color(0, 0, 0, 0.3 * alfa), r.size.y * 0.2)
	_poligono_sfumato(ci, _punti_rett(r, r.size.y * 0.2), Color(perg.lightened(0.3), alfa), Color(perg.darkened(0.1), alfa))
	_materia(ci, _punti_rett(r, r.size.y * 0.2), r, "carta", alfa)
	for x in [r.position.x, r.end.x]:
		var rot := Rect2(Vector2(x - r.size.y * 0.22, r.position.y - r.size.y * 0.08), Vector2(r.size.y * 0.44, r.size.y * 1.16))
		_poligono_sfumato(ci, _punti_rett(rot, r.size.y * 0.2), Color(perg.darkened(0.05), alfa), Color(perg.darkened(0.35), alfa))
		_bordo(ci, rot, Color("#7A5A2A", 0.6 * alfa), r.size.y * 0.2)
	_bordo(ci, r, Color("#7A5A2A", 0.6 * alfa), r.size.y * 0.2)

## Una lastra in rilievo (barre del nome e del tipo): luce in alto, contorno scuro, ombra sotto.
static func _lastra(ci: CanvasItem, r: Rect2, col: Color, alfa: float) -> void:
	_rett(ci, Rect2(r.position + Vector2(0, 2), r.size), Color(0, 0, 0, 0.35 * alfa), r.size.y * 0.25)
	_poligono_sfumato(ci, _punti_rett(r, r.size.y * 0.25), Color(col.lightened(0.2), alfa), Color(col.darkened(0.1), alfa))
	_bordo(ci, r, Color(col.darkened(0.6), alfa), r.size.y * 0.25)
	_bordo(ci, r.grow(-2), Color(1, 1, 1, 0.4 * alfa), r.size.y * 0.25 - 2)

## Un rettangolo con gli angoli tagliati (riquadri smussati, schegge).
static func _smussato(r: Rect2, t: float) -> PackedVector2Array:
	return PackedVector2Array([r.position + Vector2(t, 0), Vector2(r.end.x - t, r.position.y), Vector2(r.end.x, r.position.y + t), r.end - Vector2(0, t), r.end - Vector2(t, 0), Vector2(r.position.x + t, r.end.y), Vector2(r.position.x, r.end.y - t), r.position + Vector2(0, t)])

# ---------- mazzi generati dai dati (richiesta 12, conoscenza/mazzi-digitali.md) ----------

static var base_carte := ""   # aspetto.json → carte.base: il fronte in scala di grigi, tinto col colore del seme

## Le zone vuote della base, in frazioni dell'immagine: il cerchio del numero, i riquadri dei due angoli (lato in frazione
## della larghezza). Sono quelle della base d'esempio (componenti/mazzi/prese-base.png) e del prompt di mazzi-digitali.md §4.
const ZONE_BASE := {"centro": Vector2(0.5, 0.494), "raggio": 0.27, "alto": Vector2(0.162, 0.115), "basso": Vector2(0.854, 0.892), "angolo": 0.145}

## La base tinta del seme: i grigi prendono il colore (moltiplica, con un velo di luce), i bianchi restano bianchi
## (ci si scrive il numero). Calcolata una volta per base e colore, su una copia larga al più 480 px.
static var _basi_tinte := {}
static func _base_tinta(tex: Texture2D, col: Color) -> Texture2D:
	var chiave := "%d|%s" % [tex.get_instance_id(), col.to_html()]
	if not _basi_tinte.has(chiave):
		var img := tex.get_image()
		if img.is_compressed():
			img.decompress()
		img = img.duplicate()
		img.convert(Image.FORMAT_RGBA8)
		if img.get_width() > 480:
			img.resize(480, int(480.0 * img.get_height() / img.get_width()), Image.INTERPOLATE_BILINEAR)
		var tinta := col.lerp(Color.WHITE, 0.25)
		for y in img.get_height():
			for x in img.get_width():
				var px := img.get_pixel(x, y)
				var t := Color(px.r * tinta.r, px.g * tinta.g, px.b * tinta.b, px.a)
				img.set_pixel(x, y, t.lerp(Color(1, 1, 1, px.a), smoothstep(0.86, 0.97, px.get_luminance())))
		_basi_tinte[chiave] = ImageTexture.create_from_image(img)
	return _basi_tinte[chiave]

## Le zone dove scrivere, rilevate dalla base (richiesta 13): le aree bianche chiuse (luminosità sopra 0,93, che non
## toccano il bordo e riempiono bene il loro riquadro). La più grande è il centro del numero; quelle vicino agli angoli
## prendono i numeri piccoli. Con quattro angoli i numeri vanno in alto a sinistra e in basso a destra, i simboli del seme
## negli altri due. Risultato in frazioni dell'immagine, in cache per base. Senza aree trovate: ZONE_BASE.
## zone_carte (aspetto.json o mazzi.json → "zone") vince sul rilevamento.
static var zone_carte := {}
static var _zone := {}
static func zone_base(tex: Texture2D) -> Dictionary:
	if not zone_carte.is_empty():
		var z := zone_carte
		var v2 := func(a) -> Vector2: return Vector2(float(a[0]), float(a[1]))
		return {"centro": v2.call(z.get("centro", [0.5, 0.5])), "raggio": float(z.get("raggio", 0.25)), "lato": float(z.get("lato", 0.14)),
			"numeri": (z.get("numeri", []) as Array).map(v2), "simboli": (z.get("simboli", []) as Array).map(v2)}
	if _zone.has(tex):
		return _zone[tex]
	var img := tex.get_image()
	if img.is_compressed():
		img.decompress()
	img = img.duplicate()
	var lw := 160
	var lh := int(160.0 * img.get_height() / img.get_width())
	img.resize(lw, lh, Image.INTERPOLATE_BILINEAR)
	var bianco := PackedByteArray()
	bianco.resize(lw * lh)
	for y in lh:
		for x in lw:
			bianco[y * lw + x] = 1 if img.get_pixel(x, y).get_luminance() > 0.93 else 0
	var visto := PackedByteArray()
	visto.resize(lw * lh)
	var aree := []
	for i0 in lw * lh:
		if bianco[i0] == 0 or visto[i0] == 1:
			continue
		var coda := [i0]
		visto[i0] = 1
		var n := 0
		var x0 := lw
		var y0 := lh
		var x1 := 0
		var y1 := 0
		var bordo := false
		while not coda.is_empty():
			var i: int = coda.pop_back()
			var x := i % lw
			var y := i / lw
			n += 1
			x0 = mini(x0, x)
			x1 = maxi(x1, x)
			y0 = mini(y0, y)
			y1 = maxi(y1, y)
			if x == 0 or y == 0 or x == lw - 1 or y == lh - 1:
				bordo = true
			for j in [i - 1 if x > 0 else -1, i + 1 if x < lw - 1 else -1, i - lw, i + lw]:
				if j >= 0 and j < lw * lh and bianco[j] == 1 and visto[j] == 0:
					visto[j] = 1
					coda.append(j)
		var bw := x1 - x0 + 1
		var bh := y1 - y0 + 1
		if not bordo and n > lw * lh * 0.002 and float(n) / (bw * bh) > 0.4 and mini(bw, bh) >= lw * 0.05:   # le linee sottili della cornice non sono zone
			aree.append({"n": n, "c": Vector2((x0 + x1 + 1) / 2.0 / lw, (y0 + y1 + 1) / 2.0 / lh), "lato": minf(bw, bh) / lw})
	aree.sort_custom(func(a, b): return a.n > b.n)
	var z := {"centro": ZONE_BASE.centro, "raggio": ZONE_BASE.raggio, "lato": ZONE_BASE.angolo, "numeri": [ZONE_BASE.alto, ZONE_BASE.basso], "simboli": []}
	if not aree.is_empty():
		z.centro = aree[0].c
		z.raggio = aree[0].lato / 2.0
		var angoli := {}
		for a in aree.slice(1):
			var q: Vector2 = a.c
			if (q.x < 0.4 or q.x > 0.6) and (q.y < 0.3 or q.y > 0.7):
				var k := ("a" if q.y < 0.5 else "b") + ("s" if q.x < 0.5 else "d")
				if not angoli.has(k):
					angoli[k] = a
		if not angoli.is_empty():
			var lati := angoli.values().map(func(a): return a.lato)
			z.lato = lati.min()
			z.numeri = []
			z.simboli = []
			for k in ["as", "bd", "ad", "bs"]:
				if angoli.has(k):
					# numeri in alto a sinistra e in basso a destra; gli altri angoli: numeri se mancano quelli, simboli se ci sono
					if k in ["as", "bd"] or not (angoli.has("as") or angoli.has("bd")):
						z.numeri.append(angoli[k].c)
					else:
						z.simboli.append(angoli[k].c)
	_zone[tex] = z
	return z

## Una carta numerata sulla base del mazzo: la base tinta (ritagliata con gli angoli della carta), il numero grande nella
## zona centrale, i numeri piccoli nelle zone degli angoli (capovolti quelli in basso) con il simbolo del seme accanto,
## oppure nelle zone libere degli altri angoli.
static func _numerata_base(ci: CanvasItem, r: Rect2, c: Dictionary, col: Color, base: Texture2D, alfa: float, fn: Font) -> void:
	var w := r.size.x
	var tinta := _base_tinta(base, col)
	var ts := tinta.get_size()
	var k := maxf(r.size.x / ts.x, r.size.y / ts.y)
	var orig := (ts - r.size / k) / 2   # cover: il pezzo dell'immagine che si vede
	_immagine_forma(ci, tinta, _punti_rett(r, w * 0.06), r, alfa)
	_bordo(ci, r, Color(col.darkened(0.5), alfa), w * 0.06)
	var z := zone_base(base)
	var ink := col.darkened(0.3) if col.get_luminance() > 0.55 else col   # sul bianco delle zone: il colore del seme
	var v := str(c.get("valore", ""))
	var simbolo := str(c.get("simbolo", ""))
	var in_carta := func(q: Vector2) -> Vector2: return r.position + (q * ts - orig) * k
	var cc: Vector2 = in_carta.call(z.centro)
	var rr: float = z.raggio * ts.x * k
	if v != "":
		_testo_c(ci, fn, v, cc, _adatta(fn, v, rr * 1.4, int(rr * 1.45)), Color(ink, alfa))
	elif simbolo != "":
		simbolo_seme(ci, simbolo, cc, rr * 0.6, Color(ink, alfa))
	var la: float = z.lato * ts.x * k
	var col_sim := Color(col.darkened(0.45) if col.get_luminance() > 0.2 else PIANO_TESTO, alfa)
	var a_parte: bool = not (z.simboli as Array).is_empty()   # simboli nelle loro zone, non accanto ai numeri
	for q in z.numeri:
		var giu: bool = q.y > 0.5
		_ruota(ci, in_carta.call(q), PI if giu else 0.0)
		_testo_c(ci, fn, v if v != "" else "★", Vector2(0, -la * 0.08 if simbolo != "" and not a_parte else 0.0), int(la * (0.55 if simbolo != "" and not a_parte else 0.7)), Color(ink, alfa))
		if simbolo != "" and not a_parte:
			simbolo_seme(ci, simbolo, Vector2(0, la * 0.3), la * 0.14, Color(ink, alfa))
		_ripristina(ci)
	for q in z.simboli:
		if simbolo != "":
			simbolo_seme(ci, simbolo, in_carta.call(q), la * 0.3, Color(ink, alfa))

## I simboli dei semi, vettoriali e tutti nello stesso stile (richiesta 13): pieni, contorno scuro di 1,5 px, leggibili
## a 14 px. s = metà del lato. Coprono i semi di digital/componenti/mazzi/mazzi.json; i nomi sconosciuti diventano un tondo.
## M3: il simbolo di un seme caricato dal designer ("simbolo": "digital/immagini/ancora.png" o "asset/…"). Un'icona
## monocromatica (scura su bianco o su trasparente) diventa una sagoma tinta del colore del seme, come i simboli vettoriali;
## un'immagine a colori si disegna com'è. Restituisce false se l'immagine non c'è.
static var _sagome := {}
static func _simbolo_immagine(ci: CanvasItem, percorso: String, c: Vector2, s: float, col: Color) -> bool:
	var tex := texture(percorso)
	if tex == null:
		return false
	if not _sagome.has(percorso):
		var img := tex.get_image()
		var sagoma = null
		if img:
			if img.is_compressed():
				img.decompress()
			var colorati := 0
			var visti := 0
			for y in range(0, img.get_height(), maxi(1, img.get_height() / 24)):
				for x in range(0, img.get_width(), maxi(1, img.get_width() / 24)):
					var px := img.get_pixel(x, y)
					if px.a > 0.5 and px.get_luminance() < 0.9:
						visti += 1
						if px.s > 0.25:
							colorati += 1
			if visti > 0 and colorati * 5 < visti:
				# monocromatica: il nero diventa pieno, il bianco trasparente; poi si tinge con il colore del seme
				var m := Image.create(img.get_width(), img.get_height(), false, Image.FORMAT_RGBA8)
				for y in img.get_height():
					for x in img.get_width():
						var px := img.get_pixel(x, y)
						m.set_pixel(x, y, Color(1, 1, 1, px.a * clampf((1.0 - px.get_luminance()) * 1.15, 0.0, 1.0)))
				sagoma = ImageTexture.create_from_image(m)
		_sagome[percorso] = sagoma
	var ts := tex.get_size()
	var k := minf(2.0 * s / ts.x, 2.0 * s / ts.y)
	var dim := ts * k
	if _sagome[percorso] != null:
		ci.draw_texture_rect(_sagome[percorso], Rect2(c - dim / 2, dim), false, col)
	else:
		ci.draw_texture_rect(tex, Rect2(c - dim / 2, dim), false, Color(1, 1, 1, col.a))
	return true

static func simbolo_seme(ci: CanvasItem, nome: String, c: Vector2, s: float, col: Color) -> void:
	if nome.get_extension().to_lower() in ["png", "jpg", "jpeg", "webp", "svg"]:
		if _simbolo_immagine(ci, nome, c, s, col):
			return
		nome = "cerchio"   # l'immagine non c'è (ancora): un tondo al suo posto
	var u := func(x: float, y: float) -> Vector2: return c + Vector2(x, y) * s
	var poli := func(xy: Array) -> PackedVector2Array:
		var out := PackedVector2Array()
		for i in range(0, xy.size(), 2):
			out.append(c + Vector2(xy[i], xy[i + 1]) * s)
		return out
	var scuro := Color(col.darkened(0.55), col.a)
	var chiaro := Color(col.lightened(0.55), col.a)
	match nome:
		"cerchio":
			_tondo_pieno(ci, c, s * 0.85, col)
		"rombo":
			_pieno(ci, poli.call([0, -1.1, 0.8, 0, 0, 1.1, -0.8, 0]), col)
		"quadrato":
			_pieno(ci, poli.call([-0.8, -0.8, 0.8, -0.8, 0.8, 0.8, -0.8, 0.8]), col)
		"triangolo":
			_pieno(ci, poli.call([0, -0.95, 0.95, 0.8, -0.95, 0.8]), col)
		"foglia", "piuma":
			var pts := PackedVector2Array()
			var larga := 0.75 if nome == "foglia" else 0.42
			for i in 13:
				var t := i / 12.0
				pts.append(Vector2(sin(t * PI) * larga, lerpf(-1.1, 0.9, t)))
			for i in range(11, 0, -1):
				var t := i / 12.0
				pts.append(Vector2(-sin(t * PI) * larga * (1.0 if nome == "foglia" else 0.8), lerpf(-1.1, 0.9, t)))
			var giro := 0.0 if nome == "foglia" else 0.5
			var trasformati := PackedVector2Array()
			for q in pts:
				trasformati.append(c + q.rotated(giro) * s)
			_pieno(ci, trasformati, col)
			ci.draw_line(c + Vector2(0, -0.7).rotated(giro) * s, c + Vector2(0, 1.2).rotated(giro) * s, scuro, 1.5, true)
		"stella":
			var pts := PackedVector2Array()
			for i in 10:
				var a := -PI / 2 + TAU * i / 10
				pts.append(c + Vector2(cos(a), sin(a)) * s * (1.1 if i % 2 == 0 else 0.46))
			_pieno(ci, pts, col)
		"razzo":
			_pieno(ci, poli.call([0, -1.2, 0.42, -0.5, 0.42, 0.6, -0.42, 0.6, -0.42, -0.5]), col)
			for lato in [-1, 1]:
				_pieno(ci, poli.call([lato * 0.42, 0.05, lato * 0.85, 0.85, lato * 0.42, 0.6]), col)
			_pieno(ci, poli.call([-0.25, 0.6, 0.25, 0.6, 0, 1.1]), Color(PIANO_ORO, col.a))
			_tondo_pieno(ci, u.call(0, -0.35), s * 0.2, Color(PIANO_TESTO, col.a))
		"cuori", "quadri", "fiori", "picche", "coppe", "denari", "spade", "bastoni":
			_simbolo(ci, nome.capitalize(), c, s, col)
		"mappa":
			_pieno(ci, poli.call([-0.95, -0.6, -0.32, -0.78, 0.32, -0.6, 0.95, -0.78, 0.95, 0.62, 0.32, 0.8, -0.32, 0.62, -0.95, 0.8]), col)
			for x in [-0.32, 0.32]:
				ci.draw_line(u.call(x, -0.7), u.call(x, 0.7), scuro, 1.0, true)
			ci.draw_line(u.call(0.35, -0.2), u.call(0.65, 0.15), scuro, 2.0, true)
			ci.draw_line(u.call(0.65, -0.2), u.call(0.35, 0.15), scuro, 2.0, true)
		"forziere":
			var coperchio := PackedVector2Array()
			for i in 13:
				var a := PI + PI * i / 12.0
				coperchio.append(u.call(cos(a) * 0.85, -0.1 + sin(a) * 0.6))
			_pieno(ci, coperchio, col)
			_pieno(ci, poli.call([-0.85, -0.1, 0.85, -0.1, 0.85, 0.8, -0.85, 0.8]), col)
			_pieno(ci, poli.call([-0.15, -0.25, 0.15, -0.25, 0.15, 0.15, -0.15, 0.15]), Color(PIANO_ORO, col.a))
		"teschio-stilizzato", "teschio":
			_tondo_pieno(ci, u.call(0, -0.15), s * 0.72, col)
			_pieno(ci, poli.call([-0.4, 0.3, 0.4, 0.3, 0.4, 0.85, -0.4, 0.85]), col)
			for x in [-0.28, 0.28]:
				ci.draw_circle(u.call(x, -0.15), s * 0.2, scuro)
			ci.draw_colored_polygon(poli.call([0, 0.1, 0.1, 0.3, -0.1, 0.3]), scuro)
		"timone":
			for i in 8:
				var a := TAU * i / 8
				ci.draw_line(c, c + Vector2(cos(a), sin(a)) * s * 0.95, scuro, maxf(2.0, s * 0.16), true)
				_tondo_pieno(ci, c + Vector2(cos(a), sin(a)) * s * 0.95, s * 0.13, col)
			ci.draw_arc(c, s * 0.6, 0, TAU, 32, scuro, maxf(3.0, s * 0.28), true)
			ci.draw_arc(c, s * 0.6, 0, TAU, 32, col, maxf(1.5, s * 0.18), true)
			_tondo_pieno(ci, c, s * 0.22, col)
		"montagna":
			_pieno(ci, poli.call([-0.95, 0.75, -0.15, -0.8, 0.6, 0.75]), col)
			_pieno(ci, poli.call([0.1, 0.75, 0.55, -0.2, 0.98, 0.75]), Color(col.darkened(0.2), col.a))
			ci.draw_colored_polygon(poli.call([-0.15, -0.8, 0.07, -0.38, -0.37, -0.38]), chiaro)
		"occhio-chiuso":
			var pts := PackedVector2Array()
			for i in 13:
				var a := PI * i / 12.0
				pts.append(u.call(cos(a) * 0.9, -0.15 + sin(a) * 0.45))
			_pieno(ci, pts, col)
			for x in [-0.5, 0.0, 0.5]:
				ci.draw_line(u.call(x * 1.1, 0.25 if x == 0 else 0.15), u.call(x * 1.35, 0.7), scuro, 1.5, true)
		"anello":
			ci.draw_arc(u.call(0, 0.15), s * 0.62, 0, TAU, 32, scuro, maxf(3.0, s * 0.34), true)
			ci.draw_arc(u.call(0, 0.15), s * 0.62, 0, TAU, 32, col, maxf(1.5, s * 0.22), true)
			_pieno(ci, poli.call([0, -1.0, 0.3, -0.65, 0, -0.35, -0.3, -0.65]), Color(chiaro, col.a))
		"chiave":
			ci.draw_arc(u.call(-0.5, 0), s * 0.32, 0, TAU, 24, scuro, maxf(3.0, s * 0.3), true)
			ci.draw_arc(u.call(-0.5, 0), s * 0.32, 0, TAU, 24, col, maxf(1.5, s * 0.2), true)
			_pieno(ci, poli.call([-0.2, -0.1, 0.95, -0.1, 0.95, 0.1, -0.2, 0.1]), col)
			_pieno(ci, poli.call([0.55, 0.1, 0.7, 0.1, 0.7, 0.42, 0.55, 0.42]), col)
			_pieno(ci, poli.call([0.8, 0.1, 0.95, 0.1, 0.95, 0.35, 0.8, 0.35]), col)
		"luna":   # falce: arco esterno a sinistra, poi arco interno a ritroso (due archi fissi, poligono semplice)
			var pts := PackedVector2Array()
			# i cerchi (0, 0) r 0,9 e (0,45, 0) r 0,75 si incontrano in (0,5, ±0,748): angoli 0,981 sull'esterno, 1,504 sull'interno
			for i in 25:
				var t := 0.981 + (TAU - 1.962) * i / 24.0
				pts.append(c + Vector2(cos(t), sin(t)) * s * 0.9)
			for i in range(1, 24):
				var t := (TAU - 1.504) - (TAU - 3.008) * i / 24.0
				pts.append(c + (Vector2(0.45, 0) + Vector2(cos(t), sin(t)) * 0.75) * s)
			_pieno(ci, pts, col)
		"campana":
			_pieno(ci, poli.call([-0.15, -0.9, 0.15, -0.9, 0.45, -0.55, 0.52, 0.25, 0.88, 0.6, -0.88, 0.6, -0.52, 0.25, -0.45, -0.55]), col)
			_tondo_pieno(ci, u.call(0, 0.8), s * 0.17, col)
		"rosa", "fiore":
			var petali := 6 if nome == "rosa" else 5
			for i in petali:
				var a := -PI / 2 + TAU * i / petali
				_tondo_pieno(ci, c + Vector2(cos(a), sin(a)) * s * 0.5, s * (0.42 if nome == "rosa" else 0.38), col)
			_tondo_pieno(ci, c, s * 0.36, Color(col.darkened(0.25), col.a) if nome == "rosa" else Color(PIANO_ORO, col.a))
			if nome == "rosa":
				ci.draw_arc(c, s * 0.2, 0.0, 4.5, 12, scuro, 1.5, true)
		"zampa":
			ci.draw_colored_polygon(_ellisse(u.call(0, 0.35), s * 0.52, s * 0.42), col)
			ci.draw_polyline(_chiuso(_ellisse(u.call(0, 0.35), s * 0.52, s * 0.42)), scuro, 1.5, true)
			for q in [Vector2(-0.68, -0.2), Vector2(-0.25, -0.62), Vector2(0.25, -0.62), Vector2(0.68, -0.2)]:
				_tondo_pieno(ci, c + q * s, s * 0.22, col)
		"gatto":
			_pieno(ci, poli.call([-0.72, -0.05, -0.62, -0.95, -0.2, -0.5]), col)
			_pieno(ci, poli.call([0.72, -0.05, 0.62, -0.95, 0.2, -0.5]), col)
			_tondo_pieno(ci, u.call(0, 0.15), s * 0.72, col)
			for x in [-0.28, 0.28]:
				ci.draw_colored_polygon(_ellisse(u.call(x, 0.05), s * 0.1, s * 0.17), Color(PIANO_ORO, col.a))
		"corona":
			_pieno(ci, poli.call([-0.85, 0.6, -0.85, -0.45, -0.42, 0.05, 0, -0.65, 0.42, 0.05, 0.85, -0.45, 0.85, 0.6]), col)
			for q in [Vector2(-0.85, -0.45), Vector2(0, -0.65), Vector2(0.85, -0.45)]:
				_tondo_pieno(ci, c + q * s, s * 0.13, col)
			ci.draw_line(u.call(-0.85, 0.38), u.call(0.85, 0.38), scuro, 1.5, true)
		"martello":
			_pieno(ci, poli.call([-0.12, -0.35, 0.12, -0.35, 0.12, 0.95, -0.12, 0.95]), Color(col.darkened(0.2), col.a))
			_pieno(ci, poli.call([-0.78, -0.85, 0.78, -0.85, 0.78, -0.32, -0.78, -0.32]), col)
		"ghianda":
			ci.draw_colored_polygon(_ellisse(u.call(0, 0.28), s * 0.5, s * 0.6), col)
			ci.draw_polyline(_chiuso(_ellisse(u.call(0, 0.28), s * 0.5, s * 0.6)), scuro, 1.5, true)
			var cappello := PackedVector2Array()
			for i in 13:
				var a := PI + PI * i / 12.0
				cappello.append(u.call(cos(a) * 0.66, -0.12 + sin(a) * 0.42))
			_pieno(ci, cappello, Color(col.darkened(0.35), col.a))
			ci.draw_line(u.call(0, -0.55), u.call(0.12, -0.92), scuro, 2.0, true)
		"bacca":
			for q in [Vector2(-0.38, 0.3), Vector2(0.38, 0.3), Vector2(0, -0.22)]:
				_tondo_pieno(ci, c + q * s, s * 0.4, col)
				ci.draw_circle(c + (q + Vector2(-0.12, -0.12)) * s, s * 0.08, Color(1, 1, 1, 0.6 * col.a))
		"scudo":
			var forma := [Vector2(-0.8, -0.85), Vector2(0, -0.72), Vector2(0.8, -0.85), Vector2(0.8, -0.15), Vector2(0.76, 0.25), Vector2(0.6, 0.56), Vector2(0.32, 0.83), Vector2(0, 1), Vector2(-0.32, 0.83), Vector2(-0.6, 0.56), Vector2(-0.76, 0.25), Vector2(-0.8, -0.15)]
			var pts := PackedVector2Array()
			for q in forma:
				pts.append(c + q * s)
			_pieno(ci, pts, col)
		"torre":
			_pieno(ci, poli.call([-0.55, -0.95, -0.3, -0.95, -0.3, -0.7, -0.12, -0.7, -0.12, -0.95, 0.12, -0.95, 0.12, -0.7, 0.3, -0.7, 0.3, -0.95, 0.55, -0.95, 0.55, -0.45, 0.45, -0.45, 0.45, 0.9, -0.45, 0.9, -0.45, -0.45, -0.55, -0.45]), col)
			ci.draw_colored_polygon(poli.call([-0.16, 0.9, -0.16, 0.45, 0, 0.3, 0.16, 0.45, 0.16, 0.9]), scuro)
		"calice":
			_pieno(ci, poli.call([-0.65, -0.85, 0.65, -0.85, 0.5, -0.25, 0.12, 0.05, 0.12, 0.55, 0.55, 0.8, 0.55, 0.92, -0.55, 0.92, -0.55, 0.8, -0.12, 0.55, -0.12, 0.05, -0.5, -0.25]), col)
		"spiga":
			ci.draw_line(u.call(0, -0.6), u.call(0, 1.0), scuro, 2.0, true)
			for i in 3:
				for lato in [-1, 1]:
					var q: Vector2 = u.call(lato * 0.22, -0.35 + i * 0.38)
					ci.draw_set_transform_matrix(trasf * Transform2D(lato * 0.6, q))
					ci.draw_colored_polygon(_ellisse(Vector2.ZERO, s * 0.16, s * 0.3), col)
					ci.draw_polyline(_chiuso(_ellisse(Vector2.ZERO, s * 0.16, s * 0.3)), scuro, 1.5, true)
					_ripristina(ci)
			ci.draw_colored_polygon(_ellisse(u.call(0, -0.75), s * 0.15, s * 0.28), col)
			ci.draw_polyline(_chiuso(_ellisse(u.call(0, -0.75), s * 0.15, s * 0.28)), scuro, 1.5, true)
		"barca":
			ci.draw_line(u.call(0, -0.95), u.call(0, 0.2), scuro, 2.0, true)
			_pieno(ci, poli.call([0.08, -0.9, 0.08, 0.1, 0.75, 0.1]), Color(chiaro, col.a))
			_pieno(ci, poli.call([-0.08, -0.6, -0.08, 0.1, -0.55, 0.1]), Color(chiaro, col.a))
			_pieno(ci, poli.call([-0.95, 0.25, 0.95, 0.25, 0.62, 0.75, -0.62, 0.75]), col)
		"pesce":
			_pieno(ci, poli.call([0.3, 0, 0.95, -0.5, 0.82, 0, 0.95, 0.5]), col)
			ci.draw_colored_polygon(_ellisse(u.call(-0.18, 0), s * 0.62, s * 0.4), col)
			ci.draw_polyline(_chiuso(_ellisse(u.call(-0.18, 0), s * 0.62, s * 0.4)), scuro, 1.5, true)
			ci.draw_circle(u.call(-0.5, -0.08), s * 0.09, scuro)
		"conchiglia":
			var pts := PackedVector2Array([u.call(0, 0.85)])
			for i in 13:
				var a := -PI * 0.92 + PI * 0.84 * i / 12.0
				pts.append(u.call(cos(a) * 0.95, 0.4 + sin(a) * 1.25))
			_pieno(ci, pts, col)
			for i in range(1, 6):
				var a := -PI * 0.92 + PI * 0.84 * i / 6.0
				ci.draw_line(u.call(0, 0.8), u.call(cos(a) * 0.85, 0.4 + sin(a) * 1.1), scuro, 1.2, true)
		"granchio":
			for lato in [-1, 1]:
				ci.draw_line(u.call(lato * 0.4, 0), u.call(lato * 0.7, -0.4), scuro, 2.0, true)
				_tondo_pieno(ci, u.call(lato * 0.75, -0.6), s * 0.24, col)
				for k in 3:
					ci.draw_line(u.call(lato * 0.45, 0.2 + k * 0.15), u.call(lato * 0.95, 0.3 + k * 0.25), scuro, 1.8, true)
			ci.draw_colored_polygon(_ellisse(u.call(0, 0.22), s * 0.58, s * 0.4), col)
			ci.draw_polyline(_chiuso(_ellisse(u.call(0, 0.22), s * 0.58, s * 0.4)), scuro, 1.5, true)
		"onda":   # l'onda con la cresta che si arriccia
			_pieno(ci, poli.call([-0.95, 0.75, -0.95, 0.3, -0.5, 0.05, -0.12, -0.42, 0.22, -0.72, 0.6, -0.62, 0.72, -0.3, 0.45, -0.4, 0.3, -0.18, 0.55, 0.18, 0.95, 0.28, 0.95, 0.75]), col)
		_:
			if SEMI_FR.has(nome) or SEMI_NAP.has(nome):
				_simbolo(ci, nome, c, s, col)
			else:
				_tondo_pieno(ci, c, s * 0.8, col)

## Un poligono pieno con il contorno scuro di 1,5 px (lo stile dei simboli dei semi).
static func _pieno(ci: CanvasItem, pts: PackedVector2Array, col: Color) -> void:
	var area := 0.0   # a pochi pixel un poligono diventa una linea e la triangolazione fallisce: si disegna solo il contorno
	for i in pts.size():
		area += pts[i].cross(pts[(i + 1) % pts.size()])
	if absf(area) > 2.0:
		ci.draw_colored_polygon(pts, col)
	ci.draw_polyline(_chiuso(pts), Color(col.darkened(0.55), col.a), 1.5, true)

static func _tondo_pieno(ci: CanvasItem, c: Vector2, r: float, col: Color) -> void:
	ci.draw_circle(c, r, col)
	ci.draw_arc(c, r, 0, TAU, 32, Color(col.darkened(0.55), col.a), 1.5, true)

## La salute come goccia rossa (Hearthstone), con luce, contorno e ombra.
static func _goccia(ci: CanvasItem, c: Vector2, s: float, col: Color, alfa: float) -> void:
	var pts := PackedVector2Array([c + Vector2(0, -s * 1.05)])   # la punta in alto, poi il tondo in basso
	var cg := c + Vector2(0, s * 0.2)
	for i in 21:
		var a := -PI / 2 + 0.7 + (TAU - 1.4) * i / 20
		pts.append(cg + Vector2(cos(a), sin(a)) * s * 0.75)
	var ombra := PackedVector2Array()
	for q in pts:
		ombra.append(q + Vector2(0, maxf(1.5, s * 0.08)))
	ci.draw_colored_polygon(ombra, Color(0, 0, 0, 0.35 * alfa))
	_poligono_sfumato(ci, pts, Color(col.lightened(0.25), alfa), Color(col.darkened(0.3), alfa))
	ci.draw_polyline(_chiuso(pts), Color(col.darkened(0.6), alfa), maxf(1.5, s * 0.08), true)
	ci.draw_arc(c + Vector2(-s * 0.3, s * 0.1), s * 0.35, PI * 0.9, PI * 1.4, 8, Color(1, 1, 1, 0.45 * alfa), maxf(1.0, s * 0.08), true)

## La carta a misura di mano (sotto i 120 px di larghezza): solo immagine, titolo, costo e numeri; il testo si legge
## sulla carta ingrandita al passaggio del mouse.
## M81.4: una carta con seme e valore ha il numero grande e sotto il seme scritto (il colore da solo non basta a tutti);
## una carta speciale, senza numero, ha il nome grande e il suo testo quando c'è posto.
static func _carta_a_dati(ci: CanvasItem, r: Rect2, c: Dictionary, col: Color, alfa: float, f: Font) -> void:
	var w := r.size.x
	var h := r.size.y
	var seme := str(c.get("seme", ""))
	var titolo := str(c.get("titolo", ""))
	var testo := str(c.get("testo", ""))
	var numero := seme != "" and int(c.get("valore", 0)) != 0
	var base := c.duplicate()
	base.erase("simbolo")
	if not numero:
		base["valore"] = ""
	_carta_stile(ci, r, base, "numerata", col, null, alfa, f)
	var ink := Color(col.darkened(0.45), alfa)
	if numero:
		var nome := seme if titolo.begins_with(seme) else titolo
		var fn := font_ui(600)
		_testo_c(ci, fn, nome, r.position + Vector2(w * 0.44, h * 0.89), _adatta(fn, nome, w * 0.6, int(w * 0.17)), ink)
	else:
		var con_testo := testo != "" and w >= 120
		var dim_t := _adatta(font_ui(600), _parola_lunga(titolo), w * 0.76, int(w * 0.26))
		if dim_t < 10:   # carta piccola e nome lungo: sotto i 10 px _scrivi_testo tace, e la carta resterebbe vuota
			var parti := titolo.split(" ", false)
			for k in parti.size():
				_testo_c(ci, font_ui(600), parti[k], r.get_center() + Vector2(0, (k - (parti.size() - 1) / 2.0) * dim_t * 1.25), dim_t, ink)
		else:
			_scrivi_testo(ci, font_ui(600), titolo, Rect2(r.position + Vector2(w * 0.06, h * (0.12 if con_testo else 0.25)), Vector2(w * 0.88, h * (0.3 if con_testo else 0.5))), dim_t, 7, ink, alfa, 0.06, true)
		if con_testo:
			_scrivi_testo(ci, f, testo, Rect2(r.position + Vector2(w * 0.08, h * 0.46), Vector2(w * 0.84, h * 0.44)), int(w * 0.1), 9, Color(CARTA_SCURA, alfa), alfa, 0.04, true)
	if numero and testo != "" and w >= 120:   # la carta ingrandita: l'effetto si legge in una fascia sopra il seme
		var fascia := Rect2(r.position + Vector2(w * 0.08, h * 0.62), Vector2(w * 0.84, h * 0.2))
		_rett(ci, fascia, Color("#FBF6EA", 0.94 * alfa), w * 0.03)
		_scrivi_testo(ci, f, testo, fascia, int(w * 0.085), 8, Color(CARTA_SCURA, alfa), alfa, 0.03, true)

static func _parola_lunga(t: String) -> String:
	var m := ""
	for p in t.split(" "):
		if p.length() > m.length():
			m = p
	return m

static func _carta_piccola(ci: CanvasItem, r: Rect2, c: Dictionary, stile: String, col: Color, tex: Texture2D, alfa: float) -> void:
	var w := r.size.x
	var h := r.size.y
	var ft := font_stile(stile, 0)
	var fn := font_stile(stile, 2)
	_rett(ci, r, Color(col.darkened(0.65), alfa), w * 0.08)
	var cr := r.grow(-w * 0.05)
	_poligono_sfumato(ci, _punti_rett(cr, w * 0.06), Color(col.lightened(0.12), alfa), Color(col.darkened(0.18), alfa))
	var arte := Rect2(cr.position + Vector2(w * 0.04, h * 0.04), Vector2(cr.size.x - w * 0.08, h * 0.56))
	_finestra(ci, arte, tex, col.darkened(0.45), alfa, w * 0.04)
	var fascia := Rect2(Vector2(cr.position.x + w * 0.02, arte.end.y + h * 0.03), Vector2(cr.size.x - w * 0.04, h * 0.17))
	_rett(ci, fascia, Color("#F3E7CB", alfa), w * 0.04)
	var titolo := str(c.get("titolo", ""))
	_testo_c(ci, ft, titolo, fascia.get_center(), _adatta(ft, titolo, fascia.size.x * 0.92, int(w * 0.16)), Color(CARTA_SCURA, alfa))
	if c.has("costo") and not c.get("costo") is Dictionary:
		_gettone(ci, fn, r.position + Vector2(w * 0.17, w * 0.17), w * 0.15, Color("#2E6FD8"), str(c.costo), alfa, "gemma")
	if c.has("attacco"):
		_gettone(ci, fn, Vector2(r.position.x + w * 0.17, r.end.y - w * 0.16), w * 0.14, Color("#E2B84A"), str(c.attacco), alfa)
	if c.has("difesa"):
		_gettone(ci, fn, r.end - Vector2(w * 0.17, w * 0.16), w * 0.14, Color("#C0392B"), str(c.difesa), alfa)
	elif c.has("punti"):
		_gettone(ci, fn, r.end - Vector2(w * 0.17, w * 0.16), w * 0.14, Color("#C99A2E"), str(c.punti), alfa, "moneta")

## Campi delle carte validi per ogni stile (U4 di M11):
##   "velocita": "veloce" | "lenta" (Spirit Island) → linguetta in alto al centro;
##   "uso_alternativo": "2 passi" (Lost Ruins of Arnak: l'effetto oppure il valore di viaggio) → striscia in basso;
##   "mezza_icona": {"simbolo", "colore", "lato": "sinistra" | "destra"} (Sea Salt & Paper) → mezzo tondo sul bordo, che si
##   completa con la carta accanto.
static func _sovrapposizioni(ci: CanvasItem, r: Rect2, c: Dictionary, alfa: float) -> void:
	var w := r.size.x
	var fn := font("barlow-condensed-latin-700-normal")
	var vel := str(c.get("velocita", ""))
	if vel != "":
		var col_v := Color("#E8742A") if vel == "veloce" else Color("#2E6FD8")
		var lin := Rect2(Vector2(r.get_center().x - w * 0.18, r.position.y - w * 0.02), Vector2(w * 0.36, w * 0.1))
		_lastra(ci, lin, col_v, alfa)
		_testo_c(ci, fn, vel.to_upper(), lin.get_center(), int(w * 0.065), Color(PIANO_TESTO, alfa))
	var alt := str(c.get("uso_alternativo", ""))
	if alt != "":
		var st := Rect2(Vector2(r.position.x + w * 0.2, r.end.y - w * 0.1), Vector2(w * 0.6, w * 0.085))
		_rett(ci, st, Color(CARTA_SCURA, 0.85 * alfa), st.size.y / 2)
		_testo_c(ci, fn, Lingua.t("oppure %s") % alt, st.get_center(), _adatta(fn, Lingua.t("oppure %s") % alt, st.size.x * 0.9, int(w * 0.055)), Color(PIANO_TESTO, alfa))
	if c.get("mezza_icona") is Dictionary:
		var mi: Dictionary = c.mezza_icona
		var destra := str(mi.get("lato", "destra")) == "destra"
		var cm := Vector2(r.end.x if destra else r.position.x, r.get_center().y)
		var rm := w * 0.12
		var pts := PackedVector2Array()
		for i in 13:   # il mezzo tondo dentro la carta
			var a := PI / 2 + PI * i / 12.0 if destra else -PI / 2 + PI * i / 12.0
			pts.append(cm + Vector2(cos(a), sin(a)) * rm)
		var cmi := Color(str(mi.get("colore", "#2F6FD6")))
		ci.draw_colored_polygon(pts, Color(cmi, alfa))
		ci.draw_polyline(pts, Color(cmi.darkened(0.5), alfa), 1.5, true)
		if str(mi.get("simbolo", "")) != "":
			simbolo_seme(ci, str(mi.simbolo), cm, rm * 0.45, Color(PIANO_TESTO, alfa))   # sul bordo: con la carta accanto le due metà fanno un simbolo solo

## La sagoma ad arco delle carte dei giochi digitali: arco in alto, angoli arrotondati in basso.
static func _forma_arco(r: Rect2, alto: float, rg: float) -> PackedVector2Array:
	var pts := PackedVector2Array()
	var c := Vector2(r.get_center().x, r.position.y + alto)
	for i in 25:
		var a := PI + PI * i / 24.0
		pts.append(c + Vector2(cos(a) * r.size.x / 2, sin(a) * alto))
	for k in 2:
		var cc: Vector2 = [r.end - Vector2(rg, rg), Vector2(r.position.x + rg, r.end.y - rg)][k]
		for i in 7:
			var a := PI / 2 * (k + i / 6.0)
			pts.append(cc + Vector2(cos(a), sin(a)) * rg)
	return pts

## Una tessera a forma (poliomino) dentro un quadrato di lato l: {"celle": [[x, y], …], "colore", "testo"}.
## lato_cella fissa la misura della cella (per allinearla a una griglia); di base la forma riempie il quadrato.
static func poliomino(ci: CanvasItem, c: Vector2, l: float, p: Dictionary, evidenzia := false, lato_cella := 0.0, alfa := 1.0) -> void:
	var celle: Array = p.get("celle", [[0, 0]])
	var mx := 0
	var my := 0
	for q in celle:
		mx = maxi(mx, int(q[0]))
		my = maxi(my, int(q[1]))
	var cel := lato_cella if lato_cella > 0.0 else l / maxf(mx + 1, my + 1)
	var o := c - Vector2(mx + 1, my + 1) * cel / 2
	var col := Color(str(p.get("colore", "#C9A86A")))
	for q in celle:
		var rq := Rect2(o + Vector2(int(q[0]), int(q[1])) * cel, Vector2(cel, cel))
		ci.draw_rect(Rect2(rq.position + Vector2(2, 3), rq.size), Color(0, 0, 0, 0.25 * alfa))
	for q in celle:
		var rq := Rect2(o + Vector2(int(q[0]), int(q[1])) * cel, Vector2(cel, cel))
		ci.draw_rect(rq, Color(col, alfa))
		ci.draw_rect(rq, Color(col.darkened(0.35), alfa), false, 1.5)
		ci.draw_rect(rq.grow(-cel * 0.18), Color(col.lightened(0.15), 0.6 * alfa), false, 1.0)
	if str(p.get("testo", "")) != "":
		var f := ThemeDB.fallback_font
		_testo_c(ci, f, str(p.testo), o + Vector2(int(celle[0][0]) + 0.5, int(celle[0][1]) + 0.5) * cel, int(cel * 0.5), Color(1, 1, 1, alfa))
	if evidenzia:
		ci.draw_rect(Rect2(o, Vector2(mx + 1, my + 1) * cel).grow(4), ui.accent, false, 3.0)

## Una carta coperta con le informazioni ricevute (come Hanabi: "è rossa", "è un 3", "non è blu"):
## "indizi": [testo o {testo, colore}] mostrati come etichette sul dorso.
static func _carta_coperta_indizi(ci: CanvasItem, r: Rect2, c: Dictionary, alfa: float) -> void:
	var f := ThemeDB.fallback_font
	var cd := Color(str(dorso.get("colore", "#3A4A6A")))
	_rett(ci, r, Color(cd, alfa), r.size.x * 0.08)
	ci.draw_rect(r.grow(-r.size.x * 0.08), Color(1, 1, 1, 0.2 * alfa), false, 1.5)
	_testo_c(ci, f, "?", r.get_center() + Vector2(0, -r.size.y * 0.15), int(r.size.x * 0.4), Color(1, 1, 1, 0.25 * alfa))
	var y := r.position.y + r.size.y * 0.55
	for ind in c.indizi:
		var t := str(ind.get("testo", "")) if ind is Dictionary else str(ind)
		var col := Color(str(ind.get("colore", "#F4EFE6"))) if ind is Dictionary else PIANO_TESTO
		var dim := int(r.size.x * 0.12)
		var box := Rect2(Vector2(r.position.x + r.size.x * 0.1, y), Vector2(r.size.x * 0.8, dim * 1.5))
		_rett(ci, box, Color(col, alfa), dim * 0.5)
		_testo_c(ci, f, t, box.get_center(), _adatta(f, t, box.size.x - 6, dim), Color(CARTA_SCURA if col.get_luminance() > 0.5 else PIANO_TESTO, alfa))
		y += dim * 1.8
