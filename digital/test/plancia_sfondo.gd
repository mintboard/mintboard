extends SceneTree
## M51.5: la plancia fatta nell'editor della dashboard arriva sul tavolo. La dashboard la salva come immagine e scrive
## aspetto.json → plance.sfondo; qui il tavolo vero di raccolto, con e senza quello sfondo, deve mostrarla nella plancia.
## Con finestra (serve il rendering): godot --path digital -s res://test/plancia_sfondo.gd
## Facoltativo: -- --immagine <png della plancia> --foto <png del tavolo da salvare>

var errori := []

func _init() -> void:
	var args := OS.get_cmdline_user_args()
	var immagine := ""
	var foto := ""
	for i in args.size() - 1:
		if args[i] == "--immagine":
			immagine = args[i + 1]
		elif args[i] == "--foto":
			foto = args[i + 1]
	var magenta := immagine == ""
	DirAccess.make_dir_recursive_absolute(OS.get_user_data_dir() + "/prova_plancia")
	if magenta:   # una plancia riconoscibile: tutta magenta
		var img := Image.create(1123, 794, false, Image.FORMAT_RGBA8)
		img.fill(Color("#FF00FF"))
		img.fill_rect(Rect2i(0, 0, 12, 794), Color.WHITE)   # il bordo sinistro dà il colore delle fasce
		img.save_png("user://prova_plancia/plancia.png")
	else:   # la plancia vera dell'editor: Stile.texture vuole un percorso res:// o user://
		DirAccess.copy_absolute(immagine, OS.get_user_data_dir() + "/prova_plancia/plancia.png")
	immagine = "user://prova_plancia/plancia.png"
	var senza := await _tavolo("")
	var con := await _tavolo(immagine)
	if foto != "":
		con.save_png(foto)
		print("foto: " + foto)
	if magenta:
		var a := _magenta(senza)
		var b := _magenta(con)
		if a > 50:
			errori.append("senza sfondo la plancia non deve essere magenta (%d)" % a)
		if b < 3000:
			errori.append("con plance.sfondo la plancia deve mostrare l'immagine (%d punti magenta)" % b)
		# A4 nella zona bassa e larga: la plancia intera a destra, la fascia a sinistra resta senza magenta
		if _magenta(con, 0.0, 0.2) > 0:
			errori.append("la plancia A4 deve stare intera a destra, con la fascia libera a sinistra")
		# una plancia larga quanto la zona: niente fascia, nome e risorse nel chip scuro in alto a sinistra
		var larga := Image.create(2400, 500, false, Image.FORMAT_RGBA8)
		larga.fill(Color("#FF00FF"))
		larga.save_png("user://prova_plancia/larga.png")
		var chip := await _tavolo("user://prova_plancia/larga.png")
		chip.save_png("user://prova_plancia/chip.png")
		var scuri := 0
		for y in range(int(chip.get_height() * 0.76), int(chip.get_height() * 0.86)):
			for x in range(40, 300):
				var c := chip.get_pixel(x, y)
				scuri += int(c.r < 0.3 and c.g < 0.3 and c.b < 0.35)
		if scuri < 2000:
			errori.append("senza fascia ci vuole il chip scuro con nome e risorse (%d punti scuri)" % scuri)
		# Design: un clic sulla plancia la apre in grande (80% dell'altezza), Esc la chiude
		var lb := await _tavolo(immagine, true)
		lb.save_png("user://prova_plancia/lente.png")
		var cen := lb.get_pixel(640, 380)
		if not (cen.r > 0.8 and cen.b > 0.8 and cen.g < 0.3):
			errori.append("il clic sulla plancia deve aprirla in grande al centro (%s)" % cen)
		var alto := 0
		for y in 760:
			var c := lb.get_pixel(640, y)
			alto += int(c.r > 0.8 and c.b > 0.8 and c.g < 0.3)
		if absi(alto - 608) > 6:
			errori.append("la plancia in grande deve essere alta l'80%% della finestra (%d px su 760)" % alto)
		if _lente_chiusa != true:
			errori.append("Esc deve chiudere la plancia in grande")
	if errori.is_empty():
		print("PLANCIA SFONDO OK")
	else:
		print("PLANCIA SFONDO ERRORI " + JSON.stringify(errori))
	quit(0 if errori.is_empty() else 1)

var _lente_chiusa = null

func _tavolo(sfondo: String, lente := false) -> Image:
	var vp := SubViewport.new()
	vp.size = Vector2i(1280, 760)
	vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(vp)
	var regole = load("res://giochi/raccolto/regole.gd").new()
	var p = load("res://nucleo/partita.gd").new(regole, [{"nome": "A"}, {"nome": "B"}], 1)
	var t = load("res://interfaccia/tavolo.gd").new()
	var asp: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://giochi/raccolto/aspetto.json"))
	if sfondo != "":
		asp["plance"] = asp.get("plance", {})
		asp.plance["sfondo"] = sfondo
	t.aspetto = asp
	t.size = Vector2(vp.size)
	vp.add_child(t)
	t.aggiorna(regole.vista(p.stato, 0), p.mosse(0), 0, true)
	for i in 6:
		await process_frame
	if lente:   # un clic sul centro della plancia disegnata
		var dove: Rect2 = t._plance_viste[0][0]
		var clic := InputEventMouseButton.new()
		clic.button_index = MOUSE_BUTTON_LEFT
		clic.pressed = true
		clic.position = dove.get_center()
		t._gui_input(clic)
		for i in 3:
			await process_frame
	var img := vp.get_texture().get_image()
	img.convert(Image.FORMAT_RGBA8)
	if lente:
		var esc := InputEventKey.new()
		esc.keycode = KEY_ESCAPE
		esc.pressed = true
		t._unhandled_key_input(esc)
		_lente_chiusa = t._lente == null
	vp.queue_free()
	return img

## I punti magenta nella fascia in basso, dove sta la plancia di chi guarda.
func _magenta(img: Image, da := 0.0, a := 0.7) -> int:
	var n := 0
	for y in range(int(img.get_height() * 0.78), img.get_height(), 2):
		for x in range(int(img.get_width() * da), int(img.get_width() * a), 2):
			var c := img.get_pixel(x, y)
			n += int(c.r > 0.8 and c.b > 0.8 and c.g < 0.3)
	return n
