extends "res://nucleo/regole.gd"
## La corte — gioco d'esempio di M21 (R7, blocco 2), regole e nomi originali. Il genere di Puerto Rico e 7 Wonders Duel.
## A ogni giro ognuno, a turno, sceglie un ruolo ancora libero e TUTTI lo eseguono, cominciando da chi l'ha scelto,
## che ha un privilegio. Mercante: ognuno prende una carta libera dalla piramide (chi sceglie +1 moneta).
## Architetto: ognuno può costruire una carta dalla mano pagandone il costo (chi sceglie paga 1 in meno).
## Esattore: tutti +1 moneta, chi sceglie +2. Cercatore: solo chi sceglie +1 moneta.
## A fine giro i ruoli non scelti guadagnano una moneta, che va a chi li sceglierà.
## Nella piramide una carta si prende solo se libera (nessuna carta sotto la copre); le righe coperte si scoprono
## quando si liberano. Finisce quando la piramide è vuota: punti delle carte costruite + 1 ogni 3 monete.
## Copre: ruoli scelti da uno ed eseguiti da tutti (privilegio, monete sui ruoli non scelti), piramide di carte.

const RUOLI := ["Mercante", "Architetto", "Esattore", "Cercatore"]
const RIGHE := [2, 3, 4, 5, 6]
const COPERTE := [1, 3]   # righe a faccia in giù finché non si liberano
const EDIFICI := [
	{"titolo": "Mura", "colore": "#B8392E", "costo": 2, "punti": 3}, {"titolo": "Forno", "colore": "#8A5A2B", "costo": 1, "punti": 1},
	{"titolo": "Mercato", "colore": "#D9B44A", "costo": 2, "punti": 2}, {"titolo": "Tempio", "colore": "#2E6FD8", "costo": 3, "punti": 4},
	{"titolo": "Scuola", "colore": "#2E9E5B", "costo": 2, "punti": 3}, {"titolo": "Cava", "colore": "#8A5A2B", "costo": 0, "punti": 1},
	{"titolo": "Torre", "colore": "#B8392E", "costo": 3, "punti": 5}, {"titolo": "Porto", "colore": "#2E6FD8", "costo": 1, "punti": 2},
	{"titolo": "Vigna", "colore": "#2E9E5B", "costo": 1, "punti": 1}, {"titolo": "Bosco", "colore": "#3F7A2A", "costo": 0, "punti": 1},
]

func info() -> Dictionary:
	return {
		"nome_en": "The Court", "nome": "La corte", "giocatori": {"min": 2, "max": 4},
		"descrizione_en": "Choose a role and everyone carries it out: you with the privilege. Cards come from the pyramid.", "descrizione": "Scegli il ruolo e tutti lo eseguono: tu con il privilegio. Le carte si prendono dalla piramide.",
		"regole_brevi_en": "Each round players, in turn, choose a free role and everyone carries it out, starting with whoever chose it (who gets a privilege).\nMerchant: take a free card from the pyramid. Architect: build a card from your hand by paying for it. Tax collector: coins for everyone. Prospector: one coin only for whoever chooses it.\nRoles nobody chose pile up coins for whoever picks them later.\nIt ends when the pyramid is empty: points of the cards you built plus 1 for every 3 coins.", "regole_brevi": "A ogni giro ognuno, a turno, sceglie un ruolo libero e tutti lo eseguono, cominciando da chi l'ha scelto (che ha un privilegio).\nMercante: prendi una carta libera dalla piramide. Architetto: costruisci una carta dalla mano pagandola. Esattore: monete per tutti. Cercatore: una moneta solo per chi sceglie.\nI ruoli non scelti accumulano monete per chi li sceglierà.\nFinisce quando la piramide è vuota: punti delle carte costruite più 1 ogni 3 monete.",
	}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "primo": 0, "scelti": [], "monete_ruoli": [0, 0, 0, 0],
		"esecuzione": {}, "piramide": [], "mani": [], "costruite": [], "monete": [], "finita": false}
	var carte := []
	for k in 20:
		carte.append(EDIFICI[k % EDIFICI.size()].duplicate())
	mescola(carte, rng)
	var i := 0
	for r in RIGHE.size():
		var riga := []
		for c in RIGHE[r]:
			riga.append(carte[i])
			i += 1
		s.piramide.append(riga)
	for g in giocatori.size():
		s.mani.append([])
		s.costruite.append([])
		s.monete.append(2)
	scrivi(s, "La corte si apre: scegliete i ruoli.")
	return s

