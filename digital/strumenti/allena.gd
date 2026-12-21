extends SceneTree
## M69: allenamento del Difficile, campione contro sfidante (la procedura è il contratto in digital/README.md).
## Campione = il Difficile attuale (ia.json o i pesi di base). A ogni passo lo sfidante = il campione con un peso cambiato;
## la sfida si gioca a coppie (stesso seme due volte, posti scambiati) e lo sfidante diventa campione solo con >= 55%.
## Verifica finale su semi nuovi: contro il campione iniziale (>= 55%), contro il Normale (non regredisce: almeno il vecchio meno 1, sugli stessi semi) e contro la lega
## (campioni passati in lega/ e archetipi del gioco: con nessuno sotto il 50%). Se un controllo fallisce non si salva nulla.
## Normale e Facile non si allenano: sono il metro fisso.
##   godot --headless --path digital -s res://strumenti/allena.gd -- --gioco <slug> [--passi 5] [--semi 10]
##        [--tempo 60] [--seme 9100] [--salva <percorso ia.json>] [--lega <cartella lega/>]
## Righe PASSO i/n per l'avanzamento, ultima riga ALLENA {pesi, tenuti, versione, p, normale10, lega, motivo, ...}.

const IA = preload("res://nucleo/ia.gd")
const Partita = preload("res://nucleo/partita.gd")
const MAX_MOSSE := 3000
const SOGLIA := 0.55        # promozione e verifica contro il campione iniziale
const NORMALE_CALO := 1     # contro il Normale il nuovo può fare al massimo 1 partita su 10 meno del vecchio (vale anche nei giochi di fortuna)
const LEGA_MAX := 3         # shortcut: solo gli ultimi 3 campioni passati nella lega, per i tempi; alzare se servono più versioni
## Per peso: passo, minimo, massimo (l'orizzonte cambia per moltiplicazione: ×2 o ÷2).
const MOSSE := {"politica": [1.0, 0.0, 6.0], "potenziale": [0.5, 0.0, 3.0], "orizzonte": [2.0, 30.0, 800.0], "rischio": [0.2, 0.0, 1.0]}

func _init() -> void:
	var o := {"gioco": "", "passi": "5", "semi": "10", "tempo": "60", "seme": "9100", "salva": "", "lega": ""}
	var args := OS.get_cmdline_user_args()
	for i in args.size() - 1:
		if args[i].begins_with("--") and o.has(args[i].substr(2)):
			o[args[i].substr(2)] = args[i + 1]
	var script = load("res://giochi/%s/regole.gd" % o.gioco)
	if script == null:
		print("ALLENA ", JSON.stringify({"errore": "gioco non trovato"}))
		quit(1)
		return
	var versione := 1
	if o.salva != "" and FileAccess.file_exists(o.salva):
		var d = JSON.parse_string(FileAccess.get_file_as_string(o.salva))
		if d is Dictionary and d.get("taratura") is Dictionary:
			versione = int(d.taratura.get("versione", 1))
	var r := allena(script, int(o.passi), int(o.semi), int(o.tempo), int(o.seme), leggi_lega(o.lega), versione)
	if o.salva != "" and r.tenuti:
		# il campione vecchio entra nella lega, poi ia.json diventa il nuovo campione
		if o.lega != "":
			DirAccess.make_dir_recursive_absolute(o.lega)
			var v := FileAccess.open(o.lega.path_join("v%d.json" % versione), FileAccess.WRITE)
			if v:
				v.store_string(JSON.stringify({"versione": versione, "pesi": r.partenza}) + "\n")
		var f := FileAccess.open(o.salva, FileAccess.WRITE)
		if f:
			f.store_string(JSON.stringify({"pesi": r.pesi, "taratura": r}, "\t") + "\n")
	print("ALLENA ", JSON.stringify(r))
	quit()

## I campioni passati salvati in lega/v<n>.json, gli ultimi LEGA_MAX.
static func leggi_lega(dir: String) -> Array:
	var out := []
	if dir == "" or not DirAccess.dir_exists_absolute(dir):
		return out
	for nome in DirAccess.get_files_at(dir):
		var d = JSON.parse_string(FileAccess.get_file_as_string(dir.path_join(nome))) if nome.ends_with(".json") else null
		if d is Dictionary and d.get("pesi") is Dictionary:
			out.append({"nome": "versione %d" % int(d.get("versione", 0)), "versione": int(d.get("versione", 0)), "pesi": d.pesi})
	out.sort_custom(func(a, b): return a.versione > b.versione)
	return out.slice(0, LEGA_MAX)

