extends SceneTree
## Prove del nucleo: incroci e lati degli esagoni, correzione di un dado, mosse a parole, ricomincia, AI con persona.
##   godot --headless --path digital -s res://test/nucleo.gd

const Regole = preload("res://nucleo/regole.gd")
const Partita = preload("res://nucleo/partita.gd")
const IA = preload("res://nucleo/ia.gd")

func _init() -> void:
	# esagoni: l'esagono 0,0 e il vicino 1,0 condividono 2 incroci e 1 lato
	var a := Regole.incroci_esagono(0, 0)
	var b := Regole.incroci_esagono(1, 0)
	assert(a.filter(func(x): return x in b).size() == 2, "incroci condivisi")
	var la := Regole.lati_esagono(0, 0)
	var lb := Regole.lati_esagono(1, 0)
	assert(la.filter(func(x): return x in lb).size() == 1, "lato condiviso")
	for l in la:
		var e := Regole.estremi(l)
		assert(e.size() == 2 and e[0] in a and e[1] in a, "estremi del lato %s: %s" % [l, e])
	for v in a:
		assert(Regole.incroci_vicini(v).size() == 3, "3 vicini per %s" % v)
		assert(Vector2i(0, 0) in Regole.esagoni_di(v), "esagoni_di %s" % v)
	print("ESAGONI OK")

	# dado corretto: Raccolto, il Fiume tira 2 dadi
	var r = load("res://giochi/raccolto/regole.gd").new()
	var p = Partita.new(r, [{"nome": "A"}, {"nome": "B"}], 7)
	var fiume := {}
	for m in p.mosse(0):
		if str(m.testo).contains("Fiume"):
			fiume = m
	assert(p.gioca(fiume), "mossa al fiume")
	var altra: Dictionary = p.mosse(1)[0]
	p.gioca(altra)
	var prima: int = int(p.stato.plance[0].risorse.pietra)
	p.cambia_dado("dadi", 0, 6)
	p.cambia_dado("dadi", 1, 6)
	assert(int(p.stato.dadi[0].valore) == 6 and int(p.stato.dadi[1].valore) == 6, "dadi cambiati")
	assert(int(p.stato.plance[0].risorse.pietra) == 2, "il premio segue il dado corretto (prima %d)" % prima)
	assert(p.mosse_fatte.size() == 2, "la mossa successiva è stata rifatta")
	print("DADO OK")

	# ricomincia
	p.ricomincia()
	assert(p.mosse_fatte.is_empty() and int(p.stato.stagione) == 1, "ricomincia")
	print("RICOMINCIA OK")

	# mossa a parole: il valore arriva alle regole
	var m := {"testo": "Indovina", "chiede_testo": true}
	assert(Partita._uguali(m, {"testo": "Indovina", "chiede_testo": true, "valore": "gatto"}), "valore ignorato nel confronto")
	print("TESTO OK")

	# persona: profilo e scelta
	var pr := IA.profilo("", {"forza": 0.9, "casualita": 0.0, "rischio": 0.9, "orizzonte_turni": 2})
	assert(int(pr.prove) > 50 and int(pr.orizzonte) == 2, "profilo persona")
	var p2 = Partita.new(r, [{"nome": "A"}, {"nome": "B"}, {"nome": "C"}], 3)
	var scelta := IA.scegli(r, p2.stato, 0, "", p2.rng, 300, {"forza": 0.5, "casualita": 0.1, "rischio": 0.8, "orizzonte_turni": 2})
	assert(not scelta.is_empty(), "l'AI persona sceglie")
	print("PERSONA OK")

	# mappa a piani: ogni stanza porta al boss, i percorsi non si incrociano
	for seme in 20:
		var rg := RandomNumberGenerator.new()
		rg.seed = seme
		var mp := Regole.genera_mappa_a_piani(rg)
		var boss: int = mp.nodi.size() - 1
		assert(mp.nodi[boss].tipo == "boss", "boss in cima")
		for i in boss:
			var raggiunti := {i: true}
			var coda := [i]
			while not coda.is_empty():
				for j in Regole.successivi(mp, coda.pop_back()):
					if not raggiunti.has(j):
						raggiunti[j] = true
						coda.append(j)
			assert(raggiunti.has(boss), "dalla stanza %d si arriva al boss" % i)
		for ta in mp.tratte:
			for tb in mp.tratte:
				var na: Dictionary = mp.nodi[ta.da]
				var nb: Dictionary = mp.nodi[tb.da]
				if ta.a == boss or tb.a == boss or na.piano != nb.piano:
					continue
				var xa := [int(na.colonna), int(mp.nodi[ta.a].colonna)]
				var xb := [int(nb.colonna), int(mp.nodi[tb.a].colonna)]
				assert(not (xa[0] < xb[0] and xa[1] > xb[1]), "percorsi incrociati (seme %d)" % seme)
	print("MAPPA A PIANI OK")

	# isola: regioni per tavola, terreni bilanciati, vicini reciproci, regioni costiere e interne
	for tavole in [1, 2, 4]:
		var rgi := RandomNumberGenerator.new()
		rgi.seed = tavole
		var isola := Regole.genera_isola(rgi, tavole)
		var regioni: Array = isola.regioni
		assert(regioni.size() >= 6 * tavole, "regioni per %d tavole: %d" % [tavole, regioni.size()])
		var conte := {}
		for i in regioni.size():
			conte[regioni[i].terreno] = int(conte.get(regioni[i].terreno, 0)) + 1
			for j in regioni[i].vicini:
				assert(i in regioni[j].vicini, "vicini reciproci")
		assert(conte.values().max() - conte.values().min() <= 1, "terreni bilanciati %s" % conte)
		assert(regioni.any(func(r): return r.costa) and regioni.any(func(r): return not r.costa), "costa e interno")
	print("ISOLA OK")

	# labirinto: far scorrere una riga sposta le tessere e cambia la tessera in mano
	var rgl := RandomNumberGenerator.new()
	rgl.seed = 5
	var lab := Regole.genera_labirinto(rgl, 7)
	var prima_mano: Dictionary = lab.in_mano
	var ultima: Dictionary = lab.celle["6,1"]
	Regole.scorri_labirinto(lab, true, 1, 1)
	assert(lab.celle["0,1"] == prima_mano and lab.in_mano == ultima, "scorrimento")
	assert(Regole.ruota_vie("NE") == "ES", "rotazione delle vie")
	print("LABIRINTO OK")

	# recinti: due caselle chiuse da staccionate sono un pascolo; senza un lato il pascolo si apre
	var st := {}
	for l in Regole.lati_cella(0, 0) + Regole.lati_cella(1, 0):
		st[l] = true
	st.erase("v:1,0")
	var pascoli := Regole.recinti(st, 5, 3)
	assert(pascoli.size() == 1 and pascoli[0].size() == 2, "un pascolo di due caselle")
	st.erase("h:0,1")
	assert(Regole.recinti(st, 5, 3).is_empty(), "pascolo aperto")
	print("RECINTI OK")

	# tessere a forme: rotazione, specchio, entra o no nella griglia
	var L := [[0, 0], [0, 1], [0, 2], [1, 2]]
	assert(Regole.ruota_forma(L, 4) == L, "quattro quarti di giro = forma uguale")
	assert(Regole.ruota_forma(L, 1).size() == 4 and Regole.specchia_forma(Regole.specchia_forma(L)) == L, "rotazione e doppio specchio")
	assert(Regole.entra_forma(L, 0, 0, 3, 3, {}) and not Regole.entra_forma(L, 0, 1, 3, 3, {}), "fuori dalla griglia")
	assert(not Regole.entra_forma(L, 0, 0, 3, 3, {"0,1": true}), "casella occupata")
	assert(Regole.celle_forma(L, 2, 1) == ["2,1", "2,2", "2,3", "3,3"], "celle occupate")
	print("POLIOMINI OK")
	# rendita a diagonale e bonus circondati (A Feast for Odin)
	var diag := [{"cella": "0,0", "valore": 1}, {"cella": "1,1", "valore": 2}, {"cella": "2,2", "valore": 3}]
	assert(Regole.rendita(diag, {}) == 0 and Regole.rendita(diag, {"0,0": 1, "1,1": 1}) == 2, "rendita fino alla prima libera")
	var piene := {"1,0": 1, "2,1": 1, "1,2": 1, "0,1": 1}
	assert(Regole.circondati({"1,1": "argento"}, piene) == ["1,1"] and Regole.circondati({"1,1": "x"}, {"1,0": 1}).is_empty(), "bonus circondato")
	# ventaglio (Innovation), controllo (Twilight Struggle)
	var pila := [{"icone": {"as": "a", "bs": "b", "bc": "c", "bd": "d"}}, {"icone": {"as": "a", "bd": "d"}}]
	assert(Regole.icone_visibili(pila, "destra") == {"a": 2, "b": 1, "d": 1}, "icone visibili a destra")
	assert(Regole.controllo([3, 0], 3) == 0 and Regole.controllo([3, 1], 3) == -1 and Regole.controllo([0, 5], 2) == 1, "controllo")
	print("PACCHETTI 7-19 OK")
	quit(0)
