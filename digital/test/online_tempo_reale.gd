extends SceneTree
## Online senza turni: due client nella stessa stanza muovono nello stesso istante; alla fine le due partite devono essere
## identiche (l'ordine lo decide il server). Serve il server della dashboard acceso (node dashboard/server.mjs).
##   godot --headless --path digital -s res://test/online_tempo_reale.gd

func _attendi(s: float) -> void:
	await create_timer(s).timeout

func _initialize() -> void:
	var scena := load("res://interfaccia/principale.tscn")
	var a = scena.instantiate()
	var b = scena.instantiate()
	a.gioco = "sintonia"
	b.gioco = "sintonia"
	root.add_child(a)
	root.add_child(b)
	await _attendi(0.5)
	for c in [a, b]:
		c.rete.errore.connect(func(t): print("rete: ", t))
	a._crea_online("A")
	for i in 50:
		if a.rete.posto >= 0:
			break
		await _attendi(0.1)
	var codice: String = a.rete.stanza
	assert(codice != "", "stanza non creata: il server della dashboard è acceso?")
	b._entra_online(codice, "B")
	await _attendi(3.0)
	assert(a.partita != null and b.partita != null, "la partita online non è partita")
	var gare := 0
	for giro in 8:
		if a.partita.finita():
			break
		var ma: Array = a.partita.mosse(a.chi_guarda)
		var mb: Array = b.partita.mosse(b.chi_guarda)
		if not ma.is_empty() and not mb.is_empty():
			gare += 1   # stesso istante: entrambi giocano senza aspettarsi
		if not ma.is_empty():
			a._mossa_umana(ma[0], true)
		if not mb.is_empty():
			b._mossa_umana(mb[0], true)
		await _attendi(2.5)
		var sa := JSON.stringify(a.partita.stato)
		var sb := JSON.stringify(b.partita.stato)
		assert(a.partita.mosse_fatte.size() == b.partita.mosse_fatte.size() and sa == sb, "partite divergenti al giro %d" % giro)
		print("giro %d: %d mosse, partite uguali" % [giro, a.partita.mosse_fatte.size()])
	assert(gare > 0, "nessuna mossa contemporanea provata")
	print("ONLINE TEMPO REALE OK (%d mosse contemporanee)" % gare)
	quit(0)
