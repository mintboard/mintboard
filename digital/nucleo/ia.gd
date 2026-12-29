extends RefCounted
## Giocatori AI per qualsiasi gioco che rispetta il contratto delle regole.
## facile: una mossa a caso, a volte la più golosa · normale e difficile: per ogni mossa gioca molte partite simulate
## (Monte Carlo su stati "determinizzati": l'AI non vede le carte nascoste, le immagina) e sceglie la media migliore.
## Con una persona (le schede di persone/ della dashboard) l'AI gioca come quel tipo di giocatore:
##   forza 0-1 → quante partite simula · casualita 0-1 → quanto spesso sceglie a caso · rischio 0-1 → preferisce le
##   mosse dall'esito incerto (alto) o sicuro (basso) · orizzonte_turni → quanto avanti guarda (0 = fino alla fine).
## M20.4, lo stile: interazione 0-1 → sopra 0,5 preferisce le mosse che tolgono punti agli altri (aggressiva), sotto
##   le evita · accumulo 0-1 → preferisce le mosse che fanno crescere risorse e mano (accumulatrice). Pesano fino a metà
##   dello scarto tra la mossa migliore e la peggiore: cambiano la scelta tra mosse vicine, non regalano la partita.

const LIVELLI := {"facile": 0, "normale": 24, "difficile": 90}
const MAX_PASSI := 400
## M66.3: Normale e Difficile davvero distinti (base: i giri di taratura a mano su un gioco del proprietario, 2026-12-10).
## Il difficile pensa tre volte più a lungo, simula più mosse della rosa della politica e a fine simulazione guarda la
## posizione intera (valuta() del gioco + potenziale(), se il gioco li ha); il normale guarda solo i punti.
const TEMPO := {"normale": 1.0, "difficile": 3.0}
const MAX_MS_WEB := 2000   # tetto alla riflessione nel browser, qualunque livello (M66.3, bug del catalogo)
## M66.4: i pesi del difficile, tarati per gioco da strumenti/allena.gd e salvati in ia.json accanto a regole.gd.
## politica: quanto conta la politica del gioco nella scelta (in ampiezze) · potenziale: il suo peso a fine simulazione
## orizzonte: mosse simulate al massimo · rischio: 0 prudente, 1 cerca le mosse dall'esito incerto.
const PESI := {"politica": 2.0, "potenziale": 1.0, "orizzonte": 400.0, "rischio": 0.5}
static var _tarati := {}
const ROSA := {"normale": 4, "difficile": 6}   # con la politica del gioco: quante mosse (le migliori per lei) si simulano

## Il profilo di gioco di un livello o di una persona.
static func profilo(livello: String, persona: Dictionary = {}) -> Dictionary:
	if persona.is_empty():
		return {"prove": int(LIVELLI.get(livello, 24)), "caso": {"facile": 0.6, "normale": 0.05}.get(livello, 0.0), "rischio": 0.5, "orizzonte": 0,
			"solo_punti": livello == "normale"}
	var forza := clampf(float(persona.get("forza", 0.5)), 0.0, 1.0)
	return {
		"prove": int(round(forza * forza * 90.0)),
		"caso": clampf(float(persona.get("casualita", 0.2)), 0.0, 1.0),
		"rischio": clampf(float(persona.get("rischio", 0.5)), 0.0, 1.0),
		"orizzonte": int(persona.get("orizzonte_turni", 0)),
		"aggressione": (clampf(float(persona.get("interazione", 0.5)), 0.0, 1.0) - 0.5) * 2.0,
		"accumulo": clampf(float(persona.get("accumulo", 0.0)), 0.0, 1.0),
	}