## Durante l'esecuzione di un ruolo tocca, in ordine, a chi lo deve ancora eseguire.
func di_turno(s: Dictionary) -> int:
	if s.esecuzione.has("ordine") and not (s.esecuzione.ordine as Array).is_empty():
		return int(s.esecuzione.ordine[0])
	return int(s.turno)

## Una carta è libera se nessuna carta della riga sotto la copre (quelle sotto stanno a cavallo: i e i+1).
static func libera(pir: Array, r: int, i: int) -> bool:
	if not pir[r][i] is Dictionary:
		return false
	if r + 1 >= pir.size():
		return true
	return not (pir[r + 1][i] is Dictionary) and not (pir[r + 1][i + 1] is Dictionary)

func mosse(s: Dictionary, g: int) -> Array:
	if finita(s) or g != di_turno(s):
		return []
	var out := []
	if s.esecuzione.has("ruolo"):
		var priv: bool = g == int(s.esecuzione.chi)
		match str(s.esecuzione.ruolo):
			"Mercante":
				for r in s.piramide.size():
					for i in s.piramide[r].size():
						if libera(s.piramide, r, i):
							out.append({"testo": "Prendi %s" % s.piramide[r][i].titolo, "zona": "piramide", "riga": r, "indice": i})
			"Architetto":
				for i in s.mani[g].size():
					var costo := maxi(0, int(s.mani[g][i].costo) - (1 if priv else 0))
					if int(s.monete[g]) >= costo:
						out.append({"testo": "Costruisci %s (%d monete)" % [s.mani[g][i].titolo, costo], "zona": "mano", "indice": i})
		out.append({"testo": "Passa", "passa": true})
		return out
	for k in RUOLI.size():
		if not (k in s.scelti):
			out.append({"testo": "Scegli %s%s" % [RUOLI[k], (" (+%d)" % int(s.monete_ruoli[k])) if int(s.monete_ruoli[k]) > 0 else ""], "zona": "ruoli", "indice": k})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var nome := str(s.giocatori[g].nome)
	if m.get("zona", "") == "ruoli":
		var k := int(m.indice)
		s.scelti.append(k)
		s.monete[g] = int(s.monete[g]) + int(s.monete_ruoli[k])   # le monete accumulate sul ruolo
		s.monete_ruoli[k] = 0
		scrivi(s, "%s sceglie %s." % [nome, RUOLI[k]])
		var n: int = s.giocatori.size()
		match RUOLI[k]:
			"Esattore":
				for h in n:
					s.monete[h] = int(s.monete[h]) + (2 if h == g else 1)
				_dopo_ruolo(s)
			"Cercatore":
				s.monete[g] = int(s.monete[g]) + 1
				_dopo_ruolo(s)
			_:
				s.esecuzione = {"ruolo": RUOLI[k], "chi": g, "ordine": range(n).map(func(x): return (g + x) % n)}
				if RUOLI[k] == "Mercante":
					s.monete[g] = int(s.monete[g]) + 1
				_salta_senza_mosse(s)
		return
	if m.has("passa"):
		pass
	elif m.get("zona", "") == "piramide":
		var c: Dictionary = s.piramide[int(m.riga)][int(m.indice)]
		s.piramide[int(m.riga)][int(m.indice)] = null
		s.mani[g].append(c)
		scrivi(s, "%s prende %s dalla piramide." % [nome, c.titolo])
	elif m.get("zona", "") == "mano":
		var c: Dictionary = s.mani[g].pop_at(int(m.indice))
		s.monete[g] = int(s.monete[g]) - maxi(0, int(c.costo) - (1 if g == int(s.esecuzione.chi) else 0))
		s.costruite[g].append(c)
		scrivi(s, "%s costruisce %s." % [nome, c.titolo])
	s.esecuzione.ordine.pop_front()
	_salta_senza_mosse(s)

## Chi non ha nulla da fare salta da solo; finito il giro di esecuzione si torna alla scelta dei ruoli.
func _salta_senza_mosse(s: Dictionary) -> void:
	if _piramide_vuota(s) and str(s.esecuzione.get("ruolo", "")) == "Mercante":
		s.esecuzione.ordine = []
	if (s.esecuzione.ordine as Array).is_empty():
		s.esecuzione = {}
		_dopo_ruolo(s)

func _dopo_ruolo(s: Dictionary) -> void:
	if _piramide_vuota(s):
		s.finita = true
		scrivi(s, "La piramide è vuota: si contano i punti.")
		return
	var n: int = s.giocatori.size()
	if s.scelti.size() >= n:
		# fine giro: i ruoli non scelti accumulano una moneta, il primo a scegliere passa al successivo
		for k in RUOLI.size():
			if not (k in s.scelti):
				s.monete_ruoli[k] = int(s.monete_ruoli[k]) + 1
		s.scelti = []
		s.primo = (int(s.primo) + 1) % n
		s.turno = s.primo
	else:
		s.turno = (int(s.turno) + 1) % n

