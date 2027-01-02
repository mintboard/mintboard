extends "res://nucleo/regole.gd"
## Sentieri — gioco d'esempio di M21 (R7, blocco 4), regole e nomi originali. Il genere di Carcassonne.
## La mappa parte da un incrocio e cresce: al tuo turno peschi una tessera di sentiero e la attacchi a una già
## posata, girata come vuoi. I lati devono combaciare: sentiero contro sentiero, prato contro prato.
## Ogni sentiero che colleghi a una tessera vicina vale 1 punto; chiudere un vicolo cieco (tessera con un solo
## sentiero) vale 2 punti in più. Se la tessera non entra da nessuna parte si scarta. Finisce col mazzo.
## Copre: mappa che cresce (griglia "crescente": posti liberi dalle mosse legali, la vista si allarga da sola).

const TIPI := {"NS": 6, "NE": 6, "NES": 5, "NESO": 2, "N": 3}
const DIR := {"N": Vector2i(0, -1), "E": Vector2i(1, 0), "S": Vector2i(0, 1), "O": Vector2i(-1, 0)}
const OPPOSTO := {"N": "S", "E": "O", "S": "N", "O": "E"}
const GIRO := {"N": "E", "E": "S", "S": "O", "O": "N"}

func info() -> Dictionary:
	return {
		"nome_en": "Trails", "nome": "Sentieri", "giocatori": {"min": 2, "max": 4},
		"descrizione_en": "A map that grows tile after tile: connect the trails, close the dead ends.", "descrizione": "Una mappa che cresce tessera dopo tessera: collega i sentieri, chiudi i vicoli.",
		"regole_brevi_en": "On your turn draw a tile and attach it to one already laid, turned as you like: trail against trail, meadow against meadow.\nEach trail connected to a neighbouring tile is worth 1 point; a tile with a single trail (dead end) that connects is worth 2 more.\nIf the tile does not fit it is discarded. It ends when the deck is empty: most points wins.", "regole_brevi": "Al tuo turno peschi una tessera e la attacchi a una già posata, girata come vuoi: sentiero contro sentiero, prato contro prato.\nOgni sentiero collegato a una tessera vicina vale 1 punto; una tessera con un solo sentiero (vicolo) che si collega vale 2 punti in più.\nSe la tessera non entra si scarta. Finisce quando il mazzo è vuoto: vince chi ha più punti.",
	}

## La tessera girata di un quarto in senso orario, k volte.
static func gira(vie: String, k: int) -> String:
	var out := vie
	for i in k:
		var nuova := ""
		for c in out:
			nuova += GIRO[c]
		out = nuova
	var ordinate := ""
	for c in "NESO":
		if c in out:
			ordinate += c
	return ordinate

func setup(giocatori: Array, rng: RandomNumberGenerator) -> Dictionary:
	var mazzo := []
	for t in TIPI:
		for k in TIPI[t]:
			mazzo.append(t)
	mescola(mazzo, rng)
	var s := {"giocatori": giocatori, "turno": 0, "log": [], "mappa": {"0,0": "NESO"}, "mazzo": mazzo, "punti": [], "finita": false}
	for g in giocatori.size():
		s.punti.append(0)
	s["in_mano"] = s.mazzo.pop_back()
	scrivi(s, "La mappa parte da un incrocio.")
	return s

## Le posizioni libere accanto alla mappa e, per ognuna, le rotazioni in cui la tessera combacia con tutti i vicini.
func _posti(s: Dictionary, vie: String) -> Array:
	var out := []
	var liberi := {}
	for k in s.mappa:
		for d in DIR.values():
			var w: Vector2i = _v(k) + d
			if not s.mappa.has(_id(w)):
				liberi[_id(w)] = true
	for k in liberi:
		var viste := {}
		for r in 4:
			var t := gira(vie, r)
			if viste.has(t):
				continue
			viste[t] = true
			var ok := true
			for lato in DIR:
				var vicino = s.mappa.get(_id(_v(k) + DIR[lato]))
				if vicino != null and ((lato in t) != (OPPOSTO[lato] in str(vicino))):
					ok = false
					break
			if ok:
				out.append([_v(k), t])
	return out

