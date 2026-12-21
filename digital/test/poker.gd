extends SceneTree
## Combinazioni del poker (giochi/poker): godot --headless --path digital -s res://test/poker.gd

func _init() -> void:
	var R = load("res://giochi/poker/regole.gd")
	var m := func(t: String) -> Array:   # "AC KC QC JC 10C": valore + iniziale del seme
		var semi := {"C": "Cuori", "Q": "Quadri", "F": "Fiori", "P": "Picche"}
		return Array(t.split(" ")).map(func(x): return {"valore": x.left(-1), "seme": semi[x.right(1)]})
	var casi := [["AC KC QC JC 10C", 8], ["9Q 9C 9F 9P 2C", 7], ["3C 3Q 3F 7P 7C", 6], ["2C 7C 9C JC KC", 5],
		["AC 2Q 3F 4P 5C", 4], ["9C 10Q JF QP KC", 4], ["7C 7Q 7F 2P 9C", 3], ["7C 7Q 9F 9P 2C", 2], ["7C 7Q 9F JP 2C", 1], ["2C 7Q 9F JP KC", 0]]
	for c in casi:
		var v: Array = R.valuta_mano(m.call(c[0]))
		assert(v[0] == c[1], "%s: atteso %d, trovato %s" % [c[0], c[1], v])
	# spareggi: coppia di re batte coppia di regine; la scala A-5 perde con la scala 9-K
	assert(R._maggiore(R.valuta_mano(m.call("KC KQ 2F 3P 4C")), R.valuta_mano(m.call("QC QQ AF KP 4C"))), "coppia di re > coppia di regine")
	assert(R._maggiore(R.valuta_mano(m.call("9C 10Q JF QP KC")), R.valuta_mano(m.call("AC 2Q 3F 4P 5C"))), "scala al re > scala all'asso basso")
	print("POKER OK")
	quit(0)
