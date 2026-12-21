extends SceneTree
## Gli helper dei dadi 3D per le regole (nucleo/regole.gd: tira_dadi, solido_del_dado, faccia_in_alto):
##   godot --headless --path digital -s res://test/dadi.gd
## Per ogni dado, ogni faccia messa in alto con dadi3d.orienta si rilegge uguale; tira_dadi rispetta facce, seme e correzioni.

const Regole = preload("res://nucleo/regole.gd")
const Dadi = preload("res://nucleo/dadi3d.gd")

var errori := []

func _ok(c: bool, msg: String) -> void:
	if not c:
		errori.append(msg)

func _init() -> void:
	var r = Regole.new()
	# il solido per ogni numero di facce
	for coppia in [[2, 6], [3, 6], [4, 4], [6, 6], [8, 8], [10, 10], [12, 12], [20, 20], [30, 30], [100, 10], [7, 6]]:
		_ok(Regole.solido_del_dado(coppia[0]) == coppia[1], "solido del d%d" % coppia[0])
	# faccia in alto: andata e ritorno su tutte le facce
	for f in [4, 6, 8, 10, 12, 20, 30]:
		for k in range(1, f + 1):
			_ok(Regole.faccia_in_alto(f, Dadi.orienta(f, k)) == k, "d%d faccia %d" % [f, k])
	for k in range(1, 7):
		_ok(Regole.faccia_in_alto(2, Dadi.orienta(6, k)) == (k - 1) % 2 + 1, "d2 sul cubo")
		_ok(Regole.faccia_in_alto(3, Dadi.orienta(6, k)) == (k - 1) % 3 + 1, "d3 sul cubo")
	_ok(Regole.faccia_in_alto(100, Dadi.orienta(10, 4)) == 30, "d100 in decine")
	# tira_dadi: quanti, facce, valori nell'intervallo, stesso seme = stessi dadi
	var a := RandomNumberGenerator.new()
	a.seed = 7
	var b := RandomNumberGenerator.new()
	b.seed = 7
	var da: Array = r.tira_dadi(a, 5, 20, "#C8372D")
	_ok(da.size() == 5 and da.all(func(d): return d.facce == 20 and d.valore >= 1 and d.valore <= 20 and d.colore == "#C8372D"), "tira_dadi")
	_ok(da == r.tira_dadi(b, 5, 20, "#C8372D"), "stesso seme, stessi dadi")
	# la correzione del giocatore (Partita.cambia_dado) passa anche da tira_dadi
	r._forzati = [4]
	_ok(r.tira_dadi(a, 1, 6)[0].valore == 4, "dado corretto")
	if errori.is_empty():
		print("DADI OK")
	else:
		print("DADI ERRORI " + JSON.stringify(errori))
	quit(0 if errori.is_empty() else 1)
