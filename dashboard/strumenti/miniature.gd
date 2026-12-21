extends SceneTree
## M17: le miniature delle immagini della dashboard, in un colpo solo.
## Uso: godot --headless --path digital -s <questo file> -- <lista.json>
## lista.json = [[sorgente, destinazione, larghezza], ...]. La destinazione è un .webp (lossy 0,82), scritta prima in un
## file temporaneo e poi rinominata: il server non serve mai una miniatura a metà.

func _init() -> void:
	var args := OS.get_cmdline_user_args()
	if args.is_empty():
		push_error("manca la lista")
		quit(1)
		return
	var lista = JSON.parse_string(FileAccess.get_file_as_string(args[0]))
	var fatte := 0
	for voce in (lista if lista is Array else []):
		var img := Image.load_from_file(str(voce[0]))
		if img == null or img.is_empty():
			continue
		var w := int(voce[2])
		if img.get_width() > w:
			img.resize(w, maxi(1, int(round(img.get_height() * float(w) / img.get_width()))), Image.INTERPOLATE_LANCZOS)
		var tmp := str(voce[1]) + ".tmp"
		if img.save_webp(tmp, true, 0.82) == OK:
			DirAccess.rename_absolute(tmp, str(voce[1]))
			fatte += 1
	print("miniature: %d" % fatte)
	quit(0)
