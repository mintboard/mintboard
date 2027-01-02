extends "res://nucleo/regole.gd"
## Il consiglio — gioco d'esempio di M21 (R7, blocco 1), regole e nomi originali. Il genere di Avalon e The Resistance.
## Ruoli segreti: i leali non sanno chi sono i traditori, i traditori si conoscono. A turno il presidente propone uno
## dei due decreti in tavola (buono o cattivo). Subito si apre una finestra fuori turno: chi ha un gettone veto può
## annullare la proposta, e un altro può rispondere con un contro-veto (a catena). Se la proposta regge, tutti votano
## in segreto e i voti si scoprono insieme: a maggioranza di sì il decreto passa. Dopo un decreto approvato, il primo
## che grida «Rivendica!» riprende un gettone veto. Vincono i leali con 3 decreti buoni, i traditori con 3 cattivi.
## Copre: interruzioni fuori turno (a catena e "il primo che clicca"), ruoli segreti con chi vede chi, voti segreti
## simultanei (apri_segreta / scegli_segreto).

const DECRETI := [
	{"nome": "Granai pubblici", "buono": true}, {"nome": "Strade nuove", "buono": true}, {"nome": "Scuole aperte", "buono": true},
	{"nome": "Acquedotto", "buono": true}, {"nome": "Mura riparate", "buono": true}, {"nome": "Mercato libero", "buono": true},
	{"nome": "Tassa sul sale", "buono": false}, {"nome": "Coprifuoco", "buono": false}, {"nome": "Guardie private", "buono": false},
	{"nome": "Porto chiuso", "buono": false}, {"nome": "Archivi bruciati", "buono": false}, {"nome": "Leva forzata", "buono": false},
]
const PER_VINCERE := 3
const MAX_GIRI := 14

func info() -> Dictionary:
	return {
		"nome_en": "The Council", "nome": "Il consiglio", "giocatori": {"min": 4, "max": 7},
		"descrizione_en": "Loyalists and traitors in the same council: propose, veto, vote in secret.", "descrizione": "Leali e traditori nello stesso consiglio: proponi, metti il veto, vota in segreto.",
		"regole_brevi_en": "You have a secret role: loyalist or traitor. Traitors know each other.\nThe president proposes one of the two decrees on the table. Anyone with a veto token can cancel the proposal right away, even out of turn; someone else can answer with a counter-veto.\nIf the proposal stands, everyone votes in secret: with a majority of yes the decree passes. After a decree passes, the first to shout «Claim!» takes back a veto.\nLoyalists win with 3 good decrees, traitors with 3 bad ones.", "regole_brevi": "Hai un ruolo segreto: leale o traditore. I traditori si conoscono.\nIl presidente propone uno dei due decreti in tavola. Chi ha un gettone veto può annullare la proposta subito, anche fuori turno; un altro può rispondere con un contro-veto.\nSe la proposta regge, votate tutti in segreto: a maggioranza di sì il decreto passa. Dopo un decreto approvato il primo che grida «Rivendica!» riprende un veto.\nVincono i leali con 3 decreti buoni, i traditori con 3 cattivi.",
	}

## Chi vede chi: i traditori si riconoscono, i leali non vedono nessuno.
func chi_vede() -> Dictionary:
	return {"traditore": ["traditore"]}

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var n := giocatori.size()
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "giro": 0, "buoni": 0, "cattivi": 0, "finita": false,
		"mazzo": DECRETI.duplicate(true), "offerta": [], "proposta": {}, "annullata": false, "fin_tipo": "", "voti": {},
		"veti": []}
	var ruoli := []
	for i in n:
		ruoli.append("traditore" if i < (1 if n <= 5 else 2) else "leale")
	assegna_ruoli(s, ruoli, rng)
	for i in n:
		s.veti.append(1)
	mescola(s.mazzo, rng)
	s.offerta = pesca(s.mazzo, 2)
	scrivi(s, "Il consiglio si riunisce: tra voi %s." % ("c'è un traditore" if n <= 5 else "ci sono due traditori"))
	return s

