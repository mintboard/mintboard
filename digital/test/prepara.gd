extends SceneTree
## Apre la schermata "Prepara il tavolo" con 6 posti (uno umano, AI e personas) e salva uno screenshot; poi avvia
## la partita e controlla che parta con 6 giocatori. Con finestra: godot --path digital -s res://test/prepara.gd -- <file.png>

func _init() -> void:
	var out: String = OS.get_cmdline_user_args()[0] if OS.get_cmdline_user_args().size() else "user://prepara.png"
	var scena = load("res://interfaccia/principale.tscn").instantiate()
	scena.gioco = "raccolto"
	root.add_child(scena)
	await process_frame
	var personas: Array = scena._personas()
	scena.posti = [{"tipo": "umano", "nome": "Leo", "livello": "normale", "persona": {}}]
	for i in 3:
		scena.posti.append({"tipo": "ai", "nome": str(personas[i].nome), "livello": "normale", "persona": personas[i]})
	scena._prepara()
	for i in 20:
		await process_frame
	root.get_texture().get_image().save_png(out)
	scena._nuova_partita("tavolo")
	await process_frame
	assert(scena.partita.stato.giocatori.size() == 4 and scena.modo == "ai", "partita con 4 posti")
	print("PREPARA OK ", out)
	quit(0)
