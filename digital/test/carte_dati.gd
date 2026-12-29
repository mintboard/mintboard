extends SceneTree
## I giochi di carte a dati si giocano col mouse: il mazzo e la fila danno la loro mossa, una carta in mano le propone tutte.
##   godot --headless --path digital -s res://test/carte_dati.gd -- <cartella con aspetto.json e regole.gd>
const Tavolo = preload("res://interfaccia/tavolo.gd")
const Partita = preload("res://nucleo/partita.gd")

func _init() -> void:
	var dir := OS.get_cmdline_user_args()[0]
	var regole = load(dir.path_join("regole.gd")).new()
	var t = Tavolo.new()
	t.aspetto = JSON.parse_string(FileAccess.get_file_as_string(dir.path_join("aspetto.json")))
	t.aspetto["zone"] = regole.zone_caselle(t.aspetto)
	t.size = Vector2(1280, 760)
	root.add_child(t)
	var scelte := []
	var tra := []
	t.mossa_scelta.connect(func(m): scelte.append(m))
	t.piu_mosse.connect(func(m): tra.append_array(m))
	for zona in ["mazzo", "fila"]:
		var p = Partita.new(regole, [{"nome": "A"}, {"nome": "B"}], 1)
		await _mostra(t, regole, p)
		_clic(t, zona)
		assert(scelte.size() == 1 and scelte[0].zona == zona and p.gioca(scelte[0]), "clic su %s" % zona)
		scelte.clear()
		await _mostra(t, regole, p)
		_clic(t, "mano")
		assert(tra.map(func(m): return m.azione) == ["gioca", "scarta"] and scelte.is_empty(), "una carta in mano: gioca o scarta")
		assert(p.gioca(tra[1]), "scarta è legale")
		tra.clear()
	_punti_in_vista(regole)
	print("ok carte a dati: mazzo, fila e mano rispondono al clic")
	quit(0)

## La penalità della mano non si vede in partita e conta alla fine; il nucleo (AI, fine a punti) usa sempre punteggi.
func _punti_in_vista(regole) -> void:
	var p = Partita.new(regole, [{"nome": "A"}, {"nome": "B"}], 1)
	regole._p()["punti"] = [{"mano": -2}]
	var veri: Array = regole.punteggi(p.stato)
	assert(veri[0] == -2 * p.stato.mani[0].size() and veri[0] < 0, "il nucleo conta la mano")
	assert(regole.punti_in_vista(p.stato) == [0, 0] and regole.vista(p.stato, 0).plance[0].punti == 0, "in partita non si mostra")
	p.stato.finita = true
	assert(regole.punti_in_vista(p.stato) == veri, "alla fine sì")

func _mostra(t, regole, p) -> void:
	t.aggiorna(regole.vista(p.stato, 0), p.mosse(0), 0, true)
	while t.in_evento():
		await process_frame
	await create_timer(1.5).timeout   # le carte distribuite volano sopra il mazzo: si clicca quando sono ferme

func _clic(t, zona: String) -> void:
	for x in t._posti:
		if str(x.luogo.get("zona", "")) == zona:
			for giu in [true, false]:
				var e := InputEventMouseButton.new()
				e.button_index = MOUSE_BUTTON_LEFT
				e.pressed = giu
				e.position = x.rect.get_center()
				t._gui_input(e)
			return
	assert(false, "zona %s non disegnata" % zona)