func mosse(s: Dictionary, g: int) -> Array:
	if finita(s) or g != di_turno(s):
		return []
	if finestra_aperta(s):
		var risposte := []
		if s.fin_tipo == "rivendica":
			risposte.append({"testo": "Rivendica!", "rivendica": true})
		elif int(s.veti[g]) > 0:
			risposte.append({"testo": ("Contro-veto" if s.annullata else "Veto") + " (-1 gettone)", "veto": true})
		return mosse_finestra(s, g, risposte)
	if in_segreta(s):
		return [{"testo": "Vota sì", "voto": "si"}, {"testo": "Vota no", "voto": "no"}]
	var out := []
	for i in s.offerta.size():
		out.append({"testo": "Proponi «%s»" % s.offerta[i].nome, "proponi": i})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := int(m._g) if m.has("_g") else di_turno(s)
	var nome := str(s.giocatori[g].nome)
	if m.has("proponi"):
		s.proposta = s.offerta[int(m.proponi)]
		s.offerta.remove_at(int(m.proponi))
		s.annullata = false
		s.voti = {}
		scrivi(s, "%s propone «%s»." % [nome, s.proposta.nome])
		_apri_veto(s, g)
	elif m.has("veto"):
		s.veti[g] = int(s.veti[g]) - 1
		s.annullata = not s.annullata
		scrivi(s, "%s: %s!" % [nome, "veto" if s.annullata else "contro-veto"])
		chiudi_finestra(s)
		_apri_veto(s, g)   # la catena: gli altri possono rispondere al veto
	elif m.has("passa_finestra"):
		if passa_finestra(s, g):
			if s.fin_tipo == "rivendica":
				_prossimo(s)
			else:
				_dopo_veto(s)
	elif m.has("rivendica"):
		s.veti[g] = mini(2, int(s.veti[g]) + 1)
		scrivi(s, "%s rivendica per primo e riprende un veto." % nome)
		chiudi_finestra(s)
		_prossimo(s)
	elif m.has("voto"):
		if scegli_segreto(s, g, m.voto):
			_conta_voti(s)

## Apre la finestra del veto a chi ha ancora gettoni (tranne chi ha appena giocato); senza nessuno, si va avanti.
func _apri_veto(s: Dictionary, escluso: int) -> void:
	var chi := []
	for i in s.giocatori.size():
		if i != escluso and int(s.veti[i]) > 0:
			chi.append(i)
	s.fin_tipo = "veto"
	if chi.is_empty():
		_dopo_veto(s)
	else:
		apri_finestra(s, chi, "veto alla proposta" if not s.annullata else "contro-veto", 6.0)

func _dopo_veto(s: Dictionary) -> void:
	s.fin_tipo = ""
	if s.annullata:
		scrivi(s, "La proposta «%s» è annullata." % s.proposta.nome)
		s.proposta = {}
		_prossimo(s)
	else:
		apri_segreta(s, range(s.giocatori.size()))

## I voti si scoprono tutti insieme: a maggioranza di sì il decreto passa.
func _conta_voti(s: Dictionary) -> void:
	s.voti = s.segreta.scelte.duplicate()
	chiudi_segreta(s)
	var si: int = s.voti.values().count("si")
	var passa: bool = si * 2 > s.giocatori.size()
	scrivi(s, "Voti: %d sì, %d no. «%s» %s." % [si, s.giocatori.size() - si, s.proposta.nome, "passa" if passa else "è respinto"])
	if passa:
		s["buoni" if s.proposta.buono else "cattivi"] += 1
		s.proposta = {}
		if int(s.buoni) >= PER_VINCERE or int(s.cattivi) >= PER_VINCERE:
			s.finita = true
			scrivi(s, "Vincono i %s." % ("leali" if int(s.buoni) >= PER_VINCERE else "traditori"))
			return
		s.fin_tipo = "rivendica"
		apri_finestra(s, range(s.giocatori.size()), "rivendica", 4.0, true)   # il primo che clicca
	else:
		s.proposta = {}
		_prossimo(s)

func _prossimo(s: Dictionary) -> void:
	s.fin_tipo = ""
	s.giro = int(s.giro) + 1
	s.offerta.append_array(pesca(s.mazzo, 2 - s.offerta.size()))
	if int(s.giro) >= MAX_GIRI or s.offerta.is_empty():
		s.finita = true
		scrivi(s, "Il consiglio si scioglie: vincono i %s." % ("leali" if int(s.buoni) > int(s.cattivi) else "traditori"))
		return
	s.turno = (int(s.turno) + 1) % s.giocatori.size()

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

func _vincono_leali(s: Dictionary) -> bool:
	return int(s.buoni) >= PER_VINCERE or (int(s.cattivi) < PER_VINCERE and int(s.buoni) > int(s.cattivi))

## Vittoria di squadra: 1 punto a chi è dalla parte che vince (a partita finita), altrimenti il vantaggio della sua parte.
func punteggi(s: Dictionary) -> Array:
	var p := []
	for i in s.giocatori.size():
		var leale: bool = str(s.ruoli[i]) == "leale"
		if finita(s):
			p.append(1 if leale == _vincono_leali(s) else 0)
		else:
			p.append(int(s.buoni) - int(s.cattivi) if leale else int(s.cattivi) - int(s.buoni))
	return p

