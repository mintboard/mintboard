extends SceneTree
## Prova di M12: scelte segrete, finestra di risposta fuori turno, ruoli segreti (helper del nucleo, regole.gd).
## Un mini-gioco qui dentro: due giocatori scelgono di nascosto 1-3 (vince il più alto); chi vince attacca e l'altro può
## rispondere "Para" se ha lo scudo; i ruoli (spia, merlino, leale) si vedono secondo chi_vede(): merlino vede la spia.
## godot --headless --path digital -s res://test/m12.gd

const Regole = preload("res://nucleo/regole.gd")

class Mini extends "res://nucleo/regole.gd":
	func info() -> Dictionary:
		return {"nome": "Prova M12", "giocatori": {"min": 3, "max": 3}}
	func chi_vede() -> Dictionary:
		return {"merlino": ["spia"], "spia": ["spia"]}   # merlino riconosce la spia; il leale non vede nessuno
	func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
		var s := {"giocatori": giocatori, "turno": 0, "log": [], "punti": [0, 0, 0], "scudo": [false, true, false], "round": 1}
		assegna_ruoli(s, ["spia", "merlino", "leale"], rng)
		apri_segreta(s, [0, 1, 2])
		return s
	func mosse(s: Dictionary, g: int) -> Array:
		if g != di_turno(s) or finita(s):
			return []
		if finestra_aperta(s):
			return mosse_finestra(s, g, [{"testo": "Para", "para": true}] if s.scudo[g] else [])
		if in_segreta(s):
			return [1, 2, 3].map(func(n): return {"testo": "Scegli %d" % n, "n": n})
		return [{"testo": "Attacca", "attacca": true}]
	func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
		var g := di_turno(s)
		if m.has("n"):
			if scegli_segreto(s, g, int(m.n)):
				var meglio := 0
				for k in s.segreta.scelte:
					if int(s.segreta.scelte[k]) > int(s.segreta.scelte[str(meglio)]):
						meglio = int(k)
				s.turno = meglio
				chiudi_segreta(s)
			return
		if m.has("attacca"):
			var altri := [0, 1, 2].filter(func(x): return x != g)
			apri_finestra(s, altri, "attacco di %d" % g, 4.0)
			s["attaccante"] = g
			return
		if m.get("passa_finestra", false):
			if passa_finestra(s, g):
				s.punti[int(s.attaccante)] += 1   # nessuno ha parato
				_round(s)
			return
		if m.has("para"):
			chiudi_finestra(s)
			s.punti[g] += 1
			_round(s)
	func _round(s: Dictionary) -> void:
		s.round = int(s.round) + 1
		if int(s.round) <= 3:
			apri_segreta(s, [0, 1, 2])
	func finita(s: Dictionary) -> bool:
		return int(s.round) > 3
	func punteggi(s: Dictionary) -> Array:
		return s.punti

func _init() -> void:
	var r := Mini.new()
	var rng := RandomNumberGenerator.new()
	rng.seed = 3
	var s: Dictionary = r.setup([{"nome": "A"}, {"nome": "B"}, {"nome": "C"}], rng)
	var errori := [0]
	var ok := func(cond: bool, msg: String) -> void:
		if not cond:
			push_error("M12: " + msg)
			errori[0] += 1
	# 1. scelte segrete: tocca a chi deve scegliere; la vista copre le scelte degli altri; l'AI non le conosce
	ok.call(r.di_turno(s) == 0, "la scelta segreta parte dal primo")
	r.applica(s, {"n": 3}, rng)
	ok.call(r.di_turno(s) == 1, "dopo la prima scelta tocca al secondo")
	ok.call(r.vista(s, 1).segreta.scelte["0"] is Dictionary and r.vista(s, 1).segreta.scelte["0"].get("coperta", false), "la scelta di 0 è coperta per 1")
	ok.call(int(r.vista(s, 0).segreta.scelte["0"]) == 3, "0 vede la sua scelta")
	var det: Dictionary = r.determinizza(s, 1, rng)
	ok.call(not det.segreta.scelte.has("0") and 0 in det.segreta.attesa, "l'AI di 1 non conosce la scelta di 0")
	r.applica(s, {"n": 1}, rng)
	r.applica(s, {"n": 2}, rng)
	ok.call(not s.has("segreta") and int(s.turno) == 0, "le scelte si scoprono e vince il più alto (0)")
	# 2. finestra di risposta: dopo l'attacco rispondono gli altri, fuori turno; chi ha lo scudo può parare
	r.applica(s, {"attacca": true}, rng)
	ok.call(r.finestra_aperta(s) and r.di_turno(s) == 1, "la finestra si apre e tocca a chi può rispondere")
	var m1: Array = r.mosse(s, 1)
	ok.call(m1.size() == 2 and m1[0].has("para") and m1[1].get("passa_finestra", false), "1 può parare o lasciar passare")
	ok.call(r.mosse(s, 0).is_empty(), "l'attaccante non risponde")
	r.applica(s, m1[0], rng)
	ok.call(not r.finestra_aperta(s) and int(s.punti[1]) == 1, "la parata chiude la finestra")
	# 3. ruoli segreti: merlino vede la spia, il leale vede solo il suo ruolo; l'AI rimescola quelli che non vede
	var leale: int = s.ruoli.find("leale")
	var merlino: int = s.ruoli.find("merlino")
	var vl: Dictionary = r.vista(s, leale)
	ok.call(vl.ruoli.count("?") == 2 and vl.ruoli[leale] == "leale", "il leale non vede i ruoli degli altri")
	var vm: Dictionary = r.vista(s, merlino)
	ok.call(vm.ruoli.count("?") == 1 and vm.ruoli.count("spia") == 1, "merlino vede la spia e non il leale")
	var cambi := 0
	for k in 20:
		var d: Dictionary = r.determinizza(s, leale, rng)
		ok.call(d.ruoli[leale] == "leale" and d.ruoli.count("spia") == 1 and d.ruoli.count("merlino") == 1, "i ruoli rimescolati restano gli stessi")
		if d.ruoli != s.ruoli:
			cambi += 1
	ok.call(cambi > 0, "per il leale i ruoli degli altri si rimescolano")
	# 4. una partita intera tra AI (scelta casuale), senza blocchi: chi è di turno ha sempre una mossa
	for partita in 30:
		var s2: Dictionary = r.setup([{"nome": "A"}, {"nome": "B"}, {"nome": "C"}], rng)
		var passi := 0
		while not r.finita(s2) and passi < 200:
			var mm: Array = r.mosse(s2, r.di_turno(s2))
			ok.call(not mm.is_empty(), "chi è di turno ha una mossa")
			r.applica(s2, mm[rng.randi_range(0, mm.size() - 1)], rng)
			passi += 1
		ok.call(r.finita(s2), "la partita finisce")
	if errori[0]:
		print("M12 ERRORI %d" % errori[0])
		quit(1)
		return
	print("M12 OK scelte segrete, finestra di risposta, ruoli segreti")
	quit()