static func allena(script, passi: int, semi: int, tempo: int, seme: int, passati: Array = [], versione := 1) -> Dictionary:
	var inizio := Time.get_ticks_msec()
	var partenza: Dictionary = IA.pesi(script.new()).duplicate()
	var campione := partenza.duplicate()
	var rng := RandomNumberGenerator.new()
	rng.seed = seme
	var chiavi := MOSSE.keys()
	var migliore := 0.0
	var promossi := 0
	var storia := []
	for i in passi:
		var k: String = chiavi[i % chiavi.size()]
		var da := float(campione[k])
		var sfidante := campione.duplicate()
		sfidante[k] = _sposta(k, da, rng.randf() < 0.5)
		var q := sfida(script, {"pesi": sfidante}, {"pesi": campione}, semi, tempo, seme + 100 * i)
		var su := promuovi(q)
		storia.append({"peso": k, "q": q, "promosso": su})
		migliore = maxf(migliore, q)
		if su:
			campione = sfidante
			promossi += 1
		print("PASSO %d/%d %s %s → %s: %d%%%s" % [i + 1, passi + 1, k, str(snappedf(da, 0.01)), str(snappedf(float(sfidante[k]), 0.01)), roundi(q * 100), " (promosso)" if su else ""])
	var lega := lega_di(script, passati)
	var r := {"partenza": partenza, "passi": passi, "semi": semi, "storia": storia, "promossi": promossi, "versione_prima": versione,
		"lega_n": lega.size(), "passati_n": passati.size(), "data": Time.get_date_string_from_system()}
	if promossi == 0:
		# nessuno sfidante ha battuto il campione: niente verifica, niente da salvare
		r.merge({"pesi": partenza, "tenuti": false, "versione": versione, "p": roundi(migliore * 100), "normale10": null, "lega": [], "controllo": "promozione", "motivo": "nessuno sfidante promosso"})
	else:
		# verifica finale su semi nuovi
		print("PASSO %d/%d verifica" % [passi + 1, passi + 1])
		var s2 := seme + 10000
		var p := sfida(script, {"pesi": campione}, {"pesi": partenza}, semi, tempo, s2)
		# shortcut: Normale e lega su 5 semi (10 partite) invece di 10, per i tempi; alzare se la verifica è troppo rumorosa
		var n10 := roundi(10 * sfida(script, {"pesi": campione}, {"livello": "normale"}, 5, tempo, s2 + 500))
		var n10_prima := roundi(10 * sfida(script, {"pesi": partenza}, {"livello": "normale"}, 5, tempo, s2 + 500))
		var esiti := []
		for j in lega.size():
			esiti.append({"nome": lega[j].nome, "versione": int(lega[j].get("versione", 0)), "archetipo": lega[j].has("strategia"), "q": sfida(script, {"pesi": campione}, lega[j], 5, tempo, s2 + 1000 + 100 * j)})
		var d := decidi(p, n10, n10_prima, esiti.map(func(e): return e.q))
		r.merge({"pesi": campione if d.tenuti else partenza, "tenuti": d.tenuti, "versione": versione + 1 if d.tenuti else versione, "p": roundi(p * 100),
			"normale10": n10, "normale10_prima": n10_prima, "lega": esiti, "controllo": d.controllo, "motivo": d.motivo})
	r["secondi"] = (Time.get_ticks_msec() - inizio) / 1000
	return r

## Lo sfidante diventa campione solo con almeno il 55% delle partite.
static func promuovi(q: float) -> bool:
	return q >= SOGLIA

## I controlli finali: batte il campione iniziale (>= 55%), contro il Normale non regredisce (almeno il vecchio meno 1 su 10),
## nessun membro della lega sotto il 50%.
static func decidi(p: float, normale10: int, normale10_prima: int, lega: Array) -> Dictionary:
	if p < SOGLIA:
		return {"tenuti": false, "controllo": "campione", "motivo": "non batte il campione iniziale"}
	if normale10 < normale10_prima - NORMALE_CALO:
		return {"tenuti": false, "controllo": "normale", "motivo": "contro il Normale va peggio del campione vecchio"}
	for q in lega:
		if float(q) < 0.5:
			return {"tenuti": false, "controllo": "lega", "motivo": "perde contro un campione passato o un archetipo"}
	return {"tenuti": true, "controllo": "", "motivo": ""}

## La lega: i campioni passati (Difficile con i loro pesi) e gli archetipi del gioco (Difficile di base con quello stile).
static func lega_di(script, passati: Array) -> Array:
	var out: Array = passati.duplicate()
	var regole = script.new()
	if regole.has_method("strategie"):
		for x in regole.strategie():
			out.append({"nome": str(x.get("nome", x.id)), "pesi": IA.PESI.duplicate(), "strategia": str(x.id)})
	return out

## La quota di A contro B: ogni seme due volte con i posti scambiati; un pareggio vale mezza.
## Un lato: {"livello" (di base difficile), "pesi" (del difficile), "strategia" (un archetipo)}.
static func sfida(script, a: Dictionary, b: Dictionary, semi: int, tempo: int, seme: int) -> float:
	var punti := 0.0
	for k in semi:
		for posto_a in 2:
			var w := partita(script, a, b, posto_a, tempo, seme + k)
			punti += 1.0 if w == posto_a else (0.5 if w < 0 else 0.0)
	return punti / maxf(1.0, 2.0 * semi)

## Una partita a due con questo seme; il posto del vincitore, o -1 se pari o interrotta.
static func partita(script, a: Dictionary, b: Dictionary, posto_a: int, tempo: int, seme: int) -> int:
	var regole = script.new()
	var p = Partita.new(regole, [{"nome": "G1", "colore": "#888888"}, {"nome": "G2", "colore": "#888888"}], seme)
	var mosse := 0
	while not p.finita() and mosse < MAX_MOSSE:
		var g: int = p.di_turno()
		var lato: Dictionary = a if g == posto_a else b
		var m: Dictionary = IA.scegli(regole, p.stato, g, str(lato.get("livello", "difficile")), p.rng, tempo, {}, str(lato.get("strategia", "")), lato.get("pesi", {}))
		if m.is_empty() or not p.gioca(m):
			break
		mosse += 1
	return regole.vincitore(p.stato) if p.finita() else -1

static func _sposta(k: String, x: float, su: bool) -> float:
	var m: Array = MOSSE[k]
	var y: float = (x * m[0] if su else x / m[0]) if k == "orizzonte" else (x + m[0] if su else x - m[0])
	return clampf(y, m[1], m[2])
