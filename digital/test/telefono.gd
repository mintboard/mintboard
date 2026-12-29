extends SceneTree
## Caselle sul telefono (390x844): il tocco al centro di ogni casella torna quella casella, le caselle non si
## sovrappongono e nel percorso sono grandi abbastanza per leggere il nome. Al computer le forme tonde restano quadre.
##   godot --headless --path digital -s res://test/telefono.gd

const Tavolo = preload("res://interfaccia/tavolo.gd")
const Partita = preload("res://nucleo/partita.gd")

func _init() -> void:
	for gioco in ["caselle-valle", "caselle-percorso"]:
		for schermo in [Vector2i(390, 844), Vector2i(1600, 900)]:
			await _prova(gioco, schermo)
	print("TELEFONO OK")
	quit(0)

func _prova(gioco: String, schermo: Vector2i) -> void:
	var tel := schermo.x < 600
	await process_frame
	root.size = schermo
	root.content_scale_size = schermo
	var regole = load("res://giochi/%s/regole.gd" % gioco).new()
	var aspetto: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://giochi/%s/aspetto.json" % gioco))
	if not aspetto.has("zone"):
		aspetto["zone"] = regole.zone_caselle(aspetto)
	var p = Partita.new(regole, [{"nome": "A", "colore": "#D64541"}, {"nome": "B", "colore": "#2E6FD8"}], 1)
	var t = Tavolo.new()
	t.aspetto = aspetto
	t.size = Vector2(390, 720) if tel else Vector2(1200, 760)
	root.add_child(t)
	t.aggiorna(regole.vista(p.stato, 0), p.mosse(0), 0, true)
	for i in 4:
		await process_frame
	assert(t.striscia_attiva() == tel, "%s: telefono %s" % [gioco, tel])
	var caselle: Array = t._posti.filter(func(x): return str(x.luogo.get("zona", "")) == "caselle")
	assert(caselle.size() == (p.stato.caselle as Array).size(), "%s: caselle disegnate %d" % [gioco, caselle.size()])
	for a in caselle:
		var r: Rect2 = a.rect
		assert(t._luogo_in(r.get_center()) == a.luogo, "%s %s: il tocco finisce su %s" % [gioco, a.luogo, t._luogo_in(r.get_center())])
		assert(Rect2(Vector2.ZERO, t.size).encloses(r), "%s %s: fuori dal tavolo %s" % [gioco, a.luogo, r])
		for b in caselle:
			assert(not tel or a == b or not r.grow(-1).intersects(b.rect), "%s: %s sopra %s" % [gioco, a.luogo, b.luogo])
		if tel and gioco == "caselle-percorso":
			assert(r.size.x >= 56 and r.size.y >= 56, "percorso: casella piccola %s" % r.size)
		if not tel:
			var forma := str(p.stato.caselle[int(a.luogo.indice)].get("forma", "quadrato"))
			if forma in ["cerchio", "quadrato", "triangolo"]:
				assert(absf(r.size.x - r.size.y) < 0.5, "%s: al computer la forma resta quadra %s" % [gioco, r.size])
	print("ok %s %dx%d: %d caselle, la più piccola %s" % [gioco, schermo.x, schermo.y, caselle.size(), caselle.map(func(x): return x.rect.size).reduce(func(m, v): return v if v.x * v.y < m.x * m.y else m)])
	t.queue_free()
	await process_frame