func valuta(s: Dictionary, g: int) -> float:
	return float(punteggi(s)[g])

func vincitore(s: Dictionary) -> int:
	if not finita(s):
		return -1
	for i in s.giocatori.size():
		if (str(s.ruoli[i]) == "leale") == _vincono_leali(s):
			return i
	return -1

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := copri_segreti(s, g, chi_vede())
	# il ruolo che g vede (il suo, e i traditori tra loro) è scoperto sul posto
	for i in v.ruoli.size():
		v.ruoli[i] = {"titolo": str(v.ruoli[i]).capitalize(), "scoperto": i == g or str(v.ruoli[i]) != "?"} if str(v.ruoli[i]) != "?" else "?"
	v["posti"] = []
	for i in s.giocatori.size():
		v.posti.append({"personaggio": "veti: %d" % int(s.veti[i])})
	v["presidente"] = [s.turno]
	if v.get("segreta") is Dictionary:
		v["urna"] = {}
		for k in v.segreta.scelte:
			v.urna[k] = "coperta"
		v["urna_scoperta"] = false
	else:
		v["urna"] = s.voti
		v["urna_scoperta"] = true
	v["tavola"] = s.offerta.map(func(d): return {"titolo": d.nome, "testo": "decreto " + ("buono" if d.buono else "cattivo"), "colore": "#2E9E5B" if d.buono else "#B8392E"})
	if not s.proposta.is_empty():
		v.tavola.append({"titolo": s.proposta.nome, "testo": "in discussione" + (" · annullata" if s.annullata else ""), "colore": "#E8B93A"})
	v["conti"] = {"buoni": int(s.buoni), "cattivi": int(s.cattivi)}
	return v

func riepilogo(s: Dictionary, g: int) -> Array:
	return [{"testo": "Decreti buoni", "valore": "%d / %d" % [int(s.buoni), PER_VINCERE]}, {"testo": "Decreti cattivi", "valore": "%d / %d" % [int(s.cattivi), PER_VINCERE]}, {"testo": "Il tuo ruolo", "valore": str(s.ruoli[g])}]

func inglese() -> Dictionary:
	return {
		"Granai pubblici": "Public granaries",
		"Strade nuove": "New roads",
		"Scuole aperte": "Open schools",
		"Acquedotto": "Aqueduct",
		"Mura riparate": "Repaired walls",
		"Mercato libero": "Free market",
		"Tassa sul sale": "Salt tax",
		"Coprifuoco": "Curfew",
		"Guardie private": "Private guards",
		"Porto chiuso": "Closed harbour",
		"Archivi bruciati": "Burnt archives",
		"Leva forzata": "Forced draft",
		"Il consiglio": "The Council",
		"Il consiglio si riunisce: tra voi %s.": "The council meets: among you %s.",
		"c'è un traditore": "there is one traitor",
		"ci sono due traditori": "there are two traitors",
		"Rivendica!": "Claim!",
		"Contro-veto": "Counter-veto",
		"Veto": "Veto",
		" (-1 gettone)": " (-1 token)",
		"Vota sì": "Vote yes",
		"Vota no": "Vote no",
		"Proponi «%s»": "Propose «%s»",
		"%s propone «%s».": "%s proposes «%s».",
		"contro-veto": "counter-veto",
		"%s rivendica per primo e riprende un veto.": "%s claims first: one veto back.",
		"veto alla proposta": "veto on the proposal",
		"La proposta «%s» è annullata.": "The proposal «%s» is cancelled.",
		"Voti: %d sì, %d no. «%s» %s.": "Votes: %d yes, %d no. «%s» %s.",
		"è respinto": "is rejected",
		"Vincono i %s.": "Winners: the %s.",
		"Il consiglio si scioglie: vincono i %s.": "The council breaks up: winners, the %s.",
		"veti: %d": "vetoes: %d",
		"decreto ": "decree ",
		"in discussione": "under discussion",
		" · annullata": " · cancelled",
		"Decreti buoni": "Good decrees",
		"Decreti cattivi": "Bad decrees",
		"Il tuo ruolo": "Your role",
		"Decreti": "Decrees",
		"contro-veto!": "counter-veto!",
		"Veto (-1 gettone)": "Veto (-1 token)",
		"Contro-veto (-1 gettone)": "Counter-veto (-1 token)",
		"rivendica": "claim",
		"è approvato": "is approved",
		"decreto buono": "good decree",
		"decreto cattivo": "bad decree",
		"buono": "good",
		"cattivo": "bad",
		"annullata": "cancelled",
		"leale": "loyalist",
		"traditore": "traitor",
		"leali": "loyalists",
		"traditori": "traitors",
		"Leale": "Loyalist",
		"Traditore": "Traitor",
	}