func mosse(s: Dictionary, g: int) -> Array:
	if finita(s) or g != di_turno(s):
		return []
	var out := []
	for p in _posti(s, s.in_mano):
		out.append({"testo": "Posa la tessera (%s)" % p[1], "zona": "mappa", "x": p[0].x, "y": p[0].y, "vie": p[1]})
	if out.is_empty():
		out.append({"testo": "Scarta (non entra)", "scarta": true})
	return out

func applica(s: Dictionary, m: Dictionary, rng: RandomNumberGenerator) -> void:
	var g := di_turno(s)
	var nome := str(s.giocatori[g].nome)
	if m.has("scarta"):
		scrivi(s, "%s scarta una tessera che non entra." % nome)
	else:
		var v := Vector2i(int(m.x), int(m.y))
		var vie := str(m.vie)
		var colleg := 0
		for lato in vie:
			if s.mappa.has(_id(v + DIR[lato])):
				colleg += 1
		var pt := colleg + (2 if vie.length() == 1 and colleg == 1 else 0)
		s.mappa[_id(v)] = vie
		s.punti[g] = int(s.punti[g]) + pt
		scrivi(s, "%s posa una tessera: %d %s." % [nome, pt, "punto" if pt == 1 else "punti"])
	if s.mazzo.is_empty():
		s.finita = true
		s.in_mano = ""
		scrivi(s, "Il mazzo è finito.")
		return
	s.in_mano = s.mazzo.pop_back()
	s.turno = (g + 1) % s.giocatori.size()

func finita(s: Dictionary) -> bool:
	return bool(s.get("finita", false))

func punteggi(s: Dictionary) -> Array:
	return s.punti.duplicate()

func vista(s: Dictionary, g: int) -> Dictionary:
	var v := s.duplicate(true)
	v["mappa_v"] = {}
	for k in s.mappa:
		v.mappa_v[k] = {"tipo": "tessera", "vie": s.mappa[k], "colore": "#E9DCB0"}
	v["pescata"] = {"0,0": {"tipo": "tessera", "vie": s.in_mano, "colore": "#E9DCB0"}} if str(s.in_mano) != "" else {}
	v["plance"] = []
	for h in s.giocatori.size():
		v.plance.append({"risorse": {}, "punti": int(s.punti[h])})
	return v

## Per l'AI: la prossima tessera del mazzo non si conosce.
func determinizza(s: Dictionary, g: int, rng: RandomNumberGenerator) -> Dictionary:
	var t := s.duplicate(true)
	mescola(t.mazzo, rng)
	return t

func riepilogo(s: Dictionary, g: int) -> Array:
	return [{"testo": "Tessere nel mazzo", "valore": str(s.mazzo.size())}, {"testo": "Da posare", "valore": str(s.in_mano)}]

func inglese() -> Dictionary:
	return {
		"Sentieri": "Trails",
		"NESO": "NESW",
		"La mappa parte da un incrocio.": "The map starts from a crossroads.",
		"Posa la tessera (%s)": "Lay the tile (%s)",
		"Scarta (non entra)": "Discard (it does not fit)",
		"%s scarta una tessera che non entra.": "%s discards a tile that does not fit.",
		"%s posa una tessera: %d %s.": "%s lays a tile: %d %s.",
		"Il mazzo è finito.": "The deck has run out.",
		"Tessere nel mazzo": "Tiles in the deck",
		"Da posare": "To lay",
		"NS": "NS",
		"NE": "NE",
		"NES": "NES",
		"punti": "points",
		"punto": "point",
		"O": "W",
		"EO": "EW",
		"SO": "SW",
		"NO": "NW",
		"NEO": "NEW",
		"NSO": "NSW",
		"ESO": "ESW",
	}