func _piramide_vuota(s: Dictionary) -> bool:
	return s.piramide.all(func(riga): return (riga as Array).all(func(c): return not c is Dictionary))

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

func punteggi(s: Dictionary) -> Array:
	var p := []
	for g in s.giocatori.size():
		p.append((s.costruite[g] as Array).reduce(func(a, c): return a + int(c.punti), 0) + int(s.monete[g]) / 3)
	return p

## Le righe coperte restano a faccia in giù finché la carta non è libera; le mani degli altri sono coperte.
func vista(s: Dictionary, g: int) -> Dictionary:
	var v := copri(s, g, "mani")
	v["pir"] = []
	for r in s.piramide.size():
		var riga := []
		for i in s.piramide[r].size():
			var c = s.piramide[r][i]
			if not c is Dictionary:
				riga.append(null)
			elif r in COPERTE and not libera(s.piramide, r, i):
				riga.append({"coperta": true})
			else:
				riga.append({"titolo": c.titolo, "colore": c.colore, "testo": "costo %d · %d punti" % [int(c.costo), int(c.punti)], "libera": libera(s.piramide, r, i)})
		v.pir.append(riga)
	v["ruoli_v"] = []
	for k in RUOLI.size():
		v.ruoli_v.append({"titolo": RUOLI[k], "testo": ("scelto" if k in s.scelti else "libero") + (" · %d monete" % int(s.monete_ruoli[k]) if int(s.monete_ruoli[k]) > 0 else ""),
			"colore": "#6B6B70" if k in s.scelti else "#D9B44A", "monete": int(s.monete_ruoli[k])})
	v["plance"] = []
	var pt := punteggi(s)
	for h in s.giocatori.size():
		v.plance.append({"risorse": {"monete": int(s.monete[h])}, "carte": s.costruite[h], "punti": pt[h]})
	return v

## Per l'AI: le carte coperte della piramide e le mani degli altri si rimescolano tra loro.
func determinizza(s: Dictionary, g: int, rng: RandomNumberGenerator) -> Dictionary:
	var t := s.duplicate(true)
	var pool := []
	var posti := []
	for r in COPERTE:
		for i in t.piramide[r].size():
			if t.piramide[r][i] is Dictionary and not libera(t.piramide, r, i):
				pool.append(t.piramide[r][i])
				posti.append([r, i])
	mescola(pool, rng)
	for j in posti.size():
		t.piramide[posti[j][0]][posti[j][1]] = pool[j]
	return t

func riepilogo(s: Dictionary, g: int) -> Array:
	return [{"testo": "Ruolo in corso", "valore": str(s.esecuzione.get("ruolo", "scelta dei ruoli"))}]

func inglese() -> Dictionary:
	return {
		"Mercante": "Merchant",
		"Architetto": "Architect",
		"Esattore": "Tax collector",
		"Cercatore": "Prospector",
		"Mura": "Walls",
		"Forno": "Bakery",
		"Mercato": "Market",
		"Tempio": "Temple",
		"Scuola": "School",
		"Cava": "Quarry",
		"Torre": "Tower",
		"Porto": "Harbour",
		"Vigna": "Vineyard",
		"Bosco": "Forest",
		"La corte": "The Court",
		"La corte si apre: scegliete i ruoli.": "The court opens: choose your roles.",
		"Prendi %s": "Take %s",
		"Costruisci %s (%d monete)": "Build %s (%d coins)",
		"Passa": "Pass",
		"%s sceglie %s.": "%s chooses %s.",
		"%s prende %s dalla piramide.": "%s takes %s from the pyramid.",
		"%s costruisce %s.": "%s builds %s.",
		"La piramide è vuota: si contano i punti.": "The pyramid is empty: points are counted.",
		"costo %d · %d punti": "cost %d · %d points",
		" · %d monete": " · %d coins",
		"Ruolo in corso": "Current role",
		"scelta dei ruoli": "choosing roles",
		"Ruoli": "Roles",
		"La tua mano": "Your hand",
		"Monete": "Coins",
		"Scegli %s (+%d)": "Choose %s (+%d)",
		"Scegli %s (+%d monete)": "Choose %s (+%d coins)",
		"Scegli %s": "Choose %s",
		"%d monete": "%d coins",
		"libero": "free",
		"scelto": "taken",
		"monete": "coins",
	}
