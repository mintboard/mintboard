extends SceneTree
## Quanto spesso si chiedono le mosse degli altri: ogni secondo quando si gioca, mai oltre 5 a tavolo fermo.
##   godot --headless --path digital -s res://test/rete.gd
func _initialize() -> void:
	var r = load("res://nucleo/rete.gd").new()
	root.add_child(r)
	await process_frame
	assert([0.0, 9.0, 11.0, 31.0, 121.0, 9999.0].map(r.attesa) == [1.0, 1.0, 2.0, 3.0, 5.0, 5.0])
	r.attesa_massima = 2.0
	assert(r.attesa(9999.0) == 2.0 and r.attesa(0.0) == 1.0)
	r.attesa_massima = 5.0
	r.base = "http://127.0.0.1:9"   # nessuno risponde: conta solo l'orologio
	r.stanza = "ZZZZ"
	r._svegliati()
	r._ultima -= 200000
	r._chiedi_mosse()
	assert(r._timer.wait_time == 5.0, "a tavolo fermo si rallenta")
	r._svegliati()
	assert(r._timer.wait_time == 1.0, "una mossa riporta a un secondo")
	print("ok rete: 1 s in gioco, 5 s a tavolo fermo")
	quit(0)
