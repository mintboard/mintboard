extends SceneTree
## Compila ogni regole.gd elencato in REGOLE (percorsi separati da ";"): un conflitto di nome col nucleo non resta nascosto.
##   REGOLE="a/regole.gd;b/regole.gd" godot --headless --path digital -s res://test/compila.gd

func _init() -> void:
	var rotti := []
	for f in OS.get_environment("REGOLE").split(";", false):
		var s = load(f)
		if not (s is GDScript and s.can_instantiate()):
			rotti.append(f)
	print("COMPILA %s" % JSON.stringify(rotti))
	quit(1 if rotti.size() else 0)
