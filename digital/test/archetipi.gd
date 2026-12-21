extends SceneTree
## M44.2: ogni archetipo delle AI (regole.strategie()) contro l'AI base, per vedere che gioca diverso e che il competitivo vince.
##   godot --headless --path digital -s res://test/archetipi.gd -- --gioco nuovo-gioco-2 [--partite 4] [--da 0] [--solo id] [--tempo 60] [--elenco]
## --solo gioca un archetipo solo, --da sceglie la prima partita (seme 4400+k): la dashboard lancia una partita per processo, in parallelo.
## Per archetipo: vittorie contro l'AI base, mosse vietate giocate (devono essere 0) e quante ne avrebbe giocate l'AI base,
## quanto le sue mosse differiscono da quelle dell'AI base (0 = uguali, 1 = tutte diverse).
## Ultima riga: ARCHETIPI {json}; esce con 1 se un archetipo gioca come l'AI base, gioca una mossa vietata
## o se nessun competitivo vince più dell'AI base.

const Partita = preload("res://nucleo/partita.gd")
const IA = preload("res://nucleo/ia.gd")

func _init() -> void:
	var args := OS.get_cmdline_user_args()
	var gid := ""
	var n := 4
	var da := 0
	var tempo := 60
	var solo := ""
	var elenco := args.has("--elenco")
	for i in args.size():
		if i + 1 >= args.size():
			continue
		match args[i]:
			"--gioco": gid = args[i + 1]
			"--partite": n = int(args[i + 1])
			"--da": da = int(args[i + 1])
			"--tempo": tempo = int(args[i + 1])
			"--solo": solo = args[i + 1]
	# E8: regole che non si caricano (errore di parsing) escono subito, invece di restare appese fino al timeout
	var scr = load("res://giochi/%s/regole.gd" % gid)
	if scr == null or not scr.can_instantiate():
		print("ARCHETIPI " + JSON.stringify({"gioco": gid, "ok": false, "errore": "regole.gd non si carica (errore di parsing)"}))
		quit(1)
		return
	var regole = scr.new()
	var lista: Array = regole.strategie() if regole.has_method("strategie") else []
	if elenco:   # E8: solo gli id, per lanciare un processo per partita in parallelo
		print("ARCHETIPI " + JSON.stringify({"gioco": gid, "ok": not lista.is_empty(), "elenco": lista}))
		quit(0)
		return
	var out := {"gioco": gid, "partite": n, "archetipi": {}}
	var ok := not lista.is_empty()
	var vince_competitivo := false
	for st in lista:
		var id := str(st.id)
		if solo != "" and id != solo:
			continue
		var d := {"nome": str(st.get("nome", id)), "competitivo": bool(st.get("competitivo", false)), "vittorie": 0, "vittorie_base": 0,
			"vietate": 0, "vietate_base": 0, "diversita": 0.0}
		var conta := [{}, {}]   # [archetipo, base]: quante volte ogni tipo di mossa
		for k in range(da, da + n):
			var posti := [id, ""] if k % 2 == 0 else ["", id]
			var p = Partita.new(regole, [{"nome": "A", "colore": "#888888"}, {"nome": "B", "colore": "#888888"}], 4400 + k)
			var passi := 0
			while not p.finita() and passi < 1500:
				var chi: int = p.di_turno()
				var m: Dictionary = IA.scegli(regole, p.stato, chi, "normale", p.rng, tempo, {}, posti[chi])
				if m.is_empty():
					break
				var e_arch: bool = posti[chi] == id
				if regole.has_method("vietata") and regole.vietata(p.stato, chi, id, m):
					d["vietate" if e_arch else "vietate_base"] += 1
				var tipo := str(m.get("testo", "")).rstrip("0123456789 ")
				var c: Dictionary = conta[0 if e_arch else 1]
				c[tipo] = int(c.get(tipo, 0)) + 1
				if not p.gioca(m, [], chi):
					break
				passi += 1
			var w: int = regole.vincitore(p.stato) if p.finita() else -1
			if w >= 0:
				d["vittorie" if posti[w] == id else "vittorie_base"] += 1
		d.diversita = snappedf(_distanza(conta[0], conta[1]), 0.01)
		d["conta"] = conta   # per sommare le partite giocate in processi diversi
		out.archetipi[id] = d
		if int(d.vietate) > 0 or float(d.diversita) < 0.05:
			ok = false
		if bool(d.competitivo) and int(d.vittorie) > int(d.vittorie_base):
			vince_competitivo = true
	out["ok"] = ok and vince_competitivo
	print("ARCHETIPI " + JSON.stringify(out))
	quit(0 if out.ok else 1)

## Metà della distanza L1 tra le due distribuzioni dei tipi di mossa (0 = uguali, 1 = disgiunte).
func _distanza(a: Dictionary, b: Dictionary) -> float:
	var na := 0.0
	var nb := 0.0
	for v in a.values():
		na += v
	for v in b.values():
		nb += v
	if na == 0.0 or nb == 0.0:
		return 0.0
	var tot := 0.0
	var chiavi := a.keys()
	for k in b.keys():
		if not k in chiavi:
			chiavi.append(k)
	for k in chiavi:
		tot += absf(float(a.get(k, 0)) / na - float(b.get(k, 0)) / nb)
	return tot / 2.0