## La mossa scelta dall'AI per il giocatore g. tempo_ms: limite di tempo di riflessione.
## M36.6: strategia = l'id di una strategia del gioco (regole.strategie(), misurata da regole.valuta_strategia(stato, g, id)):
## l'AI preferisce le mosse che fanno crescere quella misura, con un peso pari all'intera ampiezza dei valori.
## tarati (M66.4): pesi del difficile da provare al posto di quelli del gioco (li passa strumenti/allena.gd).
static func scegli(regole, stato: Dictionary, g: int, livello: String, rng: RandomNumberGenerator, tempo_ms := 900, persona: Dictionary = {}, strategia := "", tarati: Dictionary = {}) -> Dictionary:
	var legali: Array = regole.mosse(stato, g)
	if legali.is_empty():
		return {}
	# M68: i livelli. Facile quasi a caso · Normale segue le regole, senza trucchi · Difficile usa i trucchi (la politica
	# del designer), l'archetipo competitivo del gioco (M44) e i pesi allenati (ia.json). Le persone tengono la politica.
	var usa_politica: bool = (livello == "difficile" or not persona.is_empty()) and regole.has_method("politica")
	if livello == "difficile" and persona.is_empty() and strategia == "" and regole.has_method("strategie"):
		for x in regole.strategie():
			if bool(x.get("competitivo", false)):
				strategia = str(x.id)
				break
	# M44.2: i divieti dell'archetipo (regole.vietata): mosse che quello stile non fa mai, se resta un'alternativa
	if strategia != "" and regole.has_method("vietata"):
		var ammesse: Array = legali.filter(func(m): return not regole.vietata(stato, g, strategia, m))
		if not ammesse.is_empty():
			legali = ammesse
	# M81.7: le mosse che un avversario sensato considera, se il gioco le dichiara (carte_dati.gd); il facile non le usa
	if livello != "facile" and regole.has_method("mosse_ia"):
		legali = regole.mosse_ia(stato, g)
	if legali.size() == 1:
		return legali[0]
	var pr := profilo(livello, persona)
	var pz: Dictionary = PESI
	if livello == "difficile" and persona.is_empty():
		pz = tarati if not tarati.is_empty() else pesi(regole)
		pr.rischio = float(pz.rischio)
	# M66.3: la politica del gioco (se c'è): un peso > 0 per ogni mossa legale, dai consigli del designer
	var prior: Array = regole.politica(stato, g, legali) if usa_politica else []
	if rng.randf() < float(pr.caso):
		return legali[_pesca(prior, rng) if not prior.is_empty() else rng.randi() % legali.size()]
	var prove := int(pr.prove)
	var stile := _stile(regole, stato, g, legali, rng, pr, strategia)
	if prove <= 1:
		if not prior.is_empty():
			return legali[_pesca(prior, rng)]
		return _golosa(regole, stato, g, legali, rng, stile)
	if not prior.is_empty():
		# si simulano solo le mosse della rosa; il peso della politica resta come priorità (un'ampiezza intera)
		var rosa := int(ROSA.get(livello, 5))
		if legali.size() > rosa:
			var ordine := range(legali.size())
			ordine.sort_custom(func(i, j): return prior[i] > prior[j])
			var scelte := ordine.slice(0, rosa)
			legali = scelte.map(func(i): return legali[i])
			prior = scelte.map(func(i): return prior[i])
			if not stile.is_empty():
				stile = scelte.map(func(i): return stile[i])
		if stile.is_empty():
			stile.resize(legali.size())
			stile.fill(0.0)
		var mx: float = maxf(0.000001, prior.max())
		for i in legali.size():
			stile[i] = float(stile[i]) + float(pz.politica) * float(prior[i]) / mx
	var n_gioc: int = (stato.get("giocatori", [1, 1]) as Array).size()
	var passi_max: int = int(pr.orizzonte) * n_gioc if int(pr.orizzonte) > 0 else int(pz.orizzonte)
	var somme := []
	var quadrati := []
	var conte := []
	for a in [somme, quadrati, conte]:
		a.resize(legali.size())
		a.fill(0.0)
	var inizio := Time.get_ticks_msec()
	var limite := int(tempo_ms * float(TEMPO.get(livello, 1.0))) if persona.is_empty() else tempo_ms
	if OS.has_feature("web"):
		limite = mini(limite, MAX_MS_WEB)   # nel browser l'AI pensa nel frame (niente thread): la pagina resta ferma
	var solo_punti := bool(pr.get("solo_punti", false))
	var scaduto := false
	for k in prove:
		for i in legali.size():
			# il tempo si guarda dopo ogni simulazione (non a fine giro): su WASM un giro intero può durare decine di secondi
			if k > 0 and Time.get_ticks_msec() - inizio > limite:
				scaduto = true
				break
			var s: Dictionary = regole.determinizza(stato, g, rng)
			regole.applica(s, legali[i], rng)
			var v := _simula(regole, s, g, rng, passi_max, solo_punti, float(pz.potenziale), usa_politica)
			somme[i] += v
			quadrati[i] += v * v
			conte[i] += 1
		if scaduto or Time.get_ticks_msec() - inizio > limite:
			break
	# media + (rischio - 0.5) × incertezza: chi rischia cerca le mosse dall'esito variabile, il prudente le evita
	var valori := []
	for i in legali.size():
		var n := maxf(1.0, conte[i])
		var media: float = somme[i] / n
		var scarto := sqrt(maxf(0.0, quadrati[i] / n - media * media))
		valori.append(media + (float(pr.rischio) - 0.5) * scarto)
	return legali[_migliore(valori, stile)]

