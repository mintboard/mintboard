extends SceneTree
## Ritaglio dei temi su fogli finti (non servono gli asset veri): 8 riquadri su bianco (terreni) e 8 oggetti su
## grigio #D0D0D0 (segnalini, fondo trasparente); un foglio con 7 riquadri deve dare errore.
##   godot --headless --path digital -s res://test/temi.gd

const R = preload("res://temi/ritaglia.gd")

func _foglio(fondo: Color, n: int, pieno: bool) -> Image:
	var img := Image.create(1200, 600, false, Image.FORMAT_RGBA8)
	img.fill(fondo)
	for i in n:
		var r := Rect2i(40 + (i % 4) * 290, 40 + (i / 4) * 290, 250, 240)
		if pieno:
			img.fill_rect(r, Color.from_hsv(i / 8.0, 0.6, 0.6))
		else:
			img.fill_rect(r, Color("#C9C9C9"))   # il riquadro grigio di Gemini
			# un oggetto rotondo al centro (una moneta): il ritaglio lo stringe, gli angoli restano di fondo grigio
			var c := r.get_center()
			for y in range(r.position.y, r.end.y):
				for x in range(r.position.x, r.end.x):
					var dd := Vector2(x, y).distance_to(c)
					if i == 0 and dd < 80:
						# il sasso: grigio come il fondo, con un contorno scuro; deve restare intero
						img.set_pixel(x, y, Color("#C9C9C9") if dd < 74 else Color("#333333"))
					elif dd < 80:
						img.set_pixel(x, y, Color.from_hsv(i / 8.0, 0.8, 0.5))
	return img

func _init() -> void:
	var dir := OS.get_user_data_dir() + "/prova_temi"
	DirAccess.make_dir_recursive_absolute(dir)
	var nomi := ["a", "b", "c", "d", "e", "f", "g", "h"]
	_foglio(Color.WHITE, 8, true).save_png(dir + "/terreni.png")
	_foglio(Color.WHITE, 8, false).save_png(dir + "/segnalini.png")
	_foglio(Color.WHITE, 7, true).save_png(dir + "/rotto.png")
	assert(R.ritaglia(dir + "/terreni.png", dir + "/ritagli", "terreni", nomi, false) == "", "terreni non ritagliati")
	assert(R.ritaglia(dir + "/segnalini.png", dir + "/ritagli", "segnalini", nomi, true) == "", "segnalini non ritagliati")
	assert(R.ritaglia(dir + "/rotto.png", dir + "/ritagli", "rotto", nomi, false) != "", "7 riquadri dovevano dare errore")
	# riquadri attaccati senza spazi (come il foglio cyberpunk): si usa la griglia regolare 4×2
	var pieno := Image.create(1200, 600, false, Image.FORMAT_RGBA8)
	for i in 8:
		pieno.fill_rect(Rect2i((i % 4) * 300, (i / 4) * 300, 300, 300), Color.from_hsv(i / 8.0, 0.7, 0.3))
	pieno.save_png(dir + "/attaccati.png")
	assert(R.ritaglia(dir + "/attaccati.png", dir + "/ritagli", "attaccati", nomi, false) == "", "riquadri attaccati non ritagliati")
	assert(Image.load_from_file(dir + "/ritagli/attaccati-f.png").get_size() == Vector2i(292, 292), "griglia regolare della misura sbagliata")   # 300 meno il rifilo dell'1,5% per lato (4 px)
	var t := Image.load_from_file(dir + "/ritagli/terreni-h.png")
	assert(t.get_size() == Vector2i(250, 240), "riquadro dei terreni della misura sbagliata: %s" % t.get_size())
	var s := Image.load_from_file(dir + "/ritagli/segnalini-a.png")
	assert(s.get_pixel(2, 2).a < 0.05, "il fondo grigio dei segnalini non è trasparente")
	assert(s.get_pixel(s.get_width() / 2, s.get_height() / 2).a > 0.95, "il sasso grigio dentro il contorno è diventato trasparente")
	assert(FileAccess.file_exists(dir + "/terreni.png") and FileAccess.file_exists(dir + "/segnalini.png"), "un originale è stato cancellato")
	print("TEMI OK")
	quit(0)