## L'indice del valore più alto dopo il peso dello stile (già normalizzato in -1..1 per mossa).
static func _migliore(valori: Array, stile: Array) -> int:
	var ampiezza: float = maxf(1.0, valori.max() - valori.min()) if not valori.is_empty() else 1.0
	var migliore := 0
	var meglio := -INF
	for i in valori.size():
		var x: float = valori[i] + (float(stile[i]) * ampiezza * 0.5 if i < stile.size() else 0.0)
		if x > meglio:
			meglio = x
			migliore = i
	return migliore

## La mossa che dà subito la valutazione migliore (con il peso dello stile, se c'è).
static func _golosa(regole, stato: Dictionary, g: int, legali: Array, rng: RandomNumberGenerator, stile: Array = []) -> Dictionary:
	var valori := []
	for m in legali:
		var s: Dictionary = regole.determinizza(stato, g, rng)
		regole.applica(s, m, rng)
		valori.append(float(regole.valuta(s, g)))
	return legali[_migliore(valori, stile)]

## Lo stile della persona mossa per mossa, in -1..1: quanto ogni mossa toglie subito punti agli altri (aggressione)
## e quanto fa crescere le scorte (accumulo). Vuoto se la persona non ha stile: l'AI normale non cambia.
static func _stile(regole, stato: Dictionary, g: int, legali: Array, rng: RandomNumberGenerator, pr: Dictionary, strategia := "") -> Array:
	var ag := float(pr.get("aggressione", 0.0))
	var ac := float(pr.get("accumulo", 0.0))
	var strat: Array = []
	if strategia != "" and regole.has_method("valuta_strategia"):
		var base := float(regole.valuta_strategia(stato, g, strategia))
		for m in legali:
			var s: Dictionary = regole.determinizza(stato, g, rng)
			regole.applica(s, m, rng)
			strat.append(float(regole.valuta_strategia(s, g, strategia)) - base)
		var mx: float = maxf(absf(strat.min()), absf(strat.max()))
		strat = strat.map(func(x): return 2.0 * x / mx if mx > 0.0 else 0.0)   # ×2: _migliore la pesa metà ampiezza → un'ampiezza intera
	if is_zero_approx(ag) and is_zero_approx(ac):
		return strat
	var altri0 := _punti_altri(regole, stato, g)
	var scorta0 := scorta(stato, g)
	var colpi := []
	var scorte := []
	for m in legali:
		var s: Dictionary = regole.determinizza(stato, g, rng)
		regole.applica(s, m, rng)
		colpi.append(altri0 - _punti_altri(regole, s, g))
		scorte.append(scorta(s, g) - scorta0)
	var mc: float = maxf(absf(colpi.min()), absf(colpi.max()))
	var ms: float = maxf(absf(scorte.min()), absf(scorte.max()))
	var out := []
	for i in legali.size():
		out.append((ag * colpi[i] / mc if mc > 0.0 else 0.0) + (ac * scorte[i] / ms if ms > 0.0 else 0.0) + (float(strat[i]) if i < strat.size() else 0.0))
	return out

## La somma dei punti degli altri giocatori.
static func _punti_altri(regole, s: Dictionary, g: int) -> float:
	var p: Array = regole.punteggi(s) if regole.has_method("punteggi") else []
	var tot := 0.0
	for i in p.size():
		if i != g:
			tot += float(p[i])
	return tot

## Le scorte del giocatore g: le risorse della sua plancia più le carte in mano.
static func scorta(s: Dictionary, g: int) -> float:
	var tot := 0.0
	var pl = s.get("plance")
	if pl is Array and g < pl.size() and pl[g] is Dictionary and pl[g].get("risorse") is Dictionary:
		for v in pl[g].risorse.values():
			tot += float(v)
	var mani = s.get("mani")
	if mani is Array and g < mani.size() and mani[g] is Array:
		tot += mani[g].size()
	return tot

## Una partita simulata (fino alla fine o per passi_max mosse): la valutazione finale per g. Le mosse sono a caso, o
## pesate dalla politica del gioco se c'è. solo_punti (normale): i punti di g meno il migliore degli altri; se no
## (difficile) la posizione intera: valuta() del gioco più potenziale() se il gioco lo dichiara.
static func _simula(regole, s: Dictionary, g: int, rng: RandomNumberGenerator, passi_max := MAX_PASSI, solo_punti := false, k_pot := 1.0, con_politica := true) -> float:
	var passi := 0
	while not regole.finita(s) and passi < passi_max:
		var chi: int = regole.di_turno(s)
		var legali: Array = regole.mosse_ia(s, chi) if regole.has_method("mosse_ia") else regole.mosse(s, chi)
		if legali.is_empty():
			break
		var i: int = rng.randi() % legali.size()
		if con_politica and legali.size() > 1 and regole.has_method("politica"):
			i = _pesca(regole.politica(s, chi, legali, true), rng)
		regole.applica(s, legali[i], rng)
		passi += 1
	var v: float = _punti(regole, s, g) if solo_punti else regole.valuta(s, g) + (k_pot * float(regole.potenziale(s, g)) if regole.has_method("potenziale") else 0.0)
	if regole.finita(s):
		var w: int = regole.vincitore(s)
		v += 1000.0 if w == g else (-1000.0 if w >= 0 else 0.0)
	return v

## I punti di g meno il migliore degli altri (la valutazione del normale).
static func _punti(regole, s: Dictionary, g: int) -> float:
	var p: Array = regole.punteggi(s)
	if p.is_empty():
		return 0.0
	var altri := -INF
	for i in p.size():
		if i != g:
			altri = maxf(altri, float(p[i]))
	return float(p[g]) - (altri if altri > -INF else 0.0)

## Un indice a caso, con probabilità proporzionale ai pesi.
static func _pesca(pesi: Array, rng: RandomNumberGenerator) -> int:
	var tot := 0.0
	for w in pesi:
		tot += float(w)
	var x := rng.randf() * tot
	for i in pesi.size():
		x -= float(pesi[i])
		if x <= 0.0:
			return i
	return pesi.size() - 1

## M66.4: i pesi del difficile per il gioco di queste regole: PESI, sovrascritti da ia.json accanto a regole.gd se c'è.
static func pesi(regole) -> Dictionary:
	var dir: String = regole.get_script().resource_path.get_base_dir()
	if not _tarati.has(dir):
		var out: Dictionary = PESI.duplicate()
		var f := dir.path_join("ia.json")
		var d = JSON.parse_string(FileAccess.get_file_as_string(f)) if dir != "" and FileAccess.file_exists(f) else null
		if d is Dictionary and d.get("pesi") is Dictionary:
			for k in PESI:
				if d.pesi.has(k):
					out[k] = float(d.pesi[k])
		_tarati[dir] = out
	return _tarati[dir]
