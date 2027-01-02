extends Control
## Il tavolo della versione digitale, disegnato dalle zone di aspetto.json e dalla vista del giocatore.
## Zone: mano (di: io | altri), mazzo, carta, fila, pila (di: io | altri), contatore, griglia, esagoni, tracciato,
## dadi, luoghi (piazzamento lavoratori), plancia (di: io | altri: la board personale), risorse, moneta, clessidra,
## sacchetto (bag building), pezzi (una fila di segnalini), mappa (città e tratte), blocco (fogli per scrivere e disegnare).
## Coordinate x, y in frazioni del tavolo. Ogni oggetto cliccabile è un "luogo": {zona, indice} o {zona, x, y}.
## Una mossa con zona + indice (o zona + x + y) si fa con un clic su quel luogo; una mossa con "da" e "a" (due luoghi)
## si fa in due clic (prima il pezzo, poi dove va) o trascinando il pezzo. Le altre mosse sono bottoni nella barra.
## I pezzi che cambiano posto tra un aggiornamento e l'altro scivolano dalla vecchia alla nuova posizione;
## i dadi che cambiano valore rotolano; le risorse che cambiano mostrano "+2" / "-1" sulla plancia.

const Stile = preload("res://interfaccia/stile.gd")
const Lingua = preload("res://interfaccia/lingua.gd")
const Dado3D = preload("res://interfaccia/dado3d.gd")
const Regole = preload("res://nucleo/regole.gd")
const Blocco = preload("res://interfaccia/blocco.gd")
const Suoni = preload("res://interfaccia/suoni.gd")

signal mossa_scelta(mossa: Dictionary)
signal rifiutata   # M82.10: un pezzo trascinato dove non può andare (torna a posto)
signal piu_mosse(mosse: Array)   # M81.4: lo stesso posto ha più mosse (gioca o scarta la carta): si chiede quale
signal evento_finito
signal modifica_dado(percorso: String, indice: int, dado: Dictionary)   # tasto destro su un dado
signal clessidra_finita(zona: String)
signal annuncio(testo: String)
signal disposta(id: String)   # M33.2: il designer ha lasciato una zona in un posto nuovo   # richiesta 22: cosa è successo, mostrato nella riga di stato (era il banner sul tavolo)

var aspetto := {}
var in_barra: Array = []   # richiesta 26: i testi (minuscoli) dei contatori della barra
var vista := {}
var io := 0
var legali: Array = []
var nomi: Array = []
var attivo := false          # tocca a chi guarda (le mosse si possono fare)
var ultimo_attore := -1
var evidenzia_zona := ""     # zona messa in luce dal tutorial

var _posti: Array = []       # [{luogo, rect}] ricostruito a ogni disegno, per i clic
var _su_tavola := false       # M51.5: la plancia disegnata occupa tutta la zona: nome e risorse in un chip
var _fondi := {}             # il colore di fondo di ogni plancia disegnata, letto una volta
var _plance_viste: Array = []   # M51.5 (Design): [rect a schermo, texture] delle plance disegnate; un clic le apre in grande
var _lente: Texture2D = null      # la plancia disegnata aperta in grande (lightbox); Esc o un clic fuori la chiude
var _rect_lente := Rect2()
var _rect_zona := {}
# M32: il segnalino del primo giocatore, accanto al pannello di chi lo tiene; quando passa scivola da un pannello all'altro
var _rect_giocatore := {}
var _conta_sopra := -1
# M33.2: il designer trascina zone e componenti dove si leggono meglio (solo con disponi acceso, mai in partita normale)
var disponi := false:
	set(v):
		disponi = v
		if v:
			_pulisci_gruppi()   # M41.6: entrando in Modifica il tavolo i gruppi vuoti spariscono
var _sposta := {}             # {id, z, da (mouse sullo schermo), x0, y0, modo: sposta | angolo, angolo, r0, ...}
var _guide: Array = []        # M35: le guide di allineamento durante il trascinamento: [{"x": …} o {"y": …}] (schermo)
var suggerimento_chiuso := false
var _posto_sugg := Vector2(-1, -1)
var _rect_chiudi_sugg := Rect2()
const PASSO_GRIGLIA := 24.0
const CHIAVI_DISPOSIZIONE := ["x", "y", "larghezza", "altezza", "scala"]
const CHIAVI_VISTA := ["gruppo_vista", "bloccata", "rotazione"]   # M37: si mandano sempre (null = tolto)
var _rect_primo := Rect2()     # il segnalino del primo giocatore (schermo): un ostacolo per i pannelli di M31
var _conte: Array = []        # M33.1: mazzi e pile disegnati in questo frame: {r, n}; passandoci sopra si legge quante carte hanno     # giocatore → il suo pannello sul tavolo (coordinate del tavolo)
var _primo_chi := -1
var _primo_da := Vector2.ZERO
var _primo_a := Vector2.ZERO
var _primo_p := 1.0
var _sopra := {}
var _scelto := {}            # primo clic di una mossa in due tempi
var _trascina := {}          # {inizio, pos, mosso} mentre si trascina un pezzo
var _guarda := -1            # plancia di un altro giocatore aperta a tutto schermo
var _evento := {}
var _ultimo_evento := -1
var _ingresso := {}
var _p := 1.0
var _conte_fila := {}
var _banner := ""
var _t := 0.0
var _t_agg := -10.0   # quando è arrivata l'ultima vista: la curva di un salto resta un secondo
# animazioni dei pezzi
var _pezzi_ora: Array = []   # [{id, c, r, p, evid, luogo}] raccolti durante il disegno, disegnati alla fine
var _pos_prima := {}         # id → [Vector2] posizioni all'ultimo stato
var _anim := {}              # chiave id@posizione → posizione di partenza
var _pm := 1.0
var _da_animare := false
# dadi e risorse
var _firme_dadi := {}
var _rotola := {}            # zona → avanzamento del lancio 0..1
var strato := 0              # 0 tutto · 1 il piano del 3D (senza plance né banner) · 2 lo strato 2D sopra il 3D (solo plance e banner)
var sopra: Control = null    # in 3D: lo strato 2D che ricopia questo tavolo (tavolo3d.gd)
var sotto: Control = null    # nello strato sopra: il tavolo del piano (per mettere il banner sopra la presa)
var vista3d := false         # vista 3D (tavolo3d.gd): i pezzi con un modello non si disegnano qui ma in 3D
var pezzi3d := []            # i pezzi da mostrare in 3D nell'ultimo disegno: {c, r, modello, colore, angolo, su}
# forme semplici che hanno un modello 3D (componenti/modelli3d/)
const FORMA_3D := {"pedina": "pedone", "disco": "disco", "segnalino": "disco", "cilindro": "cilindro", "cubo": "cubo", "sfera": "sfera",
	"stella": "stella", "gemma": "gemma", "goccia": "goccia", "tronco": "tronco", "meeple": "meeple_classico", "lavoratore": "meeple_lavoratore",
	"casa": "legno_casa", "citta": "legno_citta", "nave": "legno_nave", "fiche": "disco", "treno": "vagone", "vagone": "vagone", "strada": "strada"}
var _dadi3d := {}            # "zona:indice" → dado 3D (dado3d.gd) sopra il tavolo
var _visti3d := {}           # i dadi 3D dell'ultimo disegno: {r, d, rot, lancio}
var _ris_prima := {}
var _fluttua: Array = []     # [{g, k, d, t0}]
# carte pescate, monete, clessidre, sacchetti, blocchi
var _conte_mani := {}
var _pescate := {}           # "zona:g" → {da_n, t0}
var _rect_prima := {}        # rettangoli delle zone al disegno precedente (sorgenti delle animazioni)
var _zone_id := {}
var _giro := {}              # moneta: zona → avanzamento del lancio 0..1
var _clessidre := {}         # zona → {fine, durata, avvio}
var _apri_sacchetto := ""
# M31: sopra il tavolo, a misura di schermo: cosa ha fatto l'AI (sparisce dopo qualche secondo, la puntina la tiene)
# e "Tocca a te" con cosa fare (resta finché il giocatore agisce). Non prendono i clic, tranne la puntina.
var _sintesi := {}            # {giocatore, nome, testo, fino, fissata}
var _tuo := ""                # il testo di "Tocca a te: …", vuoto quando non c'è
var _tuo_col := Color.WHITE    # richiesta 26: il colore di chi è di turno, il pallino della targhetta
var _rect_puntina := Rect2()
var _posto_libero := true      # l'ultimo posto trovato non copre niente
var _dettaglio := {}
var _dettaglio_lista: Array = []   # M36.3: le carte della stessa zona, per scorrerle con le frecce
var _dettaglio_i := 0
var _rect_freccia := {}            # "indietro" / "avanti" → riquadro sullo schermo          # la carta vista nel dettaglio (tasto destro su una carta): grande al centro, un clic la chiude
var _blocchi := {}
var _cache_regioni := {}
var glossario := {}          # parola → spiegazione (dalle regole): compare passando sulle carte
var intenzioni: Array = []   # cosa faranno gli avversari automatici (dalle regole), disegnato sul tavolo
var _mouse := Vector2.ZERO      # il mouse nelle coordinate del tavolo (con lo zoom tolto)
# M30.4: zoom in partita. Il tavolo si disegna scalato di zoom e spostato di pan; i riquadri sopra (carta grande, dettaglio,
# plancia aperta) restano a misura di schermo. Solo in 2D: la vista 3D ha la sua camera.
var zoom := 1.0
var pan := Vector2.ZERO
var _base := Transform2D.IDENTITY   # la trasformazione dello zoom: ogni rotazione del disegno parte da qui, non da zero
var _pan_da := {}               # trascinamento del tavolo: {schermo, pan} all'inizio
var _tocchi := {}               # dita sullo schermo (web, tablet): indice → posizione, per il pizzico
const ZOOM_MAX := 4.0
var _sopra_carta := {}       # {carta, rect, t0}: la carta sotto il mouse, che si ingrandisce dopo un attimo
var _rot_ingranaggi := {}   # zona → rotazione mostrata (insegue il "giro" dello stato)

func _has_point(pt: Vector2) -> bool:
	if strato != 2:
		return Rect2(Vector2.ZERO, size).has_point(pt)
	return _guarda >= 0 or _rect_zona.values().any(func(r): return (r as Rect2).has_point(pt))

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_STOP
	texture_repeat = CanvasItem.TEXTURE_REPEAT_ENABLED   # la trama delle plance del tema si ripete (Stile.rett_trama)
	clip_contents = true

func aggiorna(nuova_vista: Dictionary, nuove_legali: Array, chi_guarda: int, puo_muovere: bool) -> void:
	if sopra:
		for k in ["aspetto", "nomi", "glossario", "intenzioni", "ultimo_attore", "evidenzia_zona"]:
			sopra.set(k, get(k))
		sopra.aggiorna(nuova_vista, nuove_legali, chi_guarda, puo_muovere)
	var turno_prima := int(vista.get("turno", -1))   # M63 §4: chi aveva il turno è chi ha appena giocato
	var giocata = null
	# le zone di ogni giocatore (tableau, davanti): quante carte aveva chi ha giocato, per trovare quella nuova
	var mie_prima := {}
	for z in aspetto.get("zone", []):
		var v = _valore(z) if z is Dictionary and str(z.get("tipo", "")) != "mano" else null
		if turno_prima >= 0 and v is Array and turno_prima < v.size() and v[turno_prima] is Array:
			mie_prima[str(z.get("id", ""))] = (v[turno_prima] as Array).size()
	vista = nuova_vista
	for z in aspetto.get("zone", []):
		var v = _valore(z) if mie_prima.has(str(z.get("id", ""))) else null
		if v is Array and turno_prima < v.size() and v[turno_prima] is Array:
			var c: Array = v[turno_prima]
			if c.size() > int(mie_prima[str(z.id)]) and c.back() is Dictionary:
				giocata = c.back()
				Suoni.suona("carta-gioca")
	_t_agg = _t
	legali = nuove_legali
	io = chi_guarda
	attivo = puo_muovere
	_scelto = {}
	_trascina = {}
	_da_animare = true
	for z in aspetto.get("zone", []):
		var id := str(z.get("id", ""))
		match str(z.get("tipo", "")):
			"fila":
				var v = _valore(z)
				var n := (v as Array).size() if v is Array else 0
				# le carte già in fila all'inizio della partita (o prima che il tavolo abbia la sua misura) non entrano volando dall'angolo
				if n > int(_conte_fila.get(id, 0)) and n > 0 and _conte_fila.has(id) and v[n - 1] is Dictionary:
					giocata = v[n - 1]
					Suoni.suona("carta-gioca")
				if n > int(_conte_fila.get(id, 0)) and n > 0 and _conte_fila.has(id) and size.x > 0:
					_ingresso = {"zona": id, "indice": n - 1, "da": Vector2(size.x * 0.5, size.y * (1.1 if ultimo_attore == io else -0.1)), "t0": _t}
					_p = 0.0
					create_tween().tween_property(self, "_p", 1.0, _dur(0.55))   # M16: la carta arriva al suo posto con calma (Veloce: un terzo).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
				_conte_fila[id] = n
			"mano":
				var v = _valore(z)
				if v is Array:
					for g in v.size():
						var n: int = (v[g] as Array).size() if v[g] is Array else 0
						var chiave := "%s:%d" % [id, g]
						if n > int(_conte_mani.get(chiave, 0)):
							if _conte_mani.has(chiave):   # la prima distribuzione è già il mazzo mischiato
								Suoni.suona("carta-pesca")
							_pescate[chiave] = {"da_n": int(_conte_mani.get(chiave, 0)), "t0": _t}
						elif n < int(_conte_mani.get(chiave, 0)):   # giocata, scartata o passata
							Suoni.suona("carta-gioca")
						_conte_mani[chiave] = n
			"moneta", "ruota":
				var firma_m := JSON.stringify(_valore(z))
				if _firme_dadi.has(id) and _firme_dadi[id] != firma_m:
					_giro[id] = 0.0
					create_tween().tween_method(func(x: float): _giro[id] = x, 0.0, 1.0, _dur(0.9))
				_firme_dadi[id] = firma_m
			"clessidra":
				var c = _valore(z)
				if c is Dictionary and c.has("avvio"):
					var vecchia: Dictionary = _clessidre.get(id, {})
					if str(vecchia.get("avvio", "")) != str(c.avvio):
						var durata := float(c.get("durata", z.get("durata", 60)))
						_clessidre[id] = {"avvio": c.avvio, "durata": durata, "fine": Time.get_ticks_msec() / 1000.0 + durata, "regole": true}
				elif c is Dictionary and c.is_empty() and _clessidre.has(id) and bool(_clessidre[id].get("regole", false)):
					_clessidre.erase(id)
			"dadi":
				var firma := JSON.stringify(_valore(z))
				if _firme_dadi.has(id) and _firme_dadi[id] != firma:
					_rotola[id] = 0.0
					var dadi = _valore(z)
					Suoni.suona("dadi" if dadi is Array and dadi.size() > 1 else "dado")
					create_tween().tween_method(func(x: float): _rotola[id] = x, 0.0, 1.0, _dur(0.75))
				_firme_dadi[id] = firma
			"plancia", "risorse":
				var v = _valore(z)
				var per_g: Array = v if v is Array else [v]
				for g in per_g.size():
					var d = per_g[g]
					if not d is Dictionary:
						continue
					var ris: Dictionary = d.get("risorse", {}) if str(z.tipo) == "plancia" else d
					var chiave := "%s:%d" % [id, g]
					var prima: Dictionary = _ris_prima.get(chiave, {})
					if not prima.is_empty():
						for k in ris:
							if not (ris[k] is int or ris[k] is float):
								continue
							var delta := int(ris[k]) - int(prima.get(k, 0))
							if delta != 0:
								_fluttua.append({"z": id, "g": g, "k": str(k), "d": delta, "t0": _t})
					_ris_prima[chiave] = ris.duplicate()
	var ev: Dictionary = vista.get("evento", {})
	if not ev.is_empty() and int(ev.get("n", -1)) != _ultimo_evento:
		_ultimo_evento = int(ev.n)
		_evento = ev
		_banner = Lingua.g(str(ev.get("testo", "")))
		if _banner != "":
			annuncio.emit(_banner)
		get_tree().create_timer(_dur(2.0)).timeout.connect(_fine_evento)   # la presa vinta resta visibile prima di sparire
	# M63 §4: ha giocato un avversario (il turno è passato, o è comparsa una carta): la sua pillola si accende
	if turno_prima >= 0 and turno_prima != chi_guarda and (giocata != null or int(vista.get("turno", -1)) != turno_prima):
		_lampo = {"g": turno_prima, "t0": _t}
		if giocata != null:
			_ultima[turno_prima] = giocata
	queue_redraw()

## La durata di un'animazione: un terzo con le animazioni rapide.
static func _dur(x: float) -> float:
	return x * (0.33 if Stile.veloce else 1.0)

func in_evento() -> bool:
	return not _evento.is_empty()

## M32: il segnalino del primo giocatore ("1 · Primo giocatore"), sull'angolo in alto a destra del pannello di chi lo tiene.
## Quando passa a un altro giocatore scivola in 0,8 s (Veloce: un terzo). Senza pannello di quel giocatore non si disegna:
## resta il segno nella pillola in alto.
func _disegna_primo() -> void:
	var chi := int(vista.get("primo_giocatore", -1))
	_rect_primo = Rect2()
	if chi < 0 or not _rect_giocatore.has(chi):
		return
	var f := Stile.font_ui(600)
	var testo := Lingua.t("Primo giocatore")
	var w := 24.0 + 8.0 + f.get_string_size(testo, HORIZONTAL_ALIGNMENT_LEFT, -1, 12).x + 12.0
	var r: Rect2 = _rect_giocatore[chi]
	var meta := Vector2(r.end.x - w - 12.0, r.position.y - 17.0)   # Design: copre il bordo per un terzo (9 px dentro)
	if chi != _primo_chi:
		_primo_da = meta if _primo_chi < 0 else _primo_a
		_primo_chi = chi
		_primo_p = 0.0 if _primo_da != meta else 1.0
		if _primo_p < 1.0:
			create_tween().tween_property(self, "_primo_p", 1.0, _dur(0.8)).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT)
	_primo_a = meta
	var pos := _primo_da.lerp(meta, _primo_p)
	if _primo_p < 1.0:
		queue_redraw()
	var box := Rect2(pos, Vector2(w, 26))
	_rect_primo = Rect2(box.position * zoom + pan, box.size * zoom)
	Stile._rett(self, Rect2(box.position + Vector2(0, 2), box.size), Color(0, 0, 0, 0.25), 13)
	Stile._rett(self, box, Color("#0B0B0C"), 13)
	var c := box.position + Vector2(13, 13)
	draw_circle(c, 9, Stile.PIANO_TESTO)
	var uno := "1"
	draw_string(f, c + Vector2(-f.get_string_size(uno, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x / 2, 5), uno, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color("#0B0B0C"))
	draw_string(f, box.position + Vector2(30, 17), testo, HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Stile.PIANO_TESTO)

## M31: il riassunto del turno di un giocatore AI ("Giada: muove il Walker a Mercato, compra Volpe").
func mostra_sintesi(giocatore: int, nome: String, testo: String, secondi: float) -> void:
	_sintesi = {"giocatore": giocatore, "nome": nome, "testo": testo, "fino": _ora() + secondi, "fissata": bool(_sintesi.get("fissata", false)) and int(_sintesi.get("giocatore", -1)) == giocatore}
	if sopra:   # richiesta 26: in 3D le targhette stanno sullo strato a misura di schermo
		sopra.mostra_sintesi(giocatore, nome, testo, secondi)
	queue_redraw()

func mostra_tuo(testo: String, colore := Color.WHITE) -> void:
	_tuo = testo
	_tuo_col = colore
	if sopra:
		sopra.mostra_tuo(testo, colore)
	queue_redraw()

func togli_tuo() -> void:
	if sopra:
		sopra.togli_tuo()
	if _tuo != "":
		_tuo = ""
		queue_redraw()

static func _ora() -> float:
	return Time.get_ticks_msec() / 1000.0

## Dove va il pannello (Design, M31): non copre zone, etichette, carte né posti cliccabili. Si prova in alto a destra, poi in alto
## a sinistra, poi al centro, scendendo a passi di 8 px nella metà alta (mai sulla mano); se non c'è posto, dove copre meno.
func _posto_sovrimpressione(dim: Vector2, y0: float, centro := false) -> Vector2:
	var occupati: Array = []
	for id in _rect_zona:
		var z: Rect2 = _rect_zona[id]
		if centro:
			# richiesta 26: per la targhetta di turno una zona di carte vuota (non disegna niente) è spazio libero;
			# le altre contano con l'etichetta intera, che spesso è più larga della zona
			var zs := Rect2(z.position * zoom + pan, z.size * zoom)
			var zd: Dictionary = _zone_id.get(id, {})
			var vuota: bool = str(zd.get("tipo", "")) in ["fila", "mano", "davanti", "colonne", "pila", "mazzo"] and not _posti.any(func(p): return p.has("rect") and zs.grow(12).intersects(Rect2((p.rect as Rect2).position * zoom + pan, (p.rect as Rect2).size * zoom)))
			if vuota:
				continue
			var et := str(zd.get("etichetta", ""))
			if et != "":
				var we := Stile.font_ui(500).get_string_size(et, HORIZONTAL_ALIGNMENT_LEFT, -1, 16).x + 24.0
				occupati.append(Rect2(Vector2(zs.get_center().x - we / 2.0, zs.position.y - 34.0), Vector2(we, 34.0)).grow(8))
		occupati.append(Rect2(z.position * zoom + pan - Vector2(0, 30), z.size * zoom + Vector2(0, 30)).grow(12))   # 12 px: le carte disegnate escono un po' dal riquadro della zona
	if _rect_primo.size.x > 0:
		occupati.append(_rect_primo.grow(6))
	for c in _conte:   # M43.3: anche i badge del numero di carte (sporgono sopra la carta)
		if c.has("carta"):
			var rc: Rect2 = c.carta
			occupati.append(Rect2(Vector2(rc.end.x - 18, rc.position.y - 11) * zoom + pan, Vector2(36, 22) * zoom).grow(4))
	for p in _posti:
		if p.has("rect"):
			occupati.append(Rect2((p.rect as Rect2).position * zoom + pan, (p.rect as Rect2).size * zoom).grow(4))
	var miglior :=Vector2(size.x - dim.x - 12.0, y0)
	var meno := INF
	# richiesta 26: la targhetta di turno sta sempre nella colonna centrale, al primo posto libero dall'alto
	for x in ([(size.x - dim.x) / 2.0] if centro else [size.x - dim.x - 12.0, 12.0, (size.x - dim.x) / 2.0]):
		var y := y0
		var y_fine := size.y * (1.0 if centro else 0.6) - (12.0 if centro else 0.0)
		if _posti_tav.has("centro"):   # M63: niente sopra lo spazio di un giocatore: si resta nel centro comune
			var cz: Rect2 = _posti_tav.centro
			y = maxf(y0, cz.position.y * zoom + pan.y + 4.0)
			y_fine = cz.end.y * zoom + pan.y - 4.0
		while y + dim.y <= y_fine:
			var r := Rect2(Vector2(x, y), dim)
			var area := 0.0
			for o in occupati:
				area += r.intersection(o).get_area()
			if area <= 0.0:
				_posto_libero = true
				return Vector2(x, y)
			if area < meno:
				meno = area
				miglior = Vector2(x, y)
			y += 8.0
	_posto_libero = false
	return miglior

## Le righe del pannello per una larghezza massima: al massimo due, la seconda si accorcia con "…".
func _impagina(testo: String, nome: String, corpo: int, larg_max: float, puntina: int) -> Dictionary:
	var fb := Stile.font_ui(600)
	var f := Stile.font_ui(400)
	var testa := ("%s: " % nome) if nome != "" else ""
	var w_testa := fb.get_string_size(testa, HORIZONTAL_ALIGNMENT_LEFT, -1, corpo).x + (18.0 if nome != "" else 0.0)
	var w_pin := 26.0 if puntina >= 0 else 0.0
	var righe: Array = []
	var resto := testo
	for k in 2:
		if resto == "":
			break
		var w_riga: float = larg_max - 32.0 - w_pin - (w_testa if k == 0 else 0.0)
		if f.get_string_size(resto, HORIZONTAL_ALIGNMENT_LEFT, -1, corpo).x <= w_riga:
			righe.append(resto)
			resto = ""
			break
		var parole := resto.split(" ")
		var riga := ""
		var i := 0
		while i < parole.size() and f.get_string_size((riga + " " + parole[i]).strip_edges(), HORIZONTAL_ALIGNMENT_LEFT, -1, corpo).x <= w_riga - (14.0 if k == 1 else 0.0):
			riga = (riga + " " + parole[i]).strip_edges()
			i += 1
		if k == 1:
			riga += "…"
		righe.append(riga)
		resto = " ".join(parole.slice(i))
	var w := 0.0
	for k in righe.size():
		w = maxf(w, f.get_string_size(str(righe[k]), HORIZONTAL_ALIGNMENT_LEFT, -1, corpo).x + (w_testa if k == 0 else 0.0))
	return {"righe": righe, "testa": testa, "w_testa": w_testa, "dim": Vector2(minf(larg_max, w + 32.0 + w_pin), corpo * 1.3 * righe.size() + 20.0)}

## Un pannello del DESIGN: #0B0B0C all'80%, testo avorio, angoli 12, padding 10 × 16, al massimo 560 px; due righe, poi "…".
## Se largo non trova un posto libero sul tavolo, si stringe (420, poi 320 px) e va a capo.
func _pannello(pos_y: float, nome: String, col_nome: Color, testo: String, corpo: int, alfa: float, striscia: bool, puntina: int, centro := false) -> float:
	if _ingrandita_attiva() and not _posti_tav.is_empty():   # M63 (Design): la carta ingrandita non copre il toast a metà
		return pos_y
	var fb := Stile.font_ui(600)
	var f := Stile.font_ui(400)
	var lay := {}
	var pos := Vector2.ZERO
	for lm in [560.0, 420.0, 320.0]:
		lay = _impagina(testo, nome, corpo, minf(lm, size.x - 32.0), puntina)
		if striscia:   # il posto del pallino
			lay.dim.x += 16.0
		pos = _posto_sovrimpressione(lay.dim, pos_y, centro)
		if _posto_libero:
			break
	if not _posto_libero and not _posti_tav.is_empty():   # M63 (Design): mai sopra il centro; lo stesso testo è nella barra in basso
		return pos_y
	var r := Rect2(pos, lay.dim)
	var righe: Array = lay.righe
	var alt_riga := corpo * 1.3
	Stile._rett(self, r, Color(Color("#0B0B0C"), 0.8 * alfa), 12)
	var x := r.position.x + 16.0
	var base := r.position.y + 10.0 + corpo
	if striscia:   # richiesta 26: la targhetta di turno di DESIGN.md, pallino del giocatore e testo avorio (era una striscia menta)
		Stile._tondo(self, Vector2(x + 5, base - corpo * 0.35), 5, Color(col_nome, alfa), alfa)
		x += 16.0
	var avorio := Color(Stile.PIANO_TESTO, alfa)
	if nome != "":
		Stile._tondo(self, Vector2(x + 5, base - corpo * 0.35), 5, Color(col_nome, alfa), alfa)
		draw_string(fb, Vector2(x + 16, base), str(lay.testa), HORIZONTAL_ALIGNMENT_LEFT, -1, corpo, avorio)
	for k in righe.size():
		draw_string(f, Vector2(x + (float(lay.w_testa) if k == 0 else 0.0), base + k * alt_riga), str(righe[k]), HORIZONTAL_ALIGNMENT_LEFT, -1, corpo, avorio)
	if puntina >= 0:
		# la puntina: chiara se il riassunto è fissato
		_rect_puntina = Rect2(Vector2(r.end.x - 30, r.position.y + 6), Vector2(24, 24))
		var c := _rect_puntina.get_center()
		var col_p := Color(Stile.PIANO_TESTO, alfa * (1.0 if puntina == 1 else 0.45))
		draw_circle(c + Vector2(0, -3), 4.5, col_p)
		draw_line(c + Vector2(0, 1), c + Vector2(0, 9), col_p, 2.0)
	return r.end.y

## M35 (Design): il numero di carte sempre visibile su ogni mazzo, pila e colonna: una pillola #0B0B0C all'85%, alta 22,
## sull'angolo in alto a destra della carta in cima, sporgente per metà; solo il numero (mono 13, 600); con 0 carte al 50%.
func _disegna_badge() -> void:
	if disponi:   # in modifica i badge starebbero sotto le maniglie: si vedono solo in partita
		return
	var f := Stile.font_mono(600)
	for c in _conte:
		if not c.has("carta"):
			continue
		var r: Rect2 = c.carta
		var t := str(int(c.n))
		var w := maxf(22.0, f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x + 14.0)
		var a := 0.5 if int(c.n) == 0 else 1.0
		var b := Rect2(Vector2(r.end.x - w / 2.0, r.position.y - 11.0), Vector2(w, 22))
		# Design: pillola avorio con testo inchiostro e un'ombra morbida, si vede anche sul legno scuro
		for i in 3:
			Stile._rett(self, Rect2(b.position + Vector2(0, 2 + i), b.size).grow(1 + i), Color(0, 0, 0, 0.12 * a), 12 + i)
		Stile._rett(self, b, Color(Color("#F4EFE6"), a), 11)
		draw_string(f, Vector2(b.get_center().x - f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x / 2.0, b.position.y + 16), t, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(Color("#0B0B0C"), a))

## M33.1: passando sopra un mazzo o una pila, quante carte ha (anche se il gioco non lo scrive).
func _disegna_conta() -> void:
	if not _trascina.is_empty() or not _dettaglio.is_empty() or not _sopra_carta.is_empty():
		return
	for k in range(_conte.size() - 1, -1, -1):
		var c: Dictionary = _conte[k]
		if (c.r as Rect2).has_point(_mouse):
			var f := Stile.font_ui(600)
			var t := Lingua.t("%d carta" if int(c.n) == 1 else "%d carte") % int(c.n)
			var w := f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, 14).x + 20.0
			var pos := _mouse * zoom + pan + Vector2(14, -34)
			pos.x = minf(pos.x, size.x - w - 6)
			pos.y = maxf(pos.y, 6)
			Stile._rett(self, Rect2(pos, Vector2(w, 26)), Color(Color("#0B0B0C"), 0.85), 13)
			draw_string(f, pos + Vector2(10, 18), t, HORIZONTAL_ALIGNMENT_LEFT, -1, 14, Stile.PIANO_TESTO)
			return

## M57.8d: sotto questa larghezza (il telefono in verticale) mazzi e pile mostrano solo il numero; l'etichetta compare
## tenendo premuto sulla pila per LUNGO secondi, finché il dito resta giù.
const STRETTO := 600.0
const LUNGO := 0.4
var _premuto := {}   # {pos, t0}: il tasto sinistro (o il dito) giù e fermo, in coordinate del tavolo
func _etichetta_su(r: Rect2) -> bool:
	return size.x >= STRETTO or (not _premuto.is_empty() and _t - float(_premuto.t0) >= LUNGO and r.grow(10).has_point(_premuto.pos))
var fondo_targhe := 0.0   # M57.8d: dove finiscono le targhette in alto (il telefono mette sotto avatar e punteggi)
func _disegna_sovrimpressioni() -> void:
	fondo_targhe = 0.0
	if not disponi:
		_posto_sugg = Vector2(-1, -1)
	if disponi:   # M33.2: mentre si dispone il tavolo, niente riassunti né conteggi; solo il suggerimento (M35)
		_disegna_barra_ctx()
		if not _avviso_bloccato.is_empty() and Time.get_ticks_msec() / 1000.0 < float(_avviso_bloccato.fino):
			var fa := Stile.font_ui(500)
			var ta := Lingua.t("Bloccato: sbloccalo per spostarlo")
			var wa := fa.get_string_size(ta, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x + 24
			var pa: Vector2 = _avviso_bloccato.pos + Vector2(14, 14)
			Stile._rett(self, Rect2(pa, Vector2(wa, 30)), Color(Color("#0B0B0C"), 0.85), 10)
			draw_string(fa, pa + Vector2(12, 20), ta, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Stile.PIANO_TESTO)
		_rect_chiudi_sugg = Rect2()
		if suggerimento_chiuso:
			return
		var f := Stile.font_ui(400)
		var t := Lingua.t("Clic per selezionare, doppio clic per una carta, Maiusc per sceglierne più d'uno")
		var w := f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, 18).x + 32.0 + 28.0
		# il posto si sceglie una volta, entrando: mentre si trascina il suggerimento non salta
		if _posto_sugg.x < 0:
			_posto_sugg = _posto_sovrimpressione(Vector2(w, 44), 12.0)
			if not _posto_libero:
				_posto_sugg = Vector2(16, size.y - 16 - 44)
		var pos := _posto_sugg
		var r := Rect2(pos, Vector2(w, 44))
		Stile._rett(self, r, Color(Color("#0B0B0C"), 0.8), 12)
		draw_string(f, r.position + Vector2(16, 28), t, HORIZONTAL_ALIGNMENT_LEFT, -1, 18, Stile.PIANO_TESTO)
		_rect_chiudi_sugg = Rect2(Vector2(r.end.x - 34, r.position.y + 10), Vector2(24, 24))
		var c := _rect_chiudi_sugg.get_center()
		draw_line(c - Vector2(5, 5), c + Vector2(5, 5), Stile.PIANO_TESTO, 2.0)
		draw_line(c + Vector2(-5, 5), c + Vector2(5, -5), Stile.PIANO_TESTO, 2.0)
		return
	_disegna_conta()
	if strato == 1:   # in 3D le targhette le disegna lo strato sopra
		return
	var y := 12.0
	var toast := false   # richiesta 26: una targhetta sola sul piano; la mossa dell'avversario passa come toast breve
	if not _sintesi.is_empty():
		var resta := float(_sintesi.fino) - _ora()
		var fissata := bool(_sintesi.get("fissata", false))
		if resta <= -0.3 and not fissata:
			_sintesi = {}
			_rect_puntina = Rect2()
			queue_redraw.call_deferred()   # finito il toast torna la targhetta del turno
		else:
			var alfa := 1.0 if fissata or resta > 0 else clampf(1.0 + resta / 0.3, 0.0, 1.0)   # dissolvenza di 0,3 s
			y = _pannello(y, str(_sintesi.nome), _colore_giocatore(int(_sintesi.giocatore)), str(_sintesi.testo), 18, alfa, false, 1 if fissata else 0, true) + 8.0
			toast = not fissata
			if not fissata:
				get_tree().create_timer(0.05).timeout.connect(queue_redraw, CONNECT_ONE_SHOT)
	if _tuo != "" and _scelta.is_empty() and not toast:   # richiesta 26: con una scelta aperta bastano il suo titolo e la riga di stato
		y = _pannello(y, "", _tuo_col, _tuo, 20, 1.0, true, -1, true)
	fondo_targhe = y

func mostra_banner(testo: String, secondi := 1.6) -> void:
	annuncio.emit(testo)
	_banner = testo
	queue_redraw()
	get_tree().create_timer(secondi).timeout.connect(_togli_banner.bind(testo))

func _togli_banner(testo: String) -> void:
	if _banner == testo and _evento.is_empty():
		_banner = ""
		queue_redraw()

func _fine_evento() -> void:
	_evento = {}
	_banner = ""
	queue_redraw()
	evento_finito.emit()

## La carta appena giocata: un alone menta che sfuma in 1,2 s dopo che la carta è arrivata (richiesta 22).
func _alone(r: Rect2, t0: float) -> void:
	var e := _t - t0 - _dur(0.55)
	var a := 1.0 if e < 0 else 1.0 - e / 1.2
	if a <= 0:
		return
	for k in 4:
		Stile._bordo(self, r.grow(2 + k * 2), Color(Stile.ui.accent, 0.55 * a * (1.0 - k / 4.0)), 10 + k * 2, 2)

func _process(d: float) -> void:
	_t += d
	if not _premuto.is_empty():
		queue_redraw()   # M57.8d: l'etichetta della pila tenuta premuta
	if Stile.in_giro():
		queue_redraw()   # M51.6: una carta a due facce si sta girando
	if not _ingresso.is_empty() and _t - float(_ingresso.get("t0", -10.0)) < 2.0:
		queue_redraw()   # l'alone della carta appena giocata sfuma
	if not _lampo.is_empty() and _t - float(_lampo.t0) < 1.6:
		queue_redraw()   # M63 §4: la pillola di chi ha giocato (da _draw un queue_redraw rimandato non lascia finire il frame)
	_fluttua = _fluttua.filter(func(x): return _t - float(x.t0) < 1.3)
	var ora := Time.get_ticks_msec() / 1000.0
	for id in _clessidre.keys():
		var c: Dictionary = _clessidre[id]
		if not bool(c.get("finita", false)) and not bool(c.get("ferma", false)) and ora >= float(c.fine):
			c["finita"] = true
			clessidra_finita.emit(id)
	for k in _pescate.keys():
		if _t - float(_pescate[k].t0) > 2.0:
			_pescate.erase(k)
	for k in _rot_ingranaggi:
		var r: Dictionary = _rot_ingranaggi[k]
		if absf(float(r.ora) - float(r.meta)) > 0.001:
			r.ora = lerpf(float(r.ora), float(r.meta), minf(1.0, d * 4.0))
			queue_redraw()
	if (not _sopra_carta.is_empty() and _t - float(_sopra_carta.t0) < 0.6) or not intenzioni.is_empty():
		queue_redraw()
	_allinea_dadi3d()
	if _p < 1.0 or _pm < 1.0 or evidenzia_zona != "" or attivo or not _fluttua.is_empty() or not _pescate.is_empty() or not _clessidre.is_empty() \
			or _rotola.values().any(func(x): return x < 1.0) or _giro.values().any(func(x): return x < 1.0):
		queue_redraw()

# ---------- dati ----------

func _valore(z: Dictionary):
	var v = vista
	for parte in str(z.get("dati", "")).split("."):
		if v is Dictionary and v.has(parte):
			v = v[parte]
		else:
			return null
	return _filtra_gruppi(z, v)

## M36.7: la chiave di una carta per i gruppi (id o titolo).
static func chiave_carta(c) -> String:
	if not c is Dictionary:
		return str(c)
	var v := Lingua.vera(c)
	return str(v.get("id", v.get("titolo", v.get("nome", ""))))

## M36.7: i gruppi fatti a mano dal designer in Modifica il tavolo. Un gruppo ha "origine" (la zona da cui viene) e
## "solo" (le chiavi delle sue carte); la zona d'origine non le mostra più. Solo per una lista di carte. Gli indici veri
## (quelli delle regole) restano in _mappe: _posto li rimette, così mosse e AI non cambiano.
var _mappe := {}   # id della zona disegnata → {"origine": id della zona delle regole, "indici": [indice vero per ogni carta mostrata]}
func _filtra_gruppi(z: Dictionary, v):
	var id := str(z.get("id", ""))
	_mappe.erase(id)
	if not v is Array or (v as Array).is_empty() or not (v as Array).all(func(c): return c is Dictionary):
		return v
	var origine := str(z.get("origine", id))
	var tenere = null
	if z.has("origine"):
		tenere = z.get("solo", [])
	else:
		var tolte := []
		for g in aspetto.get("zone", []):
			if str(g.get("origine", "")) == id:
				tolte.append_array(g.get("solo", []))
		if tolte.is_empty():
			return v
		tenere = tolte
	var out := []
	var indici := []
	for i in (v as Array).size():
		var dentro: bool = chiave_carta(v[i]) in tenere
		if dentro == z.has("origine"):
			out.append(v[i])
			indici.append(i)
	_mappe[id] = {"origine": origine, "indici": indici}
	return out

func _altri() -> Array:
	var n := (vista.get("giocatori", []) as Array).size()
	var out := []
	for k in range(1, n):
		out.append((io + k) % n)
	return out

func _dim_carta() -> Vector2:
	var h := size.y * 0.2
	if componenti != null and componenti.h_carta > 0.0:   # M57.8c: le carte entrano nelle zone del tappetino e nella fascia della mano
		h = minf(h, componenti.h_carta)
	return Vector2(h * 0.63, h)

func _colore_giocatore(g: int) -> Color:
	var gioc: Array = vista.get("giocatori", [])
	if g >= 0 and g < gioc.size() and gioc[g] is Dictionary and gioc[g].has("colore"):
		return Color(str(gioc[g].colore))
	return Color("#D64541") if g == 0 else Color("#2E6FD8")

func _nome(g: int) -> String:
	return str(nomi[g]) if g < nomi.size() else tr("Giocatore %d") % (g + 1)

## Con "giocatore" e senza "colore", il pezzo prende il colore di quel giocatore.
func _colora(p: Dictionary) -> Dictionary:
	if p.has("giocatore") and not p.has("colore"):
		p = p.duplicate()
		p["colore"] = "#" + _colore_giocatore(int(p.giocatore)).to_html(false)
	# M71.3: il giocatore non si riconosce solo dal colore (daltonismo): il suo numero in un tondino sul bordo del pezzo
	if p.has("giocatore") and not p.has("segno") and int(p.giocatore) >= 0:
		p = p.duplicate()
		p["segno"] = str(int(p.giocatore) + 1)
	return p

## Il contenuto di una casella: dizionario "x,y" o array di righe [y][x].
## Il colore di una casella: "#hex", oppure il nome di un terreno (colore di ripiego quando il tema non ha l'immagine).
func _colore_casella(cv) -> Color:
	var t := str(cv)
	return Color(t) if t.begins_with("#") or t.is_valid_html_color() else Color(str(COLORI_TERRENI.get(t, "#C9B48A")))

func _cella(v, x: int, y: int):
	if v is Dictionary:
		return v.get("%d,%d" % [x, y], null)
	if v is Array and y >= 0 and y < v.size() and v[y] is Array and x >= 0 and x < v[y].size():
		return v[y][x]
	return null

# ---------- mosse e luoghi ----------

const _CHIAVI := ["indice", "x", "y", "incrocio", "lato", "nodo", "pezzo", "slot", "azione"]

## Un luogo del tavolo e il bersaglio di una mossa coincidono se hanno la stessa zona e le stesse chiavi di posto
## (indice; x e y; incrocio; lato; nodo; pezzo). 2 e 2.0 sono uguali (l'online passa dal JSON).
static func _stesso(luogo: Dictionary, d) -> bool:
	if not d is Dictionary or str(d.get("zona", "")) != str(luogo.get("zona", "~")):
		return false
	var trovate := 0
	for k in _CHIAVI:
		if luogo.has(k) != d.has(k):
			return false
		if luogo.has(k):
			trovate += 1
			if _n(luogo[k]) != _n(d[k]):
				return false
	return trovate > 0

static func _n(v) -> String:
	return str(int(v)) if v is float or v is int else str(v)

## Il ruolo di un luogo per le mosse legali: "mossa" (clic singolo), "sorgente" (primo di due clic), "meta" (secondo clic).
func _ruolo(luogo: Dictionary) -> String:
	if not attivo or luogo.is_empty():
		return ""
	luogo = _luogo_vero(luogo)

	if not _scelto.is_empty():
		for m in legali:
			if m.has("da") and _stesso(_scelto, m.da) and _stesso(luogo, m.get("a", {})):
				return "meta"
		return ""
	for m in legali:
		if not m.has("da") and _qui(luogo, m):
			return "mossa"
		if m.has("da") and _stesso(luogo, m.da):
			return "sorgente"
	return ""

func _mossa_per(luogo: Dictionary) -> Dictionary:
	for m in legali:
		if not _scelto.is_empty():
			if m.has("da") and _stesso(_scelto, m.da) and _stesso(luogo, m.get("a", {})):
				return m
		elif not m.has("da") and _qui(luogo, m):
			return m
	return {}

## Nei giochi di carte a dati "azione" dice che cosa si fa (gioca, scarta), non dove: per trovare il posto non conta.
func _carte_a_dati() -> bool:
	return aspetto.get("partita") is Dictionary and str(aspetto.partita.get("tipo", "")) == "carte"

func _qui(luogo: Dictionary, m: Dictionary) -> bool:
	if m.has("azione") and _carte_a_dati():
		m = m.duplicate()
		m.erase("azione")
	return _stesso(luogo, m)

## M36.7: il posto vero (zona e indice delle regole) di un posto disegnato in un gruppo.
func _luogo_vero(luogo: Dictionary) -> Dictionary:
	var disegno := str(luogo.get("zona", ""))
	if _mappe.has(disegno) and luogo.has("indice"):
		var mp: Dictionary = _mappe[disegno]
		var k := int(luogo.indice)
		if k < (mp.indici as Array).size():
			luogo = luogo.duplicate()
			luogo["indice"] = mp.indici[k]
			luogo["zona"] = mp.origine
	return luogo

func _posto(luogo: Dictionary, r: Rect2, carta = null) -> void:
	var disegno := str(luogo.get("zona", ""))
	if _mappe.has(disegno) and luogo.has("indice"):   # M36.7: in un gruppo, il posto vero è quello della zona d'origine
		var mp: Dictionary = _mappe[disegno]
		var k := int(luogo.indice)
		if k < (mp.indici as Array).size():
			luogo = luogo.duplicate()
			luogo["indice"] = mp.indici[k]
			luogo["zona"] = mp.origine
	var e := {"luogo": luogo, "rect": r, "zona_disegno": disegno}
	if carta is Dictionary and not bool(carta.get("coperta", false)):
		e["carta"] = carta
	_posti.append(e)

# ---------- pezzi (animati) ----------

## Un pezzo da disegnare alla fine, sopra tabelloni e carte. id = che pezzo è (per farlo scivolare quando cambia posto).
var _pezzi_luogo := {}   # luogo (JSON) → il pezzo disegnato lì all'ultimo disegno (per l'ombra delle tessere a forma)

func _pz(c: Vector2, r: float, p: Dictionary, evid := false, luogo := {}, id := "") -> void:
	if not luogo.is_empty():
		_pezzi_luogo[JSON.stringify(luogo)] = p
	if str(p.get("forma", "")) == "poliomino":
		Stile.poliomino(self, c, r * 2.2, _colora(p), evid)
		return
	if p.has("facce") or str(p.get("forma", "")) == "dado":
		Stile.dado(self, c, r * 1.7, p, evid)
		return
	_pezzi_ora.append({"id": id if id != "" else str(p.get("id", JSON.stringify(p))), "c": c, "r": r, "p": _colora(p), "evid": evid, "luogo": luogo, "z": str(luogo.get("zona", ""))})

static func _chiave(id: String, c: Vector2) -> String:
	return "%s@%d,%d" % [id, roundi(c.x), roundi(c.y)]

func _disegna_pezzi() -> void:
	var ora := {}
	for e in _pezzi_ora:
		if not ora.has(e.id):
			ora[e.id] = []
		ora[e.id].append(e.c)
	if _da_animare:
		_da_animare = false
		_anim = {}
		for id in ora:
			var nuovi: Array = ora[id]
			var vecchi: Array = _pos_prima.get(id, [])
			var liberi := vecchi.filter(func(a): return not nuovi.any(func(b): return (a as Vector2).distance_to(b) < 3.0))
			for b in nuovi:
				if liberi.is_empty() or vecchi.any(func(a): return (a as Vector2).distance_to(b) < 3.0):
					continue
				var meglio := 0
				for i in liberi.size():
					if (liberi[i] as Vector2).distance_to(b) < (liberi[meglio] as Vector2).distance_to(b):
						meglio = i
				_anim[_chiave(id, b)] = liberi[meglio]
				liberi.remove_at(meglio)
		for e in _pezzi_ora:   # pezzi comparsi dal nulla: se la loro zona ha "da", arrivano da quella zona
			var k2 := _chiave(e.id, e.c)
			if _anim.has(k2) or (_pos_prima.get(e.id, []) as Array).any(func(a): return (a as Vector2).distance_to(e.c) < 3.0):
				continue
			var zd: Dictionary = _zone_id.get(e.z, {})
			var sorgente := str(zd.get("da", ""))
			if sorgente != "" and _rect_prima.has(sorgente) and not _pos_prima.is_empty():
				_anim[k2] = (_rect_prima[sorgente] as Rect2).get_center()
		if not _anim.is_empty():
			_pm = 0.0
			Suoni.suona("pezzo-pesante" if _pezzi_ora.any(func(e): return _anim.has(_chiave(e.id, e.c)) and str(e.p.get("modello", "")) != "" and str(e.p.modello) not in FORMA_3D.values()) else "pedina")
			create_tween().tween_property(self, "_pm", 1.0, _dur(0.7)).set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_IN_OUT)
	if _pm >= 1.0:
		_pos_prima = ora
	var in_volo := []
	var fantasma := {}
	pezzi3d = []
	for e in _pezzi_ora:
		if not _trascina.is_empty() and bool(_trascina.get("mosso", false)) and _stesso(e.luogo, _scelto):
			fantasma = e
			continue
		var k := _chiave(e.id, e.c)
		if _pm < 1.0 and _anim.has(k):
			in_volo.append([e, k])
			continue
		_pezzo(e.c, e.r, e.p, e.evid)
	for x in in_volo:   # i pezzi in movimento passano sopra gli altri, con un piccolo salto
		var e: Dictionary = x[0]
		_pezzo((_anim[x[1]] as Vector2).lerp(e.c, _pm), e.r, e.p, false, e.r * 1.4 * sin(PI * _pm))
	if not fantasma.is_empty():
		_pezzo(_trascina.pos, fantasma.r * 1.15, fantasma.p, true, fantasma.r)
	_pezzi_ora.clear()

## Un pezzo: in vista 3D, se ha un modello, va nella scena 3D (qui solo l'anello di evidenza); altrimenti disegnato.
func _pezzo(c: Vector2, r: float, p: Dictionary, evid: bool, su := 0.0) -> void:
	var mod := str(p.get("modello", FORMA_3D.get(str(p.get("forma", "pedina")), "")))
	if vista3d and mod != "" and str(p.get("immagine", "")) == "" and str(p.get("testo", "")) == "":
		pezzi3d.append({"c": c, "r": r, "modello": mod, "colore": str(p.get("colore", "#D64541")), "angolo": float(p.get("angolo", 0.0)), "su": su})
		if evid:
			draw_arc(c, r * 1.25, 0, TAU, 40, Stile.ui.accent, 3.0, true)
		return
	Stile.pezzo(self, c, r * (1.0 + 0.3 * su / maxf(r, 1.0) / 1.4), p, evid)

# ---------- disegno ----------

## Le regioni dei territori disegnate (riquadro, nome intero): al passaggio del mouse il tooltip dice il nome.
var _nomi_regioni: Array = []
func _get_tooltip(at: Vector2) -> String:
	var nome := ""
	var meglio := INF
	for x in _nomi_regioni:   # i riquadri delle regioni si sovrappongono: vince quella col centro più vicino
		var rr: Rect2 = x[0]
		if rr.has_point(at) and str(x[1]) != "" and rr.get_center().distance_to(at) < meglio:
			meglio = rr.get_center().distance_to(at)
			nome = str(x[1])
	return nome

func _draw() -> void:
	_nomi_regioni.clear()
	if size.x < 200 or size.y < 200:
		return   # il primo disegno arriva prima che il tavolo abbia la sua misura
	_posti.clear()
	_conte.clear()
	_plance_viste.clear()
	if _fermo != null:   # M41.2: durante il gesto il tavolo fermo è un'immagine; si ridisegna solo ciò che si muove
		_disegna_in_gesto()
		return
	var etichette_nascoste: Array = []   # [zona, etichetta]: in modo Disponi le linguette dicono già il nome
	if disponi:
		for z in aspetto.get("zone", []):
			if str(z.get("etichetta", "")) != "":
				etichette_nascoste.append([z, z.etichetta])
				z["etichetta"] = ""
	_visti3d.clear()
	_pezzi_ora.clear()
	_base = Transform2D(0.0, Vector2(zoom, zoom), 0.0, pan)
	Stile.trasf = _base
	draw_set_transform_matrix(_base)
	var col := Color(str(aspetto.get("tavolo", {}).get("colore", "#1E5A3C")))
	var tex := Stile.texture(str(aspetto.get("tavolo", {}).get("immagine", "")))
	var ambiente := Stile.da_tema("ambiente.png") if tex == null else null   # l'immagine del designer vince sul tema
	# in 3D l'ambiente (già dipinto in prospettiva) va dietro il tavolo (tavolo3d.gd): il piano usa la trama della plancia
	var piano := Stile.da_tema("plancia.png") if vista3d else null   # richiesta 27: con un tema la trama c'è anche se l'immagine è del designer
	if strato == 2:
		pass   # trasparente: sotto c'è la scena 3D
	elif piano:
		Stile.rett_trama(self, Rect2(Vector2.ZERO, size), piano, 1.0, 320.0)
		draw_rect(Rect2(Vector2.ZERO, size), Color(0, 0, 0, Stile.velo(piano, 0.15)))
	elif ambiente:
		Stile._immagine_in(self, ambiente, Rect2(Vector2.ZERO, size))
		draw_rect(Rect2(Vector2.ZERO, size), Color(0, 0, 0, Stile.velo(ambiente)))   # le etichette avorio restano leggibili
	else:
		draw_rect(Rect2(Vector2.ZERO, size), Color("#2B1D12"))
		var panno := Rect2(Vector2.ZERO, size).grow(-18)
		if componenti == null or componenti.tappetino.is_empty():   # M57.8c: il tappetino, se c'è, è il tavolo
			Stile._rett(self, panno, col, 28)
			if tex:
				Stile._immagine_in(self, tex, panno.grow(-6))
	if componenti != null and strato != 2:   # M57.8c: il tappetino e le plance sotto le zone del gioco
		componenti.fazioni = (vista.get("giocatori", []) as Array).map(func(x): return str(x.get("fazione", "")) if x is Dictionary else "")
		componenti.layout(size, io, _altri(), aspetto.get("zone", []))
		componenti.disegna_sotto(self, io, _plance_viste)
	var f := ThemeDB.fallback_font
	_zone_id = {}
	for z in aspetto.get("zone", []):
		_zone_id[str(z.get("id", ""))] = z
	_posti_tav = _posti_tavolo()
	if not _posti_tav.is_empty() and strato != 2:
		_disegna_spazi(f)
	var comune_ora := Rect2()
	for z in aspetto.get("zone", []):
		if _catturo and str(z.get("id", "")) in _mobili:
			continue
		if strato == 0 or (strato == 2) == (str(z.get("tipo", "")) == "plancia"):
			if not _posti_tav.is_empty():   # M63: le zone personali nel loro spazio, le comuni in scala al centro
				var zp = _in_posto(z)
				if zp != null:
					if not (zp as Dictionary).is_empty():
						_zona(zp, f)
				else:
					var dritto := _zona_in_scala(z, f)
					if dritto.size != Vector2.ZERO:
						comune_ora = dritto if comune_ora.size == Vector2.ZERO else comune_ora.merge(dritto)
			elif fmod(float(z.get("rotazione", 0)), 360.0) == 0.0:
				_zona(z, f)
			else:
				_zona_ruotata(z, f)
	if comune_ora.size != Vector2.ZERO and not comune_ora.is_equal_approx(_comune_dritto):
		_comune_dritto = comune_ora
		queue_redraw.call_deferred()   # al disegno dopo il centro comune entra giusto nel suo spazio
	if strato != 2:
		for z in aspetto.get("zone", []):
			var n_c := _caselle_cornice(z)
			if n_c > 0 and _rect_zona.has(str(z.get("id", ""))):
				_cornice_punti(_rect_zona[str(z.get("id", ""))], n_c, f)
	_disegna_pezzi()
	if bool(_trascina.get("mosso", false)) and _trascina.has("meta"):   # M57.8c: la meta accesa e la carta sotto il dito
		var rm = componenti.rect_zona(str(_trascina.meta)) if componenti != null else null
		_luce_meta(rm if rm != null else _rect_zona.get(_trascina.meta, Rect2()), 10.0)
		if _trascina.has("carta"):
			var dc := _dim_carta()
			Stile.carta(self, Rect2(_base.affine_inverse() * (_trascina.pos as Vector2) - dc / 2, dc), _trascina.carta, true)
	if componenti != null and strato != 2:
		var colori := range((vista.get("giocatori", []) as Array).size()).map(func(g): return _colore_giocatore(g))
		if componenti.disegna_segnapunti(self, punteggi, colori, movimento_ridotto):
			queue_redraw.call_deferred()   # il segnalino sta scivolando verso i nuovi punti
	for coppia in etichette_nascoste:
		coppia[0]["etichetta"] = coppia[1]
	_disegna_badge()
	if not _catturo:
		if _pila_aperta.is_empty():   # a ventaglio aperto le linguette sotto non si vedono
			_disegna_disponi()
		_disegna_ventaglio()
	_disegna_primo()
	if strato != 2:
		_disegna_intenzioni(f)
	if _posti_tav.has("tel") and strato != 2:   # M63 §4: striscia, «Plancia» e fogli sopra il comune
		_disegna_telefono(f)
	_rect_prima = _rect_zona.duplicate()
	if evidenzia_zona != "" and _rect_zona.has(evidenzia_zona):
		var r: Rect2 = _rect_zona[evidenzia_zona]
		var a := 0.55 + 0.45 * sin(_t * 4.0)
		draw_rect(r.grow(14), Color(Stile.ui.accent, a), false, 4.0)
	_base = Transform2D.IDENTITY   # i riquadri sopra il tavolo: a misura di schermo
	Stile.trasf = _base
	draw_set_transform_matrix(_base)
	_disegna_sovrimpressioni()
	if componenti != null and strato != 2:   # M57.8c: al telefono avatar, punteggi e foglio della plancia
		componenti.disegna_cassetto(self, size, io)   # desktop: la tua plancia nel cassetto, se in basso non ci sta
		var n_g := (vista.get("giocatori", []) as Array).size()
		if componenti.disegna_telefono(self, size, fondo_targhe, io, _altri(), range(n_g).map(func(g): return _nome(g)), punteggi, range(n_g).map(func(g): return _colore_giocatore(g)), _plance_viste, movimento_ridotto):
			queue_redraw.call_deferred()
	_disegna_scelta()   # M42.6: sopra tutto il tavolo e i suoi pannelli
	if zoom > 1.0:
		_disegna_vista_intera(f)
	if _guarda >= 0:
		_plancia_aperta(f)
	if _lente:
		_disegna_lente()
	if _apri_sacchetto != "":
		_sacchetto_aperto(f)
	_disegna_carta_ingrandita(f)
	_disegna_dettaglio(f)

# ---------- M41.2: il gesto fluido ----------
var _fermo: Texture2D = null   # il tavolo senza ciò che si muove, fotografato all'inizio del gesto
var _mobili: Array = []        # le zone che si muovono nel gesto
var _catturo := false          # il frame in cui si fotografa il tavolo fermo

func _avvia_fermo() -> void:
	if strato != 0 or vista3d or _catturo or _fermo != null:
		return
	match str(_sposta.get("modo", "")):
		"gruppo", "ruota": _mobili = (_sposta.ids as Array).duplicate()
		"angolo": _mobili = [str(_sposta.id)]
		_: _mobili = []
	_catturo = true
	queue_redraw()
	await RenderingServer.frame_post_draw
	if _sposta.is_empty() or not is_inside_tree():
		_catturo = false
		return
	var xf := get_viewport().get_final_transform() * get_global_transform_with_canvas()
	var img := get_viewport().get_texture().get_image()
	var reg := Rect2(xf.origin, size * xf.get_scale()).intersection(Rect2(Vector2.ZERO, img.get_size()))
	_catturo = false
	if reg.size.x < 2 or reg.size.y < 2:
		return
	_fermo = ImageTexture.create_from_image(img.get_region(Rect2i(reg)))
	queue_redraw()

func _ferma_gesto() -> void:
	_fermo = null
	_mobili = []
	_catturo = false

func _disegna_in_gesto() -> void:
	_visti3d.clear()
	_pezzi_ora.clear()
	_base = Transform2D.IDENTITY
	Stile.trasf = _base
	draw_set_transform_matrix(_base)
	draw_texture_rect(_fermo, Rect2(Vector2.ZERO, size), false)
	_base = Transform2D(0.0, Vector2(zoom, zoom), 0.0, pan)
	Stile.trasf = _base
	draw_set_transform_matrix(_base)
	var f := ThemeDB.fallback_font
	for z in aspetto.get("zone", []):
		if not str(z.get("id", "")) in _mobili:
			continue
		var et = z.get("etichetta", null)
		if et != null:
			z["etichetta"] = ""
		if fmod(float(z.get("rotazione", 0)), 360.0) == 0.0:
			_zona(z, f)
		else:
			_zona_ruotata(z, f)
		if et != null:
			z["etichetta"] = et
	_disegna_pezzi()
	_disegna_disponi()

## M37.1: la zona disegnata ruotata attorno al suo centro. I posti diventano poligoni ruotati (i clic li seguono),
## rect e _rect_zona il riquadro dritto che li contiene: linguetta, badge, dettaglio e anteprima restano dritti.
func _zona_ruotata(z: Dictionary, f: Font) -> void:
	var base0 := _base
	var id := str(z.get("id", ""))
	var piv: Vector2 = _pos(z) + _scarto_rot.get(id, Vector2.ZERO)   # il centro del disegno (dal disegno di prima), non l ancora
	var m := Transform2D(deg_to_rad(float(z.rotazione)), piv) * Transform2D(0.0, -piv)
	var n0 := _posti.size()
	var p0 := _pezzi_ora.size()
	_rot_corrente = {"m": m, "base0": base0, "R": _rot_dritto.get(id, Rect2())}
	_base = base0 * m
	Stile.trasf = _base
	draw_set_transform_matrix(_base)
	_zona(z, f)
	_rot_corrente = {}
	_base = base0
	Stile.trasf = _base
	draw_set_transform_matrix(_base)
	for k in range(p0, _pezzi_ora.size()):   # i pezzi restano dritti ma stanno sui posti ruotati
		_pezzi_ora[k].c = m * (_pezzi_ora[k].c as Vector2)
	if _rect_zona.has(id):
		var dritto: Rect2 = _rect_zona[id] if _posti.size() == n0 else _posti[n0].rect   # il centro è quello delle carte, non dell etichetta
		for k in range(n0, _posti.size()):
			dritto = dritto.merge(_posti[k].rect)
		_rot_dritto[id] = dritto
		var sc: Vector2 = dritto.get_center() - _pos(z)
		if sc.distance_to(_scarto_rot.get(id, Vector2.ZERO)) > 0.5:
			_scarto_rot[id] = sc
			queue_redraw.call_deferred()   # una volta sola: al disegno dopo il centro è giusto
	for k in range(n0, _posti.size()):
		var ps: Dictionary = _posti[k]
		var pol: PackedVector2Array = m * (ps.poli if ps.has("poli") else _angoli(ps.rect))
		ps["poli"] = pol
		ps["rect"] = _contiene(pol)
	if _rect_zona.has(id):
		_rect_zona[id] = _contiene(m * _angoli(_rect_zona[id]))

# ---------- M63 (richiesta 37): il tavolo a posti ----------

var _posti_tav := {}             # {"spazi": {giocatore: Rect2}, "centro": Rect2}; vuoto = disposizione di aspetto.json
var _comune_dritto := Rect2()    # dove stanno le zone comuni prima della scala (dal disegno di prima)
var _zt := Transform2D.IDENTITY  # la scala della zona comune che si sta disegnando

## Gli spazi dei giocatori attorno al tavolo quadrato (richiesta 37 §2): io in basso al centro, gli altri in senso
## orario (sinistra, alto, destra, poi gli angoli in alto), il comune al centro. Misure in frazioni del tavolo.
## Al telefono (§4) la striscia degli avversari in alto, il comune al centro, il mio spazio in basso.
var _css := 1.0   # pixel CSS per unità di Godot (meno di 1 sul telefono in orizzontale, dove la partita è scalata)

## Quanto ingrandire striscia e pillole perché restino alle misure CSS di Design (mai sotto 1).
func _fk() -> float:
	return maxf(1.0, 1.0 / maxf(0.1, _css))

## Se il tavolo mostra la striscia degli avversari del telefono (la barra in alto allora non ripete i punti).
func striscia_attiva() -> bool:
	return _posti_tavolo().has("tel")

func _posti_tavolo() -> Dictionary:
	var n := (vista.get("giocatori", []) as Array).size()
	if vista3d or componenti != null or n < 2 or n > 6 or aspetto.get("posti", true) == false:
		return {}
	if not (aspetto.get("zone", []) as Array).any(func(z): return z is Dictionary and _chi_zona(z) in ["altri", "davanti"]):
		return {}
	# misure in pixel CSS: in partita la finestra è 1600x900 scalata (aspect expand), come in _scala_schermata
	var w := get_window()
	var scala := 1.0
	if w.content_scale_size.x > 0 and w.content_scale_size.y > 0:
		scala = minf(float(w.size.x) / w.content_scale_size.x, float(w.size.y) / w.content_scale_size.y)
	_css = scala / (maxf(1.0, DisplayServer.screen_get_scale()) if OS.has_feature("web") else 1.0)
	var px := size * _css
	var tel := px.x < 600.0 and px.y > px.x * 1.3   # telefono in verticale
	var sdraiato := not tel and px.y < 500.0 and n >= 4   # in orizzontale: desktop a 2 e 3, da 4 la striscia a sinistra
	if tel or sdraiato:
		return _posti_telefono(sdraiato)
	if size.x < 600.0 or size.y > size.x * 1.3:
		return {}
	var t := Rect2(Vector2.ZERO, size).grow(-16)
	var R := func(x: float, y: float, w: float, h: float) -> Rect2:
		return Rect2(t.position + Vector2(x, y) * t.size, Vector2(w, h) * t.size)
	var altri := _altri()
	var spazi := {}
	var centro: Rect2
	const G := 0.02   # circa 16 px tra gli spazi
	match n:
		2:
			spazi[io] = R.call(0, 0.70, 1, 0.30)
			spazi[altri[0]] = R.call(0, 0, 1, 0.22)
			centro = R.call(0, 0.22 + G, 1, 0.70 - 0.22 - 2 * G)
		3:
			spazi[io] = R.call(0, 0.72, 1, 0.28)
			var y3 := (0.72 - G - 0.44) / 2
			spazi[altri[0]] = R.call(0, y3, 0.22, 0.44)
			spazi[altri[1]] = R.call(0.78, y3, 0.22, 0.44)
			centro = R.call(0.24, 0, 0.52, 0.72 - G)
		4:
			spazi[io] = R.call(0.2, 0.74, 0.6, 0.26)
			spazi[altri[0]] = R.call(0, 0.25, 0.18, 0.5)
			spazi[altri[1]] = R.call(0.2, 0, 0.6, 0.18)
			spazi[altri[2]] = R.call(0.82, 0.25, 0.18, 0.5)
			centro = R.call(0.2, 0.18 + G, 0.6, 0.74 - 0.18 - 2 * G)
		_:   # 5 e 6: uno per lato, tre in alto (a 5 il posto in alto al centro resta vuoto)
			spazi[io] = R.call(0.25, 0.76, 0.5, 0.24)
			var alti := [0.0, 0.34, 0.68] if n == 6 else [0.0, 0.68]
			spazi[altri[0]] = R.call(0, 0.25, 0.18, 0.46)
			for k in alti.size():
				spazi[altri[1 + k]] = R.call(alti[k], 0, 0.32, 0.18)
			spazi[altri[-1]] = R.call(0.82, 0.25, 0.18, 0.46)
			centro = R.call(0.2, 0.18 + G, 0.6, 0.76 - 0.18 - 2 * G)
	return {"spazi": spazi, "centro": centro}

# ---------- M63 §4: il telefono ----------

var _passo := ""            # "" il tavolo, "altri" il foglio di un avversario, "io" il foglio della mia plancia
var _aperto := -1           # l'avversario aperto nel foglio dall'alto (uno alla volta)
var _plancia_tel := false   # la mia plancia aperta nel foglio dal basso
var _striscia_x := 0.0      # quanto è scorsa la striscia (più di 3 avversari)
var _tel_tocco := {}        # il tocco in corso: sulla striscia, sulla maniglia di un foglio o preso da un foglio
var _pillole := {}          # giocatore -> la sua pillola
var _ultima := {}           # giocatore -> l'ultima carta che ha giocato (miniatura nella pillola)
var _lampo := {}            # {g, t0}: la pillola di chi ha appena giocato si accende per 1,5 s

## Striscia degli avversari alta 56 px (a sinistra, larga 150, col telefono in orizzontale), il comune al centro, il mio
## spazio in basso. Il foglio di un avversario scende dalla striscia (70% dell'altezza), quello della mia plancia sale dal
## basso senza coprire la striscia.
func _posti_telefono(sinistra: bool) -> Dictionary:
	var t := Rect2(Vector2.ZERO, size).grow(-8)
	var fk := _fk()
	var striscia := Rect2(t.position, Vector2(150 * fk, t.size.y)) if sinistra else Rect2(t.position, Vector2(t.size.x, 56 * fk))
	var resto := Rect2(t.position + Vector2(150 * fk + 8, 0), t.size - Vector2(150 * fk + 8, 0)) if sinistra else Rect2(t.position + Vector2(0, 56 * fk + 8), t.size - Vector2(0, 56 * fk + 8))
	var h_io := clampf(resto.size.y * 0.38, 150.0 if sinistra else 200.0, 330.0)
	var mio := Rect2(Vector2(resto.position.x, resto.end.y - h_io), Vector2(resto.size.x, h_io))
	var tel := {"striscia": striscia, "sinistra": sinistra}
	if (aspetto.get("zone", []) as Array).any(func(z): return z is Dictionary and str(z.get("tipo", "")) == "plancia"):
		tel["bottone"] = Rect2(Vector2(mio.end.x - 92 * fk, mio.position.y + 4), Vector2(84, 30) * fk)
		if _plancia_tel:
			var y0 := size.y * 0.25 if sinistra else maxf(size.y * 0.4, striscia.end.y + 8)
			tel["foglio_io"] = Rect2(Vector2(resto.position.x, y0), Vector2(resto.size.x, size.y - y0))
	if _aperto in _altri():
		# alto quanto serve (Design): la fila davanti (carte al 62%, una riga sovrapposta), la plancia 16 px sotto; al massimo il 70%
		var ph := FOGLIO_PLANCIA + 16.0 if _plancia_altri() else 0.0
		var hf := 30.0 + _dim_carta().y * 0.62 + 20.0 + ph + 30.0
		tel["foglio"] = Rect2(resto.position, Vector2(resto.size.x, minf(hf, minf(size.y * 0.7, resto.size.y))))
	return {"spazi": {io: mio}, "centro": Rect2(resto.position, Vector2(resto.size.x, resto.size.y - h_io - 8)), "tel": tel}

## Sopra il comune: il bottone «Plancia», i fogli aperti (con le zone di chi c'è dentro) e la striscia, che resta sempre.
func _disegna_telefono(f: Font) -> void:
	var tel: Dictionary = _posti_tav.tel
	if tel.has("bottone"):
		var b: Rect2 = tel.bottone
		var sb := StyleBoxFlat.new()
		sb.bg_color = Stile.ui.text if _plancia_tel else Stile.ui.surface
		sb.border_color = Stile.ui.border
		sb.set_border_width_all(1)
		sb.set_corner_radius_all(15)
		sb.anti_aliasing = true
		draw_style_box(sb, b)
		_testo_centrato(f, tr("Plancia"), b.get_center() + Vector2(0, 5) * _fk(), int(13 * _fk()), Stile.ui.bg if _plancia_tel else Stile.ui.text)
	var s: Rect2 = tel.striscia
	for passo in ["altri", "io"]:
		var r: Rect2 = tel.get("foglio" if passo == "altri" else "foglio_io", Rect2())
		if r.size.x <= 0:
			continue
		var velo := Rect2(Vector2(s.end.x + 4, 0), Vector2(size.x - s.end.x - 4, size.y)) if tel.sinistra else Rect2(Vector2(0, s.end.y + 4), Vector2(size.x, size.y - s.end.y - 4))
		draw_rect(velo, Color(0, 0, 0, 0.32))
		var sb := StyleBoxFlat.new()
		sb.bg_color = Stile.ui.surface
		sb.border_color = Stile.ui.border
		sb.set_border_width_all(1)
		sb.set_corner_radius_all(16)
		sb.shadow_color = Color(0, 0, 0, 0.18)
		sb.shadow_size = 12
		sb.anti_aliasing = true
		draw_style_box(sb, r)
		var ym := r.end.y - 10 if passo == "altri" else r.position.y + 10   # la maniglia: si trascina per chiudere
		draw_line(Vector2(r.get_center().x - 18, ym), Vector2(r.get_center().x + 18, ym), Stile.ui.border, 4.0, true)
		var sp_prima: Dictionary = _posti_tav.spazi
		_posti_tav.spazi = {_aperto: r} if passo == "altri" else sp_prima
		_passo = passo
		if passo == "altri":
			_disegna_spazi(f)   # nome, punti e «Di turno» in cima al foglio
		else:
			draw_string(f, r.position + Vector2(16, 30), tr("La tua plancia"), HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Stile.ui.text)
		for z in aspetto.get("zone", []):
			var zp = _in_posto(z)
			if zp != null and not (zp as Dictionary).is_empty():
				_zona(zp, f)
		_passo = ""
		_posti_tav.spazi = sp_prima
	_disegna_striscia(f)

## Una pillola per avversario: pallino, nome, punti, carte in mano e l'ultima carta giocata in miniatura (32 px).
## Più di 3 avversari: la striscia scorre (la terza pillola si vede a metà, così si capisce).
func _disegna_striscia(f: Font) -> void:
	var tel: Dictionary = _posti_tav.tel
	var s: Rect2 = tel.striscia
	var vert: bool = tel.sinistra
	var altri := _altri()
	var fk := _fk()
	var gap := 8.0 * fk
	var h := 56.0 * fk
	var visibili := mini(altri.size(), 3)
	var w := s.size.x if vert else (s.size.x - gap * (visibili - 1)) / visibili
	if not vert and altri.size() > 3:
		w = (s.size.x - gap * 2) / 2.5
	var passo := (h if vert else w) + gap
	_striscia_x = clampf(_striscia_x, 0.0, maxf(0.0, altri.size() * passo - gap - (s.size.y if vert else s.size.x)))
	_pillole = {}
	var turno := int(vista.get("turno", -1))
	var acceso := -1
	if not _lampo.is_empty() and _t - float(_lampo.t0) < 1.5:
		acceso = int(_lampo.g)
	var dc := _dim_carta()
	for k in altri.size():
		var g: int = altri[k]
		var d := k * passo - _striscia_x
		var r := Rect2(s.position + (Vector2(0, d) if vert else Vector2(d, 0)), Vector2(w, h))
		_pillole[g] = r
		draw_set_transform(r.position, 0, Vector2(fk, fk))   # la pillola si disegna nelle sue misure CSS e si ingrandisce
		r = Rect2(Vector2.ZERO, r.size / fk)
		var forte := g == acceso or g == _aperto
		var sb := StyleBoxFlat.new()
		sb.bg_color = Stile.ui.surface
		sb.border_color = Stile.ui.accent if forte else (Stile.ui.text if g == turno else Stile.ui.border)
		sb.set_border_width_all(2 if forte or g == turno else 1)
		sb.set_corner_radius_all(16)
		sb.anti_aliasing = true
		draw_style_box(sb, r)
		var mini_w := 0.0
		if _ultima.has(g) and dc.x > 0:
			var md := Vector2(32, 32 * dc.y / dc.x)
			md *= minf(1.0, (r.size.y - 12) / md.y)
			mini_w = md.x + 8
			Stile.carta(self, Rect2(Vector2(r.end.x - 8 - md.x, r.get_center().y - md.y / 2), md), _ultima[g])
		draw_circle(r.position + Vector2(18, 20), 5, _colore_giocatore(g))
		draw_string(f, r.position + Vector2(30, 25), _nome(g), HORIZONTAL_ALIGNMENT_LEFT, r.size.x - 38 - mini_w, 13, Stile.ui.text)
		var righe: Array = []
		if g < punteggi.size():
			righe.append(_punti_testo(punteggi[g]))
		var nm := _carte_in_mano(g)
		if nm >= 0:
			righe.append(tr("%d in mano") % nm)
		var largo := r.size.x - 20 - mini_w
		var unita := " · ".join(righe)
		if righe.size() < 2 or f.get_string_size(unita, HORIZONTAL_ALIGNMENT_LEFT, -1, 12).x <= largo:
			draw_string(f, r.position + Vector2(12, 45), unita, HORIZONTAL_ALIGNMENT_LEFT, largo, 12, Stile.ui.muted)
		else:   # pillola stretta (4+ giocatori): punti e mano su due righe invece di tagliare
			draw_string(f, r.position + Vector2(12, 38), righe[0], HORIZONTAL_ALIGNMENT_LEFT, largo, 11, Stile.ui.muted)
			draw_string(f, r.position + Vector2(12, 51), righe[1], HORIZONTAL_ALIGNMENT_LEFT, largo, 11, Stile.ui.muted)
	draw_set_transform(Vector2.ZERO)

const FOGLIO_PLANCIA := 190.0   # la plancia di un avversario nel suo foglio, al telefono

## Se il gioco disegna la plancia degli avversari.
func _plancia_altri() -> bool:
	return (aspetto.get("zone", []) as Array).any(func(z): return z is Dictionary and str(z.get("tipo", "")) == "plancia" and _chi_zona(z) == "altri")

## Quante carte ha in mano un giocatore (-1 se il gioco non ha una mano).
func _carte_in_mano(g: int) -> int:
	for z in aspetto.get("zone", []):
		if z is Dictionary and str(z.get("tipo", "")) == "mano":
			var v = _valore(z)
			if v is Array and g < v.size() and v[g] is Array:
				return (v[g] as Array).size()
	return -1

## I tocchi del telefono: una pillola apre (o richiude) il suo foglio, «Plancia» la mia; un tocco fuori da un foglio lo
## chiude, come trascinare la maniglia; sulla striscia il dito la fa scorrere. Vero se il tocco è preso.
func _input_telefono(e: InputEvent) -> bool:
	var tel: Dictionary = _posti_tav.tel
	if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
		if e.pressed:
			if (tel.striscia as Rect2).has_point(e.position):
				_tel_tocco = {"dove": "striscia", "da": e.position, "x0": _striscia_x, "mosso": false}
				return true
			if tel.has("bottone") and (tel.bottone as Rect2).grow(6).has_point(e.position):
				_plancia_tel = not _plancia_tel
				_aperto = -1
				_tel_tocco = {"dove": "preso"}
				queue_redraw()
				return true
			for chiave in ["foglio", "foglio_io"]:
				if not tel.has(chiave):
					continue
				var r: Rect2 = tel[chiave]
				if not r.has_point(e.position):
					_chiudi_fogli()
					_tel_tocco = {"dove": "preso"}
					return true
				if (e.position.y > r.end.y - 28) if chiave == "foglio" else (e.position.y < r.position.y + 28):
					_tel_tocco = {"dove": chiave, "da": e.position}
					return true
			return false
		if _tel_tocco.is_empty():
			return false
		var tt := _tel_tocco
		_tel_tocco = {}
		match str(tt.dove):
			"striscia":
				if not bool(tt.mosso):
					for g in _pillole:
						if (_pillole[g] as Rect2).has_point(e.position):
							_aperto = -1 if _aperto == g else g
							_plancia_tel = false
			"foglio":
				if e.position.y - (tt.da as Vector2).y < -30:   # trascinato verso l'alto
					_chiudi_fogli()
			"foglio_io":
				if e.position.y - (tt.da as Vector2).y > 30:   # trascinato verso il basso
					_chiudi_fogli()
		queue_redraw()
		return true
	if e is InputEventMouseMotion and not _tel_tocco.is_empty():
		if str(_tel_tocco.dove) == "striscia":
			var dd: Vector2 = e.position - (_tel_tocco.da as Vector2)
			var lungo: float = dd.y if tel.sinistra else dd.x
			if absf(lungo) > 6:
				_tel_tocco.mosso = true
				_striscia_x = float(_tel_tocco.x0) - lungo
				queue_redraw()
		return true
	return false

func _chiudi_fogli() -> void:
	_aperto = -1
	_plancia_tel = false
	queue_redraw()

## Di chi è una zona: "io", "altri", "davanti" (una fila per giocatore) o "" (comune). "posto" nella zona decide.
func _chi_zona(z: Dictionary) -> String:
	if z.has("posto"):
		return str(z.posto)
	var tipo := str(z.get("tipo", ""))
	if tipo == "davanti":
		return "davanti"
	if tipo in ["plancia", "mano"]:
		return "io" if str(z.get("di", "io")) == "io" else "altri"
	for parola in str(z.get("id", "")).to_lower().replace("-", "_").split("_"):
		if parola in ["mie", "mio", "miei", "mia", "tue", "tuo", "tuoi", "tua"]:
			return "io"
	return ""

## Dentro lo spazio di un giocatore: il tableau a sinistra, la plancia a destra (se il gioco ne ha), sotto l'etichetta.
func _parti_spazio(sp: Rect2, mio: bool) -> Dictionary:
	var dentro := Rect2(sp.position + Vector2(12, 30), sp.size - Vector2(24, 40))
	var chi := "io" if mio else "altri"
	var ha_plancia := (aspetto.get("zone", []) as Array).any(func(z): return z is Dictionary and str(z.get("tipo", "")) == "plancia" and (mio or _chi_zona(z) == chi))   # la mia c'è anche se il gioco disegna solo quelle degli altri
	var tel: Dictionary = _posti_tav.get("tel", {})
	var foglio_io := Rect2()
	if mio and not tel.is_empty():   # telefono (§4): la mia plancia sta nel foglio dal basso, che apre «Plancia»
		if _passo == "io" and tel.has("foglio_io"):
			var fi: Rect2 = (tel.foglio_io as Rect2).grow(-16)
			foglio_io = Rect2(fi.position + Vector2(0, 20), fi.size - Vector2(0, 20))
		ha_plancia = false
	if not mio and not tel.is_empty():   # il foglio di un avversario: il tableau in alto, la plancia 16 px sotto, la maniglia in fondo
		var dt := Rect2(dentro.position, dentro.size - Vector2(0, 20))
		var php := FOGLIO_PLANCIA if ha_plancia else 0.0
		return {"tableau": Rect2(dt.position, Vector2(dt.size.x, dt.size.y - php - (16.0 if php > 0 else 0.0))), "plancia": Rect2(Vector2(dt.position.x, dt.end.y - php), Vector2(dt.size.x, php)), "mano": Rect2()}
	if sp.size.y > sp.size.x and not mio:   # spazio sui lati, in verticale: il tableau sopra, la plancia sotto
		var ph := clampf(dentro.size.y * 0.4, 110.0, 260.0) if ha_plancia else 0.0
		var tab_v := Rect2(dentro.position, Vector2(dentro.size.x, dentro.size.y - ph - (12.0 if ph > 0 else 0.0)))
		return {"tableau": tab_v, "plancia": Rect2(Vector2(dentro.position.x, dentro.end.y - ph), Vector2(dentro.size.x, ph)), "mano": Rect2()}
	var pw := clampf(dentro.size.x * 0.3, minf(200.0, dentro.size.x * 0.45), 460.0) if ha_plancia else 0.0
	var tab := Rect2(dentro.position, Vector2(dentro.size.x - pw - (16.0 if pw > 0 else 0.0), dentro.size.y))
	var mano := Rect2()
	if mio and (aspetto.get("zone", []) as Array).any(func(z): return z is Dictionary and str(z.get("tipo", "")) == "mano" and _chi_zona(z) == "io"):
		var hm := minf(_dim_carta().y, sp.size.y * 0.46)
		mano = Rect2(Vector2(tab.position.x, sp.end.y - hm - 10), Vector2(tab.size.x, hm))   # intera, 8 px sopra il bordo basso (Design)
		tab.size.y = maxf(40.0, mano.position.y - 6 - tab.position.y)
	if mio and not tel.is_empty():
		return {"tableau": tab, "plancia": foglio_io, "mano": mano}
	return {"tableau": tab, "plancia": Rect2(Vector2(dentro.end.x - pw, dentro.position.y), Vector2(pw, dentro.size.y)), "mano": mano}

## La zona personale spostata nel suo spazio (una copia con x, y, larghezza e altezza nuove), o null se è comune.
func _in_posto(z: Dictionary):
	var chi := _chi_zona(z)
	if chi == "":
		return null
	# telefono: {} = non si disegna in questo passo (il foglio di un avversario, poi quello della mia plancia)
	if (_passo == "altri" and chi == "io") or (_passo == "io" and str(z.get("tipo", "")) != "plancia"):
		return {}
	var sp: Dictionary = _posti_tav.spazi
	var zd := z.duplicate()
	zd["_in_posto"] = true
	if chi == "davanti":
		var righe := {}
		for g in sp:
			righe[g] = _parti_spazio(sp[g], g == io).tableau
		zd["_righe"] = righe
		return zd if not righe.is_empty() and _passo != "io" else {}
	var tipo := str(z.get("tipo", ""))
	if chi == "altri":   # una zona per tutti gli avversari: un riquadro nello spazio di ciascuno
		var rects := {}
		for ga in _altri():
			if sp.has(ga):
				var pa := _parti_spazio(sp[ga], false)
				rects[ga] = pa.plancia if tipo == "plancia" and (pa.plancia as Rect2).size.x > 0 else pa.tableau
				if tipo == "mano":   # §3: la mano coperta in fondo al tableau (in alto è il bordo verso il centro)
					var t: Rect2 = pa.tableau
					var hm := _dim_carta().y * 0.4 + 8
					rects[ga] = Rect2(Vector2(t.position.x, t.end.y - hm), Vector2(t.size.x, hm))
		zd["_rects"] = rects
		zd["etichetta"] = ""
		if tipo == "plancia" and sp.has(io) and not (aspetto.get("zone", []) as Array).any(func(y): return y is Dictionary and str(y.get("tipo", "")) == "plancia" and _chi_zona(y) == "io"):
			zd["_mio"] = _parti_spazio(sp[io], true).plancia   # Design: chi ha il dispositivo vede la propria plancia
		if rects.is_empty() and (zd.get("_mio", Rect2()) as Rect2).size.x <= 0:
			return {}   # telefono: gli avversari stanno nella striscia finché non se ne apre uno
		return zd
	var g: int = io
	var parti := _parti_spazio(sp[g], true)
	var r: Rect2 = parti.tableau
	if tipo == "plancia":
		r = parti.plancia
		if r.size.x <= 0:
			return {}   # telefono: la mia plancia è chiusa nel suo foglio
		if chi == "altri":   # i riquadri degli avversari partono dall'alto (p è il centro del lato alto)
			zd.merge({"x": r.get_center().x / size.x, "y": r.position.y / size.y, "larghezza": r.size.x / size.x, "altezza": r.size.y / size.y, "fino_a": r.end.y / size.y}, true)
			return zd
	elif tipo == "mano" and chi == "io":
		r = parti.mano
		zd["_alto"] = r.size.y
	elif tipo == "mano":
		pass   # shortcut: la mano coperta al centro del tableau; il ventaglio sul bordo verso il centro è il passo 4 (§3)
	else:   # le carte del tableau stanno nella sua altezza; il nome è già sull'etichetta dello spazio
		zd["scala"] = minf(float(z.get("scala", 1.0)), (r.size.y - 8) / _dim_carta().y)
		zd["etichetta"] = ""
	zd.merge({"x": r.get_center().x / size.x, "y": r.get_center().y / size.y, "larghezza": r.size.x / size.x, "altezza": r.size.y / size.y}, true)
	return zd

## M63 (richiesta 37 §3): la plancia di un avversario che la regola nasconde: riquadro muted, lucchetto 16 px, nome e punti.
func _plancia_nascosta(r: Rect2, g: int, f: Font) -> void:
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(Stile.ui.sunk, 0.9)
	sb.border_color = Stile.ui.border
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(12)
	draw_style_box(sb, r)
	var c := r.get_center() + Vector2(0, -8)
	draw_rect(Rect2(c + Vector2(-8, -2), Vector2(16, 12)), Stile.ui.muted)   # il lucchetto: corpo e arco
	draw_arc(c + Vector2(0, -2), 5, PI, TAU, 12, Stile.ui.muted, 2.0, true)
	_testo_centrato(f, tr("Plancia nascosta"), c + Vector2(0, 30), 13, Stile.ui.muted)
	draw_string(f, r.position + Vector2(14, 22), _nome(g), HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Stile.ui.text)
	if g < punteggi.size():
		var tp := _punti_testo(punteggi[g])
		draw_string(f, Vector2(r.end.x - 14 - f.get_string_size(tp, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x, r.position.y + 22), tp, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Stile.ui.muted)

## «1 punto», «0 punti», «12 punti» (Design, richiesta 37).
static func _punti_testo(n) -> String:
	return Lingua.t("%s punto") % str(n) if str(n) == "1" else Lingua.t("%s punti") % str(n)

## Lo spazio di ogni giocatore: riquadro surface al 60%, bordo sottile, raggio 12; pallino, nome e punti in alto a
## sinistra; chi è di turno ha il bordo accento e «Di turno».
func _disegna_spazi(f: Font) -> void:
	var turno := int(vista.get("turno", -1))
	for g in _posti_tav.spazi:
		var r: Rect2 = _posti_tav.spazi[g]
		var sb := StyleBoxFlat.new()
		sb.bg_color = Color(Stile.ui.surface, 0.6)
		sb.border_color = Stile.ui.accent if g == turno else Color(Stile.ui.border, 0.9)
		sb.set_border_width_all(2 if g == turno else 1)
		sb.set_corner_radius_all(12)
		sb.anti_aliasing = true
		draw_style_box(sb, r)
		draw_set_transform(r.position, 0, Vector2.ONE * _fk())   # telefono in orizzontale: l'etichetta resta a 13 px CSS (Design)
		r = Rect2(Vector2.ZERO, r.size)
		draw_circle(r.position + Vector2(18, 17), 6, _colore_giocatore(g))
		var testo := _nome(g)
		if g < punteggi.size():
			testo += " · %s" % _punti_testo(punteggi[g])
		draw_string(f, r.position + Vector2(30, 22), testo, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Stile.ui.text)
		if g == turno:
			var x := 30 + f.get_string_size(testo, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x + 12
			draw_string(f, r.position + Vector2(x, 22), tr("Di turno"), HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Stile.ui.accent)
		draw_set_transform(Vector2.ZERO)

## Telefono, gioco di caselle (lavoratori o percorso): il tabellone prende tutto il centro invece della proporzione da
## computer (i testi restano leggibili); le caselle della tua plancia vanno sotto, con la loro etichetta. Nel percorso il
## dado sta in cima. La zona torna con "telefono": il tipo di gioco, che _caselle_zona usa per disegnare le caselle.
func _caselle_telefono(z: Dictionary, c: Rect2) -> Dictionary:
	var partita = aspetto.get("partita")
	if not _posti_tav.has("tel") or not partita is Dictionary:
		return z
	var tipo := str(partita.get("tipo", ""))
	if not tipo in ["lavoratori", "percorso"]:
		return z
	var comuni := (aspetto.get("zone", []) as Array).filter(func(y): return y is Dictionary and _chi_zona(y) == "")
	var dadi := comuni.filter(func(y): return str(y.get("tipo", "")) == "dadi") if tipo == "percorso" else []
	comuni = comuni.filter(func(y): return not y in dadi)
	var mie := comuni.filter(func(y): return str(y.get("contenitore", "")) == "plancia")
	if comuni.size() - mie.size() != 1 or mie.size() > 1 or dadi.size() > 1 or comuni.any(func(y): return str(y.get("tipo", "")) != "caselle" or y.has("rotazione")):
		return z
	var alto_dado := 0.0 if dadi.is_empty() else 104.0
	var r := Rect2(c.position + Vector2(0, alto_dado), c.size - Vector2(0, alto_dado))
	if str(z.get("tipo", "")) == "dadi":
		var zd0 := z.duplicate()
		zd0.merge({"x": c.get_center().x / size.x, "y": (c.position.y + 32) / size.y}, true)
		return zd0
	if not mie.is_empty():
		var h := (r.size.y - 28) * 0.7
		if str(z.get("contenitore", "")) == "plancia":
			r = Rect2(r.position + Vector2(0, h + 4), Vector2(r.size.x, r.size.y - h - 28))
		else:
			r = Rect2(r.position, Vector2(r.size.x, h))
	var zd := z.duplicate()
	zd.merge({"x": r.get_center().x / size.x, "y": r.get_center().y / size.y, "larghezza": r.size.x / size.x, "altezza": r.size.y / size.y, "telefono": tipo}, true)
	return zd

## Telefono, percorso: le caselle in ordine a serpentina (da in alto a sinistra), con le colonne che le fanno più grandi.
## Cambiano solo posto e misura sul disegno: indice, ordine, clic e regole restano quelli. Vuoto se non si può (caselle
## senza ordine, una mappa a poligoni): allora resta il disegno del designer.
func _serpentina(caselle: Array, tot: Vector2) -> Array:
	var n := caselle.size()
	if n < 2 or caselle.any(func(c): return not c is Dictionary or not c.has("ordine") or c.has("poligono")):
		return []
	var cols := 2
	var lato := 0.0
	for k in range(2, 8):
		var l := minf(tot.x / k, tot.y / ceilf(n / float(k)))
		if l > lato:
			lato = l
			cols = k
	var righe := int(ceilf(n / float(cols)))
	var largo := tot.x / cols * 0.84
	var alto := minf(tot.y / righe * 0.8, largo * 1.25)
	var passo := minf(tot.y / righe, alto * 1.4)
	var y0 := (tot.y - passo * righe) / 2
	var ordine := range(n)
	ordine.sort_custom(func(a, b): return float(caselle[a].ordine) < float(caselle[b].ordine))
	var out := caselle.duplicate()
	for pos in n:
		var riga := pos / cols
		var col := pos % cols
		if riga % 2 == 1:
			col = cols - 1 - col
		var k: Dictionary = caselle[ordine[pos]].duplicate()
		k.x = (col + 0.5) / cols
		k.y = (y0 + (riga + 0.5) * passo) / tot.y
		k.l = largo / tot.x
		k.h = alto / tot.y
		out[ordine[pos]] = k
	return out

## Una zona comune disegnata in scala dentro il centro (come _zona_ruotata): clic, pezzi, conte e riquadro tornano in
## coordinate del tavolo. Torna il riquadro della zona prima della scala, per misurare il comune al disegno dopo.
func _zona_in_scala(z: Dictionary, f: Font) -> Rect2:
	var c: Rect2 = (_posti_tav.centro as Rect2).grow(-14)   # le mappe disegnano un poco fuori dal loro riquadro
	z = _caselle_telefono(z, c)
	var b := _comune_dritto
	var m := Transform2D.IDENTITY
	if b.size.x > 0 and b.size.y > 0:
		var s := minf(minf(c.size.x / b.size.x, c.size.y / b.size.y), 1.25)
		m = Transform2D(0.0, Vector2(s, s), 0.0, c.get_center() - b.get_center() * s)
	var id := str(z.get("id", ""))
	var base0 := _base
	var n0 := _posti.size()
	var p0 := _pezzi_ora.size()
	var c0 := _conte.size()
	_rect_zona.erase(id)
	_zt = m
	_base = base0 * m
	Stile.trasf = _base
	draw_set_transform_matrix(_base)
	if fmod(float(z.get("rotazione", 0)), 360.0) == 0.0:
		_zona(z, f)
	else:
		_zona_ruotata(z, f)
	_zt = Transform2D.IDENTITY
	_base = base0
	Stile.trasf = _base
	draw_set_transform_matrix(_base)
	var s2 := m.get_scale().x
	for k in range(p0, _pezzi_ora.size()):
		_pezzi_ora[k].c = m * (_pezzi_ora[k].c as Vector2)
		_pezzi_ora[k].r = float(_pezzi_ora[k].r) * s2
	for k in range(c0, _conte.size()):
		_conte[k].r = m * (_conte[k].r as Rect2)
		_conte[k].carta = m * (_conte[k].carta as Rect2)
	var dritto := Rect2()
	for k in range(n0, _posti.size()):
		var ps: Dictionary = _posti[k]
		dritto = ps.rect if dritto.size == Vector2.ZERO else dritto.merge(ps.rect)
		if ps.has("poli"):
			ps["poli"] = m * (ps.poli as PackedVector2Array)
		ps["rect"] = m * (ps.rect as Rect2)
	if _rect_zona.has(id):
		dritto = _rect_zona[id] if dritto.size == Vector2.ZERO else dritto.merge(_rect_zona[id])
		_rect_zona[id] = m * (_rect_zona[id] as Rect2)
	if z.has("larghezza") and z.has("altezza") and dritto.size != Vector2.ZERO:   # mappe e plance disegnano tutto il riquadro dichiarato
		var dich := Vector2(float(z.larghezza) * size.x, float(z.altezza) * size.y)
		dritto = dritto.merge(Rect2(_pos(z) - dich / 2, dich))
	return dritto

var _scarto_rot := {}   # M37.1: id → centro del disegno meno ancora della zona
var _rot_dritto := {}   # M37.1: id → il riquadro della zona prima della rotazione (dal disegno di prima)
var _rot_corrente := {} # M37.1: la rotazione della zona che si sta disegnando (per le etichette dritte)

## Dove va un'etichetta di una zona ruotata: stessa posizione rispetto al riquadro ruotato (sotto resta sotto, sopra resta sopra).
func _fuori_ruota(rc: Dictionary, c: Vector2) -> Vector2:
	var r0: Rect2 = rc.R
	if r0.size.x <= 0 or r0.size.y <= 0:
		return rc.m * c
	var a := _contiene(rc.m * _angoli(r0))
	var x := a.get_center().x + (c.x - r0.get_center().x) * a.size.x / r0.size.x
	var y := a.position.y + (c.y - r0.position.y) * a.size.y / r0.size.y
	if c.y >= r0.end.y:
		y = a.end.y + (c.y - r0.end.y)
	elif c.y <= r0.position.y:
		y = a.position.y - (r0.position.y - c.y)
	return Vector2(x, y)

func _angoli(r: Rect2) -> PackedVector2Array:
	return PackedVector2Array([r.position, Vector2(r.end.x, r.position.y), r.end, Vector2(r.position.x, r.end.y)])

func _contiene(pol: PackedVector2Array) -> Rect2:
	var r := Rect2(pol[0], Vector2.ZERO)
	for p in pol:
		r = r.expand(p)
	return r

func _tocca(ps: Dictionary, pt: Vector2) -> bool:
	return (ps.rect as Rect2).has_point(pt) and (not ps.has("poli") or Geometry2D.is_point_in_polygon(pt, ps.poli))

func _pos(z: Dictionary) -> Vector2:
	if componenti != null and not disponi:   # M57.8c: mazzo e scarti stanno nelle zone del tappetino
		var sul = componenti.pos_zona(str(z.get("id", "")))
		if sul != null:
			return sul
	if _posti_tav.has("tel") and z.has("y_telefono"):
		return Vector2(float(z.get("x_telefono", 0.5)) * size.x, float(z.y_telefono) * size.y)
	return Vector2(float(z.get("x", 0.5)) * size.x, float(z.get("y", 0.5)) * size.y)

## M57.8c (richiesta 35 §6): una zona che accoglie il pezzo trascinato: bordo accento 2 px e accent-soft al 40%.
func _luce_meta(r: Rect2, raggio: float) -> void:
	if r.size == Vector2.ZERO:
		return
	var sbt := StyleBoxFlat.new()
	sbt.bg_color = Color(Stile.ui.accent_soft, 0.4)
	sbt.border_color = Stile.ui.accent
	sbt.set_border_width_all(2)
	sbt.set_corner_radius_all(int(raggio))
	sbt.anti_aliasing = true
	draw_style_box(sbt, r.grow(-1))

## M57.8c: la zona dove una mossa a tocco su una carta della tua mano la mette, provandola su una copia dello stato
## (anteprima, da principale.gd): la prima zona che dopo ha più carte. "" se non c'è o non si sa.
var anteprima := Callable()
func _meta_tocco(l: Dictionary) -> String:
	if componenti == null or not anteprima.is_valid() or str(_zone_id.get(str(l.get("zona", "")), {}).get("tipo", "")) != "mano":
		return ""
	var m := _mossa_per(l)
	if m.is_empty():
		return ""
	var dopo = anteprima.call(m)
	if not dopo is Dictionary:
		return ""
	for z in aspetto.get("zone", []):
		var id := str(z.get("id", ""))
		if id == str(l.zona) or str(z.get("tipo", "")) in ["mano", "mazzo"] or str(z.get("dati", "")) == "":
			continue
		var n_prima := _quante(_leggi(vista, str(z.dati)))
		if _quante(_leggi(dopo, str(z.dati))) > n_prima:
			return id
	return ""

static func _leggi(v, percorso: String):
	for parte in percorso.split("."):
		if v is Dictionary and v.has(parte):
			v = v[parte]
		else:
			return null
	return v

static func _quante(v) -> int:
	if v is Array:
		return (v as Array).size()
	return 0 if v == null or (v is Dictionary and (v as Dictionary).is_empty()) else 1

func _luce(r: Rect2, luogo: Dictionary, raggio := 0.0) -> void:
	var ruolo := _ruolo(luogo)
	if ruolo == "":
		return
	if bool(_trascina.get("mosso", false)):   # M57.8c (richiesta 35 §6): a metà trascinamento solo le mete, ferme
		if ruolo == "meta":
			_luce_meta(r, raggio)
		return
	var a := 0.6 + 0.4 * sin(_t * 5.0)
	var c := Color(Stile.ui.accent, a if ruolo != "meta" else 0.9)
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(Stile.ui.accent, 0.18 if _sopra == luogo else 0.0)
	sb.border_color = c
	sb.set_border_width_all(3)
	sb.set_corner_radius_all(int(raggio))
	sb.anti_aliasing = true
	draw_style_box(sb, r.grow(-1))

## Il tabellone del gioco (M8): aspetto.json → "tabellone": {"modello": "<id>"} risolto con il catalogo; vuoto se non c'è.
var componenti = null      # M57.8c: plance, tappetino e segnapunti (componenti.gd), null se il gioco non ne ha
var movimento_ridotto := false   # M57.8c: i segnalini del segnapunti saltano invece di scivolare
var punteggi: Array = []   # M6: i punti di ogni giocatore, per la cornice dei punti (li mette principale.gd)
var _tab_chiave = null
var _tab := {}
func _tabellone() -> Dictionary:
	var td = aspetto.get("tabellone")
	if not td is Dictionary:
		return {}
	if _tab_chiave != td:
		_tab_chiave = td
		_tab = load("res://nucleo/regole.gd").tabellone_completo(td)
	return _tab

## La zona su cui sta il tabellone: quella con "tabellone": true, altrimenti la prima zona luoghi, mappa, esagoni o griglia.
func _zona_tabellone() -> String:
	if _tabellone().is_empty():
		return ""
	for z in aspetto.get("zone", []):
		if bool(z.get("tabellone", false)):
			return str(z.get("id", ""))
	for z in aspetto.get("zone", []):
		if str(z.get("tipo", "")) in ["luoghi", "mappa", "esagoni", "griglia", "tracciato"]:
			return str(z.get("id", ""))
	return ""

## La base del tabellone sotto la sua zona: l'immagine del catalogo; finché manca, l'ambiente del tema consigliato (o di
## quello del gioco) scurito, oppure un cartone neutro. Il riquadro è quello della zona (dal disegno precedente).
func _base_tabellone(z: Dictionary, p: Vector2) -> void:
	var tb := _tabellone()
	var id := str(z.get("id", ""))
	var tot := Vector2(float(z.get("larghezza", 0.6)) * size.x, float(z.get("altezza", 0.5)) * size.y)
	var r: Rect2 = (_rect_zona[id] as Rect2) if _rect_zona.has(id) else Rect2(p - tot / 2, tot)
	r = r.grow(size.y * 0.02)
	var pts := Stile._punti_rett(r, 14)
	draw_colored_polygon(Stile._punti_rett(Rect2(r.position + Vector2(0, 6), r.size), 14), Color(0, 0, 0, 0.35))
	var tex := Stile.texture(str(tb.get("base", "")))
	var velo := 0.0
	if tex == null:
		var tema := str(tb.get("tema_consigliato", ""))
		tex = Stile.texture("res://temi/%s/ambiente.png" % tema) if tema != "" else null
		if tex == null:
			tex = Stile.da_tema("ambiente.png")
		velo = 0.45
	if tex:
		Stile._immagine_forma(self, tex, pts, r)
		if velo > 0:
			draw_colored_polygon(pts, Color(0, 0, 0, velo))
	else:
		Stile._poligono_sfumato(self, pts, Color("#5A4A36"), Color("#3A2E22"))
	draw_polyline(Stile._chiuso(pts), Color("#2A1E14"), 4.0, true)
	draw_polyline(Stile._chiuso(Stile._punti_rett(r.grow(-5), 10)), Color(Stile.PIANO_TESTO, 0.5), 1.5, true)

## M6: quante caselle ha la cornice dei punti attorno alla zona (come Root): "cornice_punti": N sulla zona, oppure il
## tabellone del catalogo con un tracciato "punti" in giro o sul bordo. Oltre 40 caselle si fa il giro più volte.
func _caselle_cornice(z: Dictionary) -> int:
	if z.has("cornice_punti"):
		return clampi(int(z.cornice_punti), 10, 60)
	if str(z.get("id", "")) != _zona_tabellone():
		return 0
	for t in _tabellone().get("tracciati_bordo", []):
		if t is Dictionary and str(t.get("tipo", "")) == "punti" and ("giro" in str(t.get("posizione", "")) or "bordo" in str(t.get("posizione", ""))):
			var a = t.get("a")
			return clampi(int(a) + 1 if (a is float or a is int) else 31, 10, 40)
	return 0

## La cornice dei punti: caselle numerate lungo il bordo della zona (in senso orario dall'angolo in alto a sinistra),
## ogni 5 un numero, e il segnalino di ogni giocatore sulla casella dei suoi punti (impilati se sono sulla stessa).
func _cornice_punti(r0: Rect2, n: int, f: Font) -> void:
	var c := clampf(minf(r0.size.x, r0.size.y) * 0.07, 18, 34)
	var r := r0.grow(c * 1.7)   # fuori dalla zona, con spazio per la sua etichetta
	var perimetro := 2.0 * (r.size.x + r.size.y)
	var passo := perimetro / n
	var punto := func(d: float) -> Vector2:
		d = fposmod(d, perimetro)
		if d < r.size.x:
			return r.position + Vector2(d, 0)
		d -= r.size.x
		if d < r.size.y:
			return Vector2(r.end.x, r.position.y + d)
		d -= r.size.y
		if d < r.size.x:
			return Vector2(r.end.x - d, r.end.y)
		return Vector2(r.position.x, r.end.y - (d - r.size.x))
	var lato := minf(c, passo * 0.92)
	for k in n:
		var q: Vector2 = punto.call(k * passo)
		var cella := Rect2(q - Vector2(lato, lato) / 2, Vector2(lato, lato))
		Stile._rett(self, cella, Color("#F2EAD8") if k % 5 else Color("#E2C46A"), 4)
		draw_rect(cella, Color("#3A2E22", 0.7), false, 1.0)
		if k % 5 == 0:
			_testo_centrato(f, str(k), q + Vector2(0, lato * 0.18), int(lato * 0.5), Color("#3A2E22"))
	var su := {}
	for g in punteggi.size():
		var pt := int(punteggi[g])
		var k := posmod(pt, n)
		var quanti := int(su.get(k, 0))
		su[k] = quanti + 1
		var q: Vector2 = punto.call(k * passo) + Vector2(quanti * lato * 0.22, -quanti * lato * 0.22)
		Stile.pezzo(self, q, lato * 0.36, {"forma": "segnalino", "colore": _colore_giocatore(g).to_html()})
		if pt >= n:
			_tag(q + Vector2(0, -lato * 0.7), "+%d" % (pt / n * n), f)   # ha già fatto un giro

## La zona sta sopra una base illustrata del catalogo: le caselle vuote la lasciano vedere (D6).
func _su_base(z: Dictionary) -> bool:
	return str(z.get("id", "")) == _zona_tabellone() and Stile.texture(str(_tabellone().get("base", ""))) != null

## Il bordo di una casella vuota sopra la base: su una base chiara (luminanza media > 0.7) inchiostro al 35%, se no il suo colore al 60%.
func _linea_vuota(col: Color) -> Color:
	var tex := Stile.texture(str(_tabellone().get("base", "")))
	Stile.velo(tex)   # calcola e tiene in cache la luminanza della base, una volta per immagine
	return Color("#0B0B0C", 0.35) if float(Stile._veli[tex]) > 0.7 else Color(col, 0.6)

func _zona(z: Dictionary, f: Font) -> void:
	var dc := _dim_carta()
	var p := _pos(z)
	var v = _valore(z)
	if str(z.get("id", "")) == _zona_tabellone():
		_base_tabellone(z, p)
		# su una mappa la base diventa il suo fondo (sopra lo stile della mappa, sotto città e tratte)
		if str(z.get("tipo", "")) == "mappa" and str(_tabellone().get("base", "")) != "" and not z.has("sfondo"):
			z = z.duplicate()
			z["sfondo"] = _tabellone().base
		# un tabellone a luoghi senza luoghi nelle regole mostra quelli d'esempio dei suoi spazi
		if str(z.get("tipo", "")) == "luoghi" and not (v is Array and not v.is_empty()):
			v = load("res://nucleo/regole.gd").luoghi_da_spazi(_tabellone().get("spazi", []))
	var et := str(z.get("etichetta", ""))
	var id := str(z.get("id", ""))
	match "impilata" if bool(z.get("impilata", false)) and v is Array else str(z.get("tipo", "")):
		"impilata":   # M42.5: le carte di un gruppo-pila, una sull'altra; doppio clic apre il ventaglio
			var dci := dc * float(z.get("scala", 1.0))
			var carte_i: Array = v
			var k_anim := clampf((Time.get_ticks_msec() / 1000.0 - float(_impila_anim.get("t0", -10.0))) / 0.15, 0.0, 1.0)
			for i in carte_i.size():
				var r := Rect2(p - dci / 2 + Vector2(i * 2, i * 2), dci)
				var da = (_impila_anim.get("da", {}) as Dictionary).get(chiave_carta(carte_i[i]))
				if da is Rect2 and k_anim < 1.0:   # scivola (150 ms, ease-out) dal posto in cui era
					var e := 1.0 - pow(1.0 - k_anim, 3.0)
					r = Rect2((da as Rect2).position.lerp(r.position, e), (da as Rect2).size.lerp(r.size, e))
				Stile.carta(self, r, carte_i[i])
				_posto({"zona": id, "indice": i}, r, carte_i[i])
			if k_anim < 1.0:
				queue_redraw.call_deferred()   # dentro _draw queue_redraw non vale
			var r_tot := Rect2(p - dci / 2, dci + Vector2(2, 2) * maxf(0, carte_i.size() - 1))
			_conte.append({"r": r_tot.grow(6), "n": carte_i.size(), "carta": r_tot})
			_rect_zona[id] = r_tot
			var cb := Vector2(r_tot.end.x - 12, r_tot.position.y + 12)   # il badge con il numero, come sul mazzo
			Stile._tondo(self, cb, 11, Color("#0B0B0C"), 1.0)
			Stile._tondo(self, cb, 9.5, Stile.PIANO_TESTO, 1.0)
			_testo_centrato(f, str(carte_i.size()), cb + Vector2(0, 5), 13, Color("#0B0B0C"))
		"mano":
			if str(z.get("di", "io")) == "io":
				if z.has("_alto"):   # M63: la mano nel tuo spazio, alta quanto la sua fascia
					dc = dc * minf(1.0, float(z._alto) / dc.y)
				var mano: Array = v[io] if v is Array and io < v.size() and v[io] is Array else []
				var passo := minf(dc.x * 1.08, size.x * 0.7 / maxf(1, mano.size()))
				var per_riga := mano.size()
				if z.has("_alto") and mano.size() > 1:   # nel tuo spazio la mano non esce dalla sua fascia (13 carte e più); se si vedrebbe solo un filo di carta, due righe
					var larga := float(z.larghezza) * size.x - dc.x
					if larga / (mano.size() - 1) < dc.x * 0.4:
						per_riga = ceili(mano.size() / 2.0)
					passo = minf(passo if per_riga == mano.size() else dc.x * 1.08, larga / maxf(1, per_riga - 1))
				for i in mano.size():
					var luogo := {"zona": id, "indice": i}
					var sopra := i < mano.size() - per_riga   # la prima riga, dietro
					var in_riga := mano.size() - per_riga if sopra else per_riga
					var j := i if sopra else i - (mano.size() - per_riga)
					var r := Rect2(p + Vector2((j - (in_riga - 1) / 2.0) * passo - dc.x / 2, -dc.y / 2 - (dc.y * 0.56 if sopra else 0.0)), dc)
					var ruolo := _ruolo(luogo)
					if ruolo != "":
						r.position.y -= dc.y * 0.08
					if _sopra == luogo and z.has("_alto"):   # M63 (richiesta 37 §3): al passaggio la carta sale di 24 px
						r.position.y -= 24.0
					elif _sopra == luogo and ruolo != "":
						r.position.y -= dc.y * 0.1
					if _stesso(luogo, _scelto):
						r.position.y -= dc.y * 0.2
					r = _in_volo(id, io, i, r)
					if _trascina.has("meta") and bool(_trascina.mosso) and _stesso(luogo, _scelto):
						_trascina["carta"] = mano[i]   # M57.8c: la carta trascinata segue il puntatore (_draw)
						continue
					Stile.carta(self, r, mano[i], ruolo != "" or _stesso(luogo, _scelto))
					_posto(luogo, Rect2(r.position, r.size + Vector2(0, dc.y * 0.3)), mano[i])
				_rect_zona[id] = Rect2(p - Vector2(passo * per_riga / 2.0 + dc.x / 2, dc.y / 2), Vector2(passo * per_riga + dc.x, dc.y))
			else:
				var altri := _altri()
				# con tanti giocatori le mani si stringono e si rimpiccioliscono per stare tutte sul tavolo
				var passo_g := minf(size.x * 0.28, size.x * 0.9 / maxf(1, altri.size()))
				var piccola := dc * 0.7 * clampf(passo_g / (size.x * 0.2), 0.45, 1.0)
				for k in altri.size():
					var g: int = altri[k]
					var mano: Array = v[g] if v is Array and g < v.size() and v[g] is Array else []
					var c := p + Vector2((k - (altri.size() - 1) / 2.0) * passo_g, 0)
					if z.has("_rects"):   # M63: la mano coperta al centro del tableau di quel giocatore
						if not z._rects.has(g):
							continue
						var rm: Rect2 = z._rects[g]
						c = rm.get_center()
						piccola = dc * minf(0.7, (rm.size.y - 8) / dc.y)
						passo_g = rm.size.x
					# carte scoperte degli altri (Hanabi): affiancate e leggibili; coperte: a ventaglio
					var scoperte := mano.any(func(c): return c is Dictionary and not bool(c.get("coperta", false)))
					if z.has("_rects") and not scoperte:   # M63 §3: ventaglio di dorsi, al massimo 5 + il numero, 40% della carta
						var pc := _dim_carta() * 0.4
						var vis := mini(5, mano.size())
						var cm: Vector2 = (z._rects[g] as Rect2).get_center()
						for i in vis:
							var rv := Rect2(cm + Vector2((i - (vis - 1) / 2.0) * pc.x * 0.42 - pc.x / 2, -pc.y / 2 + absf(i - (vis - 1) / 2.0) * 2.0), pc)
							Stile.carta(self, _in_volo(id, g, i, rv), {"coperta": true})
						if mano.size() > 0:
							var fb := Stile.font_ui(600)
							var cb := cm + Vector2((vis - 1) / 2.0 * pc.x * 0.42 + pc.x / 2 + 16, 0)
							draw_circle(cb, 13, Stile.ui.text)
							_testo_centrato(fb, str(mano.size()), cb + Vector2(0, 5), 14, Stile.ui.bg)
						continue
					var passo_c := minf(piccola.x * (1.06 if scoperte else 0.55), passo_g * 0.9 / maxf(1, mano.size()))
					for i in mano.size():
						var rc := Rect2(c + Vector2((i - (mano.size() - 1) / 2.0) * passo_c - piccola.x / 2, -piccola.y / 2), piccola)
						Stile.carta(self, _in_volo(id, g, i, rc), mano[i] if mano[i] is Dictionary else {"coperta": true})
					if not z.has("_in_posto"):   # M63: nello spazio il nome è già sull'etichetta
						_targa_giocatore(f, g, c + Vector2(0, piccola.y / 2 + 22), 16 if altri.size() < 5 else 13)
				_rect_zona[id] = Rect2(p - Vector2(size.x * 0.15, dc.y * 0.4), Vector2(size.x * 0.3, dc.y * 0.8))
		"mazzo":
			var n := (v as Array).size() if v is Array else int(v) if v != null else 0
			for i in mini(6, ceili(n / 6.0)):
				Stile.carta(self, Rect2(p - dc / 2 + Vector2(-i * 1.5, -i * 1.5), dc), {"coperta": true})
			if n == 0:
				draw_rect(Rect2(p - dc / 2, dc), Color(1, 1, 1, 0.15), false, 2.0)
			var luogo_m := {"zona": id, "indice": 0}
			_luce(Rect2(p - dc / 2, dc), luogo_m, dc.x * 0.08)
			_posto(luogo_m, Rect2(p - dc / 2, dc))
			if _etichetta_su(Rect2(p - dc / 2, dc)):   # M57.8d: sul tavolo stretto basta il numero sul mazzo
				_testo_centrato(f, "%s · %d" % [tr(et), n] if et != "" else str(n), p + Vector2(0, dc.y / 2 + 26), 17, Stile.PIANO_TENUE)
			_rect_zona[id] = Rect2(p - dc / 2, dc)
			_conte.append({"r": Rect2(p - dc / 2, dc).grow(6), "n": n, "carta": Rect2(p - dc / 2, dc)})
		"carta":
			dc = dc * float(z.get("scala", 1.0))
			# richiesta 16 (Uno): "colore" = il colore attivo (anello attorno alla pila), "verso" = 1 o -1 (freccia del giro)
			var col_att = _da_zona(z, "colore")
			if col_att != null and str(col_att) != "":
				Stile._bordo(self, Rect2(p - dc / 2, dc).grow(9), Color(str(col_att)), dc.x * 0.09 + 6, 5)
			if v is Dictionary and not v.is_empty():
				Stile.carta(self, Rect2(p - dc / 2, dc), v)
			var verso = _da_zona(z, "verso")
			if verso != null:
				var rv := dc.y * 0.78
				var a0 := -PI * 0.15 if int(verso) >= 0 else PI * 1.15
				var a1 := PI * 0.35 if int(verso) >= 0 else PI * 0.65
				draw_arc(p, rv, a0, a1, 24, Stile.PIANO_TESTO, 4.0, true)
				var punta := p + Vector2(cos(a1), sin(a1)) * rv
				var tang := Vector2(-sin(a1), cos(a1)) * (1.0 if int(verso) >= 0 else -1.0)
				draw_colored_polygon(PackedVector2Array([punta + tang * 12, punta - tang * 2 + tang.orthogonal() * 8, punta - tang * 2 - tang.orthogonal() * 8]), Stile.PIANO_TESTO)
			if et != "" and _etichetta_su(Rect2(p - dc / 2, dc)):
				_testo_centrato(f, et, p + Vector2(0, dc.y / 2 + 26), 17, Stile.PIANO_TENUE)
			_rect_zona[id] = Rect2(p - dc / 2, dc)
		"davanti":
			# richiesta 16: davanti a ogni giocatore una fila di carte scoperte (scarti di Love Letter, stalla di Unstable
			# Unicorns, carte girate di Flip 7 con la somma se "somma": true). dati: [carte di 0, carte di 1, …]; io in fondo.
			var chi_d: Array = _altri() + [io]
			var righe: Dictionary = z.get("_righe", {})   # M63: una fila nello spazio di ogni giocatore
			var h_riga := minf(dc.y * 0.62 + 30, float(z.get("altezza", 0.6)) * size.y / maxf(1, chi_d.size()))
			if not righe.is_empty():
				h_riga = minf(dc.y * 0.62 + 30, righe.values().map(func(r): return (r as Rect2).size.y + 14).min())
			var dcd := Vector2(dc.x, dc.y) * ((h_riga - 30) / dc.y)
			var x_ini := p.x - float(z.get("larghezza", 0.6)) * size.x / 2
			var tutte_r := Rect2()
			for k in chi_d.size():
				var g: int = chi_d[k]
				var fila_g: Array = v[g] if v is Array and g < v.size() and v[g] is Array else []
				var yc := p.y + (k - (chi_d.size() - 1) / 2.0) * h_riga
				if not righe.is_empty():
					if not righe.has(g):
						continue
					var rr: Rect2 = righe[g]
					x_ini = rr.position.x
					yc = rr.get_center().y - 2
					tutte_r = rr if tutte_r.size == Vector2.ZERO else tutte_r.merge(rr)
					for i in fila_g.size():   # il nome è già sull'etichetta dello spazio
						var rc_s := Rect2(Vector2(x_ini + i * minf(dcd.x * 0.78, (rr.size.x - dcd.x) / maxf(1, fila_g.size() - 1)), yc - dcd.y / 2), dcd)
						var luogo_s := {"zona": id, "indice": i, "g": g}
						Stile.carta(self, rc_s, fila_g[i] if fila_g[i] is Dictionary else {"titolo": str(fila_g[i])}, _ruolo(luogo_s) != "")
						_posto(luogo_s, rc_s, fila_g[i])
					if g != io and fila_g.any(func(c): return c is Dictionary and bool(c.get("coperta", false))):   # §3
						draw_string(f, Vector2(x_ini, minf(yc + dcd.y / 2 + 16, rr.end.y + 8)), tr("Solo %s la vede") % _nome(g), HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Stile.ui.muted)
					continue
				draw_string(f, Vector2(x_ini, yc - dcd.y / 2 - 6), _nome(g), HORIZONTAL_ALIGNMENT_LEFT, -1, 14, Color(Stile.PIANO_TESTO, 0.5 if _segno_g(g) in ["fuori", "eliminato"] else 0.9))
				if _segno_g(g) == "protetto":
					var wp := f.get_string_size("protetto", HORIZONTAL_ALIGNMENT_LEFT, -1, 12).x + 30
					_tag(Vector2(x_ini + f.get_string_size(_nome(g), HORIZONTAL_ALIGNMENT_LEFT, -1, 14).x + 10 + wp / 2, yc - dcd.y / 2 - 11), Lingua.t("protetto"), f, true)
				for i in fila_g.size():
					var rc := Rect2(Vector2(x_ini + i * dcd.x * 0.78, yc - dcd.y / 2 + 4), dcd)
					var luogo_d := {"zona": id, "indice": i, "g": g}
					Stile.carta(self, rc, fila_g[i] if fila_g[i] is Dictionary else {"titolo": str(fila_g[i])}, _ruolo(luogo_d) != "")
					_posto(luogo_d, rc, fila_g[i])
				if bool(z.get("somma", false)):
					var tot_s := 0
					for c in fila_g:
						tot_s += int(c.get("valore", 0)) if c is Dictionary else 0
					var xs := x_ini + maxf(1, fila_g.size() - 1) * dcd.x * 0.78 + dcd.x + 30
					var ts := "= %d" % tot_s
					var mono_s := Stile.font_mono(500)
					var ws := maxf(36.0, mono_s.get_string_size(ts, HORIZONTAL_ALIGNMENT_LEFT, -1, 15).x + 20)
					Stile._rett(self, Rect2(Vector2(xs - 12, yc - 10), Vector2(ws, 26)), Stile.PIANO_PANNELLO, 13)
					draw_string(mono_s, Vector2(xs - 2, yc + 8), ts, HORIZONTAL_ALIGNMENT_LEFT, -1, 15, Stile.PIANO_TESTO)
			_rect_zona[id] = tutte_r if not righe.is_empty() else Rect2(Vector2(x_ini, p.y - h_riga * chi_d.size() / 2), Vector2(float(z.get("larghezza", 0.6)) * size.x, h_riga * chi_d.size()))
		"nemico":
			# richiesta 16 (Regicide): il nemico al centro, una carta grande con vita e attacco che scendono, sopra il castello
			var dn := dc * float(z.get("scala", 1.35))
			var castello := int(_da_zona(z, "castello")) if _da_zona(z, "castello") != null else 0
			for i in mini(5, ceili(castello / 3.0)):
				Stile.carta(self, Rect2(p - dn / 2 + Vector2(6 + i * 2, -6 - i * 2), dn), {"coperta": true})
			if v is Dictionary and not v.is_empty():
				Stile.carta(self, Rect2(p - dn / 2, dn), v.get("carta", v) if v.get("carta") is Dictionary else v)
				if v.has("vita"):
					Stile._gettone(self, f, p + Vector2(-dn.x / 2, dn.y * 0.36), dn.x * 0.17, Color("#B8392E"), str(v.vita), 1.0)
					_testo_centrato(f, Lingua.t("vita"), p + Vector2(-dn.x / 2, dn.y * 0.36 + dn.x * 0.32), 12, Stile.PIANO_TENUE)
				if v.has("attacco"):
					Stile._gettone(self, f, p + Vector2(dn.x / 2, dn.y * 0.36), dn.x * 0.17, Stile.CARTA_SCURA, str(v.attacco), 1.0)
					_testo_centrato(f, Lingua.t("attacco"), p + Vector2(dn.x / 2, dn.y * 0.36 + dn.x * 0.32), 12, Stile.PIANO_TENUE)
			_testo_centrato(f, (et + " · " if et != "" else "") + Lingua.t("%d nel castello") % castello, p + Vector2(0, dn.y / 2 + 28), 15, Stile.PIANO_TENUE)
			_rect_zona[id] = Rect2(p - dn / 2, dn)
		"fiche":
			# richiesta 16 (The Gang): fiche da poker con da 1 a 6 stelle. dati: [{stelle, colore, giocatore?}]
			var fiche: Array = v if v is Array else []
			var rf := clampf(dc.x * 0.32, 16, 30)
			for i in fiche.size():
				var fi: Dictionary = fiche[i] if fiche[i] is Dictionary else {"stelle": int(fiche[i])}
				var c := p + Vector2((i - (fiche.size() - 1) / 2.0) * rf * 2.5, 0)
				var luogo_fi := {"zona": id, "indice": i}
				_fiche(c, rf, fi, _ruolo(luogo_fi) != "")
				_posto(luogo_fi, Rect2(c - Vector2(rf, rf), Vector2(rf, rf) * 2), fi)
			if et != "":
				_testo_centrato(f, et, p + Vector2(0, rf + 24), 15, Stile.PIANO_TENUE)
			_rect_zona[id] = Rect2(p - Vector2(rf * 1.25 * maxf(1, fiche.size()), rf), Vector2(rf * 2.5 * maxf(1, fiche.size()), rf * 2))
		"cerchio":
			_cerchio(z, v, p, f)
		"piramide_carte":
			_piramide_carte(z, v, p, f)
		"inseguimento":
			_inseguimento(z, v, p, f)
		"tessere_fila":
			_tessere_fila(z, v, p, f)
		"borsa":
			_borsa(z, v, p, f)
		"anello_tessere":
			_anello_tessere(z, v, p, f)
		"combattimento":
			_combattimento(z, v, p, f)
		"taccuino":
			_taccuino(z, v, p, f)
		"tabella":
			_tabella(z, v, p, f)
		"fila":
			var carte: Array = _evento.get("carte", []) if not _evento.is_empty() and str(_evento.get("zona", "")) == id else (v if v is Array else [])
			var scala := float(z.get("scala", 1.0))
			var dcf := dc * scala
			# "attuali": N → due righe, le prime N carte (comprabili) sopra e le altre (il futuro) sotto, più piccole
			var attuali := int(z.get("attuali", 0))
			# "monete": chiave dello stato con le monete lasciate su ogni posto (Small World, Century)
			var monete = vista.get(str(z.get("monete", "")), []) if z.has("monete") else []
			# M22: una carta tappata è di lato, quindi occupa l'altezza in larghezza: il passo della fila ne tiene conto
			var xs_f := []
			var tot_f := 0.0
			for c in carte:
				var lw: float = dcf.y if c is Dictionary and bool(c.get("tappata", false)) else dcf.x
				xs_f.append(tot_f + lw / 2)
				tot_f += lw + dcf.x * 0.12
			# telefono in verticale: più di 6 carte in una riga non si leggono, vanno su due righe
			var due_righe: bool = attuali == 0 and carte.size() > 6 and _posti_tav.has("tel") and not _posti_tav.tel.sinistra and _da_zona(z, "divisore") == null
			var n_sopra := ceili(carte.size() / 2.0)
			for i in carte.size():
				var luogo_f := {"zona": id, "indice": i}
				var r := Rect2(p + Vector2(float(xs_f[i]) - (tot_f - dcf.x * 0.12) / 2 - dcf.x / 2, -dcf.y / 2), dcf)
				if due_righe:
					var giu := i >= n_sopra
					var n_r := carte.size() - n_sopra if giu else n_sopra
					var alta := dcf.y + dcf.x * (0.75 if z.has("coppie") else 0.3)
					r.position = p + Vector2(((i - n_sopra if giu else i) - (n_r - 1) / 2.0) * dcf.x * 1.12 - dcf.x / 2, -dcf.y / 2 + (alta / 2 if giu else -alta / 2))
				if attuali > 0:
					var futuro := i >= attuali
					var n_riga := attuali if not futuro else carte.size() - attuali
					var j := i if not futuro else i - attuali
					var dr := dcf * (0.75 if futuro else 1.0)
					r = Rect2(p + Vector2((j - (n_riga - 1) / 2.0) * dr.x * 1.12 - dr.x / 2, (-dcf.y * 0.58 if not futuro else dcf.y * 0.62) - dr.y / 2), dr)
					if futuro and i == attuali:
						draw_string(f, Vector2(r.position.x - 70, r.get_center().y + 6), Lingua.t("futuro"), HORIZONTAL_ALIGNMENT_LEFT, -1, 14, Stile.PIANO_TENUE)
				if _ingresso.get("zona", "") == id and int(_ingresso.get("indice", -1)) == i and _p < 1.0:
					r.position = (_ingresso.da as Vector2).lerp(r.position, _p)
				if _sopra == luogo_f and _ruolo(luogo_f) != "":
					r.position.y -= dcf.y * 0.06
				Stile.carta(self, r, carte[i], _ruolo(luogo_f) != "", 0.7 if attuali > 0 and i >= attuali else 1.0)
				if str(_ingresso.get("zona", "")) == id and int(_ingresso.get("indice", -1)) == i:
					_alone(r, float(_ingresso.get("t0", -10.0)))
				_posto(luogo_f, r, carte[i])
				# coppie (Cascadia): sotto ogni carta il pezzo che si prende insieme a lei
				var coppie = _da_zona(z, "coppie")
				if coppie is Array and i < coppie.size() and coppie[i] != null:
					_contenuto(coppie[i], Vector2(r.get_center().x, r.end.y + dcf.x * 0.32), dcf.x * 0.5, false, luogo_f)
				# costi per posizione (Concordia): il costo in più di quel posto, in una moneta sull'angolo
				var costi = _da_zona(z, "costi")
				if costi is Array and i < costi.size() and str(costi[i]) != "" and str(costi[i]) != "0":
					Stile._gettone(self, f, r.position + Vector2(dcf.x * 0.12, -dcf.x * 0.05), dcf.x * 0.16, Color("#D9B44A"), str(costi[i]), 1.0, "moneta")
				var soglie = vista.get(str(z.get("soglie", "")), []) if z.has("soglie") else []
				if soglie is Array and i < soglie.size() and soglie[i] is Array and soglie[i].size() == 2:
					# il mazzo avanza a soglia (atto di Arkham: N indizi; piano: N segnalini destino)
					var fatto := float(soglie[i][0]) / maxf(1.0, float(soglie[i][1]))
					var barra := Rect2(Vector2(r.position.x, r.end.y + 6), Vector2(r.size.x, 8))
					Stile._rett(self, barra, Color(0, 0, 0, 0.4), 4)
					Stile._rett(self, Rect2(barra.position, Vector2(barra.size.x * clampf(fatto, 0, 1), 8)), Stile.PIANO_TESTO, 4)
					_testo_centrato(f, "%d / %d" % [int(soglie[i][0]), int(soglie[i][1])], Vector2(r.get_center().x, barra.end.y + 15), 13, Stile.PIANO_TESTO)
				if monete is Array and i < monete.size() and int(monete[i]) > 0:
					for k in mini(int(monete[i]), 6):
						Stile.pezzo(self, Vector2(r.get_center().x, r.end.y + 12 - k * 3), 10, {"forma": "moneta", "colore": "#D9B44A"})
					_testo_centrato(f, str(monete[i]), Vector2(r.get_center().x + 18, r.end.y + 17), 14, Stile.PIANO_TESTO)
			# divisore (Lost Ruins of Arnak): una linea che divide la fila in due mercati, prima della carta di indice N
			var divisore = _da_zona(z, "divisore")
			if divisore != null and int(divisore) > 0 and int(divisore) < carte.size():
				var xd := p.x + (int(divisore) - 0.5 - (carte.size() - 1) / 2.0) * dcf.x * 1.12
				draw_line(Vector2(xd, p.y - dcf.y * 0.62), Vector2(xd, p.y + dcf.y * 0.62), Stile.PIANO_TESTO, 4.0, true)
				Stile._tondo(self, Vector2(xd, p.y - dcf.y * 0.62), 8, Stile.PIANO_TESTO, 1.0)
			var per_f := maxf(1, n_sopra if due_righe else carte.size())
			var alto_f := dcf.y * 2 + dcf.x * (0.75 if z.has("coppie") else 0.3) if due_righe else dcf.y
			if carte.is_empty() and et != "":
				_testo_centrato(f, et, p, 18, Color(1, 1, 1, 0.25))
			elif et != "":
				_testo_centrato(f, et, p + Vector2(0, -alto_f / 2 - 12), 16, Stile.PIANO_TENUE)
			_rect_zona[id] = Rect2(p - Vector2(dcf.x * 1.12 * per_f / 2, alto_f / 2), Vector2(dcf.x * 1.12 * per_f, alto_f))
		"pila":
			var chi := [io] if str(z.get("di", "io")) == "io" else _altri()
			for k in chi.size():
				var g: int = chi[k]
				var pila: Array = v[g] if v is Array and g < v.size() and v[g] is Array else []
				var c := p + Vector2(0, k * dc.y * 0.9)
				var piccola := dc * 0.72
				if pila.is_empty():
					draw_rect(Rect2(c - piccola / 2, piccola), Color(1, 1, 1, 0.15), false, 2.0)
				for i in mini(5, ceili(pila.size() / 4.0)):
					Stile.carta(self, Rect2(c - piccola / 2 + Vector2(i * 2, -i * 2), piccola), {"coperta": true})
				if _etichetta_su(Rect2(c - piccola / 2, piccola)):   # M57.8d: sul tavolo stretto resta il numero sulla pila
					_testo_centrato(f, (et + " · " if et != "" else "") + Lingua.t("%d carte") % pila.size(), c + Vector2(0, piccola.y / 2 + 24), 16, Stile.PIANO_TENUE)
				_conte.append({"r": Rect2(c - piccola / 2, piccola).grow(6), "n": pila.size(), "carta": Rect2(c - piccola / 2, piccola)})
			_rect_zona[id] = Rect2(p - dc * 0.4, dc * 0.8)
		"colonne":
			# le carte giocate in colonne per colore, sovrapposte: di ognuna si vede la fascia in alto (7 Wonders).
			# dati: le carte di un giocatore (con "di": "io" quelle di chi guarda); clic su una carta = {zona, indice}
			var tutte: Array = (v[io] if v is Array and io < v.size() and v[io] is Array and str(z.get("di", "")) == "io" else v) if v is Array else []
			var gruppi := {}
			for i in tutte.size():
				var cc = tutte[i]
				var k := str(cc.get("colore", "#888888")) if cc is Dictionary else "#888888"
				if not gruppi.has(k):
					gruppi[k] = []
				gruppi[k].append(i)
			var sc := float(z.get("scala", 0.8))
			var dcc := dc * sc
			# la fascia che resta scoperta è quella con il nome: in alto nelle carte grandi, in basso in quelle piccole (sotto i
			# 120 px il nome sta in fondo), che allora si impilano verso l'alto
			var in_su := dcc.x < 120
			var fascia := dcc.y * (0.42 if in_su else 0.2)
			var chiavi := gruppi.keys()
			for gi in chiavi.size():
				var x := p.x + (gi - (chiavi.size() - 1) / 2.0) * dcc.x * 1.1 - dcc.x / 2
				var idx: Array = gruppi[chiavi[gi]]
				for j in idx.size():
					var luogo_c := {"zona": id, "indice": idx[j]}
					var r := Rect2(Vector2(x, p.y - dcc.y / 2 + (-j if in_su else j) * fascia), dcc)
					Stile.carta(self, r, tutte[idx[j]], _ruolo(luogo_c) != "")
					var scoperta := r if j == idx.size() - 1 else (Rect2(Vector2(r.position.x, r.end.y - fascia), Vector2(r.size.x, fascia)) if in_su else Rect2(r.position, Vector2(r.size.x, fascia)))
					_posto(luogo_c, scoperta, tutte[idx[j]])
			if et != "":
				_testo_centrato(f, et, p + Vector2(0, dcc.y / 2 + 24 if in_su else -dcc.y / 2 - 12), 16, Stile.PIANO_TENUE)
			_rect_zona[id] = Rect2(p - Vector2(dcc.x * 1.1 * maxf(1, chiavi.size()) / 2, dcc.y / 2), Vector2(dcc.x * 1.1 * maxf(1, chiavi.size()), dcc.y * 2))
			# il riquadro vero delle carte disegnate (le colonne escono dal riquadro della zona): il badge va sul loro angolo
			var carte_r := Rect2()
			for ps in _posti:
				if str(ps.get("zona_disegno", ps.luogo.get("zona", ""))) == id:
					carte_r = ps.rect if carte_r.size == Vector2.ZERO else carte_r.merge(ps.rect)
			if carte_r.size == Vector2.ZERO:
				carte_r = _rect_zona[id]
			_conte.append({"r": carte_r, "n": tutte.size(), "carta": carte_r})
		"presa":
			# il tavolo dei giochi di prese (The Crew): al centro una carta per giocatore, ognuna dal lato di chi l'ha giocata
			# (chi guarda in basso); davanti a ogni giocatore le missioni (chiave "missioni") e la carta di comunicazione con
			# il gettone alta / bassa / unica (chiave "comunicazione": [{carta, segno}]). dati: [carta o null per giocatore]
			var n_g: int = maxi(1, (vista.get("giocatori", []) as Array).size())
			var presa: Array = v if v is Array else []
			var missioni = vista.get(str(z.get("missioni", "")), []) if z.has("missioni") else []
			var comunic = vista.get(str(z.get("comunicazione", "")), []) if z.has("comunicazione") else []
			var dp := dc * float(z.get("scala", 0.8))
			var rx := float(z.get("larghezza", 0.4)) * size.x / 2
			var ry := float(z.get("altezza", 0.5)) * size.y / 2
			draw_colored_polygon(Stile._ellisse(p, rx, ry), Color(0, 0, 0, 0.18))
			for g in n_g:
				var k := (g - io + n_g) % n_g
				var ang := PI / 2 + TAU * k / n_g   # chi guarda in basso, gli altri in senso orario
				var dir := Vector2(cos(ang), sin(ang))
				var c_presa := p + dir * Vector2(dp.x * 1.3, dp.y * 0.78)   # a croce attorno al centro: le carte non si toccano
				var luogo_p := {"zona": id, "indice": g}
				if g < presa.size() and presa[g] is Dictionary:
					Stile.carta(self, Rect2(c_presa - dp / 2, dp), presa[g], _ruolo(luogo_p) != "")
				else:
					Stile._bordo(self, Rect2(c_presa - dp / 2, dp), Color(1, 1, 1, 0.15), dp.x * 0.08, 2)
				_posto(luogo_p, Rect2(c_presa - dp / 2, dp))
				# missioni e comunicazione davanti al giocatore, verso il bordo
				var davanti := p + dir * Vector2(rx * 0.86, ry * 0.86)
				var mini_c := dp * 0.62
				var mis: Array = missioni[g] if missioni is Array and g < missioni.size() and missioni[g] is Array else []
				for i in mis.size():
					var rm := Rect2(davanti + Vector2((i - (mis.size() - 1) / 2.0) * mini_c.x * 1.08 - mini_c.x / 2, -mini_c.y / 2), mini_c)
					Stile.carta(self, rm, mis[i])
				var com = comunic[g] if comunic is Array and g < comunic.size() else null
				if com is Dictionary and com.get("carta") is Dictionary:
					var rc := Rect2(davanti + Vector2(mini_c.x * (mis.size() / 2.0 + 0.8), -mini_c.y / 2), mini_c)
					Stile.carta(self, rc, com.carta)
					var segno := str(com.get("segno", ""))
					var qg := Vector2(rc.get_center().x, rc.position.y + (rc.size.y * 0.15 if segno == "alta" else rc.size.y * 0.85 if segno == "bassa" else rc.size.y * 0.5))
					Stile._tondo(self, qg, mini_c.x * 0.2, Color("#2E9E9E"), 1.0)
					_testo_centrato(f, {"alta": "▲", "bassa": "▼"}.get(segno, "●"), qg + Vector2(0, 5), int(mini_c.x * 0.22), Stile.PIANO_TESTO)
				if k != 0:
					_testo_centrato(f, _nome(g), davanti + Vector2(0, -mini_c.y / 2 - 10) * (1 if dir.y <= 0 else -1), 14, Stile.PIANO_TENUE)
			if et != "":
				_testo_centrato(f, et, p + Vector2(0, -ry - 10), 16, Stile.PIANO_TENUE)
			_rect_zona[id] = Rect2(p - Vector2(rx, ry), Vector2(rx, ry) * 2)
		"mercato_righe":
			# il mercato a righe (Great Western Trail): posti che si riempiono in ordine, riga dopo riga; quando una riga è
			# piena scatta il suo evento. per_riga, eventi: {"riga": "testo"}; dati: i pezzi già nel mercato, in ordine
			var per_riga := maxi(1, int(z.get("per_riga", 3)))
			var righe := maxi(1, int(z.get("righe", 4)))
			var pezzi_m: Array = v if v is Array else []
			var eventi: Dictionary = z.get("eventi", {})
			var lato := minf(float(z.get("altezza", 0.6)) * size.y / righe, float(z.get("larghezza", 0.3)) * size.x / (per_riga + 2.5))
			var o := p - Vector2((per_riga + 2.5) * lato, righe * lato) / 2
			for ri in righe:
				var piena := pezzi_m.size() >= (ri + 1) * per_riga
				for k in per_riga:
					var i := ri * per_riga + k
					var rc := Rect2(o + Vector2(k * lato, ri * lato), Vector2(lato, lato)).grow(-3)
					Stile._rett(self, rc, Color(1, 1, 1, 0.1), lato * 0.15)
					Stile._bordo(self, rc, Color(1, 1, 1, 0.3), lato * 0.15)
					var luogo_m := {"zona": id, "indice": i}
					if i < pezzi_m.size() and pezzi_m[i] != null:
						_contenuto(pezzi_m[i], rc.get_center(), lato * 0.8, false, luogo_m)
					_posto(luogo_m, rc)
				if eventi.has(str(ri)):
					var ev := Rect2(o + Vector2(per_riga * lato + 6, ri * lato + 4), Vector2(lato * 2.4, lato - 8))
					Stile._rett(self, ev, Stile.PIANO_TESTO if piena else Color(0, 0, 0, 0.35), 8)
					_testo_centrato(f, str(eventi[str(ri)]), ev.get_center() + Vector2(0, 5), int(clampf(lato * 0.24, 10, 14)), Stile.CARTA_SCURA if piena else Stile.PIANO_TESTO)
			if et != "":
				_testo_centrato(f, et, Vector2(p.x, o.y - 10), 16, Stile.PIANO_TENUE)
			_rect_zona[id] = Rect2(o, Vector2((per_riga + 2.5) * lato, righe * lato))
		"battaglia":
			# la zona di battaglia (Dune: Imperium): al centro le truppe di ognuno, sotto il tracciato della forza e i premi
			# per il 1°, 2° e 3°. dati: {truppe: [n per giocatore], forza: [n per giocatore]}; premi: ["…", "…", "…"]
			var bt: Dictionary = v if v is Dictionary else {}
			var truppe: Array = bt.get("truppe", [])
			var forza: Array = bt.get("forza", [])
			# le truppe in blocchi per giocatore, sotto il segnalino del suo colore; l'ovale si misura sulle truppe
			var rc := 8.0   # raggio del cubetto (~14 px)
			var passo_c := rc * 2.3
			var largo_b := passo_c * 3 + 16
			var righe_max := 1
			for t_g in truppe:
				righe_max = maxi(righe_max, ceili(mini(int(t_g), 12) / 3.0))
			var rx := maxf(largo_b * truppe.size() / 2.0 + 24, 90)
			var ry := (passo_c * righe_max + 30) / 2.0 + 14
			draw_colored_polygon(Stile._ellisse(p, rx, ry), Color(0, 0, 0, 0.3))
			var anello := Stile._ellisse(p, rx - 3, ry - 3)
			anello.append(anello[0])
			draw_polyline(anello, Color("#B32A22", 0.7), 3.0, true)
			for g in truppe.size():
				var cx := p.x + (g - (truppe.size() - 1) / 2.0) * largo_b
				var y0 := p.y - (passo_c * righe_max + 30) / 2.0
				Stile._tondo(self, Vector2(cx, y0 + 8), 8, _colore_giocatore(g), 1.0)
				for k in mini(int(truppe[g]), 12):
					Stile.pezzo(self, Vector2(cx + (k % 3 - 1) * passo_c, y0 + 30 + (k / 3) * passo_c), rc, {"forma": "cubo", "colore": _colore_giocatore(g).to_html()})
			# il tracciato della forza con la scala: tacche ogni 5, 0 e il massimo agli estremi
			var lt := float(z.get("larghezza", 0.4)) * size.x
			var y_t := p.y + ry + 30
			var max_f := int(z.get("forza_max", 20))
			var x0 := p.x - lt / 2
			Stile._rett(self, Rect2(Vector2(x0, y_t - 8), Vector2(lt, 16)), Color(0, 0, 0, 0.35), 8)
			for tk in range(0, max_f + 1, 5 if max_f > 10 else 1):
				var xt := x0 + lt * tk / float(max_f)
				draw_line(Vector2(xt, y_t + 8), Vector2(xt, y_t + 13), Stile.PIANO_TENUE, 1.5)
				_testo_centrato(f, str(tk), Vector2(xt, y_t + 25), 10, Stile.PIANO_TENUE)
			for g in forza.size():
				var x := x0 + lt * clampf(float(forza[g]) / max_f, 0, 1)
				Stile._tondo(self, Vector2(x, y_t), 9, _colore_giocatore(g), 1.0)
				_testo_centrato(f, str(forza[g]), Vector2(x, y_t - 14), 11, Stile.PIANO_TESTO)
			# i premi in una riga a parte, in ordine, ognuno con il segnalino di chi lo vince adesso
			var ordine_f := range(forza.size())
			ordine_f.sort_custom(func(a, b): return float(forza[a]) > float(forza[b]))
			var premi_b: Array = z.get("premi", [])
			var y_p := y_t + 50
			for k in premi_b.size():
				var xp := p.x + (k - (premi_b.size() - 1) / 2.0) * lt / 3
				var testo_p := "%d° %s" % [k + 1, str(premi_b[k])]
				var wp := f.get_string_size(testo_p, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x
				if k < ordine_f.size() and float(forza[ordine_f[k]]) > 0:
					Stile._tondo(self, Vector2(xp - wp / 2 - 12, y_p - 4), 7, _colore_giocatore(ordine_f[k]), 1.0)
				_testo_centrato(f, testo_p, Vector2(xp + 4, y_p), 13, Stile.PIANO_TESTO if k == 0 else Stile.PIANO_TENUE)
			if et != "":
				_testo_centrato(f, et, Vector2(p.x, y_p + 28), 16, Stile.PIANO_TENUE)
			_rect_zona[id] = Rect2(Vector2(minf(p.x - rx, x0), p.y - ry), Vector2(maxf(rx * 2, lt), ry + 30 + 70))
		"parametri":
			# i parametri globali (Terraforming Mars: temperatura, ossigeno, oceani): barre verticali con le tacche e il
			# segnalino. parametri: [{nome, da, a, passo, colore, unita}]; dati: {nome: valore}
			var defs: Array = z.get("parametri", [])
			var vals: Dictionary = v if v is Dictionary else {}
			var h_b := float(z.get("altezza", 0.6)) * size.y
			var passo_b := float(z.get("larghezza", 0.24)) * size.x / maxf(1, defs.size())
			var dim_nomi := 13   # una misura sola per tutti i nomi: la più grande che fa stare ognuno sotto la sua colonna
			for pd in defs:
				dim_nomi = mini(dim_nomi, Stile._adatta(f, str(pd.get("nome", "")), passo_b * 0.92, 13))
			for k in defs.size():
				var pd: Dictionary = defs[k]
				var x := p.x + (k - (defs.size() - 1) / 2.0) * passo_b
				var rb := Rect2(Vector2(x - 11, p.y - h_b / 2), Vector2(22, h_b))
				var col_b := Color(str(pd.get("colore", "#C0392B")))
				Stile._rett(self, rb.grow(3), Color(0, 0, 0, 0.35), 8)
				Stile._poligono_sfumato(self, Stile._punti_rett(rb, 6), col_b.lightened(0.25), col_b.darkened(0.3))
				var da := float(pd.get("da", 0))
				var a := float(pd.get("a", 10))
				var tacche := maxi(1, int(round((a - da) / float(pd.get("passo", 1)))))
				for t in tacche + 1:
					var y := rb.end.y - rb.size.y * t / tacche
					draw_line(Vector2(rb.position.x - 5, y), Vector2(rb.position.x, y), Stile.PIANO_TESTO, 1.5)
					if t % maxi(1, tacche / 4) == 0 or t == tacche:
						draw_string(f, Vector2(rb.position.x - 40, y + 5), str(snappedf(da + (a - da) * t / tacche, 0.1)).trim_suffix(".0"), HORIZONTAL_ALIGNMENT_RIGHT, 32, 12, Stile.PIANO_TESTO)
				var val := float(vals.get(str(pd.get("nome", "")), da))
				var ym := rb.end.y - rb.size.y * clampf((val - da) / maxf(0.001, a - da), 0, 1)
				Stile._tondo(self, Vector2(rb.get_center().x, ym), 14, Stile.PIANO_TESTO, 1.0)
				_testo_centrato(f, str(val).trim_suffix(".0"), Vector2(rb.get_center().x, ym + 5), 12, Stile.CARTA_SCURA)
				# il nome sotto la colonna e l'unità sulla riga dopo, centrati: non si toccano mai
				_testo_centrato(f, str(pd.get("nome", "")), Vector2(x, rb.end.y + 20), dim_nomi, Stile.PIANO_TENUE)
				if pd.has("unita"):
					_testo_centrato(f, str(pd.unita), Vector2(x, rb.end.y + 36), 12, Stile.PIANO_TENUE)
			_rect_zona[id] = Rect2(p - Vector2(passo_b * defs.size(), h_b) / 2, Vector2(passo_b * defs.size(), h_b + 30))
		"contatore":
			if et.to_lower() not in in_barra:   # richiesta 26: il round (o altro) già in barra non si ripete sul piano
				var tc: String = ("%s: %s" % [et, str(v)]) if et != "" else str(v)
				var campo := _zt.affine_inverse() * Rect2(Vector2.ZERO, size).grow(-22)   # il tavolo intero, nelle coordinate della zona
				var dim_c := Stile._adatta(f, tc, campo.size.x, 20)
				var mezzo := f.get_string_size(tc, HORIZONTAL_ALIGNMENT_LEFT, -1, dim_c).x / 2
				_testo_centrato(f, tc, Vector2(clampf(p.x, campo.position.x + mezzo, maxf(campo.position.x + mezzo, campo.end.x - mezzo)), p.y), dim_c, Stile.PIANO_TESTO)
			_rect_zona[id] = Rect2(p - Vector2(80, 24), Vector2(160, 32))
		"griglia":
			_griglia(z, v, p, f)
		"caselle":
			_caselle_zona(z, v, p, f)
		"esagoni":
			_esagoni(z, v, p, f)
			_didascalia(id, et, f)
		"tracciato":
			_tracciato(z, v, p, f)
		"dadi":
			_dadi(z, v, p, f)
		"luoghi":
			_luoghi(z, v, p, f)
		"plancia":
			_plance(z, v, p, f)
		"moneta":
			_moneta(z, v, p, f)
		"ruota":
			_ruota(z, v, p, f)
		"clessidra":
			_clessidra(z, v, p, f)
		"sacchetto":
			_sacchetto(z, v, p, f)
		"pezzi":
			_fila_pezzi(z, v, p, f)
		"mappa":
			_mappa(z, v, p, f)
			_didascalia(id, et, f)
		"blocco":
			_blocco(z, v, p, f)
		"regioni":
			_regioni(z, v, p, f)
		"mercato":
			_mercato(z, v, p, f)
		"ventaglio":
			_ventaglio(z, v, p, f)
		"quadrante":
			_quadrante(z, v, p, f)
		"elementi":
			_elementi(z, v, p, f)
		"sistemi":
			_sistemi(z, v, p, f)
		"espositori":
			_espositori(z, v, p, f)
		"ingranaggi":
			_ingranaggi(z, v, p, f)
		"risorse":
			var rr := size.y * float(z.get("dimensione", 0.018))
			var dati: Dictionary = v if v is Dictionary else {}
			var w := _risorse_in(Vector2(p.x, p.y), rr, dati, id, 0, f)
			if et != "":
				_testo_centrato(f, et, p + Vector2(w / 2, -rr * 3.2 - 6), 15, Stile.PIANO_TENUE)   # sopra i delta che salgono
			_rect_zona[id] = Rect2(p - Vector2(0, rr * 1.4), Vector2(w, rr * 2.8))

## Il contenuto di una casella: un pezzo, più pezzi, un dado, una carta/tessera.
func _contenuto(cosa, c: Vector2, lato: float, evid: bool, luogo := {}) -> void:
	if cosa == null:
		return
	if cosa is Array:
		for i in cosa.size():
			var off := Vector2((i - (cosa.size() - 1) / 2.0) * lato * 0.28, 0)
			_contenuto(cosa[i], c + off, lato * (0.8 if cosa.size() > 1 else 1.0), evid, luogo)
		return
	if cosa is Dictionary and cosa.has("livelli"):
		# una pila di livelli sulla casella (Santorini): blocchi sempre più stretti, cupola, e chi sta in cima
		var n := int(cosa.livelli)
		for k in n:
			var lk := lato * (0.86 - k * 0.16)
			var rk := Rect2(c - Vector2(lk, lk) / 2 + Vector2(0, -k * lato * 0.04), Vector2(lk, lk))
			Stile._rett(self, Rect2(rk.position + Vector2(2, 3), rk.size), Color(0, 0, 0, 0.25), lk * 0.08)
			Stile._rett(self, rk, Color("#F2EEE6").darkened(k * 0.06), lk * 0.08)
			draw_rect(rk, Color("#9AA3A8"), false, 1.5)
		if bool(cosa.get("cupola", false)):
			draw_circle(c, lato * 0.2, Color("#2E5E9E"))
			draw_arc(c, lato * 0.2, 0, TAU, 24, Color("#1B3A6A"), 2.0, true)
		elif n > 0:
			_testo_centrato(ThemeDB.fallback_font, str(n), c + Vector2(lato * 0.3, -lato * 0.22), int(lato * 0.2), Color("#6A6A6A"))
		if cosa.has("sopra"):
			_contenuto(cosa.sopra, c + Vector2(0, -n * lato * 0.04), lato * 0.9, evid, luogo)
		return
	if cosa is Dictionary and cosa.has("numero_dado"):
		# il gettone numero (Catan): tondo chiaro, il numero e i puntini della probabilità; 6 e 8 in rosso
		var nd_v := int(cosa.numero_dado)
		var rr := lato * 0.24
		Stile._tondo(self, c, rr, Color("#F2E6C8"), 1.0)
		var rosso := nd_v == 6 or nd_v == 8
		_testo_centrato(Stile.font("archivo-black-latin-400-normal"), str(nd_v), c + Vector2(0, rr * 0.25), int(rr * 0.95), Color("#B32A22") if rosso else Stile.CARTA_SCURA)
		var punti_p := 6 - absi(7 - nd_v)
		for k in punti_p:
			draw_circle(c + Vector2((k - (punti_p - 1) / 2.0) * rr * 0.22, rr * 0.6), rr * 0.07, Color("#B32A22") if rosso else Stile.CARTA_SCURA)
		return
	if cosa is Dictionary:
		if cosa.has("seme") or cosa.has("titolo") or cosa.get("tipo", "") == "carta":
			var h := lato * 0.92
			Stile.carta(self, Rect2(c - Vector2(h * 0.63, h) / 2, Vector2(h * 0.63, h)), cosa, evid)
		elif cosa.get("tipo", "") == "tessera":
			var q := Rect2(c - Vector2(lato, lato) * 0.46, Vector2(lato, lato) * 0.92)
			Stile._rett(self, q, Color(str(cosa.get("colore", "#C9B48A"))), lato * 0.08)
			if cosa.has("vie"):
				# tessera di labirinto: siepi ai bordi, corridoi chiari verso i lati aperti
				Stile._rett(self, q, Color("#4E7A3A"), lato * 0.08)
				var w := lato * 0.34
				draw_rect(Rect2(c - Vector2(w, w) / 2, Vector2(w, w)), Color(str(cosa.get("colore", "#E9DCB0"))))
				for lettera in str(cosa.vie):
					var dir: Vector2 = {"N": Vector2(0, -1), "S": Vector2(0, 1), "E": Vector2(1, 0), "O": Vector2(-1, 0)}.get(lettera, Vector2.ZERO)
					var lungo := c + dir * lato * 0.23
					draw_rect(Rect2(lungo - (Vector2(w, w) / 2 + Vector2(absf(dir.x), absf(dir.y)) * lato * 0.12), Vector2(w, w) + Vector2(absf(dir.x), absf(dir.y)) * lato * 0.24), Color(str(cosa.get("colore", "#E9DCB0"))))
				if bool(cosa.get("fissa", false)):
					draw_circle(c, lato * 0.05, Color("#8A6A3A"))
			if cosa.has("lati"):
				# tessera di Carcassonne: "lati" = 4 lettere per N, E, S, O (C città, S strada, P prato); le strade vanno al
				# centro, le città sono spicchi marroni dal bordo; "seguace": {dove: N|E|S|O|centro, giocatore}
				# con un tema le parti prendono i ritagli dei suoi terreni; senza, prato verde e città con mura e tetti
				var t_prato := _terreno_tema(["prato", "pianura", "campo", "pascolo", "bosco"])
				var t_citta := _terreno_tema(["citta", "villaggio", "castello", "tempio"])
				if t_prato:
					Stile._immagine_forma(self, t_prato, Stile._punti_rett(q, lato * 0.08), q)
				else:
					Stile._rett(self, q, Color("#7FA65A"), lato * 0.08)
				var dirs := {"N": Vector2(0, -1), "E": Vector2(1, 0), "S": Vector2(0, 1), "O": Vector2(-1, 0)}
				var nomi_l := ["N", "E", "S", "O"]
				var lati_t := str(cosa.lati)
				for k in mini(4, lati_t.length()):
					var dir: Vector2 = dirs[nomi_l[k]]
					var lat := dir.orthogonal()
					var bordo := c + dir * lato * 0.46
					if lati_t[k] == "C":
						var spicchio := PackedVector2Array([bordo + lat * lato * 0.46, bordo - lat * lato * 0.46, c + dir * lato * 0.16 - lat * lato * 0.2, c + dir * lato * 0.16 + lat * lato * 0.2])
						if t_citta:
							Stile._immagine_forma(self, t_citta, spicchio, q)
						else:
							draw_colored_polygon(spicchio, Color("#C9A97A"))
							# i tetti rossi: due file di casette nello spicchio
							for riga in 2:
								for j in 3 - riga:
									var hc := bordo - dir * lato * (0.08 + riga * 0.12) + lat * lato * ((j - (2 - riga) / 2.0) * 0.18)
									draw_colored_polygon(PackedVector2Array([hc - lat * lato * 0.06 + dir * lato * 0.03, hc + lat * lato * 0.06 + dir * lato * 0.03, hc - dir * lato * 0.05]), Color("#B5432E"))
						# le mura merlate sul bordo interno della città
						var m0 := c + dir * lato * 0.16 - lat * lato * 0.2
						var m1 := c + dir * lato * 0.16 + lat * lato * 0.2
						draw_line(m0, m1, Color("#6B5A4A"), lato * 0.05, true)
						for j in 5:
							var mc := m0.lerp(m1, (j + 0.5) / 5.0) - dir * lato * 0.04
							draw_colored_polygon(PackedVector2Array([mc - lat * lato * 0.02, mc + lat * lato * 0.02, mc + lat * lato * 0.02 - dir * lato * 0.035, mc - lat * lato * 0.02 - dir * lato * 0.035]), Color("#6B5A4A"))
					elif lati_t[k] == "S":
						draw_line(bordo, c, Color("#E9DCC0"), lato * 0.09, true)
				if lati_t.count("S") > 0:
					draw_circle(c, lato * 0.06, Color("#E9DCC0"))
				Stile._bordo(self, q, Color(0, 0, 0, 0.35), lato * 0.08)
				if cosa.get("seguace") is Dictionary:
					var dove := str(cosa.seguace.get("dove", "centro"))
					var qs: Vector2 = c + (dirs[dove] * lato * 0.3 if dirs.has(dove) else Vector2.ZERO)
					_pz(qs, lato * 0.16, {"forma": "meeple", "giocatore": int(cosa.seguace.get("giocatore", 0))}, false)
			var tex := Stile.texture(str(cosa.get("immagine", "")))
			if tex:
				# "angolo" ruota la tessera (le tessere di Carcassonne si posano girate)
				_trasf(c, deg_to_rad(float(cosa.get("angolo", 0))))
				Stile._immagine_in(self, tex, Rect2(q.position - c, q.size).grow(-2))
				draw_set_transform_matrix(_base)
			if str(cosa.get("testo", "")) != "":
				_testo_centrato(ThemeDB.fallback_font, str(cosa.testo), c + Vector2(0, lato * 0.1), int(lato * 0.3), Stile.CARTA_SCURA)
		else:
			_pz(c, lato * 0.34, cosa, evid, luogo)

## Le caselle bersaglio delle mosse legali in una zona (per le mappe che crescono: i posti liberi da mostrare).
func _bersagli(id: String) -> Array:
	var out := []
	for m in legali:
		for d in [m, m.get("a", {})]:
			if d is Dictionary and str(d.get("zona", "")) == id and d.has("x") and d.has("y"):
				out.append(Vector2i(int(d.x), int(d.y)))
	return out

func _griglia(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var cols := int(z.get("colonne", 8))
	var righe := int(z.get("righe", 8))
	var colori_celle = vista.get(str(z.get("colori", "")), null) if z.has("colori") else null
	var crescente := bool(z.get("crescente", false))
	var base := Vector2i.ZERO
	var presenti := {}
	if crescente:
		# mappa che cresce (Carcassonne, Dorfromantik): si mostrano le tessere posate e i posti liberi, e la vista si
		# allarga da sola per contenerli tutti
		var tutte := []
		for d in [v, colori_celle]:
			if d is Dictionary:
				for k in d:
					var xy := str(k).split(",")
					tutte.append(Vector2i(int(xy[0]), int(xy[1])))
		for b in _bersagli(str(z.id)):
			tutte.append(b)
		if tutte.is_empty():
			tutte.append(Vector2i.ZERO)
		var mn: Vector2i = tutte[0]
		var mx: Vector2i = tutte[0]
		for c in tutte:
			mn = Vector2i(mini(mn.x, c.x), mini(mn.y, c.y))
			mx = Vector2i(maxi(mx.x, c.x), maxi(mx.y, c.y))
			presenti[c] = true
		base = mn
		cols = mx.x - mn.x + 1
		righe = mx.y - mn.y + 1
	var lato := minf(float(z.get("larghezza", 0.42)) * size.x / cols, float(z.get("altezza", 0.62)) * size.y / righe)
	if crescente:
		lato = minf(lato, float(z.get("lato_max", 0.12)) * size.y)
	var tot := Vector2(cols, righe) * lato
	var o := p - tot / 2
	# stili pronti: dungeon (pietra, come HeroQuest) · citta (strade e palazzi, come Zombicide)
	var preset: Dictionary = {"dungeon": {"colore": "#6E655C", "colore_alterno": "#655C53", "cornice": "#211B17"}, "citta": {"colore": "#7D8288", "colore_alterno": "#777C82", "cornice": "#2A2C30"}}.get(str(z.get("stile", "")), {})
	var c1 := Color(str(z.get("colore", preset.get("colore", "#E9DCC0"))))
	var c2 := Color(str(z.get("colore_alterno", z.get("colore", preset.get("colore_alterno", "#D8C8A4")))))
	var su_base := _su_base(z)
	if not crescente and not su_base:
		var cornice := Rect2(o, tot).grow(lato * 0.12)
		var trama := Stile.da_tema("plancia.png") if not z.has("cornice") and preset.is_empty() else null
		if trama:
			Stile.rett_trama(self, cornice, trama, lato * 0.15)
		else:
			Stile._rett(self, cornice, Color(str(z.get("cornice", preset.get("cornice", "#4A2E1A")))), lato * 0.15)
	var valori = vista.get(str(z.get("valori", "")), {}) if z.has("valori") else {}
	var ombra := _ombra_forma(str(z.id))
	# righe di lunghezza diversa (Welcome To: 10, 11, 12; righe a scala di Azul allineate a destra)
	var lunghezze: Array = z.get("lunghezze", [])
	var a_destra := str(z.get("allinea", "")) == "destra"
	for yy in righe:
		for xx in cols:
			var x := xx + base.x
			var y := yy + base.y
			if crescente and not presenti.has(Vector2i(x, y)):
				continue
			if yy < lunghezze.size() and ((not a_destra and xx >= int(lunghezze[yy])) or (a_destra and xx < cols - int(lunghezze[yy]))):
				continue
			var r := Rect2(o + Vector2(xx, yy) * lato, Vector2(lato, lato))
			var luogo := {"zona": str(z.id), "x": x, "y": y}
			var cosa = _cella(v, x, y)
			if crescente and cosa == null and _cella(colori_celle, x, y) == null:
				# posto libero dove si può posare una tessera
				draw_rect(r.grow(-3), Color(1, 1, 1, 0.12))
				draw_rect(r.grow(-3), Color(1, 1, 1, 0.35), false, 1.5)
			else:
				var cc := c1 if (x + y) % 2 == 0 else c2
				var cv = _cella(colori_celle, x, y)
				var tt := Stile.terreno(cv)
				if cv != null and tt == null:
					cc = _colore_casella(cv)
				if su_base and cv == null and cosa == null:
					draw_rect(r, Color(cc, 0.55))   # casella vuota: la base si vede sotto
					draw_rect(r, _linea_vuota(cc), false, 1.0)
				else:
					draw_rect(r, cc)
					if tt:
						Stile._immagine_in(self, tt, r)
					draw_rect(r, Color(0, 0, 0, 0.18), false, 1.0)
			# valori stampati sulla casella (si vedono finché non la copre una tessera)
			if valori is Dictionary and valori.has("%d,%d" % [x, y]) and cosa == null:
				var vg = valori["%d,%d" % [x, y]]   # un numero, un colore "#…" (muro di Azul) o {colore, numero}
				var col_g = vg.get("colore") if vg is Dictionary else (vg if str(vg).begins_with("#") else null)
				if col_g != null:
					draw_rect(r.grow(-lato * 0.12), Color(Color(str(col_g)), 0.45))
				var num_g := str(vg.get("numero", "")) if vg is Dictionary else ("" if col_g != null else str(vg))
				_testo_centrato(f, num_g, r.get_center() + Vector2(0, lato * 0.15), int(lato * 0.4), Color(0, 0, 0, 0.4))
			_contenuto(cosa, r.get_center(), lato, _stesso(luogo, _scelto), luogo)
			_luce(r, luogo)
			_posto(luogo, r)
			if not ombra.is_empty() and _sopra == luogo and _ruolo(luogo) == "meta":
				ombra["ancora"] = r.position
	if not ombra.is_empty() and ombra.has("ancora"):
		# l'ombra della tessera a forma scelta, dove andrebbe posata
		var celle: Array = ombra.pezzo.celle
		var mx2 := 0
		var my2 := 0
		for q in celle:
			mx2 = maxi(mx2, int(q[0]))
			my2 = maxi(my2, int(q[1]))
		Stile.poliomino(self, (ombra.ancora as Vector2) + Vector2(mx2 + 1, my2 + 1) * lato / 2, 0.0, ombra.pezzo, false, lato, 0.55)
	_muri(z, o, lato)
	if z.has("lati"):
		_lati_griglia(z, o, lato, cols, righe)
	_rendita_e_bonus(z, v, o - Vector2(base) * lato, lato, f)
	_gruppi_griglia(z, v, o - Vector2(base) * lato, lato, f, Rect2(o, tot))
	_rect_zona[str(z.id)] = Rect2(o, tot)
	if str(z.get("etichetta", "")) != "":
		_testo_centrato(f, str(z.etichetta), p + Vector2(0, tot.y / 2 + 30), 17, Stile.PIANO_TENUE)

## La diagonale di rendita e i bonus da circondare (A Feast for Odin): "diagonale" = chiave dello stato con
## [{cella, valore}], "bonus" = chiave con {"x,y": icona}. Il motore segna la rendita attuale e i bonus già circondati.
func _rendita_e_bonus(z: Dictionary, v, o: Vector2, lato: float, f: Font) -> void:
	var occupate := {}
	if v is Dictionary:
		occupate = v
	if z.has("diagonale"):
		var diag = vista.get(str(z.diagonale), [])
		if diag is Array:
			var attuale := Regole.rendita(diag, occupate)
			for d in diag:
				var xy := str(d.cella).split(",")
				var r := Rect2(o + Vector2(int(xy[0]), int(xy[1])) * lato, Vector2(lato, lato)).grow(-2)
				draw_rect(r, Color(Stile.ui.accent, 0.8), false, 2.0)
				if not occupate.has(str(d.cella)):
					_testo_centrato(f, str(d.valore), r.position + Vector2(lato * 0.78, lato * 0.3), int(lato * 0.24), Color("#8A6A1A"))
			_testo_centrato(f, Lingua.t("rendita %d") % attuale, o + Vector2(lato * 1.2, -8), 14, Stile.PIANO_TESTO)
	if z.has("bonus"):
		var bonus = vista.get(str(z.bonus), {})
		if bonus is Dictionary:
			var presi := Regole.circondati(bonus, occupate)
			for k in bonus:
				if occupate.has(k):
					continue
				var xy := str(k).split(",")
				var c := o + (Vector2(int(xy[0]), int(xy[1])) + Vector2(0.5, 0.5)) * lato
				var ok: bool = k in presi
				draw_circle(c, lato * 0.28, Color("#2E9E5B") if ok else Color(1, 1, 1, 0.7))
				draw_arc(c, lato * 0.28, 0, TAU, 24, Color("#1B5E3A") if ok else Color(0, 0, 0, 0.35), 2.0, true)
				_testo_centrato(f, "✓" if ok and f.has_char("✓".unicode_at(0)) else str(bonus[k]), c + Vector2(0, lato * 0.1), int(lato * 0.3), Stile.PIANO_TESTO if ok else Stile.CARTA_SCURA)

## Se il pezzo scelto (primo clic di una mossa da/a) è una tessera a forma e la sua mossa porta in questa zona,
## restituisce {pezzo} per disegnarne l'ombra sotto il mouse.
func _ombra_forma(id: String) -> Dictionary:
	if _scelto.is_empty():
		return {}
	var p = _pezzi_luogo.get(JSON.stringify(_scelto))
	if not p is Dictionary or not p.has("celle"):
		return {}
	return {"pezzo": p}

## Muri e porte sui lati delle caselle (stanze e corridoi dei dungeon, palazzi delle città):
## "muri" e "porte" = chiavi dello stato con {"x,y": "NESO"} (le lettere dei lati: Nord, Est, Sud, Ovest).
func _muri(z: Dictionary, o: Vector2, lato: float) -> void:
	for chiave in ["muri", "porte"]:
		if not z.has(chiave):
			continue
		var d = vista.get(str(z[chiave]), {})
		if not d is Dictionary:
			continue
		for k in d:
			var xy := str(k).split(",")
			var r := Rect2(o + Vector2(int(xy[0]), int(xy[1])) * lato, Vector2(lato, lato))
			for lettera in str(d[k]).to_upper():
				var a: Vector2
				var b: Vector2
				match lettera:
					"N": a = r.position; b = Vector2(r.end.x, r.position.y)
					"S": a = Vector2(r.position.x, r.end.y); b = r.end
					"O": a = r.position; b = Vector2(r.position.x, r.end.y)
					"E": a = Vector2(r.end.x, r.position.y); b = r.end
					_: continue
				if chiave == "muri":
					draw_line(a, b, Color("#1B1512"), lato * 0.14, true)
				else:
					draw_line(a, b, Color("#1B1512"), lato * 0.14, true)
					var m := a.lerp(b, 0.5)
					var dir := (b - a).normalized()
					draw_line(m - dir * lato * 0.22, m + dir * lato * 0.22, Color("#8A5A2B"), lato * 0.2, true)

## Esagoni con la punta in alto, coordinate assiali (x = q, y = r) dentro un raggio.
func _esagoni(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var R := int(z.get("raggio", 3))
	var s := minf(float(z.get("larghezza", 0.42)) * size.x / (sqrt(3.0) * (2 * R + 1)), float(z.get("altezza", 0.66)) * size.y / (1.5 * (2 * R) + 2))
	var terreni = vista.get(str(z.get("colori", "")), null) if z.has("colori") else null
	var base := Color(str(z.get("colore", "#C8693A" if str(z.get("stile", "")) == "pianeta" else "#D9C99A")))
	if str(z.get("stile", "")) == "spazio":
		var rngs := RandomNumberGenerator.new()
		rngs.seed = 99
		var fondo := Rect2(p - Vector2(s * (R + 1) * sqrt(3.0), s * (1.5 * R + 1.5)), Vector2(s * (R + 1) * sqrt(3.0), s * (1.5 * R + 1.5)) * 2)
		Stile._rett(self, fondo, Color("#0B0F1E"), 16)
		for k in 120:
			draw_circle(fondo.position + Vector2(rngs.randf(), rngs.randf()) * fondo.size, rngs.randf_range(0.5, 1.6), Color(1, 1, 1, rngs.randf_range(0.3, 0.9)))
	if str(z.get("stile", "")) == "pianeta":
		# il pianeta sotto gli esagoni (come la mappa di Terraforming Mars)
		var rp := s * (R + 1.2) * sqrt(3.0)
		draw_circle(p + Vector2(6, 9), rp, Color(0, 0, 0, 0.35))
		draw_circle(p, rp, Color("#8A3E20"))
		draw_arc(p, rp, 0, TAU, 72, Color("#E2905A"), 3.0, true)
	var su_base := _su_base(z)
	var elenco := []
	var centro_vista := Vector2.ZERO
	var crescente := bool(z.get("crescente", false))
	# richiesta 17 (Memoir '44): campo rettangolare di colonne x righe (righe dispari spostate di mezzo esagono)
	var rett := z.has("colonne") and z.has("righe")
	var mn_r := Vector2(INF, INF)
	var mx_r := Vector2(-INF, -INF)
	if rett:
		for rr in int(z.righe):
			for cc in int(z.colonne):
				var cq := Vector2i(cc - floori(rr / 2.0), rr)
				var u := Vector2(sqrt(3.0) * (cq.x + cq.y / 2.0), 1.5 * cq.y)
				mn_r = mn_r.min(u)
				mx_r = mx_r.max(u)
				elenco.append(cq)
		s = minf(float(z.get("larghezza", 0.42)) * size.x / (mx_r.x - mn_r.x + sqrt(3.0)), float(z.get("altezza", 0.66)) * size.y / (mx_r.y - mn_r.y + 2.0))
		centro_vista = (mn_r + mx_r) / 2
	elif crescente:
		# mappa che cresce (Mage Knight, esplorazione): solo gli esagoni posati e i posti liberi, vista adattata
		var tutte := {}
		for d in [v, terreni]:
			if d is Dictionary:
				for k in d:
					var qr := str(k).split(",")
					tutte[Vector2i(int(qr[0]), int(qr[1]))] = true
		for b in _bersagli(str(z.id)):
			tutte[b] = true
		if tutte.is_empty():
			tutte[Vector2i.ZERO] = true
		var mn := Vector2(INF, INF)
		var mx := Vector2(-INF, -INF)
		for c in tutte:
			var u := Vector2(sqrt(3.0) * (c.x + c.y / 2.0), 1.5 * c.y)
			mn = Vector2(minf(mn.x, u.x), minf(mn.y, u.y))
			mx = Vector2(maxf(mx.x, u.x), maxf(mx.y, u.y))
			elenco.append(c)
		s = minf(float(z.get("larghezza", 0.42)) * size.x / (mx.x - mn.x + sqrt(3.0)), float(z.get("altezza", 0.66)) * size.y / (mx.y - mn.y + 2.0))
		s = minf(s, float(z.get("lato_max", 0.07)) * size.y)
		centro_vista = (mn + mx) / 2
	else:
		for q in range(-R, R + 1):
			for r in range(maxi(-R, -q - R), mini(R, -q + R) + 1):
				elenco.append(Vector2i(q, r))
	for qr in elenco:
		var q: int = qr.x
		var r: int = qr.y
		if true:
			var c := p + (Vector2(sqrt(3.0) * (q + r / 2.0), 1.5 * r) - centro_vista) * s
			var pts := PackedVector2Array()
			for i in 6:
				var a := -PI / 2 + TAU * i / 6
				pts.append(c + Vector2(cos(a), sin(a)) * s * 0.97)
			var cv = _cella(terreni, q, r)
			var spazio := str(z.get("stile", "")) == "spazio"
			if crescente and cv == null and _cella(v, q, r) == null:
				draw_polyline(pts + PackedVector2Array([pts[0]]), Color(1, 1, 1, 0.35), 1.5, true)   # posto libero
			else:
				var tt := Stile.terreno(cv)
				if su_base and cv == null and _cella(v, q, r) == null:
					draw_colored_polygon(pts, Color(base, 0.55))   # esagono vuoto: la base si vede sotto
					draw_polyline(pts + PackedVector2Array([pts[0]]), _linea_vuota(base), 1.0, true)
				elif tt:
					var mn := pts[0]
					var mx := pts[0]
					for q2 in pts:
						mn = mn.min(q2)
						mx = mx.max(q2)
					var uv := PackedVector2Array()
					for q2 in pts:
						uv.append((q2 - mn) / (mx - mn))
					draw_colored_polygon(pts, Color.WHITE, uv, tt)
				else:
					draw_colored_polygon(pts, _colore_casella(cv) if cv != null else (Color("#141A2E") if spazio else base))
				if not (su_base and cv == null and _cella(v, q, r) == null):
					draw_polyline(pts + PackedVector2Array([pts[0]]), Color("#3A4A7A") if spazio else Color(0, 0, 0, 0.3), 1.5, true)
			var luogo := {"zona": str(z.id), "x": q, "y": r}
			var scoperte = vista.get(str(z.get("scoperte", "")), null) if z.has("scoperte") else null
			if scoperte is Dictionary and not scoperte.has("%d,%d" % [q, r]):
				# nebbia: la regione non è ancora esplorata (come Revive)
				draw_colored_polygon(pts, Color("#2A2D33"))
				draw_polyline(pts + PackedVector2Array([pts[0]]), Color("#4A4F58"), 1.5, true)
				_testo_centrato(f, "?", c + Vector2(0, s * 0.3), int(s * 0.8), Color(1, 1, 1, 0.25))
			else:
				var valori_e = vista.get(str(z.get("valori", "")), {}) if z.has("valori") else {}
				if valori_e is Dictionary and valori_e.has("%d,%d" % [q, r]) and _cella(v, q, r) == null:
					# il numero stampato sull'esagono (dado da usare, come The Castles of Burgundy)
					var ve = valori_e["%d,%d" % [q, r]]   # un numero, oppure {colore, numero}
					var col_v := Color(str(ve.get("colore", "#FFFFFF"))) if ve is Dictionary else Color(1, 1, 1)
					draw_circle(c, s * 0.32, Color(col_v, 0.85))
					var num_v := str(ve.get("numero", "")) if ve is Dictionary else str(ve)
					_testo_centrato(f, num_v, c + Vector2(0, s * 0.14), int(s * 0.42), Stile.CARTA_SCURA if col_v.get_luminance() > 0.5 else Stile.PIANO_TESTO)
				_contenuto(_cella(v, q, r), c, s * 1.5, _stesso(luogo, _scelto), luogo)
			var box := Rect2(c - Vector2(s * 0.85, s * 0.85), Vector2(s * 1.7, s * 1.7))
			var ruolo := _ruolo(luogo)
			if ruolo != "":
				var a2 := 0.6 + 0.4 * sin(_t * 5.0)
				if _sopra == luogo:
					draw_colored_polygon(pts, Color(Stile.ui.accent, 0.2))
				draw_polyline(pts + PackedVector2Array([pts[0]]), Color(Stile.ui.accent, a2), 3.0, true)
			_posto(luogo, box)
	if (z.has("incroci") or z.has("lati")) and not crescente:
		_incroci_e_lati(z, R, s, p)
	if rett:
		# i settori: "settori" = le colonne dove comincia il settore dopo (es. [4, 9]); linee tratteggiate tra i
		# settori, il settore attivo ("attivo": chiave dello stato con l'indice) velato di chiaro, i nomi in alto
		var bordi: Array = z.get("settori", [])
		var att = _da_zona(z, "attivo")
		var y0 := p.y + (mn_r.y - centro_vista.y) * s - s
		var y1 := p.y + (mx_r.y - centro_vista.y) * s + s
		var xs: Array = [p.x + (mn_r.x - centro_vista.x) * s - s * 0.87]
		for b in bordi:
			xs.append(p.x + (sqrt(3.0) * (float(b) - 0.25) - centro_vista.x) * s)
		xs.append(p.x + (mx_r.x - centro_vista.x) * s + s * 0.87)
		var nomi: Array = z.get("nomi_settori", ["sinistra", "centro", "destra"] if bordi.size() == 2 else [])
		for k in xs.size() - 1:
			if att != null and int(att) == k:
				Stile._rett(self, Rect2(Vector2(xs[k], y0), Vector2(xs[k + 1] - xs[k], y1 - y0)), Color(1, 1, 1, 0.14), 6)
			if k < nomi.size():
				_tag(Vector2((xs[k] + xs[k + 1]) / 2, y0 - 12), Lingua.g(str(nomi[k])) + (Lingua.t(" · attivo") if att != null and int(att) == k else ""), f)
		for k in range(1, xs.size() - 1):
			var y := y0
			while y < y1:
				draw_line(Vector2(xs[k], y), Vector2(xs[k], minf(y + 8, y1)), Color(Stile.PIANO_TESTO, 0.8), 2.0)
				y += 14
		_rect_zona[str(z.id)] = Rect2(Vector2(xs[0], y0 - 24), Vector2(xs[-1] - xs[0], y1 - y0 + 24))
		return
	var meta := Vector2(sqrt(3.0) * s * (R + 0.5), 1.5 * s * R + s)
	_rect_zona[str(z.id)] = Rect2(p - meta, meta * 2)

## Case sugli incroci e strade sui lati (giochi alla Catan). Nomi "i,j" come in regole.gd (incroci_esagono, lati_esagono).
func _incroci_e_lati(z: Dictionary, R: int, s: float, p: Vector2) -> void:
	var id := str(z.id)
	var incroci := {}
	var lati := {}
	for q in range(-R, R + 1):
		for r in range(maxi(-R, -q - R), mini(R, -q + R) + 1):
			for v in Regole.incroci_esagono(q, r):
				incroci[v] = true
			for l in Regole.lati_esagono(q, r):
				lati[l] = true
	var a_pixel := func(ij: String, k: float) -> Vector2:
		var parti := ij.split(",")
		return p + Vector2(int(parti[0]) * sqrt(3.0) / 2.0 * s, int(parti[1]) * s / 2.0) * k
	var su_lati = vista.get(str(z.get("lati", "")), {}) if z.has("lati") else {}
	var su_incroci = vista.get(str(z.get("incroci", "")), {}) if z.has("incroci") else {}
	for l in lati:
		var c: Vector2 = a_pixel.call(l, 0.5)
		var luogo := {"zona": id, "lato": l}
		var pz = su_lati.get(l) if su_lati is Dictionary else null
		var estr := Regole.estremi(l)
		var ang := 0.0
		if estr.size() == 2:
			ang = rad_to_deg((a_pixel.call(estr[1], 1.0) - a_pixel.call(estr[0], 1.0)).angle())
		if pz is Dictionary and pz.has("tipo") and estr.size() == 2:
			_lato_con_tipo(a_pixel.call(estr[0], 1.0), a_pixel.call(estr[1], 1.0), pz, s)
		elif pz is Dictionary:
			var p2: Dictionary = pz.duplicate()
			p2["angolo"] = ang
			if not p2.has("forma"):
				p2["forma"] = "strada"
			_pz(c, s / 3.0, p2, false, luogo)
		var ruolo := _ruolo(luogo)
		if ruolo != "":
			_trasf(c, deg_to_rad(ang))
			draw_rect(Rect2(Vector2(-s * 0.42, -s * 0.09), Vector2(s * 0.84, s * 0.18)), Color(Stile.ui.accent, 0.45 + 0.35 * sin(_t * 5.0)))
			draw_set_transform_matrix(_base)
			_posto(luogo, Rect2(c - Vector2(s, s) * 0.2, Vector2(s, s) * 0.4))
	for v in incroci:
		var c: Vector2 = a_pixel.call(v, 1.0)
		var luogo := {"zona": id, "incrocio": v}
		var pz = su_incroci.get(v) if su_incroci is Dictionary else null
		if pz is Dictionary:
			var p2: Dictionary = pz
			if not p2.has("forma"):
				p2 = pz.duplicate()
				p2["forma"] = "casa"
			_pz(c, s * 0.28, p2, false, luogo)
		var ruolo := _ruolo(luogo)
		if ruolo != "":
			draw_circle(c, s * 0.2, Color(Stile.ui.accent, 0.35 + 0.35 * sin(_t * 5.0)))
			draw_arc(c, s * 0.2, 0, TAU, 24, Stile.ui.accent, 2.0, true)
			_posto(luogo, Rect2(c - Vector2(s, s) * 0.22, Vector2(s, s) * 0.44))

## Un percorso di caselle con le pedine dei giocatori sopra. "forma":
##   griglia (in fila o a serpentina con per_riga) · curva (strada che serpeggia, gioco di corsa come Magical Athlete) ·
##   anello (giro quadrato lungo il bordo, come Monopoly) · circuito (pista chiusa con corsie e curve, come Heat).
## dati: array con la casella di ogni giocatore (o dizionario "casella" → pezzi). "pezzo": il pezzo dei giocatori
## (es. {"modello": "legno_auto"}). Nello stato: "segni" (scritte sulle caselle), "info" ({"i": {nome, colore}}: nome e
## fascia colorata della casella, come le proprietà), "curve" ({"i": limite}: le curve del circuito con il limite).
func _tracciato(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var n := int(z.get("caselle", 20))
	var forma := str(z.get("forma", "griglia"))
	var inizio := int(z.get("inizio", 0))
	var tappe = _da_zona(z, "tappe")   # il sentiero che cresce (Parks): tante caselle quante tappe nello stato
	if tappe is Array and not tappe.is_empty():
		n = tappe.size()
	var tot := Vector2(float(z.get("larghezza", 0.6)) * size.x, float(z.get("altezza", 0.12)) * size.y)
	if z.has("attorno") and _rect_zona.has(str(z.attorno)):
		# la cornice dei punti attorno a un'altra zona (va scritta dopo quella zona in aspetto.json)
		var ra: Rect2 = (_rect_zona[str(z.attorno)] as Rect2).grow(float(z.get("margine", 0.008)) * size.y)
		p = ra.get_center()
		tot = ra.size
		forma = "cornice"
	var celle := []   # [{c: centro, ang: angolo, l: lato lungo, h: lato corto}]
	match forma:
		"ghiera":
			# la ghiera (King of Tokyo: vita e punti): caselle in cerchio, dall'alto in senso orario
			var rg := minf(tot.x, tot.y) / 2
			for i in n:
				var a := -PI / 2 + TAU * i / n
				var lc := minf(rg * TAU / n * 0.62, rg * 0.4)
				celle.append({"c": p + Vector2(cos(a), sin(a)) * rg * 0.8, "ang": 0.0, "l": lc, "h": lc, "tondo": true})
			draw_circle(p, rg, Color(str(z.get("colore_fondo", "#2A2F36"))))
			if str(z.get("titolo", "")) != "":
				_testo_centrato(f, str(z.titolo), p + Vector2(0, 8), int(rg * 0.22), Stile.PIANO_TESTO)
		"cornice":
			# la cornice dei punti (Root, Terraforming Mars): una fila di caselle appena fuori da ogni lato del riquadro, dall'angolo
			# in alto a sinistra in senso orario; i lati si spartiscono le caselle in proporzione alla loro lunghezza
			var rc := Rect2(p - tot / 2, tot)
			var per := 2 * (rc.size.x + rc.size.y)
			var nx := maxi(1, roundi(n * rc.size.x / per))
			var ny := maxi(1, roundi(n * rc.size.y / per))
			var nb := nx
			var nl := maxi(1, n - nx - ny - nb)
			var lt := minf(rc.size.x / nx, rc.size.y / ny)   # lo spessore della cornice
			for i in nx:
				celle.append({"c": Vector2(rc.position.x + (i + 0.5) * rc.size.x / nx, rc.position.y - lt / 2), "ang": 0.0, "l": rc.size.x / nx * 0.94, "h": lt * 0.94})
			for j in ny:
				celle.append({"c": Vector2(rc.end.x + lt / 2, rc.position.y + (j + 0.5) * rc.size.y / ny), "ang": 0.0, "l": lt * 0.94, "h": rc.size.y / ny * 0.94})
			for i in nb:
				celle.append({"c": Vector2(rc.end.x - (i + 0.5) * rc.size.x / nb, rc.end.y + lt / 2), "ang": 0.0, "l": rc.size.x / nb * 0.94, "h": lt * 0.94})
			for j in nl:
				celle.append({"c": Vector2(rc.position.x - lt / 2, rc.end.y - (j + 0.5) * rc.size.y / nl), "ang": 0.0, "l": lt * 0.94, "h": rc.size.y / nl * 0.94})
			celle = celle.slice(0, n)
			n = celle.size()
		"ordine":
			# l'ordine di turno a righe (Viticulture, Castles of Burgundy): una riga per posto, con il premio scritto accanto
			var lato := minf(tot.y / n, tot.x * 0.3)
			for i in n:
				celle.append({"c": p + Vector2(-tot.x / 2 + lato / 2, -tot.y / 2 + lato * (i + 0.5)), "ang": 0.0, "l": lato * 0.94, "h": lato * 0.94})
		"curva":
			# una strada a S: si campiona la curva e si mettono le caselle a distanze uguali
			var giri := float(z.get("onde", 1.5))
			var punti := []
			for k in 400:
				var t := k / 399.0
				punti.append(p + Vector2((t - 0.5) * tot.x * 0.92, sin(t * TAU * giri) * tot.y * 0.32))
			var lungo := 0.0
			for k in range(1, punti.size()):
				lungo += (punti[k] as Vector2).distance_to(punti[k - 1])
			var passo := lungo / n
			var acc := 0.0
			var prossima := passo / 2
			for k in range(1, punti.size()):
				var a: Vector2 = punti[k - 1]
				var b: Vector2 = punti[k]
				acc += a.distance_to(b)
				while acc >= prossima and celle.size() < n:
					celle.append({"c": b, "ang": (b - a).angle(), "l": passo * 0.94, "h": minf(tot.y * 0.24, passo * 1.6)})
					prossima += passo
		"fune":
			# tracciato a tiro alla fune (Twilight Struggle): da -N a +N con lo zero al centro; i colori dei due lati
			var lato_f := minf(tot.x / n, tot.y)
			for i in n:
				celle.append({"c": p + Vector2((i - (n - 1) / 2.0) * lato_f, 0), "ang": 0.0, "l": lato_f, "h": lato_f})
			var meta_n := (n - 1) / 2.0
			draw_rect(Rect2(p - Vector2(n * lato_f / 2, lato_f / 2), Vector2(n * lato_f / 2, lato_f)), Color(_colore_giocatore(0), 0.25))
			draw_rect(Rect2(p - Vector2(0, lato_f / 2), Vector2(n * lato_f / 2, lato_f)), Color(_colore_giocatore(1), 0.25))
		"spirale":
			# le caselle girano a spirale dal centro (il calderone di Quacks)
			var raggio := minf(tot.x, tot.y) * 0.48
			draw_circle(p + Vector2(6, 9), raggio * 1.04, Color(0, 0, 0, 0.3))
			draw_circle(p, raggio * 1.04, Color(str(z.get("colore_fondo", "#3A2E3E"))))
			draw_arc(p, raggio * 1.04, 0, TAU, 64, Color("#8A7A5A"), 4.0, true)
			var giri := float(z.get("giri", 2.4))
			var punti := []
			for k in 600:
				var t := k / 599.0
				var a := t * giri * TAU
				punti.append(p + Vector2(cos(a), sin(a)) * raggio * (0.16 + 0.78 * t))
			var lungo := 0.0
			for k in range(1, punti.size()):
				lungo += (punti[k] as Vector2).distance_to(punti[k - 1])
			var passo := lungo / n
			var acc := 0.0
			var prossima := passo / 2
			for k in range(1, punti.size()):
				var a: Vector2 = punti[k - 1]
				var b: Vector2 = punti[k]
				acc += a.distance_to(b)
				while acc >= prossima and celle.size() < n:
					celle.append({"c": b, "ang": 0.0, "l": passo * 0.9, "h": passo * 0.9, "tondo": true})
					prossima += passo
		"anello":
			var per_lato := ceili(n / 4.0)
			var lato := minf(tot.x, tot.y) / (per_lato + 2.6)
			var quad := Vector2(lato, lato) * (per_lato + 2.6)
			var o := p - quad / 2
			for i in n:
				var latoi := i / per_lato
				var k := i % per_lato
				var angolo_g := k == 0
				var dim := lato * (1.3 if angolo_g else 1.0)
				var c: Vector2
				match latoi:
					0: c = o + Vector2(quad.x - lato * 0.65 - (k * lato + (lato * 0.65 if k > 0 else 0.0)), quad.y - lato * 0.65)
					1: c = o + Vector2(lato * 0.65, quad.y - lato * 0.65 - (k * lato + (lato * 0.65 if k > 0 else 0.0)))
					2: c = o + Vector2(lato * 0.65 + (k * lato + (lato * 0.65 if k > 0 else 0.0)), lato * 0.65)
					_: c = o + Vector2(quad.x - lato * 0.65, lato * 0.65 + (k * lato + (lato * 0.65 if k > 0 else 0.0)))
				var verticale := latoi % 2 == 1 and not angolo_g   # sui lati sinistro e destro la casella è sdraiata
				celle.append({"c": c, "ang": [0.0, PI / 2, PI, -PI / 2][latoi % 4], "l": dim if angolo_g else (lato * 1.3 if verticale else lato * 0.98), "h": dim if angolo_g else (lato * 0.98 if verticale else lato * 1.3), "lato": latoi})
			Stile._rett(self, Rect2(o, quad), Color(str(z.get("colore_centro", "#D7E8D0"))), lato * 0.2)
			if str(z.get("titolo", "")) != "":
				_trasf(p, -PI / 6)
				_testo_centrato(f, str(z.titolo), Vector2.ZERO, int(lato * 0.9), Color(str(z.get("colore_titolo", "#C0392B"))))
				draw_set_transform_matrix(_base)
		"circuito":
			# pista a forma di stadio: due rettilinei e due curve; le caselle attraversano tutte le corsie
			var corsie := maxi(1, int(z.get("corsie", 2)))
			var rx := tot.x * 0.5 - tot.y * 0.42
			var ry := tot.y * 0.36
			var largh := tot.y * 0.16
			var perim := 2 * (2 * rx) + TAU * ry
			for i in n:
				var d := perim * i / n
				var c: Vector2
				var ang: float
				if d < 2 * rx:
					c = p + Vector2(rx - d, ry)
					ang = PI
				elif d < 2 * rx + PI * ry:
					var a := PI / 2 + (d - 2 * rx) / ry
					c = p + Vector2(-rx, 0) + Vector2(cos(a), sin(a)) * ry
					ang = a + PI / 2
				elif d < 4 * rx + PI * ry:
					c = p + Vector2(-rx + (d - 2 * rx - PI * ry), -ry)
					ang = 0.0
				else:
					var a := -PI / 2 + (d - 4 * rx - PI * ry) / ry
					c = p + Vector2(rx, 0) + Vector2(cos(a), sin(a)) * ry
					ang = a + PI / 2
				celle.append({"c": c, "ang": ang, "l": perim / n * 0.92, "h": largh * corsie * 0.55})
			# asfalto e cordoli sotto le caselle
			var bordo := PackedVector2Array()
			for k in 73:
				var a := TAU * k / 72
				var cc := p + Vector2(rx if cos(a) >= 0 else -rx, 0)
				bordo.append(cc + Vector2(cos(a), sin(a)) * ry)
			draw_polyline(bordo, Color("#3A3A3E"), largh * corsie * 0.75, true)
			draw_polyline(bordo, Color("#E8E8E8", 0.5), 1.5, true)
		_:
			var per_riga := int(z.get("per_riga", n))
			var righe := ceili(float(n) / per_riga)
			var lato := minf(tot.x / per_riga, tot.y)
			var o := p - Vector2(per_riga, righe) * lato / 2
			for i in n:
				var riga := i / per_riga
				var col := i % per_riga
				if riga % 2 == 1:
					col = per_riga - 1 - col   # serpentina
				celle.append({"c": o + Vector2(col + 0.5, riga + 0.5) * lato, "ang": 0.0, "l": lato, "h": lato})
	if str(z.get("verso", "")) == "contrario":   # il tracciato che si percorre all'indietro (Ark Nova: due tracciati contrapposti)
		celle.reverse()
	var fasce: Array = z.get("fasce", [])   # [{da, a, colore, premio}]: fasce colorate con il loro premio (Scythe)
	var segni = vista.get(str(z.get("segni", "")), {}) if z.has("segni") else {}
	var info = vista.get(str(z.get("info", "")), {}) if z.has("info") else {}
	var curve = vista.get(str(z.get("curve", "")), z.get("curve", {})) if z.has("curve") else {}
	var colore := Color(str(z.get("colore", "#EFE4CC" if forma != "circuito" else "#55565C")))
	var rect_tot := Rect2(p, Vector2.ZERO)
	for i in n:
		var ce: Dictionary = celle[i]
		var c: Vector2 = ce.c
		var l: float = ce.l
		var h: float = ce.h
		var rcell := Rect2(Vector2(-l, -h) / 2, Vector2(l, h)).grow(-1.5)
		_trasf(c, ce.ang if forma in ["curva", "circuito"] else 0.0)
		var ci_info: Dictionary = info.get(str(inizio + i), {}) if info is Dictionary else {}
		var sfondo_f := colore.to_html()
		for fa in fasce:
			if inizio + i >= int(fa.get("da", 0)) and inizio + i <= int(fa.get("a", 0)):
				sfondo_f = str(fa.get("colore", sfondo_f))
		Stile._rett(self, rcell, Color(str(ci_info.get("sfondo", sfondo_f))), minf(l, h) * (0.5 if ce.has("tondo") else (0.12 if forma != "circuito" else 0.02)))
		if forma == "circuito":
			draw_line(Vector2(-l / 2, -h / 2), Vector2(-l / 2, h / 2), Color(1, 1, 1, 0.35), 1.0)
			if i == 0:   # traguardo a scacchi
				for q in 8:
					draw_rect(Rect2(Vector2(-l / 2 + (q % 2) * l * 0.15, -h / 2 + q * h / 8), Vector2(l * 0.15, h / 8)), Stile.PIANO_TESTO if q % 2 == 0 else Color.BLACK)
		draw_set_transform_matrix(_base)
		if ci_info.has("colore") and forma == "anello":
			# fascia della proprietà sul lato interno della casella
			var lungo_b: float = h if int(ce.get("lato", 0)) % 2 == 0 else l
			var corto_b: float = l if int(ce.get("lato", 0)) % 2 == 0 else h
			var band := Vector2(0, -lungo_b * 0.36).rotated(float(ce.ang))
			_trasf(c + band, float(ce.ang))
			draw_rect(Rect2(Vector2(-corto_b * 0.47, -lungo_b * 0.13), Vector2(corto_b * 0.94, lungo_b * 0.26)), Color(str(ci_info.colore)))
			draw_set_transform_matrix(_base)
		var dim_n := int(clampf(minf(l, h) * 0.26, 8, 18))
		if forma != "circuito":
			_testo_centrato(f, str(ci_info.get("nome", inizio + i)), c + Vector2(0, (-minf(l, h) * (0.22 if tappe is Array else 0.15)) if not ci_info.has("nome") else 0.0), dim_n if not ci_info.has("nome") else int(dim_n * 0.75), Color(0, 0, 0, 0.5))
		if segni is Dictionary and segni.has(str(inizio + i)):
			_testo_centrato(f, str(segni[str(inizio + i)]), c + Vector2(0, minf(l, h) * 0.32), int(dim_n * 0.85), Color("#8A2E2E"))
		if curve is Dictionary and curve.has(str(inizio + i)):
			# cartello del limite di curva, fuori dalla pista
			var fuori: Vector2 = c + (c - p).normalized() * h * 1.3
			draw_circle(fuori, dim_n * 0.95, Stile.PIANO_TESTO)
			draw_arc(fuori, dim_n * 0.95, 0, TAU, 24, Color("#C0392B"), 3.0, true)
			_testo_centrato(f, str(curve[str(inizio + i)]), fuori + Vector2(0, dim_n * 0.35), dim_n, Stile.CARTA_SCURA)
		var luogo := {"zona": id, "indice": i}
		var box := Rect2(c - Vector2(maxf(l, h), maxf(l, h)) * 0.45, Vector2(maxf(l, h), maxf(l, h)) * 0.9)
		_luce(box, luogo, minf(l, h) * 0.12)
		_posto(luogo, box)
		rect_tot = rect_tot.expand(c - Vector2(l, h) / 2).expand(c + Vector2(l, h) / 2)
	if tappe is Array:
		for i in mini(tappe.size(), celle.size()):
			var tp = tappe[i]
			if tp is Dictionary:
				if str(tp.get("nome", "")) != "":
					_testo_centrato(f, str(tp.nome), celle[i].c + Vector2(0, -float(celle[i].h) * 0.7), 11, Stile.PIANO_TENUE)
				if tp.get("gettone") is Dictionary:
					_contenuto(tp.gettone, celle[i].c + Vector2(float(celle[i].l), float(celle[i].h)) * 0.28, minf(float(celle[i].l), float(celle[i].h)) * 0.45, false)
	if forma == "ordine":
		var premi: Array = z.get("premi", [])
		for i in mini(premi.size(), n):
			draw_string(f, celle[i].c + Vector2(float(celle[i].l) * 0.75, 6), str(premi[i]), HORIZONTAL_ALIGNMENT_LEFT, tot.x * 0.65, 15, Stile.PIANO_TESTO)
	for fa in fasce:
		var i0 := clampi(int(fa.get("da", 0)) - inizio, 0, n - 1)
		if str(fa.get("premio", "")) != "" and i0 < celle.size():
			_testo_centrato(f, str(fa.premio), celle[i0].c + Vector2(0, -float(celle[i0].h) * 0.75), 12, Stile.PIANO_TESTO)
	if forma == "curva" and n > 0:
		var fine: Vector2 = celle[n - 1].c
		for q in 6:
			draw_rect(Rect2(fine + Vector2(-9 + (q % 2) * 9, -22 + q * 6) + Vector2(0, -float(celle[n - 1].h) * 0.6), Vector2(9, 6)), Color.BLACK if (q + q / 2) % 2 == 0 else Stile.PIANO_TESTO)
	var modello_pz: Dictionary = z.get("pezzo", {})
	if v is Array:   # una pedina per giocatore
		var conta := {}
		for g in v.size():
			for valore in (v[g] if v[g] is Array else [v[g]]):   # più segnalini per giocatore (Brass, Arnak)
				if valore == null:
					continue
				var grezzo := int(valore) - inizio
				# con "giri": true chi supera l'ultima casella ricomincia, con il giro scritto accanto (Rebirth, oltre 100)
				var giro := grezzo / n if z.get("giri", false) is bool and z.get("giri", false) and grezzo >= n else 0   # "giri" numerico è della spirale
				_segnalino_tracciato(z, celle, conta, clampi(grezzo - giro * n, 0, n - 1), g, giro, forma, modello_pz, id, f)
	elif v is Dictionary:
		for k in v:
			var i := clampi(int(k) - inizio, 0, n - 1)
			_contenuto(v[k], celle[i].c, minf(float(celle[i].l), float(celle[i].h)) * 0.8, false)
	_rect_zona[id] = rect_tot
	if str(z.get("etichetta", "")) != "":
		_testo_centrato(f, str(z.etichetta), Vector2(p.x, rect_tot.end.y + 22), 16, Stile.PIANO_TENUE)

## Il primo ritaglio di terreno del tema che esiste tra i nomi dati (i temi chiamano i terreni in modi diversi).
func _terreno_tema(nomi: Array) -> Texture2D:
	for n in nomi:
		var t := Stile.terreno(str(n))
		if t:
			return t
	return null

## Il terreno di una cella con il tema: il ritaglio con lo stesso nome, altrimenti quello del tema nella stessa posizione
## (il primo terreno della griglia prende il primo terreno del tema). Senza tema: null (toni di grigio).
static var _terreni_temi := {}
func _terreno_cella(c: Dictionary) -> Texture2D:
	if Stile.tema_visivo == "":
		return null
	var t := Stile.terreno(str(c.get("terreno", "")))
	if t:
		return t
	if _terreni_temi.is_empty():
		var tt = JSON.parse_string(FileAccess.get_file_as_string("res://temi/temi.json")) if FileAccess.file_exists("res://temi/temi.json") else {}
		for x in (tt.get("temi", []) if tt is Dictionary else []):
			_terreni_temi[str(x.get("id", ""))] = (x.get("terreni", []) as Array).map(func(v): return str(v[0]) if v is Array else str(v))
	var tono := int(c.get("tono", -1))
	if tono < 0:
		return null
	# un tema su misura usa i suoi terreni; se il gioco non ha ancora i ritagli, quelli della riserva nella stessa posizione
	var liste: Array = [_terreni_temi.get(Stile.tema_visivo, [])]
	if Stile.tema_visivo == "su-misura":
		liste = [(Stile.tema_voce.get("terreni", []) as Array).map(func(v): return str(v[0]) if v is Array else str(v)), _terreni_temi.get(Stile.tema_riserva, [])]
	for lista in liste:
		if not lista.is_empty():
			var tt := Stile.terreno(str(lista[tono % lista.size()]))
			if tt:
				return tt
	return null

## Un'icona al posto di una bandiera: lucchetto (requisito), moneta (costo che sale), rombo (filtro).
func _icona_segno(c: Vector2, r: float, tipo: String) -> void:
	match tipo:
		"requisito":
			Stile._tondo(self, c, r, Color("#B8392E"), 1.0)
			draw_arc(c + Vector2(0, -r * 0.15), r * 0.32, PI, TAU, 10, Stile.PIANO_TESTO, maxf(1.5, r * 0.14), true)
			draw_rect(Rect2(c + Vector2(-r * 0.42, -r * 0.12), Vector2(r * 0.84, r * 0.6)), Stile.PIANO_TESTO)
		"aumento":
			Stile._tondo(self, c, r, Color("#D9B44A"), 1.0, true)
			_testo_centrato(ThemeDB.fallback_font, "+", c + Vector2(0, r * 0.4), int(r * 1.2), Stile.CARTA_SCURA)
		_:
			Stile._tondo(self, c, r, Color("#3A2E24"), 1.0)
			Stile.simbolo_seme(self, "rombo", c, r * 0.45, Stile.PIANO_TESTO)

## I luoghi sul tabellone: targhe compatte sparse sull'illustrazione (nei giochi veri i luoghi sono piccole targhe
## dentro il disegno). Titolo, premio e costo come icone, posti come cerchi; le frasi lunghe stanno in Ispeziona.
func _targhe_luoghi(z: Dictionary, luoghi: Array, area: Rect2, f: Font) -> void:
	var id := str(z.id)
	var n := luoghi.size()
	if n == 0:
		return
	var cols := maxi(1, ceili(sqrt(n * area.size.x / area.size.y)))
	var righe := ceili(float(n) / cols)
	var cella := Vector2(area.size.x / cols, area.size.y / righe)
	var w := minf(area.size.x * 0.2, cella.x * 0.86)
	var rp := clampf(w * 0.075, 7, 12)
	var fh := Stile.font("barlow-condensed-latin-700-normal")
	for i in n:
		var l: Dictionary = luoghi[i] if luoghi[i] is Dictionary else {"nome": str(luoghi[i])}
		var pezzi: Array = l.get("pezzi", [])
		var posti := maxi(int(l.get("posti", 0)), pezzi.size())
		if l.get("posti_per_giocatori") is Dictionary:
			for kk in l.posti_per_giocatori:
				if int(kk) <= (vista.get("giocatori", []) as Array).size():
					posti = maxi(int(l.posti_per_giocatori[kk]), pezzi.size())
		var ha_ris: bool = (l.get("premio") is Dictionary and not l.premio.is_empty()) or (l.get("costo") is Dictionary and not l.costo.is_empty())
		var piccolo := area.size.x < 400   # anteprima piccola: solo posti e premio, il titolo resta a Ispeziona
		var h := (8.0 if piccolo else 26.0) + (rp * 2.6 if ha_ris else 0.0) + (rp * 2.6 if posti > 0 or bool(l.get("illimitato", false)) else 0.0)
		# sparse: ogni targa nella sua cella, spostata di poco e in modo sempre uguale (non una griglia a tutta pagina)
		var sp := Vector2(sin(i * 2.3 + 0.7), cos(i * 1.7 + 0.3)) * (cella - Vector2(w, h)) * 0.3
		var r := Rect2(area.position + Vector2(i % cols + 0.5, i / cols + 0.5) * cella - Vector2(w, h) / 2 + sp, Vector2(w, h))
		var chiuso := bool(l.get("chiuso", false)) or bool(l.get("coperto", false))
		Stile._rett(self, Rect2(r.position + Vector2(0, 3), r.size), Color(0, 0, 0, 0.4), 8)
		Stile._rett(self, r, Color("#F3E7CB", 0.82) if not chiuso else Color(Stile.PIANO_PANNELLO, 0.85), 8)
		Stile._bordo(self, r, Color("#5A4126", 0.9), 8, 2)
		var ink := Stile.CARTA_SCURA if not chiuso else Stile.PIANO_TESTO
		var nome := "?" if bool(l.get("coperto", false)) or bool(l.get("da_scoprire", false)) else str(l.get("nome", ""))
		if not piccolo:
			draw_string(fh, r.position + Vector2(8, 19), nome, HORIZONTAL_ALIGNMENT_LEFT, w - 16 - 26, Stile._adatta(fh, nome, w - 42, 16), ink)
		# i segni come icone nell'angolo in alto a destra
		var xi := r.end.x - 14
		for k in ["requisito", "aumento", "filtro"]:
			if str(l.get(k, "")) != "":
				_icona_segno(Vector2(xi, r.position.y + 13), 9, k)
				xi -= 22
		var y := r.position.y + (8.0 if piccolo else 26.0) + rp * 1.2
		if ha_ris:
			var x := r.position.x + 8 + rp
			if l.get("costo") is Dictionary and not l.costo.is_empty():
				x += Stile.riga_risorse(self, Vector2(x, y), rp, l.costo, ink) + rp
				_testo_centrato(f, "→", Vector2(x, y + rp * 0.45), int(rp * 1.4), ink)
				x += rp * 1.6
			if l.get("premio") is Dictionary and not l.premio.is_empty():
				Stile.riga_risorse(self, Vector2(x, y), rp, l.premio, ink)
			y += rp * 2.6
		for k in posti:
			var c := Vector2(r.position.x + 8 + rp + k * rp * 2.4, y)
			if k < pezzi.size() and pezzi[k] is Dictionary:
				_pz(c, rp, pezzi[k], false, {"zona": id, "indice": i})
			else:
				draw_arc(c, rp, 0, TAU, 20, Color(ink, 0.45), 2.0, true)
		if bool(l.get("illimitato", false)):
			var c := Vector2(r.position.x + 8 + rp + posti * rp * 2.4, y)
			draw_arc(c, rp, 0, TAU, 20, Color(ink, 0.45), 2.0, true)
			_testo_centrato(f, "∞", c + Vector2(0, rp * 0.4), int(rp * 1.3), Color(ink, 0.7))
		var luogo := {"zona": id, "indice": i}
		_luce(r, luogo, 8)
		_posto(luogo, r)
	_rect_zona[id] = area

## Gruppi di caselle (Rebirth, Concordia: le province): "gruppi": [{celle: ["x,y"], colore, nome, premio}] (o una chiave dello
## stato). Ogni gruppo ha il contorno del suo colore, il nome e il premio; la corona del colore di chi ha più pezzi nel
## gruppo (maggioranza), se c'è un solo primo.
func _gruppi_griglia(z: Dictionary, v, o: Vector2, lato: float, f: Font, area: Rect2) -> void:
	var gruppi = _da_zona(z, "gruppi")
	if not gruppi is Array:
		return
	var targhe: Array[Rect2] = []   # le targhette sopra la griglia, su più righe se si toccherebbero
	for gr in gruppi:
		var celle := {}
		for k in gr.get("celle", []):
			celle[str(k)] = true
		if celle.is_empty():
			continue
		var col := Color(str(gr.get("colore", "#E2B84A")))
		var conta := {}
		var alto_sx := Vector2(INF, INF)
		for k in celle:
			var xy := (k as String).split(",")
			var x := int(xy[0])
			var y := int(xy[1])
			var r := Rect2(o + Vector2(x, y) * lato, Vector2(lato, lato))
			draw_rect(r, Color(col, 0.16))
			alto_sx = Vector2(minf(alto_sx.x, r.position.x), minf(alto_sx.y, r.position.y))
			for lato_c in [[Vector2i(0, -1), r.position, Vector2(r.end.x, r.position.y)], [Vector2i(1, 0), Vector2(r.end.x, r.position.y), r.end], [Vector2i(0, 1), Vector2(r.position.x, r.end.y), r.end], [Vector2i(-1, 0), r.position, Vector2(r.position.x, r.end.y)]]:
				if not celle.has("%d,%d" % [x + lato_c[0].x, y + lato_c[0].y]):
					draw_line(lato_c[1], lato_c[2], col, maxf(2.5, lato * 0.07), true)
			var cosa = v.get(k) if v is Dictionary else null
			for pz in (cosa if cosa is Array else [cosa]):
				if pz is Dictionary and pz.has("giocatore"):
					conta[int(pz.giocatore)] = int(conta.get(int(pz.giocatore), 0)) + 1
		var primo := -1
		var max_c := 0
		var pari := false
		for g in conta:
			if conta[g] > max_c:
				max_c = conta[g]
				primo = g
				pari = false
			elif conta[g] == max_c:
				pari = true
		var corona := primo >= 0 and not pari
		var testo := str(gr.get("nome", "")) + ("  " + str(gr.premio) if gr.has("premio") else "")
		if testo.strip_edges() == "" and not corona:
			continue
		var w := f.get_string_size(testo, HORIZONTAL_ALIGNMENT_LEFT, -1, 12).x + 12 + (20 if corona else 0)
		var rt := Rect2(Vector2(clampf(alto_sx.x, area.position.x, area.end.x - w), area.position.y - 24), Vector2(w, 18))
		var sovrapposta := true
		while sovrapposta:
			sovrapposta = false
			for q in targhe:
				if q.grow(3).intersects(rt):
					rt.position.y -= 22
					sovrapposta = true
		targhe.append(rt)
		# il filo del colore dalla targhetta al gruppo
		if alto_sx.y - area.position.y < lato:   # solo se non attraversa altre caselle; altrimenti basta il colore
			draw_line(Vector2(rt.position.x + 8, rt.end.y), Vector2(rt.position.x + 8, alto_sx.y + 4), Color(col, 0.8), 2.0)
		Stile._rett(self, rt, Color(col, 0.95), 6)
		var xt := rt.position.x + 6
		if corona:
			Stile.simbolo_seme(self, "corona", Vector2(xt + 8, rt.position.y + 9), 7, _colore_giocatore(primo))
			xt += 20
		draw_string(f, Vector2(xt, rt.position.y + 13), testo, HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Stile.CARTA_SCURA)

## M13: le caselle disegnate dall'editor (o a parole): forme semplici con il nome, l'azione (icona e colore per famiglia),
## i posti per i meeple, i collegamenti e le frecce del percorso. dati: l'elenco delle caselle dello stato (con i pezzi);
## con "contenitore": "plancia" i dati sono le plance e si disegnano le caselle della plancia di chi guarda.
## Clic: {zona, indice}. x, y, l, h in frazioni della zona.
const FAMIGLIE_AZIONE := {"prendi": "#3E8E4A", "paga": "#B5654A", "punti": "#D9A93A", "muovi": "#2E6FB8"}

## Le righe dell'azione: una per effetto ("paga 2 pietra · 1 oro", "+5 punti", "avanti di 3 → 7").
func _righe_azione(az, i: int, ordine: Array, caselle: Array) -> Array:
	var out := []
	if not az is Dictionary:
		return out
	var lista := func(d: Dictionary) -> String:
		var p := []
		for k in d:
			p.append("%d%s%s" % [int(d[k]), char(160), Lingua.g(str(k))])   # spazio che non va a capo: "1 oro" resta insieme
		return " · ".join(p)
	if az.get("paga") is Dictionary and not az.paga.is_empty():
		out.append(Lingua.t("paga") + " " + lista.call(az.paga))
	if az.get("prendi") is Dictionary and not az.prendi.is_empty():
		out.append(Lingua.t("prendi") + " " + lista.call(az.prendi))
	if az.has("punti"):
		out.append(Lingua.g("%+d punti" % int(az.punti)))
	if az.has("muovi"):
		var m := int(az.muovi)
		var nb := char(160)   # spazi che non vanno a capo: "di 2 → 7" resta insieme
		var t := Lingua.g("avanti di %d" % m if m >= 0 else "indietro di %d" % -m).replace(" ", nb)
		if i in ordine:   # il numero della casella d'arrivo
			t += nb + "→" + nb + "%d" % int(caselle[ordine[clampi(ordine.find(i) + m, 0, ordine.size() - 1)]].ordine)
		out.append(t)
	if int(az.get("fermo", 0)) > 0:
		out.append(Lingua.g("salti un turno" if int(az.fermo) == 1 else "salti %d turni" % int(az.fermo)))
	if az.get("ancora", false):
		out.append(Lingua.g("ritiri il dado"))
	return out

## Le righe spezzate sulle parole per stare in largo.
func _a_capo(f: Font, testi: Array, largo: float, dim: int) -> Array:
	var righe := []
	for riga in testi:
		var cur := ""
		for parola in str(riga).split(" "):
			var prova := parola if cur == "" else cur + " " + parola
			if cur != "" and f.get_string_size(prova, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x > largo:
				righe.append(cur)
				cur = parola
			else:
				cur = prova
		righe.append(cur)
	return righe

## Il simbolo della famiglia nel suo tondo: + prendi, − paga, stella punti, freccia curva muovi (avanti o indietro).
func _icona_famiglia(c: Vector2, r: float, fam: String, avanti := true) -> void:
	draw_circle(c, r, Color(FAMIGLIE_AZIONE.get(fam, "#5A4126")))
	var w := maxf(1.6, r * 0.22)
	match fam:
		"prendi":
			draw_line(c - Vector2(r * 0.5, 0), c + Vector2(r * 0.5, 0), Stile.PIANO_TESTO, w)
			draw_line(c - Vector2(0, r * 0.5), c + Vector2(0, r * 0.5), Stile.PIANO_TESTO, w)
		"paga":
			draw_line(c - Vector2(r * 0.5, 0), c + Vector2(r * 0.5, 0), Stile.PIANO_TESTO, w)
		"punti":
			Stile.simbolo_seme(self, "stella", c, r * 0.62, Stile.PIANO_TESTO)
		"muovi":
			var s := 1.0 if avanti else -1.0
			draw_arc(c + Vector2(0, r * 0.15), r * 0.48, PI * (1.1 if avanti else -0.1), PI * (1.9 if avanti else 0.9) if avanti else PI * -0.9, 12, Stile.PIANO_TESTO, w, true)
			var punta := c + Vector2(s * r * 0.46, r * 0.02)
			draw_colored_polygon(PackedVector2Array([punta + Vector2(s * r * 0.2, -r * 0.05), punta + Vector2(-s * r * 0.18, -r * 0.05), punta + Vector2(0, r * 0.3)]), Stile.PIANO_TESTO)

## M13: le caselle disegnate dall'editor (o a parole): forme piatte con il nome, l'azione (una riga per effetto, icona e
## colore per famiglia), i posti per i meeple, i collegamenti e il verso del percorso. dati: l'elenco delle caselle dello
## stato (con i pezzi); con "contenitore": "plancia" i dati sono le plance e si disegnano le caselle di chi guarda.
## Clic: {zona, indice}. x, y, l, h in frazioni della zona. La curva di "muovi" compare solo al passaggio del mouse o
## per un secondo dopo un salto (stato.salto = {da, a}).
## Una casella riportata dentro una colonna della zona (frazioni della colonna → frazioni della zona); i pezzi restano gli stessi.
func _in_colonna(c: Dictionary, col: Rect2) -> Dictionary:
	var k := c.duplicate()
	var punto := func(q): return [col.position.x + float(q[0]) * col.size.x, col.position.y + float(q[1]) * col.size.y]
	k.x = col.position.x + float(c.get("x", 0.5)) * col.size.x
	k.y = col.position.y + float(c.get("y", 0.5)) * col.size.y
	k.l = float(c.get("l", 0.16)) * col.size.x
	k.h = float(c.get("h", 0.2)) * col.size.y
	if c.get("poligono") is Array:
		k.poligono = (c.poligono as Array).map(punto)
	if c.get("poligoni") is Array:
		k.poligoni = (c.poligoni as Array).map(func(an): return (an as Array).map(punto))
	return k

## M33.3: la legenda dei colori delle caselle che hanno un significato ("rosso = attacco"), sotto la zona.
func _legenda_caselle(caselle: Array, r: Rect2) -> void:
	var voci := {}
	for c in caselle:
		if c is Dictionary and str(c.get("significato", "")) != "" and str(c.get("colore", "")) != "":
			voci[str(c.colore)] = str(c.significato)
	if voci.is_empty():
		return
	var f := Stile.font_ui(500)
	var x := r.position.x
	var y := r.end.y + 10.0
	var larghe := 0.0
	for col in voci:
		larghe += 14.0 + 6.0 + f.get_string_size(str(voci[col]), HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x + 14.0
	Stile._rett(self, Rect2(Vector2(x, y), Vector2(larghe + 10.0, 26)), Color(Color("#0B0B0C"), 0.7), 13)
	x += 10.0
	for col in voci:
		Stile._rett(self, Rect2(Vector2(x, y + 6), Vector2(14, 14)), Color(col), 4)
		draw_string(f, Vector2(x + 20, y + 18), str(voci[col]), HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Stile.PIANO_TESTO)
		x += 14.0 + 6.0 + f.get_string_size(str(voci[col]), HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x + 14.0

func _caselle_zona(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var caselle: Array = []
	if str(z.get("contenitore", "tabellone")) == "plancia":
		if v is Array and io < v.size() and v[io] is Dictionary:
			caselle = v[io].get("caselle", [])
	elif v is Array:
		caselle = v
	var tot := Vector2(float(z.get("larghezza", 0.6)) * size.x, float(z.get("altezza", 0.6)) * size.y)
	var o := p - tot / 2
	var prop := float(aspetto.get("partita", {}).get("proporzione", 0)) if aspetto.get("partita") is Dictionary else 0.0
	# più contenitori nel tabellone comune (uno aggiunto da I miei asset): uno accanto all'altro, in colonne; la colonna
	# dei territori tiene la proporzione dei suoi contorni
	var gruppi_k := []
	for c in caselle:
		var k_id := str(c.get("contenitore", "tabellone")) if c is Dictionary else ""
		if not gruppi_k.has(k_id):
			gruppi_k.append(k_id)
	var zone_k := []   # con più contenitori: il riquadro di ognuno (frazioni della zona), con il suo fondo
	if gruppi_k.size() > 1 and str(z.get("contenitore", "tabellone")) != "plancia":
		var n_k := gruppi_k.size()
		var gap := 16.0 / tot.x
		var larga := (1.0 - gap * (n_k - 1)) / n_k
		for i in n_k:
			zone_k.append(Rect2(Vector2(i * (larga + gap), 0), Vector2(larga, 1)))
		# nello stesso contenitore le caselle della stessa forma hanno la stessa misura: la più piccola, che entra per tutte
		var misura := {}
		for c in caselle:
			if not c.get("poligono") is Array:
				var chiave := "%s/%s" % [c.get("contenitore", "tabellone"), c.get("forma", "")]
				var m: Vector2 = misura.get(chiave, Vector2(INF, INF))
				misura[chiave] = Vector2(minf(m.x, float(c.get("l", 0.16))), minf(m.y, float(c.get("h", 0.2))))
		# in un contenitore quasi vuoto le caselle crescono fino a 1.6 volte, finché non si toccano e restano dentro
		var crescita := {}
		for c in caselle:
			var ch := "%s/%s" % [c.get("contenitore", "tabellone"), c.get("forma", "")]
			if not misura.has(ch):
				continue
			var m: Vector2 = misura[ch]
			var x := float(c.get("x", 0.5))
			var y := float(c.get("y", 0.5))
			var fmax := minf(1.6, minf(2 * minf(x, 1 - x) / m.x, 2 * minf(y, 1 - y) / m.y) * 0.96)
			for d in caselle:
				if d != c and "%s/%s" % [d.get("contenitore", "tabellone"), d.get("forma", "")] == ch:
					fmax = minf(fmax, maxf(absf(float(d.get("x", 0.5)) - x) / m.x, absf(float(d.get("y", 0.5)) - y) / m.y) * 0.92)
			crescita[ch] = minf(crescita.get(ch, 1.6), maxf(1.0, fmax))
		for ch in crescita:
			misura[ch] *= crescita[ch]
		var nuove := []
		for c in caselle:
			var col: Rect2 = zone_k[gruppi_k.find(str(c.get("contenitore", "tabellone")))]
			if prop > 0 and c.has("regione"):
				var cw := col.size.x * tot.x
				var fit := (Vector2(cw, cw / prop) if cw / prop <= tot.y else Vector2(tot.y * prop, tot.y)) * 0.94
				col = Rect2(col.position + (col.size - fit / tot) / 2, fit / tot)
			var k: Dictionary = c
			var chiave := "%s/%s" % [c.get("contenitore", "tabellone"), c.get("forma", "")]
			if misura.has(chiave):
				k = c.duplicate()
				k.l = misura[chiave].x
				k.h = misura[chiave].y
			nuove.append(_in_colonna(k, col))
		caselle = nuove
	elif prop > 0 and caselle.any(func(c): return c is Dictionary and c.has("regione")):
		# una mappa a territori: la stessa proporzione dei suoi contorni, il più grande possibile nel riquadro
		var dentro_r := Vector2(tot.x, tot.x / prop) if tot.x / prop <= tot.y else Vector2(tot.y * prop, tot.y)
		dentro_r *= 0.94
		o = p - dentro_r / 2
		tot = dentro_r
	var tel := str(z.get("telefono", ""))   # "" sul computer: lì non cambia niente
	if tel == "percorso" and gruppi_k.size() == 1:
		var serp := _serpentina(caselle, tot)
		if serp.is_empty():
			tel = ""
		else:
			caselle = serp
	var fondo_tema := Stile.da_tema("plancia.png")
	for r_k in (zone_k if not zone_k.is_empty() else [Rect2(0, 0, 1, 1)]):
		var rz := Rect2(o + r_k.position * tot, r_k.size * tot)
		if fondo_tema:
			Stile._rett(self, Rect2(rz.position + Vector2(0, 6), rz.size), Color(0, 0, 0, 0.35), 14)
			Stile._immagine_in(self, fondo_tema, rz)
			if caselle.any(func(c): return c is Dictionary and c.get("poligono") is Array):
				# sotto una mappa (territori, griglia, esagoni) la plancia del tema si vela al 55%: chiaro su una plancia scura,
				# scuro su una chiara, così la mappa si stacca dal fondo
				Stile.velo(fondo_tema)
				Stile._rett(self, rz, Color("#F4F1EA" if float(Stile._veli[fondo_tema]) < 0.5 else "#15120F", 0.55), 14)
			Stile._bordo(self, rz, Color(Stile.PIANO_TESTO, 0.7), 14, 2)
		else:
			Stile._rett(self, rz, Color(0, 0, 0, 0.18), 14)
	var centri := {}
	var rett := []
	for i in caselle.size():
		var c: Dictionary = caselle[i]
		var dim := Vector2(float(c.get("l", 0.16)) * tot.x, float(c.get("h", 0.2)) * tot.y)
		if tel == "" and str(c.get("forma", "quadrato")) in ["cerchio", "quadrato", "triangolo"]:
			dim = Vector2.ONE * minf(dim.x, dim.y)
		var cc := o + Vector2(float(c.get("x", 0.5)), float(c.get("y", 0.5))) * tot
		centri[str(c.get("id", i))] = cc
		if c.get("poligono") is Array:
			var pr := Rect2(cc, Vector2.ZERO)
			for anello in (c.poligoni if c.get("poligoni") is Array else [c.poligono]):
				for q in anello:
					pr = pr.expand(o + Vector2(float(q[0]), float(q[1])) * tot)
			rett.append(pr)
			continue
		rett.append(Rect2(cc - dim / 2, dim))
	if tel == "lavoratori":
		# un po' più larghe, finché restano 6 px dalla vicina di fila e dentro il tabellone
		var prima := rett.duplicate()
		for i in rett.size():
			var r0: Rect2 = prima[i]
			if caselle[i].has("poligono"):
				continue
			var piu := minf(14.0, 2 * minf(r0.position.x - o.x, o.x + tot.x - r0.end.x))
			for j in prima.size():
				var r1: Rect2 = prima[j]
				if j != i and r0.position.y < r1.end.y and r1.position.y < r0.end.y:
					piu = minf(piu, absf(r0.get_center().x - r1.get_center().x) - (r0.size.x + r1.size.x) / 2 - 6)
			rett[i] = r0.grow_individual(maxf(0, piu) / 2, 0, maxf(0, piu) / 2, 0)
	var ordine := []
	for i in caselle.size():
		if caselle[i].has("ordine"):
			ordine.append(i)
	ordine.sort_custom(func(a, b): return float(caselle[a].ordine) < float(caselle[b].ordine))
	# sotto le caselle: i collegamenti, poi le linee del percorso con il chevron a metà nel verso giusto
	# linee e frecce a contrasto con il fondo: inchiostro sui fondi chiari (la plancia del tema), avorio su quelli scuri
	var chiaro := fondo_tema != null and Stile.velo(fondo_tema) > 0.05
	var inchiostro := Stile.CARTA_SCURA if chiaro else Stile.PIANO_TESTO
	var linea := Color(inchiostro, 0.6 if chiaro else 0.5)
	for c in caselle:
		for altro in c.get("collegamenti", []):
			if centri.has(str(altro)) and centri.has(str(c.get("id", ""))):
				draw_line(centri[str(c.id)], centri[str(altro)], linea, 3.0, true)
	for t in aspetto.get("tratte", []):
		if t is Dictionary and centri.has(str(t.get("da", ""))) and centri.has(str(t.get("a", ""))):
			var a: Vector2 = centri[str(t.da)]
			var b: Vector2 = centri[str(t.a)]
			var n_t := int(t.get("posti", 0))
			if n_t <= 0:
				draw_line(a, b, linea, 3.0, true)
				continue
			# con i posti la tratta è una fila di segmenti arrotondati, 2 px tra l'uno e l'altro (come U7)
			var dir_t := (b - a).normalized()
			var lungo := a.distance_to(b) * 0.56
			var passo_t := lungo / n_t
			var inizio_t := a.lerp(b, 0.22)
			for k in n_t:
				_trasf(inizio_t + dir_t * passo_t * (k + 0.5), dir_t.angle())
				Stile._rett(self, Rect2(Vector2(-passo_t / 2 + 1, -7), Vector2(passo_t - 2, 14)), Color(str(t.get("colore", "#E9DCC0"))) if str(t.get("colore", "")) != "" else Color("#E9DCC0"), 4)
				draw_set_transform_matrix(_base)
	for k in range(1, ordine.size()):
		var a: Vector2 = rett[ordine[k - 1]].get_center()
		var b: Vector2 = rett[ordine[k]].get_center()
		draw_line(a, b, linea, 3.0, true)
		var m := a.lerp(b, 0.5)
		var d := (b - a).normalized()
		var n := Vector2(-d.y, d.x)
		draw_colored_polygon(PackedVector2Array([m + d * 7, m - d * 5 + n * 6, m - d * 5 - n * 6]), Color(inchiostro, 0.85))
	var fh := Stile.font("barlow-condensed-latin-700-normal")
	var salto = vista.get("salto")
	var appena := _t - _t_agg < 1.0
	for i in caselle.size():
		var c: Dictionary = caselle[i]
		var r: Rect2 = rett[i]
		var az = c.get("azione", {})
		var fam := ""
		if az is Dictionary:
			for k in ["paga", "prendi", "muovi", "punti"]:   # l'ultima trovata vince: punti e muovi dicono di più di paga
				if az.has(k):
					fam = k
		var col := Color(str(c.get("colore", "#F3E7CB")))
		var bordo := Color(FAMIGLIE_AZIONE.get(fam, "#5A4126"))
		var forma := str(c.get("forma", "quadrato"))
		var ombra := Color(0, 0, 0, 0.28)
		var cen := r.get_center()
		# forme piatte: fondo pieno, contorno di 2 px, la stessa ombra morbida per tutte
		if c.get("poligono") is Array:
			# M15: la cella di una griglia (o la regione di un territorio): il suo poligono, il terreno come fondo
			var tex_t := _terreno_cella(c)
			var regione := c.has("regione")
			for anello in (c.poligoni if c.get("poligoni") is Array else [c.poligono]):
				var pts := PackedVector2Array()
				for q in anello:
					pts.append(o + Vector2(float(q[0]), float(q[1])) * tot)
				if pts.size() < 3:
					continue
				var pz_g: Array = c.get("pezzi", [])
				var padrone := int(pz_g[0].get("giocatore", 0)) if regione and not pz_g.is_empty() and pz_g[0] is Dictionary else -1
				if tex_t:
					var uv := PackedVector2Array()
					for q in pts:
						uv.append((q - r.position) / r.size)
					draw_colored_polygon(pts, Color.WHITE, uv, tex_t)
					if padrone >= 0:
						draw_colored_polygon(pts, Color(_colore_giocatore(padrone), 0.2))   # di chi è, sopra il terreno
				else:
					var tono := int(c.get("tono", -1))
					var fondo := Color.from_hsv(0, 0, 0.96 - 0.10 * (tono % 6)) if tono >= 0 else Color("#F3EEE4")
					# il colore di chi controlla la regione, sopra il grigio del gruppo
					var pz_r: Array = c.get("pezzi", [])
					if regione and not pz_r.is_empty() and pz_r[0] is Dictionary:
						fondo = fondo.lerp(_colore_giocatore(int(pz_r[0].get("giocatore", 0))), 0.38)
					draw_colored_polygon(pts, fondo)
				var giro := pts.duplicate()
				giro.append(pts[0])
				if padrone >= 0:
					draw_polyline(giro, _colore_giocatore(padrone), 3.0, true)
				else:
					draw_polyline(giro, Color(Stile.CARTA_SCURA, 0.7 if regione else 0.55), 1.0 if regione else 1.2, true)
			if regione:
				# la regione: nome al centro, partenza, truppe (un cubo con il numero)
				var dim_r := int(clampf(minf(r.size.x, r.size.y) * 0.16, 9, 13))
				# su una regione piccola solo l'iniziale (il nome intero sta nel Foglietto e nella cronaca)
				var nome_r := str(c.get("nome", ""))
				_nomi_regioni.append([r, nome_r])   # il nome intero nel tooltip, anche quando qui si accorcia
				if dim_r < 10 or f.get_string_size(nome_r, HORIZONTAL_ALIGNMENT_LEFT, -1, maxi(dim_r, 10)).x > r.size.x * 0.9:
					nome_r = nome_r.left(1)
				dim_r = maxi(dim_r, 10)
				# il nome in una targhetta scura (11 px, angoli 4): si legge su qualunque terreno
				var wn := f.get_string_size(nome_r, HORIZONTAL_ALIGNMENT_LEFT, -1, 11).x + 10
				Stile._rett(self, Rect2(cen + Vector2(-wn / 2, -dim_r * 0.4 - 13), Vector2(wn, 16)), Color("#0B0B0C", 0.85), 4)
				_testo_centrato(f, nome_r, cen + Vector2(0, -dim_r * 0.4), 11, Stile.PIANO_TESTO)
				if c.has("partenza"):
					Stile._tondo(self, cen + Vector2(-dim_r * 1.6, dim_r * 0.9), 7, Stile.CARTA_SCURA, 1.0)
					_testo_centrato(f, str(int(c.partenza)), cen + Vector2(-dim_r * 1.6, dim_r * 0.9 + 4), 10, Stile.PIANO_TESTO)
				var truppe: Array = c.get("pezzi", [])
				if not truppe.is_empty() and truppe[0] is Dictionary:
					# le truppe: il cubo del colore e il numero in un chip, sempre leggibile (12 px)
					var testo_t := "×%d" % truppe.size()
					var wc := f.get_string_size(testo_t, HORIZONTAL_ALIGNMENT_LEFT, -1, 12).x + 26
					var rc := Rect2(cen + Vector2(-wc / 2, dim_r * 0.35), Vector2(wc, 18))
					Stile._rett(self, rc, Color(Stile.CARTA_SCURA, 0.85), 9)
					_pz(rc.position + Vector2(10, 9), 6, truppe[0], false, {"zona": id, "indice": i})
					draw_string(f, rc.position + Vector2(19, 14), testo_t, HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Stile.PIANO_TESTO)
				var luogo_r := {"zona": id, "indice": i}
				_luce(Rect2(cen - Vector2(18, 14), Vector2(36, 28)), luogo_r, 8)
				_posto(luogo_r, Rect2(cen - Vector2(22, 18), Vector2(44, 36)))
				continue
			if tex_t == null and str(c.get("terreno", "")) != "":
				# il nome sul bordo basso della cella, lontano dal gettone (bianco sui due grigi più scuri)
				_testo_centrato(f, str(c.terreno), cen + Vector2(0, r.size.y * 0.42), int(clampf(r.size.y * 0.12, 9, 12)), Color.WHITE if int(c.get("tono", 0)) % 6 >= 4 else Stile.CARTA_SCURA)
			if c.has("numero"):
				_contenuto({"numero_dado": int(c.numero)}, cen + Vector2(0, -r.size.y * 0.04), minf(r.size.x, r.size.y) * 1.1, false)
			if c.has("partenza"):
				Stile._tondo(self, cen + Vector2(r.size.x * 0.28, -r.size.y * 0.22), 6, _colore_giocatore(int(c.partenza) - 1), 1.0)
			var testo_c := Lingua.g(Regole.azione_testo(c.get("azione", {})))
			if testo_c != "":
				_testo_centrato(f, testo_c, cen + Vector2(0, -r.size.y * 0.3), int(clampf(r.size.y * 0.12, 9, 12)), Stile.CARTA_SCURA)
			var pz_c: Array = c.get("pezzi", [])
			for k in pz_c.size():
				if pz_c[k] is Dictionary:
					# il pezzo nell'angolo in basso a destra: il numero resta leggibile
					_pz(cen + Vector2(-r.size.x * (0.27 - k * 0.14), r.size.y * 0.2), minf(r.size.x, r.size.y) * 0.12, pz_c[k], false, {"zona": id, "indice": i})
			var luogo_c := {"zona": id, "indice": i}
			_luce(r.grow(-r.size.x * 0.12), luogo_c, r.size.x * 0.3)
			_posto(luogo_c, r.grow(-r.size.x * 0.12))
			continue
		# al telefono cerchio e triangolo restano riconoscibili ma tengono il testo: angoli molto tondi e tetto a punta
		var piena: bool = tel != "" and forma in ["cerchio", "quadrato", "triangolo"]
		var disegno := forma
		if piena:
			disegno = "casa" if forma == "triangolo" else "piena"
		var tetto := r.size.y * 0.2 if disegno == "casa" else 0.0
		var raggio := minf(r.size.x, r.size.y) * 0.32 if piena and forma == "cerchio" else 10.0
		match disegno:
			"casa":
				var pts := PackedVector2Array([Vector2(cen.x, r.position.y), Vector2(r.end.x, r.position.y + tetto), r.end, Vector2(r.position.x, r.end.y), Vector2(r.position.x, r.position.y + tetto)])
				var pts_o := PackedVector2Array()
				for q in pts:
					pts_o.append(q + Vector2(0, 3))
				draw_colored_polygon(pts_o, ombra)
				draw_colored_polygon(pts, col)
				pts.append(pts[0])
				draw_polyline(pts, bordo, 2.0, true)
			"cerchio":
				draw_circle(cen + Vector2(0, 3), r.size.x / 2 + 1, ombra)
				draw_circle(cen, r.size.x / 2, col)
				draw_arc(cen, r.size.x / 2, 0, TAU, 48, bordo, 2.0, true)
			"triangolo":
				var pts := PackedVector2Array([Vector2(cen.x, r.position.y), r.end, Vector2(r.position.x, r.end.y)])
				var pts_o := PackedVector2Array()
				for q in pts:
					pts_o.append(q + Vector2(0, 3))
				draw_colored_polygon(pts_o, ombra)
				draw_colored_polygon(pts, col)
				pts.append(pts[0])
				draw_polyline(pts, bordo, 2.0, true)
			_:
				Stile._rett(self, Rect2(r.position + Vector2(0, 3), r.size), ombra, raggio)
				Stile._rett(self, r, col, raggio)
				Stile._bordo(self, r, bordo, raggio, 2)
		if piena:
			forma = "rettangolo"   # da qui testo e posti come in un rettangolo
		var ink := Stile.CARTA_SCURA if col.get_luminance() > 0.5 else Stile.PIANO_TESTO
		# il badge della famiglia sull'angolo in alto a sinistra, per metà fuori dalla forma: non copre il titolo
		var rb := 8.0 if piena else 9.0
		var piccola: bool = tel != "" and i in ordine and r.size.y < 60   # percorso lungo al telefono: solo numero, effetto in un'etichetta e nome
		var pos_b := r.position + Vector2(2, 2 + tetto)
		if forma == "cerchio":
			pos_b = cen + Vector2(-1, -1).normalized() * (r.size.x / 2 - 8 - rb)
		elif forma == "triangolo":
			pos_b = Vector2(cen.x, r.position.y + r.size.y * 0.36)   # verso la punta, sopra il testo e lontano dai posti
		if fam != "":
			if fam == "muovi":
				var mv := int(az.get("muovi", 0))
				var testo_chip := ("→%d" % mv) if mv >= 0 else ("←%d" % -mv)
				var wc := fh.get_string_size(testo_chip, HORIZONTAL_ALIGNMENT_LEFT, -1, 14).x + 10
				var rc := Rect2(pos_b - Vector2(rb, rb), Vector2(wc, 20))
				Stile._rett(self, rc, Color(FAMIGLIE_AZIONE.muovi), 6)
				draw_string(fh, rc.position + Vector2(5, 15), testo_chip, HORIZONTAL_ALIGNMENT_LEFT, -1, 14, Stile.PIANO_TESTO)
			else:
				_icona_famiglia(pos_b, rb, fam, true)
		elif piccola and az is Dictionary and (int(az.get("fermo", 0)) > 0 or az.get("ancora", false)):
			var testo_e := Lingua.t("salta %d") % int(az.fermo) if int(az.get("fermo", 0)) > 0 else Lingua.t("ritira")
			var re := Rect2(pos_b - Vector2(rb, rb), Vector2(fh.get_string_size(testo_e, HORIZONTAL_ALIGNMENT_LEFT, -1, 11).x + 8, 16))
			Stile._rett(self, re, Color(FAMIGLIE_AZIONE.paga if testo_e != "ritira" else FAMIGLIE_AZIONE.prendi), 6)
			draw_string(fh, re.position + Vector2(4, 12), testo_e, HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Stile.PIANO_TESTO)
		# il numero d'ordine nel percorso, piccolo in alto a destra
		if i in ordine:
			var pos_n := r.position + Vector2(r.size.x - (14 if piena else 10), 16 + tetto)
			if forma == "cerchio":
				pos_n = cen + Vector2(0, -r.size.y * 0.32)
			elif forma == "triangolo":
				pos_n = Vector2(r.end.x - r.size.x * 0.2, r.end.y - 8)
			if piccola:
				pos_n = Vector2(r.end.x - 9, r.position.y + 13)
			_testo_centrato(fh, str(int(c.ordine)), pos_n, 12 if piccola else 15, Color(ink, 0.65))
		# testo: nome e righe dell'azione, mai sotto 12 px; nel triangolo nel terzo basso, largo al massimo il 70% della base
		var nome_c := str(c.get("nome", ""))
		if i in ordine and nome_c == str(int(c.ordine)):
			nome_c = ""   # il numero c'è già nell'angolo
		var largo := r.size.x * (0.94 if piccola else 0.88)
		var y0 := cen.y - r.size.y * 0.16
		if forma == "cerchio":
			largo = r.size.x * 0.72
		elif forma == "triangolo":
			largo = r.size.x * 0.7 * 0.62
			y0 = r.position.y + r.size.y * 0.5
		var dim_t := int(clampf(r.size.y * 0.13, 12, 15))
		var passo := dim_t + 3.0
		# al telefono il nome va sotto il badge; se è lungo va a capo tra le parole, poi si stringe fino a 9 px
		var dim_n := dim_t + 2
		var nomi := [nome_c] if nome_c != "" else []
		if piena or piccola:
			y0 = r.position.y + tetto + maxf(r.size.y * 0.3 - tetto, 29.0)
			while dim_n > (8 if piccola else 9) and Array(nome_c.split(" ")).any(func(w): return fh.get_string_size(w, HORIZONTAL_ALIGNMENT_LEFT, -1, dim_n).x > largo):
				dim_n -= 1
			if nome_c != "":
				nomi = _a_capo(fh, [nome_c], largo, dim_n)
		# le righe dell'azione vanno a capo sulle parole; al massimo 3, oltre "…" (il testo intero è nel Foglietto)
		var testi := _righe_azione(az, i, ordine, caselle)
		if piccola:
			testi = []
		var righe := _a_capo(f, testi, largo, dim_t)
		var sopra_posti := r.end.y - 2 * clampf(r.size.y * 0.1, 7, 12) - (r.size.y * 0.1 if forma != "triangolo" else 6.0) - 2
		var riga_nome := nomi.size()
		if piena:   # posti più vicini al bordo; senza posti (percorso) il testo usa tutta la casella
			var senza := int(c.get("posti", 1)) <= 0 and (c.get("pezzi", []) as Array).is_empty() and not bool(c.get("illimitato", false))
			sopra_posti = r.end.y - (3.0 if senza else 2 * clampf(r.size.y * 0.1, 7, 12) + 6.0)
		if righe.size() > 3 or (not righe.is_empty() and y0 + (righe.size() - 1 + riga_nome) * passo + 3 > sopra_posti):
			# il testo finirebbe sotto i posti: parte più in alto e si stringe fino a 9 px, finché le righe ci stanno tutte
			var dim_0 := dim_t
			for d in range(dim_0, 8, -1):
				dim_t = d
				passo = d + (3.0 if d == dim_0 else 1.5)
				if forma != "triangolo":
					y0 = r.position.y + (r.size.y * 0.24 if forma == "cerchio" else tetto + d + 5.0)
				righe = _a_capo(f, testi, largo, d)
				if y0 + (righe.size() - 1 + riga_nome) * passo + 3 <= sopra_posti:
					break
			var max_r := maxi(1, int((sopra_posti - 3 - y0) / passo) + 1 - riga_nome)
			if righe.size() > max_r:
				righe = righe.slice(0, max_r)
				righe[-1] = str(righe[-1]) + "…"
		if piccola:
			passo = dim_n
			y0 = r.end.y - 4 - (nomi.size() - 1) * passo
		for k in nomi.size():
			_testo_centrato(fh, str(nomi[k]), Vector2(cen.x, y0 + k * passo), dim_n if piena or piccola else dim_t + 2, ink)
		for k in righe.size():
			_testo_centrato(f, str(righe[k]), Vector2(cen.x, y0 + (k + riga_nome) * passo), dim_t, Color(ink, 0.82))
		# muovi: la curva verso l'arrivo solo al passaggio del mouse o subito dopo il salto
		var luogo := {"zona": id, "indice": i}
		if az is Dictionary and az.has("muovi") and i in ordine:
			var dest: int = ordine[clampi(ordine.find(i) + int(az.muovi), 0, ordine.size() - 1)]
			var appena_qui: bool = appena and salto is Dictionary and int(salto.get("da", -1)) == i
			if dest != i and (_sopra == luogo or appena_qui):
				_freccia(cen, rett[dest].get_center(), Color(bordo, 0.9), 3.0, true)
		# i posti: cerchi; "illimitato" è un solo cerchio tratteggiato con ∞ dentro
		var pezzi: Array = c.get("pezzi", [])
		var illim := bool(c.get("illimitato", false))
		var posti := pezzi.size() if illim else maxi(int(c.get("posti", 1)), pezzi.size())
		var rp := clampf(r.size.y * 0.1, 7, 12)
		var n_vis := posti + (1 if illim else 0)
		var y_p := r.end.y - rp - (5.0 if piena else (r.size.y * 0.1 if forma != "triangolo" else 6.0))
		for k in n_vis:
			var cp := Vector2(cen.x + (k - (n_vis - 1) / 2.0) * rp * 2.4, y_p)
			if k < pezzi.size() and pezzi[k] is Dictionary:
				_pz(cp, rp, pezzi[k], false, luogo)
			elif k < posti:
				draw_arc(cp, rp, 0, TAU, 20, Color(ink, 0.45), 2.0, true)
			else:
				for q in 10:
					draw_arc(cp, rp, q * TAU / 10, q * TAU / 10 + TAU / 20, 4, Color(ink, 0.55), 2.0, true)
				_testo_centrato(f, "∞", cp + Vector2(0, rp * 0.45), int(rp * 1.4), Color(ink, 0.75))
		_luce(r, luogo, raggio)
		_posto(luogo, r)
	_confini_di_gruppo(caselle, o, tot)
	var et := str(z.get("etichetta", ""))
	if et != "":
		_testo_centrato(f, et, Vector2(p.x, o.y + tot.y + 22), 16, Stile.PIANO_TENUE)
	_rect_zona[id] = Rect2(o, tot)
	_legenda_caselle(caselle, Rect2(o, tot + Vector2(0, 28.0 if et != "" else 0.0)))   # M33.3, sotto l'etichetta

## I confini dei continenti: i lati in comune tra regioni di gruppi diversi, inchiostro spesso.
func _confini_di_gruppo(caselle: Array, o: Vector2, tot: Vector2) -> void:
	var lati := {}
	for c in caselle:
		if not (c is Dictionary and c.has("regione") and c.get("poligoni") is Array):
			continue
		for anello in c.poligoni:
			for k in anello.size():
				var a = anello[k]
				var b = anello[(k + 1) % anello.size()]
				var ka := "%s,%s" % [a[0], a[1]]
				var kb := "%s,%s" % [b[0], b[1]]
				var chiave := ka + "|" + kb if ka < kb else kb + "|" + ka
				if not lati.has(chiave):
					lati[chiave] = [Vector2(float(a[0]), float(a[1])), Vector2(float(b[0]), float(b[1])), []]
				lati[chiave][2].append(str(c.get("gruppo", "")))
	for l in lati.values():
		if l[2].size() == 2 and l[2][0] != l[2][1]:
			draw_line(o + l[0] * tot, o + l[1] * tot, Stile.CARTA_SCURA, 3.0, true)

## Una freccia da a verso b che si ferma prima della casella; curva per i salti del percorso.
func _freccia(a: Vector2, b: Vector2, col: Color, w: float, curva := false) -> void:
	var d := (b - a)
	if d.length() < 1:
		return
	var punti := PackedVector2Array()
	var nor := Vector2(-d.y, d.x).normalized() * d.length() * (0.25 if curva else 0.0)
	for k in 17:
		var t := lerpf(0.22, 0.78, k / 16.0)
		punti.append(a.lerp(b, t) + nor * 4.0 * t * (1 - t))
	draw_polyline(punti, col, w, true)
	var fine := punti[punti.size() - 1]
	var dir := (fine - punti[punti.size() - 2]).normalized()
	draw_colored_polygon(PackedVector2Array([fine + dir * 8, fine - dir * 4 + Vector2(-dir.y, dir.x) * 6, fine - dir * 4 - Vector2(-dir.y, dir.x) * 6]), col)

## La didascalia sotto una zona che non la scrive da sé (esagoni, mappa).
func _didascalia(id: String, et: String, f: Font) -> void:
	if et != "" and _rect_zona.has(id):
		var r: Rect2 = _rect_zona[id]
		_testo_centrato(f, et, Vector2(r.get_center().x, r.end.y + 22), 16, Stile.PIANO_TENUE)

## Un'opzione di zona che può essere scritta nella zona (array, numero) o essere il nome di una chiave dello stato.
func _da_zona(z: Dictionary, chiave: String):
	var x = z.get(chiave)
	return vista.get(x) if x is String and vista.has(x) else x

## Un segnalino di un giocatore su una casella del tracciato (più segnalini sulla stessa casella si affiancano).
func _segnalino_tracciato(z: Dictionary, celle: Array, conta: Dictionary, i: int, g: int, giro: int, forma: String, modello_pz: Dictionary, id: String, f: Font) -> void:
			var k := int(conta.get(i, 0))
			conta[i] = k + 1
			var ce: Dictionary = celle[i]
			var lm := minf(float(ce.l), float(ce.h))
			var off := Vector2((k % 3 - 1) * lm * 0.3, (k / 3) * lm * 0.2 + (lm * (0.2 if z.has("tappe") else 0.14) if forma == "griglia" else 0.0))
			if forma in ["curva", "circuito"]:
				off = Vector2(0, (k - (float(conta.size()) - 1) / 2.0) * float(ce.h) * 0.3).rotated(float(ce.ang)) if forma == "circuito" else off.rotated(float(ce.ang))
			if z.has("tappe"):   # la pedina resta dentro la tappa, 4 px dal bordo
				off.y = minf(off.y, float(ce.h) / 2 - 4 - lm * 0.24 * 1.15)
				off.x = clampf(off.x, -float(ce.l) / 2 + 4 + lm * 0.24 * 1.15, float(ce.l) / 2 - 4 - lm * 0.24 * 1.15)
			var pezzo := modello_pz.duplicate()
			pezzo["giocatore"] = g
			if forma == "circuito" and not pezzo.has("angolo"):
				pezzo["angolo"] = rad_to_deg(float(ce.ang)) + 180.0
			_pz(ce.c + off, lm * 0.24, pezzo, false, {}, "tracciato:%s:%d" % [id, g])
			if giro > 0:
				_testo_centrato(f, "+%d" % (giro * celle.size()), ce.c + off + Vector2(lm * 0.3, -lm * 0.25), 11, Stile.PIANO_TESTO)

## Dadi in fila: dati = array di dadi {facce, valore, colore, simboli, tenuto}. Ognuno si clicca con indice.
## Quando cambiano, rotolano per un attimo prima di fermarsi sul valore vero.
func _dadi(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var dadi: Array = v if v is Array else []
	var lato := size.y * float(z.get("dimensione", 0.075))
	var passo := lato * 1.3
	var rot := float(_rotola.get(id, 1.0))
	for i in dadi.size():
		var d: Dictionary = dadi[i] if dadi[i] is Dictionary else {"valore": dadi[i]}
		var c := p + Vector2((i - (dadi.size() - 1) / 2.0) * passo, 0)
		var luogo := {"zona": id, "indice": i}
		var r := Rect2(c - Vector2(lato, lato) * 0.6, Vector2(lato, lato) * 1.2)
		var incl := 0.0
		var tenuto := bool(d.get("tenuto", false))
		if Dado3D.solido_di(d) > 0:
			# dado 3D: qui solo ombra, segno di "tenuto" e luce; il dado lo disegna dado3d.gd sopra il tavolo
			var k := 1.0 - (rot if not tenuto else 1.0)
			c += Vector2(sin(_t * 31.0 + i * 2), cos(_t * 27.0 + i)) * lato * 0.18 * k
			_visti3d["%s:%d" % [id, i]] = {"r": Rect2(c - Vector2(lato, lato) * 0.85, Vector2(lato, lato) * 1.7), "d": d, "rot": 1.0 if tenuto else rot, "lancio": str(_firme_dadi.get(id, ""))}
			_trasf(c + Vector2(lato * 0.06, lato * 0.42), 0, Vector2(1, 0.35))
			draw_circle(Vector2.ZERO, lato * 0.5, Color(0, 0, 0, 0.28))
			draw_set_transform_matrix(_base)
			if tenuto:
				draw_line(c + Vector2(-lato * 0.45, lato * 0.7), c + Vector2(lato * 0.45, lato * 0.7), Stile.ui.accent, 3.0)
			if _stesso(luogo, _scelto):
				draw_arc(c, lato * 0.75, 0, TAU, 40, Stile.ui.accent, 3.0, true)
			_luce(r, luogo, lato * 0.2)
			_posto(luogo, r)
			continue
		if rot < 1.0 and not tenuto:
			var facce := int(d.get("facce", 6))
			d = d.duplicate()
			d["valore"] = (int(_t * 18.0) * 7 + i * 13) % facce + 1
			var k := 1.0 - rot
			incl = sin(_t * 23.0 + i) * 0.7 * k
			c += Vector2(sin(_t * 31.0 + i * 2), cos(_t * 27.0 + i)) * lato * 0.18 * k
		if bool(d.get("tenuto", false)):
			draw_line(c + Vector2(-lato * 0.45, lato * 0.68), c + Vector2(lato * 0.45, lato * 0.68), Stile.ui.accent, 3.0)
		Stile.dado(self, c, lato, d, _stesso(luogo, _scelto), incl)
		_luce(r, luogo, lato * 0.2)
		_posto(luogo, r)
	var et := str(z.get("etichetta", ""))
	if et != "":
		_testo_centrato(f, et, p + Vector2(0, lato * 0.9 + 16), 16, Stile.PIANO_TENUE)
	_rect_zona[id] = Rect2(p - Vector2(passo * maxf(1, dadi.size()) / 2, lato * 0.7), Vector2(passo * maxf(1, dadi.size()), lato * 1.4))

## I dadi 3D seguono l'ultimo disegno: si creano, si spostano, rotolano e spariscono con le loro zone.
func _allinea_dadi3d() -> void:
	for k in _dadi3d.keys():
		if not _visti3d.has(k):
			_dadi3d[k].queue_free()
			_dadi3d.erase(k)
	for k in _visti3d:
		var v: Dictionary = _visti3d[k]
		if not _dadi3d.has(k):
			_dadi3d[k] = Dado3D.new()
			add_child(_dadi3d[k])
		var n: Control = _dadi3d[k]
		n.visible = _lente == null   # sotto la plancia in grande i dadi 3D (nodi sopra il tavolo) non devono restare in vista
		n.position = (v.r as Rect2).position
		n.size = (v.r as Rect2).size
		n.mostra(v.d, float(v.rot), str(v.lancio))

## Luoghi del tabellone (piazzamento lavoratori, stile Everdell / Raiders): dati = array di
## {nome, testo, premio: {risorsa: n}, costo: {risorsa: n}, pezzi: [...], posti: n, colore, immagine, chiuso}.
## Ogni luogo si clicca con indice; i pezzi piazzati arrivano scivolando dalla plancia.
func _luoghi(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var luoghi: Array = v if v is Array else []
	var cols := maxi(1, int(z.get("colonne", 3)))
	var righe := maxi(1, ceili(float(luoghi.size()) / cols))
	var tot := Vector2(float(z.get("larghezza", 0.5)) * size.x, float(z.get("altezza", 0.4)) * size.y)
	var cella := Vector2(tot.x / cols, tot.y / righe)
	var o := p - tot / 2
	if id == _zona_tabellone():
		_targhe_luoghi(z, luoghi, Rect2(o, tot), f)
		return
	for i in luoghi.size():
		var l: Dictionary = luoghi[i] if luoghi[i] is Dictionary else {"nome": str(luoghi[i])}
		var r := Rect2(o + Vector2(i % cols, i / cols) * cella, cella).grow(-6)
		var chiuso := bool(l.get("chiuso", false))
		var fondo := Color(str(l.get("colore", "#EFE4CC")))
		var su_tab := id == _zona_tabellone()   # sul tabellone i luoghi sono pannelli che lasciano vedere l'illustrazione
		Stile._rett(self, Rect2(r.position + Vector2(2, 4), r.size), Color(0, 0, 0, 0.3), 12)
		if bool(l.get("coperto", false)) or bool(l.get("da_scoprire", false)):
			# azione che si scopre a un round (Agricola) o luogo da esplorare (Arnak, le rovine di Root)
			var scop := bool(l.get("da_scoprire", false))
			Stile._rett(self, r, Color("#2A2F36") if not scop else Color("#3A4A3A"), 12)
			Stile._bordo(self, r.grow(-4), Color(Stile.PIANO_TESTO, 0.5), 9, 2)
			_testo_centrato(f, "?", r.get_center() + Vector2(0, 14), int(r.size.y * 0.4), Color(Stile.PIANO_TESTO, 0.8))
			_testo_centrato(f, str(l.get("testo", Lingua.t("si scopre più avanti") if not scop else Lingua.t("da esplorare"))), Vector2(r.get_center().x, r.end.y - 12), 12, Stile.PIANO_TENUE)
			var luogo_c := {"zona": id, "indice": i}
			_luce(r, luogo_c, 12)
			_posto(luogo_c, r)
			continue
		Stile._rett(self, r, Color(fondo.darkened(0.35) if chiuso else fondo, 0.86 if su_tab else 1.0), 12)
		var tex := Stile.texture(str(l.get("immagine", "")))
		if tex:
			Stile._immagine_in(self, tex, Rect2(r.position + Vector2(6, 6), Vector2(r.size.x - 12, r.size.y * 0.42)), 0.5 if chiuso else 1.0)
		var ink := Stile.CARTA_SCURA if fondo.get_luminance() > 0.5 else Stile.PIANO_TESTO
		var dim := int(clampf(r.size.y * 0.15, 12, 20))
		draw_string(f, r.position + Vector2(10, dim + 6), str(l.get("nome", "")), HORIZONTAL_ALIGNMENT_LEFT, r.size.x - 20, dim, ink)
		var y := r.position.y + dim + 10
		var rr := clampf(r.size.y * 0.08, 6, 11)
		if l.get("costo") is Dictionary and not (l.costo as Dictionary).is_empty():
			draw_string(f, Vector2(r.position.x + 10, y + rr * 1.5), Lingua.t("paga"), HORIZONTAL_ALIGNMENT_LEFT, -1, int(rr * 1.4), Color(ink, 0.7))
			Stile.riga_risorse(self, Vector2(r.position.x + 10 + rr * 3.6, y + rr * 1.1), rr, l.costo, ink)
			y += rr * 2.6
		if l.get("premio") is Dictionary and not (l.premio as Dictionary).is_empty():
			draw_string(f, Vector2(r.position.x + 10, y + rr * 1.5), "+", HORIZONTAL_ALIGNMENT_LEFT, -1, int(rr * 1.8), ink)
			Stile.riga_risorse(self, Vector2(r.position.x + 10 + rr * 1.6, y + rr * 1.1), rr, l.premio, ink)
			y += rr * 2.6
		var testo := str(l.get("testo", ""))
		if testo != "":
			draw_multiline_string(f, Vector2(r.position.x + 10, y + rr * 1.6), testo, HORIZONTAL_ALIGNMENT_LEFT, r.size.x - 20, int(clampf(r.size.y * 0.1, 10, 14)), 3, Color(ink, 0.85))
		# lavoratori piazzati e posti liberi, in basso; posti secondo i giocatori (Everdell, Viticulture), illimitati
		var pezzi: Array = l.get("pezzi", [])
		var rp := clampf(r.size.y * 0.13, 8, 16)
		var posti_l := int(l.get("posti", 0))
		if l.get("posti_per_giocatori") is Dictionary:
			var n_g := (vista.get("giocatori", []) as Array).size()
			for kk in l.posti_per_giocatori:
				if int(kk) <= n_g:
					posti_l = int(l.posti_per_giocatori[kk])
		var posti := maxi(posti_l, pezzi.size())
		if bool(l.get("illimitato", false)):
			var ci := Vector2(r.end.x - rp * 1.4 - pezzi.size() * rp * 2.4, r.end.y - rp * 1.4)
			draw_arc(ci, rp, 0, TAU, 24, Color(ink, 0.35), 2.0, true)
			_testo_centrato(f, "∞", ci + Vector2(0, rp * 0.4), int(rp * 1.3), Color(ink, 0.6))
		# le risorse accumulate (Agricola: crescono a ogni round finché qualcuno le prende)
		if l.get("accumula") is Dictionary and not (l.accumula as Dictionary).is_empty():
			Stile._rett(self, Rect2(Vector2(r.position.x + 6, r.end.y - rp * 2.6), Vector2(rp * 6, rp * 2.2)), Color(0, 0, 0, 0.18), rp)
			Stile.riga_risorse(self, Vector2(r.position.x + 10 + rp, r.end.y - rp * 1.5), rp * 0.8, l.accumula, ink)
		# segni in alto a destra: requisito (bandiera rossa), filtro (icona richiesta), dado, costo che sale
		var xs := r.end.x - 10
		for segno in [["requisito", "#B8392E"], ["filtro", "#3A2E24"], ["aumento", "#8A5A2B"]]:
			if str(l.get(segno[0], "")) != "":
				var testo_s := (Lingua.t("solo") + " " if segno[0] == "filtro" else "") + str(l[segno[0]])
				if f.get_string_size(testo_s, HORIZONTAL_ALIGNMENT_LEFT, -1, 12).x > r.size.x * 0.5:
					# troppo lungo: un'icona (il testo intero sta in Ispeziona), mai una bandiera troncata
					_icona_segno(Vector2(xs - 12, r.position.y + 16), 11, str(segno[0]))
					xs -= 28
					continue
				var ws := f.get_string_size(testo_s, HORIZONTAL_ALIGNMENT_LEFT, -1, 12).x + 14
				var rs := Rect2(Vector2(xs - ws, r.position.y + 6), Vector2(ws, 20))
				Stile._rett(self, rs, Color(segno[1]), 10)
				_testo_centrato(f, testo_s, rs.get_center() + Vector2(0, 5), 12, Stile.PIANO_TESTO)
				xs -= ws + 4
		if l.has("dado"):
			Stile.dado(self, Vector2(xs - 14, r.position.y + 16), 22, {"facce": 6, "valore": int(l.dado), "colore": "#F4EFE6"})
		for k in posti:
			var c := Vector2(r.end.x - rp * 1.4 - k * rp * 2.4, r.end.y - rp * 1.4)
			if k < pezzi.size() and pezzi[k] is Dictionary:
				_pz(c, rp, pezzi[k], false, {"zona": id, "indice": i})
			else:
				draw_arc(c, rp, 0, TAU, 24, Color(ink, 0.35), 2.0, true)
		if int(l.get("richiede", 0)) > 1:
			# quanti lavoratori servono per questa azione
			var bc := r.position + Vector2(r.size.x - 18, 16)
			draw_circle(bc, 13, Color("#3A2E24"))
			_testo_centrato(f, "×%d" % int(l.richiede), bc + Vector2(0, 5), 13, Stile.PIANO_TESTO)
		var luogo := {"zona": id, "indice": i}
		_luce(r, luogo, 12)
		_posto(luogo, r)
	_rect_zona[id] = Rect2(o, tot)
	if str(z.get("etichetta", "")) != "":
		_testo_centrato(f, str(z.etichetta), p + Vector2(0, -tot.y / 2 - 10), 16, Stile.PIANO_TENUE)

# ---------- plance dei giocatori ----------

## Una riga di risorse cliccabili; mostra "+2" / "-1" che salgono quando cambiano. Restituisce la larghezza.
func _risorse_in(pos: Vector2, rr: float, ris: Dictionary, zona: String, g: int, f: Font, col := Stile.PIANO_TESTO) -> float:
	var x := pos.x
	var dim := int(rr * 1.3)
	for k in ris:
		var c := Vector2(x + rr, pos.y)
		var def_r = Stile.risorse.get(str(k), {})
		if not (def_r is Dictionary and (def_r.has("forma") or def_r.has("immagine") or def_r.has("segnalino"))):
			# senza icona si scrive il nome: l'icona arriva con il tema
			var tn := "%s %s" % [Lingua.g(str(def_r.get("etichetta", k) if def_r is Dictionary else k)).to_lower(), str(ris[k])]
			draw_string(f, Vector2(x, pos.y + dim * 0.36), tn, HORIZONTAL_ALIGNMENT_LEFT, -1, dim, col)
			x += f.get_string_size(tn, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x + rr * 1.4
			continue
		Stile.risorsa(self, c, rr, str(k))
		var t := str(ris[k])
		draw_string(f, Vector2(x + rr * 2.3, pos.y + dim * 0.36), t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim, col)
		var n_fl := 0
		for fl in _fluttua:
			if fl.z == zona and int(fl.g) == g and fl.k == str(k):
				var a := clampf((_t - float(fl.t0)) / 1.5, 0.0, 1.0)
				if a >= 1.0:
					continue
				var testo := ("+%d" if int(fl.d) > 0 else "%d") % int(fl.d)
				# in fila accanto alla risorsa, salgono di poco: non arrivano al nome della plancia
				_testo_centrato(f, testo, c + Vector2(rr * 1.6 + n_fl * rr * 2.2, -rr * 1.2 - a * rr * 0.6), int(rr * 1.3), Color(Color("#7BE07B") if int(fl.d) > 0 else Color("#FF7A6B"), 1.0 - a * a))
				n_fl += 1
		x += rr * 2.5 + f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x + rr * 0.9
	return x - pos.x

## dati = array per giocatore di {risorse: {...}, carte: [...], pezzi: [...], punti, testo}.
## di "io": la tua plancia grande (carte cliccabili con indice). di "altri": riquadri compatti; un clic apre la plancia intera.
func _plance(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var tutte: Array = v if v is Array else []
	if str(z.get("di", "io")) == "io":
		var tot := Vector2(float(z.get("larghezza", 0.6)) * size.x, float(z.get("altezza", 0.3)) * size.y)
		var r := Rect2(p - tot / 2, tot)
		var dati: Dictionary = tutte[io] if io < tutte.size() and tutte[io] is Dictionary else {}
		# la pelle di base senza carte né sezioni: alta quanto il contenuto (14 px sotto le risorse), ferma in basso
		var pel_io := _pelle(dati, str(dati.get("stile", z.get("stile", aspetto.get("plance", {}).get("stile", "")))))
		if pel_io.has("cornice"):
			var larga_chip := _chip_risorse(Vector2(r.position.x + 20, 0), dati.get("risorse", {}), id, io, true, r.end.x - 12, false)
			var alto := 28 + 24 + _ultima_y_chip + 13 + 14
			if _pezzi_a_capo(r.size.x - 20 - larga_chip, (dati.get("pezzi", []) as Array).size(), clampf(alto * 0.075, 9, 12)):
				alto += RIGA_PEZZI
			var solo_chip: bool = not dati.has("carte") and not ["tracciati", "azioni", "griglia", "citta", "habitat", "azul", "cruscotto", "stadi", "poteri", "sezioni"].any(func(k): return dati.has(k))
			if solo_chip and z.has("_in_posto") and alto > tot.y + 1:   # M63: nel tuo spazio non ci sta: compatta, «apri» la mostra intera
				_riquadro(r, io, dati, id, f)
				_posto({"zona": "__plancia", "indice": io}, r)
				_rect_zona[id] = r
				_rect_giocatore[io] = r
				return
			if solo_chip:
				r = Rect2(Vector2(r.position.x, r.end.y - alto), Vector2(r.size.x, alto))
		_plancia(r, io, dati, id, true, f)
		_rect_zona[id] = r
		_rect_giocatore[io] = r
		return
	var altri := _altri()
	if z.has("_rects"):   # M63: il riquadro di ogni avversario nel suo spazio
		var unione := Rect2()
		var nascosta := bool(z.get("nascosta", (aspetto.get("plance", {}) as Dictionary).get("nascosta", false)))
		for g in z._rects:
			var rg: Rect2 = z._rects[g]
			if nascosta:   # §3: plancia nascosta per regola: grigia col lucchetto; restano nome e punti
				_plancia_nascosta(rg, g, f)
				unione = rg if unione.size == Vector2.ZERO else unione.merge(rg)
				continue
			_riquadro(rg, g, tutte[g] if g < tutte.size() and tutte[g] is Dictionary else {}, id, f)
			_posto({"zona": "__plancia", "indice": g}, rg)
			unione = rg if unione.size == Vector2.ZERO else unione.merge(rg)
		if z.has("_mio") and (z._mio as Rect2).size.x > 0:   # la mia, sempre scoperta (anche se nascosta agli altri)
			_riquadro(z._mio, io, tutte[io] if io < tutte.size() and tutte[io] is Dictionary else {}, id, f)
			_posto({"zona": "__plancia", "indice": io}, z._mio)
			_rect_giocatore[io] = z._mio
		_rect_zona[id] = unione
		return
	var tot := Vector2(float(z.get("larghezza", 0.2)) * size.x, float(z.get("altezza", 0.14)) * size.y)
	# con tanti avversari i riquadri si abbassano e, se serve, vanno su più colonne
	var spazio := maxf(80.0, float(z.get("fino_a", 0.95)) * size.y - p.y)
	var colonne := 1
	var h := minf(tot.y, spazio / maxf(1, altri.size()) - 8)
	while h < 56 and colonne < 4:
		colonne += 1
		h = minf(tot.y, spazio / ceilf(float(altri.size()) / colonne) - 8)
	var w := (tot.x - (colonne - 1) * 8) / colonne
	for k in altri.size():
		var g: int = altri[k]
		var d: Dictionary = tutte[g] if g < tutte.size() and tutte[g] is Dictionary else {}
		var r := Rect2(p - Vector2(tot.x / 2, 0) + Vector2((k % colonne) * (w + 8), (k / colonne) * (h + 8)), Vector2(w, h))
		_riquadro(r, g, d, id, f)
		_posto({"zona": "__plancia", "indice": g}, r)
	_rect_zona[id] = Rect2(p - Vector2(tot.x / 2, 0), Vector2(tot.x, ceilf(float(altri.size()) / colonne) * (h + 8)))

func _bordo_turno(r: Rect2, g: int) -> void:
	if int(vista.get("turno", -1)) == g:
		var sb := StyleBoxFlat.new()
		sb.draw_center = false
		sb.border_color = _colore_giocatore(g)
		sb.set_border_width_all(2)
		sb.set_corner_radius_all(14)
		sb.anti_aliasing = true
		draw_style_box(sb, r.grow(2))

var _pel := {}   # la "pelle" della plancia che si sta disegnando (colori di fondo e testo)

## Gli stili delle plance (campo "stile" della plancia o della zona): scura (di base) · fazione (cartoncino del colore
## della fazione con la testata, come le board di Root) · pergamena (Terra Mystica) · vigna (Viticulture) ·
## colonia (pannelli metallici di fantascienza, come Moon Colony Bloodbath) · zoo (Ark Nova).
func _pelle(d: Dictionary, stile: String) -> Dictionary:
	var col := Color(str(d.get("colore", "#7A5233")))
	match stile:
		# richiesta 11 del design: materia, carattere della testata e il modo di disegnare caselle e valori per ogni pelle
		"fazione": return {"fondo": col.lerp(Color("#F4EAD2"), 0.6), "testa": col, "bordo": col.darkened(0.4), "testo": Stile.CARTA_SCURA, "tenue": col.darkened(0.45), "nome": Stile.PIANO_TESTO, "raggio": 22.0,
			"materia": "carta", "font": "fraunces-latin-700-italic", "ritratto": true, "valori_sotto": true}
		"pergamena": return {"fondo": Color("#E6D3A8"), "bordo": Color("#6B4A2A"), "punti": Color("#8A2E14"), "testo": Color("#3A2410"), "tenue": Color("#6B4A2A"), "raggio": 6.0, "macchie": true,
			"materia": "carta", "font": "cinzel-latin-700-normal", "cartiglio": true, "sigilli": true, "bruciato": true}
		"vigna": return {"fondo": Color("#F2EAD8"), "testa": Color("#6A2E3A"), "bordo": Color("#5E8A3A"), "testo": Color("#2A1D12"), "tenue": Color("#6A2E3A"), "nome": Color("#F2EAD8"), "raggio": 12.0,
			"materia": "carta", "font": "fraunces-latin-700-italic", "nastro": true, "botti": true, "siepe": true}
		"colonia": return {"fondo": Color("#262C33"), "bordo": Color("#5FD3E0"), "punti": Color("#5FD3E0"), "testo": Color("#E6F4F6"), "tenue": Color("#8FB8BF"), "raggio": 4.0, "pannelli": true,
			"materia": "metallo", "font": "barlow-condensed-latin-700-normal", "luci": true, "maiuscole": true}
		"zoo": return {"fondo": Color("#DCEBD8"), "testa": Color("#2E6F5A"), "bordo": Color("#2E6F5A"), "testo": Color("#173A2E"), "tenue": Color("#3E6B5A"), "nome": Stile.PIANO_TESTO, "raggio": 16.0,
			"materia": "carta", "font": "barlow-condensed-latin-700-normal", "esagoni": true, "stagno": true, "inclinate": true}
		# U3 di M11: le plance dei template (citta, habitat, azul, cruscotto, azioni_doppie, spirito, meraviglia)
		"citta": return {"fondo": Color("#D8C79A"), "testa": Color("#5E7A34"), "bordo": Color("#6B4A2A"), "testo": Stile.CARTA_SCURA, "tenue": Color("#5E4A2A"), "nome": Stile.PIANO_TESTO, "raggio": 18.0,
			"materia": "carta", "font": "fraunces-latin-700-italic"}
		"habitat": return {"fondo": Color("#EFE8D8"), "testa": Color("#6B8F5A"), "bordo": Color("#8A7A5A"), "testo": Stile.CARTA_SCURA, "tenue": Color("#6B5A3A"), "nome": Stile.PIANO_TESTO, "raggio": 14.0,
			"materia": "carta", "font": "fraunces-latin-700-italic"}
		"azul": return {"fondo": Color("#E6DCC4"), "testa": Color("#2E6FD8"), "bordo": Color("#8A7A5A"), "testo": Stile.CARTA_SCURA, "tenue": Color("#6B5A3A"), "nome": Stile.PIANO_TESTO, "raggio": 12.0,
			"materia": "carta", "font": "barlow-condensed-latin-700-normal", "maiuscole": true}
		"cruscotto": return {"fondo": Color("#23272E"), "testa": Color("#B32A22"), "bordo": Color("#8A9099"), "testo": Stile.PIANO_TESTO, "tenue": Color("#AEB4BC"), "nome": Stile.PIANO_TESTO, "raggio": 10.0,
			"materia": "metallo", "font": "barlow-condensed-latin-700-normal", "maiuscole": true}
		"azioni_doppie": return {"fondo": col.lerp(Color("#E9DCC0"), 0.7), "testa": col.darkened(0.15), "bordo": col.darkened(0.45), "testo": Stile.CARTA_SCURA, "tenue": col.darkened(0.5), "nome": Stile.PIANO_TESTO, "raggio": 10.0,
			"materia": "carta", "font": "cinzel-latin-700-normal"}
		"spirito": return {"fondo": Color("#D8E2D2"), "testa": Color("#2E6F5A"), "bordo": Color("#2E5A4A"), "testo": Stile.CARTA_SCURA, "tenue": Color("#2E5A4A"), "nome": Stile.PIANO_TESTO, "raggio": 14.0,
			"materia": "carta", "font": "cinzel-latin-700-normal"}
		"meraviglia": return {"fondo": Color("#D9C08A"), "testa": Color("#8A5A2B"), "bordo": Color("#6B4A2A"), "testo": Stile.CARTA_SCURA, "tenue": Color("#6B4A2A"), "nome": Stile.PIANO_TESTO, "raggio": 8.0,
			"materia": "pietra", "font": "cinzel-latin-700-normal"}
	# scura (senza stile): pannello con la testata del colore del giocatore, sezioni divise da filetti d'oro, etichette maiuscole
	return {"fondo": Stile.ui.surface, "testo": Stile.ui.text, "tenue": Stile.ui.muted, "raggio": 14.0, "cornice": true,
		"font": "schibsted-grotesk-latin-600-normal"}

## Il carattere della testata e delle etichette della plancia (quello della pelle).
func _font_pelle() -> Font:
	return Stile.font(str(_pel.get("font", "barlow-condensed-latin-700-normal")))

## Un'etichetta di sezione della plancia (nome di un tracciato, di una griglia): maiuscola nelle pelli tecniche.
func _etichetta_pelle(pos: Vector2, t: String, larghezza := -1.0) -> void:
	var fe := _font_pelle()
	draw_string(fe, pos, t.to_upper() if _pel.has("maiuscole") else t, HORIZONTAL_ALIGNMENT_LEFT, larghezza, 14, _pel.get("tenue", Stile.PIANO_TENUE))

## Una casella della plancia secondo la pelle: botte (vigna), alloggio con la luce (colonia), esagono (zoo) o incavo
## (le altre): un posto scavato nel cartone, con l'ombra dentro, da cui si tolgono i pezzi.
func _casella_pelle(cr: Rect2, colore: Color, raggio: float, pieno: bool) -> void:
	if _pel.has("botti"):
		var corpo := Rect2(cr.position + Vector2(cr.size.x * 0.12, 0), Vector2(cr.size.x * 0.76, cr.size.y))
		Stile._poligono_sfumato(self, Stile._punti_rett(corpo, corpo.size.x * 0.35), Color("#9A6A3A"), Color("#5E3A1E"))
		for t in [0.25, 0.75]:
			draw_line(Vector2(corpo.position.x + 2, corpo.position.y + corpo.size.y * t), Vector2(corpo.end.x - 2, corpo.position.y + corpo.size.y * t), Color("#2E1E10"), 2.0)
		draw_colored_polygon(Stile._ellisse(Vector2(corpo.get_center().x, corpo.position.y + corpo.size.y * 0.12), corpo.size.x * 0.4, corpo.size.y * 0.1), colore if colore != Color("#3A3328") else Color("#4A2E1A"))
		return
	if _pel.has("esagoni"):
		if colore == Color("#3A3328"):   # recinto vuoto: erba chiara, non il marrone scuro delle caselle predefinite
			colore = Color("#B9D2AE")
		var esa := PackedVector2Array()
		for i in 6:
			esa.append(cr.get_center() + Vector2(cos(TAU * i / 6 + PI / 6), sin(TAU * i / 6 + PI / 6)) * cr.size.x * 0.56)
		Stile._poligono_sfumato(self, esa, colore.darkened(0.2), colore.lightened(0.08))
		draw_polyline(Stile._chiuso(esa), colore.darkened(0.45), 1.5, true)
		return
	var fondo := colore
	if _pel.has("luci"):
		fondo = Color("#1A2026")
	Stile._poligono_sfumato(self, Stile._punti_rett(cr, raggio), fondo.darkened(0.22), fondo.lightened(0.04))
	var n := clampi(int(cr.size.x * 0.08), 2, 5)
	for i in n:   # ombra dentro l'incavo, più forte in alto
		Stile._bordo(self, cr.grow(-i), Color(0, 0, 0, 0.3 * (1.0 - float(i) / n)), raggio - i)
	Stile._bordo(self, Rect2(cr.position + Vector2(0, 1), cr.size), Color(1, 1, 1, 0.25), raggio)
	if _pel.has("luci"):
		Stile._bordo(self, cr, Color("#5FD3E0", 0.35), raggio)
		if pieno:
			for i in 4:
				Stile._bordo(self, cr.grow(i + 1), Color("#5FD3E0", 0.18 * (1.0 - i / 4.0)), raggio + i + 1, 2)

## Il valore stampato sotto un posto della plancia: sigillo di ceralacca (pergamena), display luminoso (colonia), testo.
func _valore_cella(f: Font, v: String, c: Vector2, dim: int) -> void:
	if v == "":
		return
	if _pel.has("sigilli"):
		var sig := PackedVector2Array()
		for i in 14:
			sig.append(c + Vector2(cos(TAU * i / 14), sin(TAU * i / 14)) * dim * (0.95 + 0.1 * sin(i * 2.3)))
		draw_colored_polygon(sig, Color("#9E2A1E"))
		draw_arc(c, dim * 0.7, 0, TAU, 20, Color("#6E1810"), 1.5, true)
		_testo_centrato(f, v, c + Vector2(0, dim * 0.36), int(dim * 0.95), Stile.PIANO_TESTO)
	elif _pel.has("luci"):
		_testo_centrato(_font_pelle(), v, c + Vector2(0, dim * 0.4), dim + 2, Color("#5FD3E0", 0.35))
		_testo_centrato(_font_pelle(), v, c + Vector2(0, dim * 0.4), dim, Color("#9FF2FA"))
	else:
		_testo_centrato(f, v, c + Vector2(0, dim * 0.36), dim, Stile.CARTA_SCURA)

func _plancia(r: Rect2, g: int, d: Dictionary, id: String, interattiva: bool, f: Font) -> void:
	var colg := _colore_giocatore(g)
	_su_tavola = false
	_pel = _pelle(d, str(d.get("stile", _zone_id.get(id, {}).get("stile", aspetto.get("plance", {}).get("stile", "")))))
	var raggio: float = _pel.raggio
	if _pel.has("cornice") and Stile.texture(str(d.get("sfondo", _zone_id.get(id, {}).get("sfondo", aspetto.get("plance", {}).get("sfondo", ""))))) == null:
		var rc := clampf(r.size.y * 0.075, 9, 12)
		var yc := _pannello_cornice(r, g, d, id, interattiva, f, true)
		_plancia_resto(r, d, id, interattiva, f, r.position.x + 20, yc, _ultima_larghezza_chip, rc)
		return
	if _pel.has("testa_giocatore"):
		_pel["testa"] = colg.darkened(0.25)
		_pel["nome"] = Stile.PIANO_TESTO
	var forma := Stile._punti_rett(r, raggio)
	var fondo: Color = _pel.fondo
	Stile._poligono_sfumato(self, forma, Color(fondo.lightened(0.06), fondo.a), Color(fondo.darkened(0.1), fondo.a))
	if _pel.has("materia"):
		Stile._materia(self, forma, r, str(_pel.materia), 1.3)
	var propria := Stile.texture(str(d.get("sfondo", _zone_id.get(id, {}).get("sfondo", aspetto.get("plance", {}).get("sfondo", "")))))   # la plancia disegnata dal designer vince sul tema
	var trama := Stile.da_tema("plancia.png") if propria == null and str(d.get("stile", _zone_id.get(id, {}).get("stile", aspetto.get("plance", {}).get("stile", "")))) == "" else null
	if trama:
		Stile.rett_trama(self, r, trama, raggio)
		Stile._rett(self, r, Color(0, 0, 0, Stile.velo(trama, 0.3)), raggio)   # velo scuro: il testo avorio resta leggibile su qualunque materiale
	if _pel.has("macchie"):
		var rng := RandomNumberGenerator.new()
		rng.seed = 7
		for k in 18:
			draw_circle(r.position + Vector2(rng.randf(), rng.randf()) * r.size, rng.randf_range(8, 30), Color("#C9A86A", 0.1))
	if _pel.has("bruciato"):   # il bordo bruciato della pergamena
		for i in 14:
			Stile._bordo(self, r.grow(-i), Color("#5A3010", 0.4 * pow(1.0 - i / 14.0, 2)), raggio, 1)
	if _pel.has("stagno"):   # acqua e rocce stampate sulla plancia dello zoo
		var cs := r.end - Vector2(r.size.x * 0.12, r.size.y * 0.1)
		draw_colored_polygon(Stile._ellisse(cs, r.size.x * 0.09, r.size.y * 0.06), Color("#7FB7C9", 0.45))
		draw_arc(cs, r.size.y * 0.035, 0.4, 2.6, 12, Color(1, 1, 1, 0.35), 1.5, true)
		for k in 3:
			draw_colored_polygon(Stile._ellisse(Vector2(r.end.x - r.size.x * (0.26 - k * 0.03), r.end.y - r.size.y * (0.06 + 0.02 * (k % 2))), 9 - k * 2, 6 - k), Color("#9A9F98", 0.55))
	if _pel.has("pannelli"):   # pannelli rivettati
		for k in range(1, 4):
			var x := r.position.x + r.size.x * k / 4.0
			draw_line(Vector2(x, r.position.y + 6), Vector2(x, r.end.y - 6), Color(0, 0, 0, 0.45), 2.0)
			draw_line(Vector2(x + 2, r.position.y + 6), Vector2(x + 2, r.end.y - 6), Color(1, 1, 1, 0.08), 1.0)
		for k in 5:
			var x := r.position.x + r.size.x * k / 4.0 + (8.0 if k == 0 else (-8.0 if k == 4 else 6.0))
			for y in [r.position.y + 8, r.end.y - 8]:
				draw_circle(Vector2(x, y) + Vector2(0, 1), 3.5, Color(0, 0, 0, 0.5))
				draw_circle(Vector2(x, y), 3.5, Color("#6E7A84"))
				draw_circle(Vector2(x - 1, y - 1), 1.2, Color(1, 1, 1, 0.5))
	if _pel.has("bordo"):
		var sb := StyleBoxFlat.new()
		sb.draw_center = false
		sb.border_color = _pel.bordo
		sb.set_border_width_all(3)
		sb.set_corner_radius_all(int(raggio))
		sb.anti_aliasing = true
		draw_style_box(sb, r)
	var tex := Stile.texture(str(d.get("immagine", "")))
	if tex and not d.has("stadi"):   # la meraviglia la mostra nella sua parte alta
		Stile._immagine_in(self, tex, r.grow(-4), 0.35)
	var rz := r   # la zona intera: il bordo del turno la abbraccia tutta
	var chip := Rect2()
	if propria:
		var info := _plancia_intera(r, propria, raggio)
		_su_tavola = info == r   # nessuna fascia libera: nome, punti e risorse in un chip scuro sopra la plancia
		if _su_tavola:
			chip = Rect2(r.position + Vector2(8, 8), Vector2(minf(r.size.x - 16, 380), 36 + clampf(r.size.y * 0.075, 10, 16) * 3.2))
			Stile._rett(self, chip, Color("#1E2230", 0.85), 8)
		r = info
	# sulla plancia disegnata il testo segue il suo fondo: bianco nel chip, inchiostro sulla fascia chiara
	var inchiostro: Color = _pel.testo if not propria else (Color.WHITE if _su_tavola or _fondo_di(propria).get_luminance() < 0.55 else Color("#1E2230"))
	var col_nome: Color = inchiostro
	var fh := _font_pelle()
	var titolo_pl := str(d.get("titolo", _nome(g)))
	var x0 := r.position.x + 22
	if _pel.has("cartiglio"):   # pergamena: il nome su un cartiglio in alto al centro
		var cart := Rect2(Vector2(r.get_center().x - r.size.x * 0.2, r.position.y + 7), Vector2(r.size.x * 0.4, 30))
		Stile._cartiglio(self, cart, 1.0)
		Stile._testo_c(self, fh, titolo_pl, cart.get_center(), Stile._adatta(fh, titolo_pl, cart.size.x * 0.85, 18), Color("#3A2410"))
		Stile._rett(self, Rect2(r.position + Vector2(14, 12), Vector2(8, 22)), colg, 3)
	elif _pel.has("nastro"):   # vigna: il nome su un nastro color vino
		var na := Rect2(r.position + Vector2(26, 9), Vector2(maxf(160, fh.get_string_size(titolo_pl, HORIZONTAL_ALIGNMENT_LEFT, -1, 19).x + 40), 28))
		Stile._nastro(self, na, _pel.testa, 1.0, 3)
		Stile._testo_c(self, fh, titolo_pl, na.get_center() - Vector2(0, 2), 19, _pel.nome)
		Stile._rett(self, Rect2(r.position + Vector2(8, 12), Vector2(8, 22)), colg, 3)
	elif _pel.has("testa"):   # la testata col nome, come le board di fazione
		var testa := Rect2(r.position, Vector2(r.size.x, 40))
		Stile._poligono_sfumato(self, Stile._punti_rett(testa, raggio), _pel.testa.lightened(0.14), _pel.testa.darkened(0.12))
		draw_rect(Rect2(r.position + Vector2(0, 28), Vector2(r.size.x, 12)), _pel.testa.darkened(0.1))
		draw_line(r.position + Vector2(0, 40), r.position + Vector2(r.size.x, 40), Color(Stile.PIANO_TESTO, 0.4) if _pel.has("filetti") else _pel.testa.darkened(0.45), 1.5)
		col_nome = _pel.get("nome", Stile.PIANO_TESTO)
	else:
		Stile._rett(self, Rect2(r.position, Vector2(8, r.size.y)), colg, 4)
	if _pel.has("ritratto"):   # fazione: il ritratto del capo in un medaglione che esce dalla testata
		var mc := r.position + Vector2(38, 34)
		Stile._tondo(self, mc, 28, Color("#C99A2E"), 1.0)
		draw_colored_polygon(Stile._ellisse(mc, 22, 22), colg.darkened(0.2))
		var rit := Stile.texture(str(d.get("ritratto", "")))
		if rit:
			Stile._immagine_forma(self, rit, Stile._ellisse(mc, 22, 22), Rect2(mc - Vector2(22, 22), Vector2(44, 44)))
		else:
			Stile.pezzo(self, mc, 13, {"forma": "meeple", "colore": Stile.PIANO_TESTO.to_html()})
		x0 += 50
	_bordo_turno(rz, g)
	if not _pel.has("cartiglio") and not _pel.has("nastro"):
		draw_string(fh, Vector2(x0, r.position.y + 28), titolo_pl, HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.55, 21, col_nome)
	if _pel.has("testa") and not _pel.has("nastro"):
		Stile._tondo(self, Vector2(r.end.x - 26, r.position.y + 20), 9, colg, 1.0)
	if d.has("punti"):
		var tp := _punti_testo(d.punti)
		var su_testa := _pel.has("testa") and not _pel.has("nastro")
		draw_string(fh, Vector2((chip.end.x if _su_tavola else r.end.x) - (44 if su_testa else 16) - fh.get_string_size(tp, HORIZONTAL_ALIGNMENT_LEFT, -1, 19).x, r.position.y + 29), tp, HORIZONTAL_ALIGNMENT_LEFT, -1, 19, inchiostro if propria else (col_nome if su_testa else _pel.get("punti", Stile.PIANO_TESTO)))
	var rr := clampf(r.size.y * 0.075, 10, 16)
	var y := r.position.y + 28 + rr * 2.2
	if _pel.has("testa"):
		y += 12
	var w := rr * 5.0
	if bool(d.get("schermo", false)) and g != io:
		_paravento(Vector2(x0 + rr * 2.4, y), rr * 1.5, g)   # richiesta 17: agli altri si vede solo lo schermo
	else:
		var col_ris: Color = inchiostro
		Stile.contorno = _su_tavola   # Design: nel chip scuro i pezzi hanno un filo bianco, se no spariscono
		w = _risorse_in(Vector2(x0, y), rr, d.get("risorse", {}), id, g, f, col_ris) if interattiva else Stile.riga_risorse(self, Vector2(x0, y), rr, d.get("risorse", {}), col_ris)
	Stile.contorno = false
	_plancia_resto(r, d, id, interattiva, f, x0, y, w, rr)

## M51.5: la plancia disegnata nell'editor si vede intera (contain) sul suo colore di fondo. Se avanza una fascia di almeno
## 40 px la plancia va a destra (o in basso) e la funzione restituisce la fascia, dove vanno nome e risorse; se no la zona intera.
func _plancia_intera(r: Rect2, tex: Texture2D, raggio: float) -> Rect2:
	var fs := tex.get_size() * minf(r.size.x / tex.get_size().x, r.size.y / tex.get_size().y)
	Stile._rett(self, r, _fondo_di(tex), raggio)
	var dove := Rect2(r.get_center() - fs / 2, fs)
	if r.size.x - fs.x >= 40:
		dove = Rect2(Vector2(r.end.x - fs.x, r.position.y), fs)
	elif r.size.y - fs.y >= 40:
		dove = Rect2(Vector2(r.position.x, r.end.y - fs.y), fs)
	_plance_viste.append([Stile.trasf * dove, tex])
	if r.size.x - fs.x >= 40:
		draw_texture_rect(tex, Rect2(Vector2(r.end.x - fs.x, r.position.y), fs), false)
		return Rect2(r.position, Vector2(r.size.x - fs.x, r.size.y))
	if r.size.y - fs.y >= 40:
		draw_texture_rect(tex, Rect2(Vector2(r.position.x, r.end.y - fs.y), fs), false)
		return Rect2(r.position, Vector2(r.size.x, r.size.y - fs.y))
	draw_texture_rect(tex, Rect2(r.position + (r.size - fs) / 2, fs), false)
	return r

## Il colore del bordo sinistro della plancia, a metà altezza: le fasce attorno si confondono con la plancia.
func _fondo_di(tex: Texture2D) -> Color:
	if not _fondi.has(tex):
		var img := tex.get_image()
		if img and img.is_compressed():
			img.decompress()
		_fondi[tex] = img.get_pixel(mini(4, img.get_width() - 1), img.get_height() / 2) if img else Color("#E9DFC9")
	return _fondi[tex]

const RIGA_PEZZI := 32.0
## I pezzi non ci stanno a destra delle risorse: vanno nella riga sotto. resta = lo spazio dopo le risorse.
func _pezzi_a_capo(resta: float, n: int, rr: float) -> bool:
	return n > 0 and rr * 3 + (n - 1) * rr * 2.6 > resta - 2

## Sotto le risorse: pezzi a casa, testo, sezioni e carte giocate (uguale per tutte le pelli).
func _plancia_resto(r: Rect2, d: Dictionary, id: String, interattiva: bool, f: Font, x0: float, y: float, w: float, rr: float) -> void:
	# pezzi ancora disponibili (lavoratori), dopo le risorse
	var pezzi: Array = d.get("pezzi", [])
	var x_pz := x0 + w + rr * 2
	var y_testo := y
	if _pezzi_a_capo(r.end.x - x0 - w, pezzi.size(), rr):
		x_pz = x0 + rr
		y += RIGA_PEZZI
	for k in pezzi.size():
		if pezzi[k] is Dictionary:
			var c := Vector2(x_pz + k * rr * 2.6, y)
			if interattiva:
				_pz(c, rr * 1.1, pezzi[k], false, {"zona": id, "pezzo": k})
			else:
				Stile.pezzo(self, c, rr * 1.1, _colora(pezzi[k]))
			if _su_tavola:   # Design: nel chip scuro i meeple col filo bianco
				Stile.filo_bianco(self, c, rr * 1.1, pezzi[k])
	if str(d.get("testo", "")) != "" and not _pel.has("cornice"):   # nella cornice il testo è già la Label accanto al nome
		var tt := str(d.testo)
		draw_string(f, Vector2(r.end.x - 16 - f.get_string_size(tt, HORIZONTAL_ALIGNMENT_LEFT, -1, 15).x, y_testo + 5), tt, HORIZONTAL_ALIGNMENT_LEFT, -1, 15, _pel.tenue)
	var sotto := Rect2(Vector2(x0, y + rr * 1.8), Vector2(r.end.x - 12 - x0, r.end.y - 10 - (y + rr * 1.8)))
	sotto = _plancia_sezioni(sotto, d, id, interattiva, f)
	if not d.has("carte") and ["tracciati", "azioni", "griglia", "citta", "habitat", "azul", "cruscotto", "stadi", "poteri", "sezioni"].any(func(k): return d.has(k)):
		return   # plancia senza tableau di carte
	# le carte giocate (la "città"): in fila, si sovrappongono se sono tante
	var carte: Array = d.get("carte", [])
	var area := sotto
	if area.size.y < 20:
		return
	var h := minf(area.size.y, area.size.x / maxf(1, carte.size()) / 0.67)   # se possono stare tutte affiancate, si affiancano
	var cw := h * 0.63
	var passo := minf(cw * 1.06, (area.size.x - cw) / maxf(1, carte.size() - 1)) if carte.size() > 1 else cw
	if _pel.has("siepe"):   # i campi della vigna: un appezzamento con il bordo di siepe verde
		var campo := Rect2(area.position - Vector2(6, 6), Vector2(area.size.x + 12, h + 12))
		Stile._bordo(self, campo, Color("#4E7A30"), 10, 5)
		var passo_s := 11.0
		var xs := campo.position.x
		while xs <= campo.end.x:
			for ys in [campo.position.y, campo.end.y]:
				draw_circle(Vector2(xs, ys), 4.0, Color("#5E8A3A"))
				draw_circle(Vector2(xs - 1, ys - 1), 1.5, Color("#8FB070"))
			xs += passo_s
	if carte.is_empty() and d.has("carte") and not _su_tavola:   # sulla plancia disegnata niente scritte
		_testo_centrato(f, str(d.get("vuota", tr("Nessuna carta giocata"))), area.get_center() + Vector2(0, 6), 15, Color(_pel.testo, 0.3))
	for i in carte.size():
		var luogo := {"zona": id, "indice": i}
		var cr := Rect2(area.position + Vector2(i * passo, 0), Vector2(cw, h))
		var ruolo := _ruolo(luogo) if interattiva else ""
		if interattiva and _sopra == luogo:
			cr.position.y -= h * 0.06
		Stile.carta(self, cr, carte[i] if carte[i] is Dictionary else {"titolo": str(carte[i])}, ruolo != "")
		if interattiva:
			_posto(luogo, cr, carte[i])

## Le parti "da plancia vera" (come le board di Root, Terra Mystica, Viticulture, Ark Nova), tutte facoltative:
##   "griglia": {colonne, righe, celle: {"x,y": pezzo o carta}, colori: {"x,y": "#hex"}, nome} — spazi da riempire
##       (la cantina, lo zoo); a destra della plancia; caselle cliccabili con {zona, x, y}.
##   "tracciati": [{nome, colore, caselle: [{valore: "+2", pezzo: {...} o null}]}] — file di pezzi sulla plancia: quando
##       un pezzo si toglie si scopre il valore sotto (case che liberano rendita); casella cliccabile con {zona, slot: "riga,i"}.
##   "azioni": [carte] — la fila delle azioni con la forza 1, 2, 3… sotto (come la striscia di Ark Nova); {zona, azione: i}.
## Restituisce lo spazio che resta per le carte giocate.
func _plancia_sezioni(area: Rect2, d: Dictionary, id: String, interattiva: bool, f: Font) -> Rect2:
	var resto := area
	# --- le parti delle plance nuove (U3 di M11), tutte facoltative; ognuna prende spazio dall'alto di "resto" ---
	var ink: Color = _pel.get("testo", Stile.PIANO_TESTO)
	var tenue: Color = _pel.get("tenue", Stile.PIANO_TENUE)
	if d.get("citta") is Dictionary:
		# la città di Everdell: una griglia di posti per le carte (di base 5 × 3 = 15); "carte" in ordine di riga
		var ci_d: Dictionary = d.citta
		var cols := int(ci_d.get("colonne", 5))
		var righe := int(ci_d.get("righe", 3))
		var carte_c: Array = ci_d.get("carte", [])
		var h_c := minf((resto.size.y - 8) / righe - 6, (resto.size.x / cols - 8) / 0.66)
		var w_c := h_c * 0.66
		var o := Vector2(resto.get_center().x - cols * (w_c + 8) / 2, resto.position.y)
		for i in cols * righe:
			var r := Rect2(o + Vector2((i % cols) * (w_c + 8), (i / cols) * (h_c + 6)), Vector2(w_c, h_c))
			var luogo := {"zona": id, "slot": "citta,%d" % i}
			if i < carte_c.size() and carte_c[i] is Dictionary:
				Stile.carta(self, r, carte_c[i], interattiva and _ruolo(luogo) != "")
			else:
				_casella_pelle(r, Color(_pel.fondo).darkened(0.12), w_c * 0.08, false)
			if interattiva:
				_posto(luogo, r, carte_c[i] if i < carte_c.size() else null)
		resto.position.y += righe * (h_c + 6) + 6
		resto.size.y -= righe * (h_c + 6) + 6
	if d.get("habitat") is Array:
		# gli habitat di Wingspan: una fila per habitat, l'azione a sinistra e i posti per le carte a destra
		var file: Array = d.habitat
		var h_r := minf((resto.size.y - 4) / maxf(1, file.size()) - 6, 120)
		for ri in file.size():
			var fr: Dictionary = file[ri]
			var y := resto.position.y + ri * (h_r + 6)
			var col_h := Color(str(fr.get("colore", "#6B8F5A")))
			var az := Rect2(Vector2(resto.position.x, y), Vector2(minf(150, resto.size.x * 0.24), h_r))
			Stile._poligono_sfumato(self, Stile._punti_rett(az, 10), col_h.lightened(0.15), col_h.darkened(0.15))
			draw_string(_font_pelle(), az.position + Vector2(10, 22), str(fr.get("nome", "")), HORIZONTAL_ALIGNMENT_LEFT, az.size.x - 20, 16, Stile.PIANO_TESTO)
			draw_multiline_string(f, az.position + Vector2(10, 44), str(fr.get("azione", "")), HORIZONTAL_ALIGNMENT_LEFT, az.size.x - 20, 13, 3, Stile.PIANO_TESTO)
			var posti := int(fr.get("posti", 5))
			var carte_h: Array = fr.get("carte", [])
			var w_c := minf(h_r * 0.66, (resto.end.x - az.end.x - 10) / posti - 6)
			for k in posti:
				var r := Rect2(Vector2(az.end.x + 10 + k * (w_c + 6), y), Vector2(w_c, w_c / 0.66))
				var luogo := {"zona": id, "slot": "%d,%d" % [ri, k]}
				if k < carte_h.size() and carte_h[k] is Dictionary:
					Stile.carta(self, r, carte_h[k], interattiva and _ruolo(luogo) != "")
				else:
					_casella_pelle(r, col_h.lerp(Color(_pel.fondo), 0.7), w_c * 0.08, false)
				if interattiva:
					_posto(luogo, r)
		resto.position.y += file.size() * (h_r + 6)
		resto.size.y -= file.size() * (h_r + 6)
	if d.get("azul") is Dictionary:
		# la plancia di Azul: righe a scala allineate a destra (1-5), il muro 5 × 5 con il colore stampato in ogni
		# casella (pieno quando c'è la tessera), la fila delle penalità in basso
		var az_d: Dictionary = d.azul
		var lato := minf((resto.size.y - 60) / 5.0, resto.size.x / 11.5)
		var o := Vector2(resto.get_center().x - lato * 5.5, resto.position.y)
		var righe_a: Array = az_d.get("righe", [])
		for ri in 5:
			var riga: Array = righe_a[ri] if ri < righe_a.size() else []
			for k in ri + 1:
				var r := Rect2(o + Vector2((4 - k) * lato, ri * lato), Vector2(lato, lato)).grow(-2)
				_casella_pelle(r, Color("#CFC2A0"), lato * 0.12, k < riga.size() and riga[k] != null)
				if k < riga.size() and riga[k] != null:
					Stile.pezzo(self, r.get_center(), lato * 0.36, {"forma": "cubo", "colore": str(riga[k])})
				if interattiva:
					_posto({"zona": id, "slot": "riga,%d" % ri}, r)
		var colori_muro := ["#2E6FD8", "#E8B93A", "#C0392B", "#1B1B1F", "#7FB7C9"]
		var pieni: Dictionary = az_d.get("muro", {})
		for y in 5:
			for x in 5:
				var col_m := Color(colori_muro[(x - y + 5) % 5])
				var r := Rect2(o + Vector2(6 * lato + x * lato, y * lato), Vector2(lato, lato)).grow(-2)
				var pieno := pieni.has("%d,%d" % [x, y])
				Stile._rett(self, r, col_m if pieno else col_m.lerp(Color("#EFE6D2"), 0.72), lato * 0.12)
				Stile._bordo(self, r, Color(0, 0, 0, 0.3), lato * 0.12)
				if pieno:
					Stile._bordo(self, r.grow(-3), Color(1, 1, 1, 0.5), lato * 0.1)
		var pen: Array = az_d.get("penalita", [-1, -1, -2, -2, -2, -3, -3])
		var pav: Array = az_d.get("pavimento", [])
		for k in pen.size():
			var r := Rect2(o + Vector2(k * lato * 1.05, 5 * lato + 10), Vector2(lato, lato)).grow(-2)
			_casella_pelle(r, Color("#B9AC8A"), lato * 0.12, k < pav.size())
			_testo_centrato(f, str(pen[k]), Vector2(r.get_center().x, r.position.y - 2), 11, tenue)
			if k < pav.size() and pav[k] != null:
				Stile.pezzo(self, r.get_center(), lato * 0.34, {"forma": "cubo", "colore": str(pav[k])})
		resto.position.y += 6 * lato + 16
		resto.size.y -= 6 * lato + 16
	if d.get("cruscotto") is Dictionary:
		# il cruscotto di Heat: la leva delle marce (1-4), il motore con le carte calore, la velocità
		var cr_d: Dictionary = d.cruscotto
		var h_c := minf(resto.size.y - 8, 150)
		var leva := Rect2(resto.position, Vector2(minf(260, resto.size.x * 0.4), h_c))
		Stile._rett(self, leva, Color(0, 0, 0, 0.3), 12)
		var marce := int(cr_d.get("marce", 4))
		var marcia := int(cr_d.get("marcia", 1))
		for k in marce:
			var x := leva.position.x + leva.size.x * (k + 0.5) / marce
			var q := Vector2(x, leva.position.y + (h_c * 0.3 if k % 2 == 0 else h_c * 0.7))
			draw_line(Vector2(x, leva.get_center().y), q, Color(1, 1, 1, 0.35), 4.0, true)
			_testo_centrato(f, str(k + 1), q + Vector2(0, -16 if k % 2 == 0 else 26), 14, tenue)
			if k + 1 == marcia:
				Stile._tondo(self, q, 14, Color("#C0392B"), 1.0)
		draw_line(Vector2(leva.position.x + leva.size.x * 0.5 / marce, leva.get_center().y), Vector2(leva.end.x - leva.size.x * 0.5 / marce, leva.get_center().y), Color(1, 1, 1, 0.35), 4.0, true)
		_testo_centrato(_font_pelle(), "MARCIA", Vector2(leva.get_center().x, leva.end.y - 8), 13, tenue)
		var motore := Rect2(Vector2(leva.end.x + 14, resto.position.y), Vector2(minf(200, resto.size.x * 0.3), h_c))
		Stile._rett(self, motore, Color(0, 0, 0, 0.3), 12)
		var calore := int(cr_d.get("motore", 0))
		for k in mini(calore, 6):
			Stile.carta(self, Rect2(motore.position + Vector2(16 + k * 6, 26 - k * 2), Vector2(56, 84)), {"coperta": true})
		_testo_centrato(_font_pelle(), "MOTORE · %d CALORE" % calore, Vector2(motore.get_center().x, motore.end.y - 8), 13, tenue)
		if cr_d.has("velocita"):
			var vc := Vector2(motore.end.x + 70, resto.position.y + h_c / 2)
			Stile._tondo(self, vc, 50, Color("#2A2F36"), 1.0)
			draw_arc(vc, 42, PI * 0.8, PI * 2.2, 24, Color("#C0392B"), 4.0, true)
			_testo_centrato(_font_pelle(), str(cr_d.velocita), vc + Vector2(0, 10), 30, Stile.PIANO_TESTO)
		resto.position.y += h_c + 8
		resto.size.y -= h_c + 8
	if d.get("stadi") is Array:
		# la meraviglia di 7 Wonders: gli stadi da costruire in fila in basso, ognuno con il costo e il premio; uno
		# stadio costruito ha la carta infilata sotto
		var stadi: Array = d.stadi
		var h_s := minf(resto.size.y - 8, 110)
		# la parte alta mostra la meraviglia: l'immagine della plancia se c'è, altrimenti l'ambiente del tema scurito
		var alto := Rect2(resto.position, Vector2(resto.size.x, resto.size.y - h_s - 14))
		var ill := Stile.texture(str(d.get("immagine", "")))
		var dal_tema := ill == null
		if dal_tema:
			ill = Stile.da_tema("ambiente.png")
		if ill and alto.size.y > 20:
			Stile._immagine_forma(self, ill, Stile._punti_rett(alto, 10), alto)
			if dal_tema:
				Stile._rett(self, alto, Color(0, 0, 0, 0.45), 10)
			Stile._bordo(self, alto, Color(_pel.get("bordo", Stile.PIANO_TESTO)), 10, 2)
		var w_s := (resto.size.x - 10 * (stadi.size() - 1)) / maxf(1, stadi.size())
		for i in stadi.size():
			var sd: Dictionary = stadi[i]
			var r := Rect2(Vector2(resto.position.x + i * (w_s + 10), resto.end.y - h_s), Vector2(w_s, h_s))
			if bool(sd.get("costruito", false)):
				Stile.carta(self, Rect2(Vector2(r.get_center().x - 34, r.end.y - 30), Vector2(68, 100)), {"coperta": true})
			Stile._poligono_sfumato(self, Stile._punti_rett(r, 10), Color(_pel.fondo).lightened(0.1), Color(_pel.fondo).darkened(0.12))
			Stile._bordo(self, r, Color(_pel.get("bordo", Stile.PIANO_TESTO)), 10, 2)
			_testo_centrato(_font_pelle(), "STADIO %d" % (i + 1), Vector2(r.get_center().x, r.position.y + 18), 14, tenue)
			if sd.get("costo") is Dictionary:
				Stile.riga_risorse(self, r.position + Vector2(14, r.size.y * 0.5), 9, sd.costo, ink)
			_testo_centrato(f, str(sd.get("premio", "")), Vector2(r.get_center().x, r.end.y - 14), 15, ink)
			if interattiva:
				var luogo := {"zona": id, "azione": i}
				_luce(r, luogo, 10)
				_posto(luogo, r)
		resto.size.y -= h_s + 8
	if d.get("poteri") is Array:
		# i poteri innati dello spirito (Spirit Island): riquadri con le soglie di elementi e l'effetto
		var poteri: Array = d.poteri
		var w_p := (resto.size.x - 10 * (poteri.size() - 1)) / maxf(1, poteri.size())
		var h_p := minf(resto.size.y * 0.5, 130)
		for i in poteri.size():
			var pw: Dictionary = poteri[i]
			var r := Rect2(Vector2(resto.position.x + i * (w_p + 10), resto.end.y - h_p), Vector2(w_p, h_p))
			Stile._rett(self, r, Color("#F4ECD8"), 10)
			Stile._bordo(self, r, Color(_pel.get("bordo", Stile.PIANO_TESTO)), 10, 2)
			draw_string(_font_pelle(), r.position + Vector2(10, 22), str(pw.get("nome", "")), HORIZONTAL_ALIGNMENT_LEFT, r.size.x - 20, 15, Stile.CARTA_SCURA)
			var yy := r.position.y + 42
			for so in pw.get("soglie", []):
				draw_string(f, Vector2(r.position.x + 10, yy), "%s → %s" % [str(so.get("elementi", "")), str(so.get("effetto", ""))], HORIZONTAL_ALIGNMENT_LEFT, r.size.x - 20, 13, Stile.CARTA_SCURA)
				yy += 20
		resto.size.y -= h_p + 8
	if d.get("griglia") is Dictionary:
		var gr: Dictionary = d.griglia
		var cols := maxi(1, int(gr.get("colonne", 4)))
		var righe := maxi(1, int(gr.get("righe", 3)))
		var sfalsa := 0.5 if _pel.has("esagoni") else 0.0   # zoo: recinti a esagoni, righe sfalsate
		var lato := minf((area.size.y - 18) / righe, area.size.x * 0.4 / (cols + sfalsa))
		var o := Vector2(area.end.x - (cols + sfalsa) * lato, area.position.y + 16)
		_etichetta_pelle(o + Vector2(0, -4), str(gr.get("nome", "")))
		var colori: Dictionary = gr.get("colori", {})
		var celle: Dictionary = gr.get("celle", {})
		for yy in righe:
			for xx in cols:
				var k := "%d,%d" % [xx, yy]
				var cr := Rect2(o + Vector2(xx + sfalsa * (yy % 2), yy * (0.88 if sfalsa > 0 else 1.0)) * lato, Vector2(lato, lato)).grow(-2)
				_casella_pelle(cr, Color(str(colori.get(k, "#3A3328"))), lato * 0.12, celle.has(k))
				var luogo := {"zona": id, "x": xx, "y": yy}
				if celle.has(k):
					if interattiva:
						_contenuto(celle[k], cr.get_center(), lato * 0.9, false, luogo)
					elif celle[k] is Dictionary:
						Stile.pezzo(self, cr.get_center(), lato * 0.3, _colora(celle[k]))
				if interattiva:
					_luce(cr, luogo, lato * 0.12)
					_posto(luogo, cr)
		resto.size.x -= (cols + sfalsa) * lato + 14
		if _pel.has("filetti"):
			draw_line(Vector2(o.x - 8, area.position.y), Vector2(o.x - 8, area.end.y), Color(Stile.PIANO_TESTO, 0.25), 1.0)
	var sezioni: Array = d.get("sezioni", [])
	if not sezioni.is_empty():
		# sezioni affiancate con un'azione sopra e una sotto (Scythe): {titolo, sopra: {testo, premio}, sotto: {testo, costo,
		# premio}, pezzi_sopra, pezzi_sotto, bloccata}; clic {zona, azione: i} sopra, {zona, slot: "i,sotto"} sotto
		var hs := clampf(resto.size.y * (0.6 if d.has("carte") or d.has("tracciati") else 1.0) - 6, 70, 220)
		var ws := (resto.size.x - 8 * (sezioni.size() - 1)) / sezioni.size()
		for i in sezioni.size():
			var se: Dictionary = sezioni[i]
			var rs := Rect2(resto.position + Vector2(i * (ws + 8), 0), Vector2(ws, hs))
			Stile._rett(self, rs, Color(_pel.get("testo", Stile.PIANO_TESTO), 0.07), 8)
			if bool(se.get("bloccata", false)):
				draw_rect(rs, Color(0, 0, 0, 0.35))
			draw_string(f, rs.position + Vector2(8, 16), str(se.get("titolo", "")), HORIZONTAL_ALIGNMENT_LEFT, ws - 16, 13, _pel.get("tenue", Stile.PIANO_TENUE))
			for parte in ["sopra", "sotto"]:
				var info_p: Dictionary = se.get(parte, {})
				var rp := Rect2(rs.position + Vector2(6, 22 + (0.0 if parte == "sopra" else (hs - 28) / 2)), Vector2(ws - 12, (hs - 28) / 2 - 4))
				Stile._rett(self, rp, Color("#F2EAD8") if parte == "sopra" else Color("#E2D3B4"), 6)
				var riga := str(info_p.get("testo", ""))
				draw_multiline_string(f, rp.position + Vector2(6, 15), riga, HORIZONTAL_ALIGNMENT_LEFT, rp.size.x - 12, 12, 2, Stile.CARTA_SCURA)
				var yy := rp.end.y - 12
				var xx := rp.position.x + 10
				for k in ["costo", "premio"]:
					if info_p.get(k) is Dictionary:
						if k == "premio" and info_p.has("costo"):
							draw_string(f, Vector2(xx, yy + 5), "→", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Stile.CARTA_SCURA)
							xx += 16
						xx += Stile.riga_risorse(self, Vector2(xx, yy), 7, info_p[k], Stile.CARTA_SCURA)
				var pz: Array = se.get("pezzi_" + parte, [])
				for k in pz.size():
					_pz(rp.position + Vector2(rp.size.x - 12 - k * 16, 12), 7, pz[k], false, {"zona": id, "slot": "%d,%s" % [i, parte]})
				var luogo := {"zona": id, "azione": i} if parte == "sopra" else {"zona": id, "slot": "%d,sotto" % i}
				if interattiva:
					_luce(rp, luogo, 6)
					_posto(luogo, rp)
		resto.position.y += hs + 8
		resto.size.y -= hs + 8
	var tracciati: Array = d.get("tracciati", [])
	if not tracciati.is_empty():
		var hr := clampf(resto.size.y / (tracciati.size() + (2.2 if d.has("carte") or d.has("azioni") else 0.2)), 18, 56)
		for ri in tracciati.size():
			var t: Dictionary = tracciati[ri]
			var yy := resto.position.y + ri * hr
			_etichetta_pelle(Vector2(resto.position.x, yy + hr * 0.6), str(t.get("nome", "")), 90)
			var caselle: Array = t.get("caselle", [])
			for i in caselle.size():
				var cas: Dictionary = caselle[i] if caselle[i] is Dictionary else {"valore": str(caselle[i])}
				var sotto_v := _pel.has("valori_sotto")   # fazione: il numero stampato sotto l'incavo
				var cr := Rect2(Vector2(resto.position.x + 96 + i * hr * 1.05, yy + 2), Vector2(hr * 0.95, hr * (0.72 if sotto_v else 0.95)) - Vector2(4, 4))
				_casella_pelle(cr, Color(str(t.get("colore", "#E9DCC0"))), hr * 0.15, cas.get("pezzo") is Dictionary)
				if sotto_v:
					_testo_centrato(f, str(cas.get("valore", "")), Vector2(cr.get_center().x, cr.end.y + hr * 0.2), int(hr * 0.26), _pel.get("tenue", Stile.CARTA_SCURA))
				else:
					_valore_cella(f, str(cas.get("valore", "")), cr.get_center(), int(hr * 0.34))
				var luogo := {"zona": id, "slot": "%d,%d" % [ri, i]}
				if cas.get("pezzo") is Dictionary:
					if interattiva:
						_pz(cr.get_center(), hr * 0.36, cas.pezzo, false, luogo)
					else:
						Stile.pezzo(self, cr.get_center(), hr * 0.36, _colora(cas.pezzo))
				if interattiva:
					_luce(cr, luogo, hr * 0.15)
					_posto(luogo, cr)
		var usato := tracciati.size() * hr + 6
		resto.position.y += usato
		resto.size.y -= usato
		if _pel.has("filetti"):
			draw_line(Vector2(resto.position.x, resto.position.y - 3), Vector2(resto.end.x, resto.position.y - 3), Color(Stile.PIANO_TESTO, 0.25), 1.0)
	var azioni: Array = d.get("azioni", [])
	if not azioni.is_empty():
		var ha := clampf(resto.size.y * (0.55 if d.has("carte") else 1.0) - 16, 40, 160)
		var cw := minf(ha * 0.63, (resto.size.x - 8 * (azioni.size() - 1)) / azioni.size())
		ha = cw / 0.63
		for i in azioni.size():
			var cr := Rect2(resto.position + Vector2(i * (cw + 8), 0), Vector2(cw, ha))
			var luogo := {"zona": id, "azione": i}
			var ruolo := _ruolo(luogo) if interattiva else ""
			if _pel.has("inclinate"):   # zoo: la fila delle azioni come carte posate un po' storte
				var cc := cr.get_center()
				Stile.trasf = _base * Transform2D(deg_to_rad(-3.0 if i % 2 == 0 else 2.5), cc) * Transform2D(0.0, -cc)
				draw_set_transform_matrix(Stile.trasf)
			Stile.carta(self, cr, azioni[i] if azioni[i] is Dictionary else {"titolo": str(azioni[i])}, ruolo != "")
			Stile.trasf = _base
			draw_set_transform_matrix(_base)
			_testo_centrato(f, str(i + 1), Vector2(cr.get_center().x, cr.end.y + 14), 13, _pel.get("tenue", Stile.PIANO_TESTO))
			if interattiva:
				_posto(luogo, cr, azioni[i])
		resto.position.y += ha + 20
		resto.size.y -= ha + 20
	return resto

## La plancia di un avversario in piccolo: nome, risorse, quante carte, lavoratori.
func _riquadro(r: Rect2, g: int, d: Dictionary, id: String, f: Font) -> void:
	_rect_giocatore[g] = r
	var pel := _pelle(d, str(d.get("stile", _zone_id.get(id, {}).get("stile", aspetto.get("plance", {}).get("stile", "")))))
	if pel.has("cornice"):
		var yc := _pannello_cornice(r, g, d, id, false, f, false)
		var pezzi_c: Array = d.get("pezzi", [])
		var x_c := r.position.x + 20
		var y2_c := yc + 26
		if y2_c < r.end.y - 8:
			var mono := Stile.font_mono(400)
			if d.has("carte"):   # le carte giocate davanti a sé (la mano è altrove)
				draw_string(mono, Vector2(x_c, y2_c + 4), tr("%d giocate") % (d.carte as Array).size(), HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Stile.ui.faint)
			for k in pezzi_c.size():
				if pezzi_c[k] is Dictionary:
					_pz(Vector2(x_c + 70 + k * 20, y2_c), 8, pezzi_c[k], false, {"zona": id, "pezzo": k, "g": g})
		var ap := tr("apri ›")
		draw_string(Stile.font_ui(500), Vector2(r.end.x - 14 - Stile.font_ui(500).get_string_size(ap, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x, r.end.y - 10), ap, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Stile.ui.accent)
		_segni_su(r, g, f)
		return
	Stile._rett(self, r, pel.fondo, 14)
	Stile._rett(self, Rect2(r.position, Vector2(6, r.size.y)), _colore_giocatore(g), 3)
	_bordo_turno(r, g)
	var x0 := r.position.x + 16
	draw_string(f, Vector2(x0, r.position.y + 22), _nome(g), HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.6, 17, pel.testo)
	if d.has("punti"):
		var tp := _punti_testo(d.punti)
		draw_string(f, Vector2(r.end.x - 12 - f.get_string_size(tp, HORIZONTAL_ALIGNMENT_LEFT, -1, 16).x, r.position.y + 22), tp, HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Stile.PIANO_TESTO)
	var rr := clampf(r.size.y * 0.1, 7, 10)
	var y := r.position.y + 22 + rr * 2.1
	if bool(d.get("schermo", false)) and g != io:
		_paravento(Vector2(x0 + rr * 3, y), rr * 1.6, g)   # richiesta 17 (Modern Art): agli altri si vede solo lo schermo
	else:
		_risorse_in(Vector2(x0, y), rr, d.get("risorse", {}), id, g, f, pel.testo)
	var y2 := y + rr * 2.6
	var carte: Array = d.get("carte", [])
	draw_string(f, Vector2(x0, y2 + 5), Lingua.t("%d carte") % carte.size(), HORIZONTAL_ALIGNMENT_LEFT, -1, 14, pel.tenue)
	var pezzi: Array = d.get("pezzi", [])
	for k in pezzi.size():
		if pezzi[k] is Dictionary:
			_pz(Vector2(x0 + 80 + k * rr * 2.4, y2), rr, pezzi[k], false, {"zona": id, "pezzo": k, "g": g})
	draw_string(f, Vector2(r.end.x - 12 - f.get_string_size(tr("apri ›"), HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x, r.end.y - 8), tr("apri ›"), HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(Stile.ui.accent, 0.8))
	_segni_su(r, g, f)

var _ultima_larghezza_chip := 0.0
var _chip_tagliate := false   # M31: l'ultima fila di chip non ci stava nel pannello (resta "apri ›")
var _ultima_y_chip := 0.0   # la riga delle chip dopo l'eventuale a capo

## Il pannello del giocatore come nello studio (richiesta 22): superficie piena con l'ombra sollevata, striscia di 4 px
## del colore del giocatore, nome, Label, punti in mono, risorse come chip incassati. Restituisce la y della riga delle chip.
func _pannello_cornice(r: Rect2, g: int, d: Dictionary, id: String, interattiva: bool, f: Font, grande: bool) -> float:
	var u := Stile.ui
	for i in 6:   # l'ombra sollevata, a strati
		Stile._rett(self, Rect2(r.position + Vector2(-i * 2, 6 + i * 1.5), r.size + Vector2(i * 4, i * 2)), Color(u.ombra, u.ombra.a * 0.1), 14 + i * 2)
	Stile._rett(self, r, u.surface, 14)
	Stile._bordo(self, r, u.border, 14, 1)   # il turno lo dicono la pillola nella barra e la riga di stato
	var striscia := PackedVector2Array()
	for p in Stile.arrotondato(r, 14.0):
		if p.x <= r.position.x + 4:
			striscia.append(p)
	striscia.append(Vector2(r.position.x + 4, r.end.y))
	striscia.insert(0, Vector2(r.position.x + 4, r.position.y))
	draw_colored_polygon(Geometry2D.convex_hull(striscia), _colore_giocatore(g))
	var fn := Stile.font_ui(600)
	var mono := Stile.font_mono(500)
	var x0 := r.position.x + 20
	var dim := 17 if grande else 15
	var y_n := r.position.y + (28 if grande else 24)
	var nome := _nome(g)
	draw_string(fn, Vector2(x0, y_n), nome, HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.5, dim, u.text)
	var et := str(d.get("testo", "")).to_upper()
	if et != "" and grande:
		draw_string(mono, Vector2(x0 + fn.get_string_size(nome, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x + 10, y_n - 1), et, HORIZONTAL_ALIGNMENT_LEFT, r.size.x * 0.35, 11, u.faint)
	if d.has("punti"):
		var tp := _punti_testo(d.punti)   # M20.4: lo stesso formato in ogni pannello
		draw_string(mono, Vector2(r.end.x - 16 - mono.get_string_size(tp, HORIZONTAL_ALIGNMENT_LEFT, -1, dim - 1).x, y_n), tp, HORIZONTAL_ALIGNMENT_LEFT, -1, dim - 1, u.text)
	var y_c := y_n + (24 if grande else 20)
	if bool(d.get("schermo", false)) and g != io:
		_paravento(Vector2(x0 + 22, y_c + 12), 12, g)   # richiesta 17: agli altri si vede solo lo schermo
		var ft := Stile.font_ui(500)
		_tag(Vector2(x0 + 50 + ft.get_string_size(Lingua.t("denaro nascosto"), HORIZONTAL_ALIGNMENT_LEFT, -1, 12).x / 2 + 8, y_c + 12), Lingua.t("denaro nascosto"), ft)
		_ultima_larghezza_chip = 160
	else:
		_chip_tagliate = false
		# se tutte le chip ci stanno non serve lo spazio per "apri ›"
		_chip_risorse(Vector2(x0, y_c), d.get("risorse", {}), id, g, grande, r.end.x - 12, false)
		var ci_stanno := _ultima_y_chip + (13.0 if grande else 11.0) <= r.end.y - 6.0
		_ultima_larghezza_chip = _chip_risorse(Vector2(x0, y_c), d.get("risorse", {}), id, g, grande, r.end.x - 12, true, r.end.y - (6.0 if ci_stanno else (24.0 if not grande else 26.0)))
		if grande and _chip_tagliate:   # la tua plancia non cresce sopra il tavolo: le chip che restano si vedono aprendola
			var ap := tr("apri ›")
			draw_string(Stile.font_ui(500), Vector2(r.end.x - 14 - Stile.font_ui(500).get_string_size(ap, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x, r.end.y - 10), ap, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Stile.ui.accent)
			_posto({"zona": "__plancia", "indice": g}, Rect2(Vector2(r.end.x - 70, r.end.y - 28), Vector2(64, 24)))
	return _ultima_y_chip

## Le risorse come chip: pillola incassata con icona, nome e numero in mono; il delta "+1" accanto alla chip.
func _chip_risorse(pos: Vector2, ris: Dictionary, zona: String, g: int, grande: bool, fino_a := INF, disegna := true, fino_y := INF) -> float:
	var u := Stile.ui
	var f := Stile.font_ui(400)
	var mono := Stile.font_mono(500)
	var dim := 13 if grande else 12
	var h := 26.0 if grande else 22.0
	var x := pos.x
	for k in ris:
		var def_r = Stile.risorse.get(str(k), {})
		var con_icona: bool = def_r is Dictionary and (def_r.has("forma") or def_r.has("immagine") or def_r.has("segnalino"))
		var nome := Lingua.g(str(def_r.get("etichetta", k) if def_r is Dictionary else k)).to_lower()
		var num := str(ris[k])
		var wn := f.get_string_size(nome, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x   # la chip ha sempre il nome (Design, M20.4)
		var wv := mono.get_string_size(num, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x
		var wi := h * 0.62 + 6 if con_icona else 0.0
		var largo := 10 + wi + wn + (6 if wn > 0 else 0) + wv + 10
		if x > pos.x and x + largo > fino_a:   # non ci sta: a capo
			x = pos.x
			pos.y += h + 6 + dim   # la riga sotto lascia posto al delta sopra la sua chip
		var cr := Rect2(Vector2(x, pos.y - h / 2), Vector2(largo, h))
		if disegna and cr.end.y > fino_y:   # M31 (Design): la riga che esce dalla scheda non si disegna
			_chip_tagliate = true
			break
		if not disegna:
			x = cr.end.x + 6
			continue
		Stile._rett(self, cr, u.sunk, h / 2)
		var cx := x + 10
		if con_icona:
			Stile.risorsa(self, Vector2(cx + h * 0.31, pos.y), h * 0.31, str(k))
			cx += wi
		if wn > 0:
			draw_string(f, Vector2(cx, pos.y + dim * 0.36), nome, HORIZONTAL_ALIGNMENT_LEFT, -1, dim, u.text)
			cx += wn + 6
		draw_string(mono, Vector2(cx, pos.y + dim * 0.36), num, HORIZONTAL_ALIGNMENT_LEFT, -1, dim, u.text)
		var n_fl := 0
		for fl in _fluttua:
			if fl.z == zona and int(fl.g) == g and fl.k == str(k):
				var a := clampf((_t - float(fl.t0)) / 1.5, 0.0, 1.0)
				if a >= 1.0:
					continue
				var testo := ("+%d" if int(fl.d) > 0 else "%d") % int(fl.d)
				draw_string(mono, Vector2(cr.get_center().x - mono.get_string_size(testo, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x / 2 + n_fl * 20, pos.y - h * 0.5 - 2 - a * 4), testo,   # sopra la sua chip, non nella testata
					 HORIZONTAL_ALIGNMENT_LEFT, -1, dim, Color(u.ok if int(fl.d) > 0 else u.err, 1.0 - a * a))
				n_fl += 1
		x = cr.end.x + 6
	_ultima_y_chip = pos.y
	if not disegna:
		_ultima_y_chip = pos.y
	return x - pos.x

## Design (M51.5): la plancia disegnata in grande, alta l'80% della finestra (e non più larga del 92%), sul tavolo scurito.
func _disegna_lente() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), Color(0, 0, 0, 0.7))
	var ts := _lente.get_size()
	var fs := ts * minf(size.y * 0.8 / ts.y, size.x * 0.92 / ts.x)
	_rect_lente = Rect2(size / 2 - fs / 2, fs)
	draw_texture_rect(_lente, _rect_lente, false)
	_testo_centrato(ThemeDB.fallback_font, tr("Esc o clic fuori per chiudere"), Vector2(size.x / 2, minf(_rect_lente.end.y + 26, size.y - 8)), 14, Stile.PIANO_TENUE)

## La plancia disegnata sotto il punto (a schermo), se lì non c'è niente da cliccare.
func _plancia_sotto(pt: Vector2) -> Texture2D:
	for k in range(_plance_viste.size() - 1, -1, -1):
		if (_plance_viste[k][0] as Rect2).has_point(pt) and _luogo_in(pt).is_empty():
			return _plance_viste[k][1]
	return null

## La plancia intera di un altro giocatore, sopra il tavolo; un clic la chiude.
func _plancia_aperta(f: Font) -> void:
	draw_rect(Rect2(Vector2.ZERO, size), Color(0, 0, 0, 0.6))
	var d := {}
	for z in aspetto.get("zone", []):
		if str(z.get("tipo", "")) == "plancia":
			var v = _valore(z)
			if v is Array and _guarda < v.size() and v[_guarda] is Dictionary:
				d = v[_guarda]
				break
	var r := Rect2(size * Vector2(0.1, 0.22), size * Vector2(0.8, 0.5))
	_plancia(r, _guarda, d, "__aperta", false, f)
	_testo_centrato(f, tr("Clicca per chiudere"), Vector2(size.x / 2, r.end.y + 34), 16, Stile.PIANO_TENUE)

# ---------- carte pescate ----------

## La carta i della mano del giocatore g: se è appena arrivata vola dal mazzo (o dalla zona "da" della mano).
func _in_volo(zona: String, g: int, i: int, r: Rect2) -> Rect2:
	var pe: Dictionary = _pescate.get("%s:%d" % [zona, g], {})
	if pe.is_empty() or i < int(pe.da_n):
		return r
	var sorgente := str(_zone_id.get(zona, {}).get("da", ""))
	if sorgente == "":
		for z in aspetto.get("zone", []):
			if str(z.get("tipo", "")) == "mazzo":
				sorgente = str(z.id)
				break
	if not _rect_prima.has(sorgente):
		return r
	var k := clampf((_t - float(pe.t0) - (i - int(pe.da_n)) * 0.12) / 0.38, 0.0, 1.0)
	k = 1.0 - pow(1.0 - k, 3.0)
	var da: Rect2 = _zt.affine_inverse() * (_rect_prima[sorgente] as Rect2)   # M63: dentro una zona in scala
	return Rect2((da.get_center() - r.size / 2).lerp(r.position, k), r.size)

# ---------- moneta, clessidra, sacchetto, fila di pezzi ----------

## Moneta: dati = {"valore": "testa" | "croce", "lancio": n}. Quando cambia, gira in aria. Si clicca con indice 0.
func _moneta(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var r := size.y * float(z.get("dimensione", 0.045))
	var faccia := str(v.get("valore", "testa")) if v is Dictionary else (str(v) if v != null else "testa")
	var giro := float(_giro.get(id, 1.0))
	if giro < 1.0 and int(giro * 7.0) % 2 == 1:
		faccia = "croce" if faccia == "testa" else "testa"
	Stile.moneta(self, p, r, faccia, giro, Color(str(z.get("colore", "#D9B44A"))))
	var luogo := {"zona": id, "indice": 0}
	_luce(Rect2(p - Vector2(r, r) * 1.2, Vector2(r, r) * 2.4), luogo, r)
	_posto(luogo, Rect2(p - Vector2(r, r), Vector2(r, r) * 2))
	var et := str(z.get("etichetta", ""))
	if giro >= 1.0 and v != null:
		et = (et + ": " if et != "" else "") + faccia.capitalize()
	if et != "":
		_testo_centrato(f, et, p + Vector2(0, r + 24), 16, Stile.PIANO_TENUE)
	_rect_zona[id] = Rect2(p - Vector2(r, r), Vector2(r, r) * 2)

## Ruota della fortuna: dati = {"settori": [{testo, colore}] (o testi), "valore": indice del settore uscito}.
## Quando il valore cambia la ruota gira e si ferma con quel settore sotto la lancetta (in alto). Si clicca con {zona, indice: 0}.
func _ruota(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var R := size.y * float(z.get("dimensione", 0.16))
	var d: Dictionary = v if v is Dictionary else {}
	var settori: Array = d.get("settori", z.get("settori", []))
	var n := maxi(1, settori.size())
	var k := int(d.get("valore", 0))
	var passo := TAU / n
	# angolo che porta il centro del settore k in alto; durante il giro ci arriva dopo tre giri e rallentando
	var fine := -PI / 2 - (k + 0.5) * passo
	var giro := float(_giro.get(id, 1.0))
	var ang := fine - (1.0 - pow(1.0 - giro, 3.0) - 1.0) * TAU * 3.0
	draw_circle(p + Vector2(R * 0.04, R * 0.07), R * 1.04, Color(0, 0, 0, 0.3))
	draw_circle(p, R * 1.04, Color("#3A2A1C"))
	for i in n:
		var s0: Dictionary = settori[i] if settori[i] is Dictionary else {"testo": str(settori[i])}
		var col := Color(str(s0.get("colore", ["#C0392B", "#F2E6C9", "#2E6F9E", "#D9B44A", "#2E9E5B", "#8A3A8A"][i % 6])))
		var pts := PackedVector2Array([p])
		for q in 13:
			var a := ang + passo * i + passo * q / 12.0
			pts.append(p + Vector2(cos(a), sin(a)) * R)
		draw_colored_polygon(pts, col)
		draw_polyline(pts + PackedVector2Array([p]), Color("#3A2A1C"), 1.5, true)
		var am := ang + passo * (i + 0.5)
		var t := str(s0.get("testo", ""))
		var dim := int(clampf(R * 0.16, 10, 22))
		var w := f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x
		_trasf(p + Vector2(cos(am), sin(am)) * R * 0.62, am + PI / 2)
		draw_string(f, Vector2(-w / 2, dim * 0.35), t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim, Stile.CARTA_SCURA if col.get_luminance() > 0.55 else Stile.PIANO_TESTO)
		draw_set_transform_matrix(_base)
	draw_circle(p, R * 0.1, Stile.PIANO_TESTO)
	# la lancetta in alto
	draw_colored_polygon(PackedVector2Array([p + Vector2(-R * 0.09, -R * 1.12), p + Vector2(R * 0.09, -R * 1.12), p + Vector2(0, -R * 0.9)]), Stile.PIANO_TESTO)
	var luogo := {"zona": id, "indice": 0}
	var rr := Rect2(p - Vector2(R, R), Vector2(R, R) * 2)
	_luce(rr, luogo, R * 0.3)
	_posto(luogo, rr)
	var et := str(z.get("etichetta", ""))
	if et != "":
		_testo_centrato(f, et, p + Vector2(0, R + 26), 16, Stile.PIANO_TENUE)
	_rect_zona[id] = rr

## Clessidra. Con le regole: dati = {"durata": secondi, "avvio": n} (un nuovo avvio la rigira; allo scadere il
## principale gioca la mossa con "scaduto": true). Senza dati è libera: un clic la gira, come al tavolo vero.
func _clessidra(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var h := size.y * float(z.get("dimensione", 0.14))
	var c: Dictionary = _clessidre.get(id, {})
	var durata := float(c.get("durata", z.get("durata", 60)))
	var resta := 1.0
	var secondi := durata
	if not c.is_empty():
		secondi = maxf(0.0, float(c.fine) - Time.get_ticks_msec() / 1000.0) if not bool(c.get("ferma", false)) else float(c.get("rimasti", durata))
		resta = secondi / maxf(0.1, durata)
	Stile.clessidra(self, p, h, resta, not c.is_empty() and secondi > 0.0 and not bool(c.get("ferma", false)))
	var testo := "%d:%02d" % [int(ceil(secondi)) / 60, int(ceil(secondi)) % 60]
	if not c.is_empty() and secondi <= 0.0:
		testo = Lingua.t("Tempo!")
	_testo_centrato(f, testo, p + Vector2(0, h / 2 + 28), 20, Color("#FF7A6B") if secondi <= 5.0 and not c.is_empty() else Stile.PIANO_TESTO)
	var et := str(z.get("etichetta", ""))
	if et != "":
		_testo_centrato(f, et, p + Vector2(0, -h / 2 - 16), 15, Stile.PIANO_TENUE)
	var r := Rect2(p - Vector2(h * 0.35, h * 0.55), Vector2(h * 0.7, h * 1.1))
	if not (v is Dictionary and v.has("avvio")):
		_posto({"zona": "__clessidra", "indice": 0, "id": id}, r)
	_rect_zona[id] = r

func _gira_clessidra(id: String) -> void:
	var z: Dictionary = _zone_id.get(id, {})
	var durata := float(z.get("durata", 60))
	_clessidre[id] = {"durata": durata, "fine": Time.get_ticks_msec() / 1000.0 + durata}
	queue_redraw()

## Sacchetto (bag building): dati = array dei pezzi dentro (o un numero). Clic = la mossa con indice 0
## (pescare); tasto destro = guarda cosa contiene, raggruppato.
func _sacchetto(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var r := size.y * float(z.get("dimensione", 0.07))
	var dentro: Array = v if v is Array else []
	if str(z.get("di", "")) == "io" and v is Array and io < v.size() and v[io] is Array:
		dentro = v[io]
	var n := dentro.size() if not (v is int or v is float) else int(v)
	var luogo := {"zona": id, "indice": 0}
	Stile.sacchetto(self, p, r, Color(str(z.get("colore", "#7A4B8C"))), n, _ruolo(luogo) != "")
	_posto(luogo, Rect2(p - Vector2(r, r), Vector2(r, r) * 2))
	var et := str(z.get("etichetta", ""))
	_testo_centrato(f, (et + " · " if et != "" else "") + tr("tasto destro: guarda dentro"), p + Vector2(0, r + 22), 14, Stile.PIANO_TENUE)
	_rect_zona[id] = Rect2(p - Vector2(r, r), Vector2(r, r) * 2)

func _sacchetto_aperto(f: Font) -> void:
	draw_rect(Rect2(Vector2.ZERO, size), Color(0, 0, 0, 0.6))
	var z: Dictionary = _zone_id.get(_apri_sacchetto, {})
	var v = _valore(z)
	var dentro: Array = v if v is Array else []
	if str(z.get("di", "")) == "io" and v is Array and io < v.size() and v[io] is Array:
		dentro = v[io]
	var gruppi := {}
	var esempi := {}
	for x in dentro:
		var k := JSON.stringify(x)
		gruppi[k] = int(gruppi.get(k, 0)) + 1
		esempi[k] = x
	var r := Rect2(size * Vector2(0.25, 0.25), size * Vector2(0.5, 0.42))
	Stile._rett(self, r, Color(Stile.PIANO_PANNELLO, 0.95), 16)
	draw_string(f, r.position + Vector2(20, 34), tr("Nel sacchetto: %d pezzi") % dentro.size(), HORIZONTAL_ALIGNMENT_LEFT, -1, 20, Stile.PIANO_TESTO)
	var x0 := r.position.x + 40
	var y0 := r.position.y + 80
	for k in gruppi:
		var e = esempi[k]
		if e is Dictionary:
			Stile.pezzo(self, Vector2(x0, y0), 16, _colora(e))
		else:
			draw_string(f, Vector2(x0 - 10, y0 + 6), str(e), HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Stile.PIANO_TESTO)
		draw_string(f, Vector2(x0 + 26, y0 + 7), "× %d" % int(gruppi[k]), HORIZONTAL_ALIGNMENT_LEFT, -1, 18, Stile.PIANO_TESTO)
		x0 += 110
		if x0 > r.end.x - 90:
			x0 = r.position.x + 40
			y0 += 52
	_testo_centrato(f, tr("Clicca per chiudere"), Vector2(size.x / 2, r.end.y + 30), 16, Stile.PIANO_TENUE)

## Una fila di pezzi o segnalini (es. quelli pescati dal sacchetto): dati = array; con di: "io" l'array è per
## giocatore. Ognuno si clicca con indice. Con "da": "<zona>" i pezzi nuovi arrivano da quella zona.
func _fila_pezzi(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var pezzi: Array = v if v is Array else []
	if str(z.get("di", "")) == "io":
		pezzi = v[io] if v is Array and io < v.size() and v[io] is Array else []
	var rr := size.y * float(z.get("dimensione", 0.025))
	var per_riga := maxi(1, int(z.get("per_riga", 12)))
	var passo := rr * 2.6
	var righe := ceili(float(pezzi.size()) / per_riga)
	for i in pezzi.size():
		var riga := i / per_riga
		var col := i % per_riga
		var in_riga := mini(per_riga, pezzi.size() - riga * per_riga)
		var c := p + Vector2((col - (in_riga - 1) / 2.0) * passo, riga * passo)
		var luogo := {"zona": id, "indice": i}
		var cosa = pezzi[i] if pezzi[i] is Dictionary else {"testo": str(pezzi[i])}
		_pz(c, rr, cosa, _ruolo(luogo) != "" or _stesso(luogo, _scelto), luogo)
		_posto(luogo, Rect2(c - Vector2(rr, rr) * 1.2, Vector2(rr, rr) * 2.4))
	var et := str(z.get("etichetta", ""))
	if et != "":
		_testo_centrato(f, et, p + Vector2(0, -rr * 1.9), 15, Stile.PIANO_TENUE)
	if pezzi.is_empty() and str(z.get("vuota", "")) != "":
		_testo_centrato(f, str(z.vuota), p + Vector2(0, 5), 15, Color(1, 1, 1, 0.3))
	var w := passo * mini(per_riga, maxi(1, pezzi.size()))
	_rect_zona[id] = Rect2(p - Vector2(w / 2, rr * 1.3), Vector2(w, maxi(1, righe) * passo))

# ---------- mappa: città e tratte ----------

## Una mappa di città collegate da tratte (giochi di treni e strade): dati = {"nodi": [{nome, x, y}],
## "tratte": [{da, a, lunghezza, colore, giocatore, scosta}]}; x, y in frazioni della zona. Le tratte si cliccano
## con indice, le città con nodo. Una tratta con "giocatore" mostra i suoi vagoni.
func _mappa(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var dati: Dictionary = v if v is Dictionary else {}
	var nodi: Array = dati.get("nodi", z.get("nodi", []))
	var tratte: Array = dati.get("tratte", z.get("tratte", []))
	var tot := Vector2(float(z.get("larghezza", 0.6)) * size.x, float(z.get("altezza", 0.6)) * size.y)
	var o := p - tot / 2
	var stile := str(z.get("stile", dati.get("stile", "")))
	_fondo_mappa(Rect2(o, tot), stile, z, f)
	var sfondo := Stile.texture(str(z.get("sfondo", dati.get("sfondo", ""))))
	if sfondo:   # la mappa disegnata (mondo, bosco, città…) sotto città e tratte
		# M52.1: intera (contain) e i nodi sull'immagine, non sulla zona: con la tavola non 16:9 il ritaglio "cover" tagliava
		# la mappa e spostava le caselle cliccabili rispetto a quelle disegnate (su un gioco del proprietario)
		var ts := sfondo.get_size()
		var fs := ts * minf(tot.x / ts.x, tot.y / ts.y)
		o += (tot - fs) / 2
		tot = fs
		draw_texture_rect(sfondo, Rect2(o, tot), false)
	var pos := nodi.map(func(n): return o + Vector2(float(n.get("x", 0.5)), float(n.get("y", 0.5))) * tot)
	var lato := minf(tot.x, tot.y) * float(z.get("vagone", 0.045))
	for i in tratte.size():
		var t: Dictionary = tratte[i]
		var a: Vector2 = pos[int(t.get("da", 0))]
		var b: Vector2 = pos[int(t.get("a", 0))]
		if not t.has("lunghezza"):
			if bool(t.get("attraverso_bordo", false)):
				# il collegamento che esce da un lato della mappa e rientra dall'altro (Pandemic)
				var destra := a.x > b.x
				var ya := lerpf(a.y, b.y, 0.5)
				var ea := Vector2(o.x + tot.x if destra else o.x, ya)
				var eb := Vector2(o.x if destra else o.x + tot.x, ya)
				_collegamento(a, ea, t, stile, lato, {"zona": id, "indice": i})
				_collegamento(eb, b, t, stile, lato, {"zona": id, "indice": i})
				for q in [ea, eb]:
					draw_circle(q, 5, Stile.PIANO_TESTO)   # il punto da cui la tratta esce e rientra
				continue
			_collegamento(a, b, t, stile, lato, {"zona": id, "indice": i})
			var pz_t: Array = t.get("pezzi", [])   # pezzi sulla tratta (Concordia: i coloni sulle strade)
			var posti_t := maxi(int(t.get("posti", 0)), pz_t.size() if t.has("posti") else 0)
			var dir_t := (b - a).normalized()
			var passo_t := (a.distance_to(b) - lato * 1.4) / maxf(1, posti_t)
			for k in posti_t:   # con "posti" la tratta è fatta di segmenti da occupare (rettangoli arrotondati, 2 px tra l'uno e l'altro)
				var cs := a + dir_t * (lato * 0.7 + passo_t * (k + 0.5))
				_trasf(cs, dir_t.angle())
				Stile._rett(self, Rect2(Vector2(-passo_t / 2 + 1, -lato * 0.4), Vector2(passo_t - 2, lato * 0.8)), Color("#E9DCC0"), 4)
				draw_rect(Rect2(Vector2(-passo_t / 2 + 1, -lato * 0.4), Vector2(passo_t - 2, lato * 0.8)), Color("#5A4126", 0.7), false, 1.0)
				draw_set_transform_matrix(_base)
			for k in pz_t.size():
				if pz_t[k] is Dictionary:
					var cp := a + dir_t * (lato * 0.7 + passo_t * (k + 0.5)) if posti_t > 0 else a.lerp(b, (k + 1.0) / (pz_t.size() + 1))
					_pz(cp, lato * 0.75, pz_t[k], false, {"zona": id, "indice": i})
			if t.has("costo"):   # il costo stampato sulla tratta (Power Grid)
				var mc := a.lerp(b, 0.5)
				draw_circle(mc, lato * 0.42, Stile.PIANO_TESTO)
				draw_arc(mc, lato * 0.42, 0, TAU, 20, Color("#3A2E24"), 1.5, true)
				_testo_centrato(f, str(t.costo), mc + Vector2(0, lato * 0.17), int(lato * 0.48), Stile.CARTA_SCURA)
			continue
		var dir := (b - a).normalized()
		var nor := Vector2(-dir.y, dir.x) * float(t.get("scosta", 0)) * lato * 0.55
		var n := maxi(1, int(t.get("lunghezza", 1)))
		var lungo := a.distance_to(b) - lato * 1.4
		var passo := lungo / n
		var ang := rad_to_deg(dir.angle())
		var colore := Color(str(t.get("colore", "#9A9A9A")))
		var luogo := {"zona": id, "indice": i}
		var ruolo := _ruolo(luogo)
		for k in n:
			var c := a + nor + dir * (lato * 0.7 + passo * (k + 0.5))
			_trasf(c, dir.angle())
			Stile._rett(self, Rect2(Vector2(-passo * 0.44, -lato * 0.32), Vector2(passo * 0.88, lato * 0.64)), colore, 3)
			draw_rect(Rect2(Vector2(-passo * 0.44, -lato * 0.32), Vector2(passo * 0.88, lato * 0.64)), Color(Stile.ui.accent, 0.4 + 0.4 * sin(_t * 5.0)) if ruolo != "" else colore.darkened(0.4), false, 3.0 if ruolo != "" else 1.0)
			draw_set_transform_matrix(_base)
			if t.has("giocatore") and t.giocatore != null:
				_pz(c, minf(passo * 0.38, lato * 0.5), {"forma": "treno", "giocatore": int(t.giocatore), "angolo": ang}, false, luogo, "tratta:%s:%d:%d" % [id, i, k])
		_posto(luogo, Rect2(a.lerp(b, 0.5) - Vector2(lato, lato), Vector2(lato, lato) * 2))
	for i in nodi.size():
		var c: Vector2 = pos[i]
		var luogo := {"zona": id, "nodo": i}
		var nd: Dictionary = nodi[i]
		var rn := lato * 0.55 * float(nd.get("dimensione", 1.0))
		_nodo_mappa(c, rn, nd, stile, f)
		if str(nd.get("porto", "")) != "":
			# il porto (Catan): un tondo blu con lo scambio scritto, accanto al nodo
			var qp := c + Vector2(-maxf(rn * 2.2, 22.0), 0)
			var rq := maxf(rn * 0.75, 11.0)
			Stile._tondo(self, qp, rq, Color("#2E6F9E"), 1.0)
			_testo_centrato(f, str(nd.porto), qp + Vector2(0, rq * 0.3), int(rq * 0.8), Stile.PIANO_TESTO)
		_posti_citta(c, rn, nd, f, {"zona": id, "nodo": i})
		var pz: Array = nd.get("pezzi", [])
		for k in pz.size():   # unità o costruzioni nel territorio, in cerchio (sulla piramide: sui seggi)
			if stile == "piramide":
				var posti_n := maxi(int(nd.get("posti", 1)), pz.size())
				_pz(c + Vector2(-rn * 2.4 + rn * 4.8 * (k + 0.5) / posti_n, rn * 0.4), rn * 0.3, pz[k], false, luogo)
				continue
			var ang := TAU * k / maxf(1, pz.size()) - PI / 2
			_pz(c + Vector2(cos(ang), sin(ang)) * rn * (0.45 if pz.size() > 1 else 0.0), rn * 0.32, pz[k], false, luogo)
		if _ruolo(luogo) != "":
			draw_arc(c, rn * 1.25, 0, TAU, 28, Stile.ui.accent, 3.0, true)
		var dy := -rn - 6 if stile != "piramide" else -rn * 0.25
		if stile in ["carte", "paesi"]:
			dy = -rn * 1.9 if stile == "carte" else -rn - 4
		_testo_centrato(f, str(nodi[i].get("nome", "")), c + Vector2(0, dy), int(clampf(lato * 0.55, 11, 16)), {"mondo": Color("#F4F8FB"), "antica": Color("#4A2E14"), "bosco": Stile.PIANO_TESTO, "galassia": Color("#DDE8F4")}.get(stile, Color("#2A1D12")))
		_posto(luogo, Rect2(c - Vector2(rn, rn), Vector2(rn, rn) * 2))
	_rect_zona[id] = Rect2(o, tot)

## Lo sfondo di una mappa secondo lo stile: "" (cartoncino) · mondo (oceano, continenti, meridiani: Pandemic) ·
## antica (pergamena, bordi bruciati, rosa dei venti: Concordia) · bosco (radure nel bosco: Root) ·
## percorsi (mappa di un'avventura a piani: Slay the Spire). Con "sfondo" l'immagine disegnata va sopra.
## Il fondo pieno di una mappa o di una regione. Con "trama": true nella zona e un tema che ha plancia.png, il colore pieno
## diventa la trama del tema con un velo di quel colore sopra (lo usano le anteprime del catalogo).
func _fondo_pieno(r: Rect2, col: Color, raggio: float, z: Dictionary) -> void:
	var trama := Stile.da_tema("plancia.png") if bool(z.get("trama", false)) else null
	if trama:
		# stesa una volta sola (cover): le trame di Gemini non si ripetono senza giunture
		Stile.rett_trama(self, r, trama, raggio, maxf(r.size.x, r.size.y))
		Stile._rett(self, r, Color(col, 0.55), raggio)
	else:
		Stile._rett(self, r, col, raggio)

func _fondo_mappa(r: Rect2, stile: String, z: Dictionary, f: Font) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 1234   # decorazioni sempre uguali
	match stile:
		"mondo":
			_fondo_pieno(r.grow(8), Color("#2D5E86"), 14, z)
			for k in range(1, 6):
				draw_line(Vector2(r.position.x, r.position.y + r.size.y * k / 6.0), Vector2(r.end.x, r.position.y + r.size.y * k / 6.0), Color(1, 1, 1, 0.08), 1.0)
			for k in range(1, 12):
				draw_line(Vector2(r.position.x + r.size.x * k / 12.0, r.position.y), Vector2(r.position.x + r.size.x * k / 12.0, r.end.y), Color(1, 1, 1, 0.08), 1.0)
			# continenti stilizzati (coordinate in frazioni della mappa)
			var continenti := [
				[[0.05, 0.22], [0.12, 0.12], [0.25, 0.1], [0.3, 0.2], [0.27, 0.35], [0.2, 0.45], [0.15, 0.42], [0.08, 0.32]],
				[[0.22, 0.5], [0.3, 0.52], [0.33, 0.62], [0.28, 0.85], [0.24, 0.9], [0.21, 0.7]],
				[[0.44, 0.14], [0.55, 0.1], [0.57, 0.22], [0.5, 0.3], [0.45, 0.27]],
				[[0.45, 0.35], [0.57, 0.33], [0.62, 0.45], [0.57, 0.72], [0.5, 0.78], [0.46, 0.55]],
				[[0.57, 0.12], [0.8, 0.08], [0.95, 0.18], [0.9, 0.38], [0.78, 0.45], [0.65, 0.4], [0.58, 0.28]],
				[[0.8, 0.62], [0.92, 0.6], [0.95, 0.75], [0.85, 0.8], [0.79, 0.72]],
			]
			for cont in continenti:
				var pts := PackedVector2Array()
				for q in cont:
					pts.append(r.position + Vector2(q[0], q[1]) * r.size)
				draw_colored_polygon(pts, Color("#C9D6B2"))
				draw_polyline(pts + PackedVector2Array([pts[0]]), Color("#E8EFDC"), 2.0, true)
		"antica":
			Stile._rett(self, r.grow(10), Color("#6B4A2A"), 6)
			_fondo_pieno(r.grow(4), Color("#E6D3A8"), 4, z)
			for k in 26:   # macchie e pieghe della pergamena
				draw_circle(r.position + Vector2(rng.randf(), rng.randf()) * r.size, rng.randf_range(10, 40), Color("#C9A86A", 0.08))
			draw_rect(r.grow(-6), Color("#6B4A2A", 0.5), false, 2.0)
			draw_rect(r.grow(-11), Color("#6B4A2A", 0.3), false, 1.0)
			var rv := r.position + Vector2(r.size.x * 0.9, r.size.y * 0.15)
			var raggio := minf(r.size.x, r.size.y) * 0.07
			for k in 8:
				var a := TAU * k / 8 - PI / 2
				var lun := raggio if k % 2 == 0 else raggio * 0.55
				draw_colored_polygon(PackedVector2Array([rv + Vector2(cos(a), sin(a)) * lun, rv + Vector2(cos(a + 0.25), sin(a + 0.25)) * raggio * 0.2, rv + Vector2(cos(a - 0.25), sin(a - 0.25)) * raggio * 0.2]), Color("#6B4A2A", 0.85 if k % 2 == 0 else 0.5))
			_testo_centrato(f, "N", rv + Vector2(0, -raggio - 4), int(raggio * 0.5), Color("#6B4A2A"))
		"bosco":
			_fondo_pieno(r.grow(8), Color("#3F6B3A"), 14, z)
			for k in 140:   # alberi
				var c := r.position + Vector2(rng.randf(), rng.randf()) * r.size
				var rr := rng.randf_range(6, 14)
				draw_circle(c + Vector2(2, 3), rr, Color(0, 0, 0, 0.15))
				draw_circle(c, rr, Color("#2F5A2C").lerp(Color("#4E7F42"), rng.randf()))
		"percorsi":
			_fondo_pieno(r.grow(8), Color("#D9C7A0"), 10, z)
			for k in 30:
				draw_circle(r.position + Vector2(rng.randf(), rng.randf()) * r.size, rng.randf_range(8, 30), Color("#BFA77A", 0.12))
		"galassia":
			_fondo_pieno(r.grow(8), Color("#0B0F1E"), 14, z)
			for k in 220:
				draw_circle(r.position + Vector2(rng.randf(), rng.randf()) * r.size, rng.randf_range(0.5, 1.8), Color(1, 1, 1, rng.randf_range(0.2, 0.9)))
			# le regioni della galassia: un alone attorno ai sistemi della stessa regione
			var gruppi := {}
			var dati_m = _valore(z)
			var nodi_m: Array = dati_m.get("nodi", z.get("nodi", [])) if dati_m is Dictionary else z.get("nodi", [])
			for nd in nodi_m:
				var reg := str(nd.get("regione", ""))
				if reg != "":
					if not gruppi.has(reg):
						gruppi[reg] = PackedVector2Array()
					gruppi[reg].append(r.position + Vector2(float(nd.x), float(nd.y)) * r.size)
			var colori_reg: Dictionary = z.get("colori_regioni", {})
			var ki := 0
			for reg in gruppi:
				var punti: PackedVector2Array = gruppi[reg]
				var col_r := Color(str(colori_reg.get(reg, Color.from_hsv(fmod(ki * 0.17, 1.0), 0.5, 0.8).to_html())))
				ki += 1
				var guscio := Geometry2D.convex_hull(punti) if punti.size() >= 3 else punti
				var gonfio := Geometry2D.offset_polygon(guscio, minf(r.size.x, r.size.y) * 0.06, Geometry2D.JOIN_ROUND) if guscio.size() >= 1 else []
				for pol in gonfio:
					draw_colored_polygon(pol, Color(col_r, 0.12))
					draw_polyline(pol + PackedVector2Array([pol[0]]), Color(col_r, 0.5), 1.5, true)
				if punti.size():
					var alto := punti[0]
					for q in punti:
						if q.y < alto.y:
							alto = q
					_testo_centrato(f, str(reg).to_upper(), alto + Vector2(0, -minf(r.size.x, r.size.y) * 0.075), 12, Color(col_r, 0.8))
		"piramide":
			_fondo_pieno(r.grow(8), Color("#E9E1CF"), 14, z)
			draw_colored_polygon(PackedVector2Array([r.position + Vector2(r.size.x * 0.5, r.size.y * 0.02), r.position + Vector2(r.size.x * 0.98, r.size.y * 0.98), r.position + Vector2(r.size.x * 0.02, r.size.y * 0.98)]), Color("#D9CDB2"))
		"sentiero":
			_fondo_pieno(r.grow(8), Color("#C9B77A"), 14, z)
			for k in 160:
				var c := r.position + Vector2(rng.randf(), rng.randf()) * r.size
				draw_line(c, c + Vector2(rng.randf_range(-3, 3), -rng.randf_range(4, 8)), Color("#8A9A4A", 0.6), 1.5)
		"valli":
			# montagne in alto, colline al centro, pianura in basso (come Barrage)
			var fasce := [[Lingua.t("Montagne"), "#9AA3A8"], [Lingua.t("Colline"), "#8FB070"], [Lingua.t("Pianura"), "#C9D8A0"]]
			var trama_v := Stile.da_tema("plancia.png") if bool(z.get("trama", false)) else null
			if trama_v:
				Stile.rett_trama(self, r, trama_v, 1.0, maxf(r.size.x, r.size.y))
			for k in 3:
				var fr := Rect2(r.position + Vector2(0, r.size.y * k / 3.0), Vector2(r.size.x, r.size.y / 3.0))
				draw_rect(fr, Color(Color(fasce[k][1]), 0.55 if trama_v else 1.0))
				draw_string(f, fr.position + Vector2(10, 18), fasce[k][0], HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(0, 0, 0, 0.45))
			if fasce.size() > 0:
				for k in 40:   # vette
					var c := r.position + Vector2(rng.randf(), rng.randf() * 0.3) * r.size
					draw_colored_polygon(PackedVector2Array([c, c + Vector2(-9, 14), c + Vector2(9, 14)]), Color("#7A848A", 0.5))
		_:
			_fondo_pieno(r.grow(8), Color(str(z.get("colore", "#D8CBA8"))), 14, z)

## Un collegamento semplice tra due luoghi della mappa (senza vagoni): linea, sentiero, rotta, fiume.
func _collegamento(a: Vector2, b: Vector2, t: Dictionary, stile: String, lato: float, luogo: Dictionary) -> void:
	var tipo := str(t.get("tipo", ""))
	if tipo in ["canale", "ferrovia", "entrambi"]:
		# collegamenti di Brass: canale azzurro, ferrovia con le traversine, entrambi affiancati
		var nrm := (b - a).normalized().orthogonal() * lato * 0.12
		if tipo != "ferrovia":
			draw_line(a + (nrm if tipo == "entrambi" else Vector2.ZERO), b + (nrm if tipo == "entrambi" else Vector2.ZERO), Color("#4A90C2"), lato * 0.16, true)
		if tipo != "canale":
			var off := -nrm if tipo == "entrambi" else Vector2.ZERO
			draw_line(a + off, b + off, Color("#3A2E24"), lato * 0.08, true)
			var n2 := maxi(2, int(a.distance_to(b) / (lato * 0.35)))
			for k in n2:
				var q := a.lerp(b, (k + 0.5) / n2) + off
				draw_line(q - nrm * 0.9, q + nrm * 0.9, Color("#3A2E24"), 2.0)
		if t.has("giocatore"):
			_pz(a.lerp(b, 0.5), lato * 0.3, {"forma": "disco", "giocatore": int(t.giocatore)}, false, luogo)
		if _ruolo(luogo) != "":
			draw_line(a, b, Color(Stile.ui.accent, 0.5 + 0.3 * sin(_t * 5.0)), lato * 0.3, true)
			_posto(luogo, Rect2(a.lerp(b, 0.5) - Vector2(lato, lato), Vector2(lato, lato) * 2))
		return
	var col := Color(str(t.get("colore", "")) if t.has("colore") else {"mondo": "#F4F8FB", "antica": "#6B4A2A", "bosco": "#D8C49A", "percorsi": "#5A4630", "galassia": "#5FD3E0", "piramide": "#8A6A3A", "sentiero": "#6B4A2A", "valli": "#4A90C2"}.get(stile, "#7A5233"))
	var spessore := lato * 0.18
	if tipo == "mare" or tipo == "fiume":
		col = Color(str(t.get("colore", "#3E7FB8")))
	var tratteggio := tipo == "mare" or stile in ["antica", "percorsi", "sentiero"]
	var ondulato := tipo == "fiume"
	var n := maxi(2, int(a.distance_to(b) / 8.0))
	var prec := a
	for k in range(1, n + 1):
		var q := a.lerp(b, float(k) / n)
		if ondulato:
			q += (b - a).normalized().orthogonal() * sin(k * 0.8) * lato * 0.15
		if not tratteggio or k % 2 == 0:
			draw_line(prec, q, col, spessore if stile != "mondo" else 2.0, true)
		prec = q
	if _ruolo(luogo) != "":
		draw_line(a, b, Color(Stile.ui.accent, 0.5 + 0.3 * sin(_t * 5.0)), spessore * 1.8, true)
		_posto(luogo, Rect2(a.lerp(b, 0.5) - Vector2(lato, lato), Vector2(lato, lato) * 2))

## Le icone delle stanze della mappa a piani, disegnate (il carattere del gioco non ha questi simboli).
func _icona_stanza(c: Vector2, r: float, tipo: String, col: Color, f: Font) -> void:
	match tipo:
		"battaglia":   # due spade incrociate
			for s2 in [-1, 1]:
				_trasf(c, s2 * PI / 4)
				draw_rect(Rect2(Vector2(-r * 0.09, -r), Vector2(r * 0.18, r * 1.5)), col)
				draw_rect(Rect2(Vector2(-r * 0.35, r * 0.35), Vector2(r * 0.7, r * 0.14)), col)
				draw_set_transform_matrix(_base)
		"elite":   # teschio
			draw_circle(c + Vector2(0, -r * 0.15), r * 0.7, col)
			draw_rect(Rect2(c + Vector2(-r * 0.4, r * 0.3), Vector2(r * 0.8, r * 0.45)), col)
			draw_circle(c + Vector2(-r * 0.27, -r * 0.15), r * 0.18, Color("#E9DCC0"))
			draw_circle(c + Vector2(r * 0.27, -r * 0.15), r * 0.18, Color("#E9DCC0"))
		"riposo":   # fuoco
			draw_colored_polygon(PackedVector2Array([c + Vector2(0, -r), c + Vector2(r * 0.55, r * 0.2), c + Vector2(r * 0.4, r * 0.7), c + Vector2(-r * 0.4, r * 0.7), c + Vector2(-r * 0.55, r * 0.2)]), col)
			draw_colored_polygon(PackedVector2Array([c + Vector2(0, -r * 0.2), c + Vector2(r * 0.25, r * 0.4), c + Vector2(-r * 0.25, r * 0.4)]), Color("#F2C232"))
		"negozio":   # borsa di monete
			draw_circle(c + Vector2(0, r * 0.2), r * 0.6, col)
			draw_rect(Rect2(c + Vector2(-r * 0.25, -r * 0.65), Vector2(r * 0.5, r * 0.35)), col)
			_testo_centrato(f, "$", c + Vector2(0, r * 0.45), int(r * 0.8), Color("#E9DCC0"))
		"tesoro":   # forziere
			draw_rect(Rect2(c + Vector2(-r * 0.75, -r * 0.35), Vector2(r * 1.5, r)), col)
			draw_rect(Rect2(c + Vector2(-r * 0.75, -r * 0.6), Vector2(r * 1.5, r * 0.3)), col.lightened(0.2))
			draw_rect(Rect2(c + Vector2(-r * 0.12, -r * 0.2), Vector2(r * 0.24, r * 0.3)), Color("#F2C232"))
		"boss":   # corona
			draw_colored_polygon(PackedVector2Array([c + Vector2(-r * 0.8, r * 0.5), c + Vector2(-r * 0.8, -r * 0.4), c + Vector2(-r * 0.4, 0), c + Vector2(0, -r * 0.7), c + Vector2(r * 0.4, 0), c + Vector2(r * 0.8, -r * 0.4), c + Vector2(r * 0.8, r * 0.5)]), col)
		_:   # evento: punto di domanda
			_testo_centrato(f, "?", c + Vector2(0, r * 0.4), int(r * 1.6), col)

## I posti nelle città (Power Grid: posti con il prezzo, pieni del colore di chi c'è) e gli spazi industria tipizzati
## (Brass: riquadri con le icone ammesse e il pezzo costruito). nd.posti = n o [prezzi], nd.occupanti = [g…],
## nd.spazi = [{icone: […], pezzo}].
func _posti_citta(c: Vector2, rn: float, nd: Dictionary, f: Font, luogo: Dictionary) -> void:
	var posti = nd.get("posti_citta", null)
	if posti != null:
		var prezzi: Array = posti if posti is Array else range(int(posti))
		var occ: Array = nd.get("occupanti", [])
		for k in prezzi.size():
			var q := c + Vector2((k - (prezzi.size() - 1) / 2.0) * rn * 0.9, rn * 1.25)
			draw_circle(q, rn * 0.4, _colore_giocatore(int(occ[k])) if k < occ.size() else Stile.PIANO_TESTO)
			draw_arc(q, rn * 0.4, 0, TAU, 16, Color("#3A2E24"), 1.0, true)
			if posti is Array and k >= occ.size():
				_testo_centrato(f, str(prezzi[k]), q + Vector2(0, rn * 0.16), int(rn * 0.42), Color("#3A2E24"))
	var spazi: Array = nd.get("spazi", [])
	for k in spazi.size():
		var sp: Dictionary = spazi[k] if spazi[k] is Dictionary else {}
		var q := c + Vector2((k - (spazi.size() - 1) / 2.0) * rn * 1.3, rn * 1.4)
		var box := Rect2(q - Vector2(rn, rn) * 0.6, Vector2(rn, rn) * 1.2)
		Stile._rett(self, box, Color("#EFE4CC"), 4)
		draw_rect(box, Color("#6B4A2A"), false, 1.0)
		if sp.get("pezzo") is Dictionary:
			_pz(q, rn * 0.45, sp.pezzo, false, luogo)
		else:
			var icone: Array = sp.get("icone", [])
			for j in icone.size():
				Stile._icona(self, f, q + Vector2((j - (icone.size() - 1) / 2.0) * rn * 0.5, 0), rn * 0.22, str(icone[j]), 1.0)

const ICONE_PERCORSI := {"battaglia": "⚔", "elite": "☠", "riposo": "♨", "negozio": "$", "tesoro": "▣", "evento": "?", "boss": "♛", "inizio": "●"}

## Un luogo della mappa secondo lo stile: città (cerchio), radura con i posti per costruire (bosco),
## icona del tipo di stanza (percorsi), città antica (antica), punto colorato per regione (mondo).
func _nodo_mappa(c: Vector2, rn: float, nd: Dictionary, stile: String, f: Font) -> void:
	match stile:
		"mondo":
			draw_circle(c, rn * 0.75, Color(str(nd.get("colore", "#F2C232"))))
			draw_arc(c, rn * 0.75, 0, TAU, 24, Stile.PIANO_TESTO, 2.0, true)
		"antica":
			draw_circle(c, rn * 0.8, Color("#F2E4C2"))
			draw_arc(c, rn * 0.8, 0, TAU, 24, Color("#6B4A2A"), 2.0, true)
			draw_rect(Rect2(c - Vector2(rn, rn) * 0.3, Vector2(rn, rn) * 0.6), Color(str(nd.get("colore", "#8A5A2B"))))
		"bosco":
			draw_circle(c + Vector2(3, 4), rn, Color(0, 0, 0, 0.25))
			draw_circle(c, rn, Color("#E6D3A8"))
			draw_arc(c, rn, 0, TAU, 36, Color("#8A6A3A"), 3.0, true)
			var posti := int(nd.get("posti", 0))   # i posti per costruire nella radura
			for k in posti:
				var a := PI * 0.75 + k * 0.55
				var q := c + Vector2(cos(a), sin(a)) * rn * 0.62
				draw_rect(Rect2(q - Vector2(rn, rn) * 0.13, Vector2(rn, rn) * 0.26), Color("#F7F0DE"))
				draw_rect(Rect2(q - Vector2(rn, rn) * 0.13, Vector2(rn, rn) * 0.26), Color("#8A6A3A"), false, 1.5)
			if nd.has("colore"):   # il seme della radura
				draw_circle(c + Vector2(rn * 0.7, -rn * 0.7), rn * 0.2, Color(str(nd.colore)))
		"percorsi":
			var tipo := str(nd.get("tipo", "battaglia"))
			var visitato := bool(nd.get("visitato", false))
			var col: Color = {"elite": Color("#8A2E2E"), "boss": Color("#5A1E1E"), "riposo": Color("#C9762B"), "negozio": Color("#2E6F5A"), "tesoro": Color("#B8902A")}.get(tipo, Color("#3A2E24"))
			if tipo == "boss":
				rn *= 2.0
			draw_circle(c, rn * 0.9, Color("#E9DCC0") if not visitato else Color("#BFA77A"))
			draw_arc(c, rn * 0.9, 0, TAU, 24, col, 2.0, true)
			_icona_stanza(c, rn * 0.55, tipo, col, f)
			if visitato:
				draw_arc(c, rn * 1.05, 0, TAU, 24, Color("#5A4630"), 2.0, true)
		"carte":
			# luogo come carta (Arkham Horror LCG): coperta finché non ci si entra, poi scoperta con nome, simbolo,
			# oscurità e indizi; il simbolo collega i luoghi
			var dc2 := Vector2(rn * 2.6, rn * 3.4)
			var carta: Dictionary = {"coperta": true} if bool(nd.get("coperto", false)) else {"titolo": str(nd.get("nome", "")), "testo": str(nd.get("testo", "")), "colore": str(nd.get("colore", "#4A6A5A")), "stile": "minimale"}
			Stile.carta(self, Rect2(c - dc2 / 2, dc2), carta)
			if str(nd.get("simbolo", "")) != "":
				Stile._icona(self, f, c + Vector2(0, -dc2.y / 2), rn * 0.4, str(nd.simbolo), 1.0)
			if nd.has("indizi") and not bool(nd.get("coperto", false)):
				_testo_centrato(f, "◆ %s" % str(nd.indizi), c + Vector2(-dc2.x * 0.25, dc2.y / 2 - 6), int(rn * 0.5), Color("#2E9E5B"))
			if nd.has("oscurita") and not bool(nd.get("coperto", false)):
				_testo_centrato(f, "☾ %s" % str(nd.oscurita), c + Vector2(dc2.x * 0.25, dc2.y / 2 - 6), int(rn * 0.5), Color("#7D4FC4"))
		"paesi":
			# paese (Twilight Struggle): riquadro con nome e stabilità, due contatori d'influenza; colorato di chi lo controlla
			var box := Rect2(c - Vector2(rn * 2.2, rn * 0.9), Vector2(rn * 4.4, rn * 1.8))
			var infl: Array = nd.get("influenza", [0, 0])
			var chi := Regole.controllo(infl, int(nd.get("stabilita", 1)))
			Stile._rett(self, box, Color(_colore_giocatore(chi), 0.85) if chi >= 0 else (Color("#B9A6D9") if bool(nd.get("chiave", false)) else Color("#E9DCC0")), 4)
			draw_rect(box, Color("#2A1D12"), false, 1.5)
			_testo_centrato(f, str(nd.get("stabilita", "")), box.position + Vector2(box.size.x - rn * 0.5, rn * 0.7), int(rn * 0.7), Stile.CARTA_SCURA)
			for g in infl.size():
				var q := box.position + Vector2(rn * (0.7 + g * 1.4), box.size.y - rn * 0.55)
				Stile._rett(self, Rect2(q - Vector2(rn, rn) * 0.45, Vector2(rn, rn) * 0.9), _colore_giocatore(g), 3)
				_testo_centrato(f, str(infl[g]), q + Vector2(0, rn * 0.2), int(rn * 0.55), Stile.PIANO_TESTO)
		"galassia":
			var colp := Color(str(nd.get("colore", "#7FB2D9")))
			draw_circle(c, rn * 0.8, colp.darkened(0.35))
			draw_circle(c + Vector2(-rn, -rn) * 0.18, rn * 0.55, colp)
			draw_arc(c, rn * 0.8, 0, TAU, 28, Color(1, 1, 1, 0.5), 1.5, true)
			if bool(nd.get("anelli", false)):
				_trasf(c, -0.3, Vector2(1.0, 0.35))
				draw_arc(Vector2.ZERO, rn * 1.35, 0, TAU, 32, Color(1, 1, 1, 0.7), 2.0, true)
				draw_set_transform_matrix(_base)
		"piramide":
			# un comitato o una sala: riquadro con i seggi
			var box := Rect2(c - Vector2(rn * 2.4, rn * 1.1), Vector2(rn * 4.8, rn * 2.2))
			Stile._rett(self, Rect2(box.position + Vector2(3, 4), box.size), Color(0, 0, 0, 0.2), rn * 0.3)
			Stile._rett(self, box, Color(str(nd.get("colore", "#F6F0E2"))), rn * 0.3)
			draw_rect(box, Color("#6B4A2A"), false, 2.0)
			var posti := int(nd.get("posti", 0))
			for k in posti:
				draw_arc(box.position + Vector2(box.size.x * (k + 0.5) / posti, box.size.y * 0.68), rn * 0.32, 0, TAU, 18, Color("#6B4A2A", 0.6), 1.5, true)
		"sentiero":
			match str(nd.get("tipo", "vuoto")):
				"edificio":
					var pts := PackedVector2Array()
					for k in 6:
						pts.append(c + Vector2(cos(TAU * k / 6), sin(TAU * k / 6)) * rn)
					draw_colored_polygon(pts, Color("#E6D3A8"))
					draw_polyline(pts + PackedVector2Array([pts[0]]), Color("#6B4A2A"), 2.0, true)
				"rischio":
					draw_colored_polygon(PackedVector2Array([c + Vector2(0, -rn), c + Vector2(rn, 0), c + Vector2(0, rn), c + Vector2(-rn, 0)]), Color("#C0392B"))
				"citta":
					draw_circle(c, rn * 1.6, Color("#8A2E2E"))
					draw_arc(c, rn * 1.6, 0, TAU, 28, Color("#F2E6C8"), 3.0, true)
				_:
					draw_circle(c, rn * 0.45, Color("#6B4A2A"))
		"valli":
			if str(nd.get("tipo", "")) == "diga":
				draw_colored_polygon(PackedVector2Array([c + Vector2(-rn, -rn * 0.5), c + Vector2(rn, -rn * 0.5), c + Vector2(rn * 0.7, rn * 0.6), c + Vector2(-rn * 0.7, rn * 0.6)]), Color("#E9E4DA"))
				draw_polyline(PackedVector2Array([c + Vector2(-rn, -rn * 0.5), c + Vector2(rn, -rn * 0.5), c + Vector2(rn * 0.7, rn * 0.6), c + Vector2(-rn * 0.7, rn * 0.6), c + Vector2(-rn, -rn * 0.5)]), Color("#5A5F66"), 2.0, true)
			else:
				draw_circle(c, rn * 0.9, Color("#4A90C2"))
				draw_arc(c, rn * 0.9, 0, TAU, 24, Color("#2E5E86"), 2.0, true)
		_:
			draw_circle(c, rn, Color("#3A2A1A"))
			draw_circle(c, rn * 0.78, Color(str(nd.get("colore", "#F4EFE6"))))

# ---------- fogli: blocco note sul tavolo ----------

## Un foglio su cui scrivere e disegnare col mouse (giochi alla Pictionary, roll & write): penna, pennarello,
## evidenziatore, gomma, colori, testo. Il disegno resta sul dispositivo (non è nello stato delle regole).
func _blocco(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var tot := Vector2(float(z.get("larghezza", 0.3)) * size.x, float(z.get("altezza", 0.4)) * size.y)
	var r := Rect2(p - tot / 2, tot)
	if not _blocchi.has(id):
		var b = Blocco.new()
		b.carta = Color(str(z.get("colore", "#FBF6EA")))
		b.righe = bool(z.get("righe", false))
		add_child(b)
		_blocchi[id] = b
	var bl: Control = _blocchi[id]
	if bl.position != r.position or bl.size != r.size:
		bl.position = r.position
		bl.size = r.size
	if str(z.get("etichetta", "")) != "":
		_testo_centrato(f, str(z.etichetta), p + Vector2(0, -tot.y / 2 - 10), 15, Stile.PIANO_TENUE)
	_rect_zona[id] = r

## Il nome di un giocatore sul piano: targhetta scura con testo avorio; chi è di turno ha il pallino del suo colore
## (il colore del giocatore solo nel pallino: in lettere non si legge su tutti i piani).
## Richiesta 17 (7 Wonders Duel, Duel for Middle-earth): carte a righe sovrapposte, ogni riga sopra la precedente.
## dati: [[carta o null, ...], ...] dall'alto in basso; una carta è libera se nessuna carta della riga sotto la copre
## (o se ha "libera": true). Le libere hanno l'alone e si possono prendere, le altre sono un po' più scure.
func _piramide_carte(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var righe: Array = v if v is Array else []
	if righe.is_empty():
		return
	var larg := float(z.get("larghezza", 0.7)) * size.x
	var alt := float(z.get("altezza", 0.8)) * size.y
	var maxn := 1
	for riga in righe:
		maxn = maxi(maxn, (riga as Array).size())
	var w := minf(larg / (maxn * 1.05), alt / (0.5 * (righe.size() - 1) + 1) / 1.4)
	var cd := Vector2(w, w * 1.4)
	var y0 := p.y - (0.5 * cd.y * (righe.size() - 1)) / 2
	var xs := func(n: int, i: int) -> float: return p.x + (i - (n - 1) / 2.0) * w * 1.05
	for r in righe.size():
		var riga: Array = righe[r]
		for i in riga.size():
			if not riga[i] is Dictionary:
				continue
			var x: float = xs.call(riga.size(), i)
			var libera := bool(riga[i].get("libera", false))
			if not riga[i].has("libera"):
				libera = true
				if r + 1 < righe.size():
					var sotto: Array = righe[r + 1]
					for j in sotto.size():
						if sotto[j] is Dictionary and absf(float(xs.call(sotto.size(), j)) - x) < w * 0.98:
							libera = false
			var rc := Rect2(Vector2(x, y0 + r * cd.y * 0.5) - cd / 2, cd)
			var luogo := {"zona": id, "riga": r, "indice": i}
			if libera:
				Stile._bordo(self, rc.grow(4), Color(Stile.PIANO_TESTO, 0.85), cd.x * 0.1, 2)
			Stile.carta(self, rc, riga[i], _ruolo(luogo) != "")
			if not libera:
				Stile._rett(self, rc, Color(0, 0, 0, 0.32), cd.x * 0.08)
				if not bool(riga[i].get("coperta", false)) and str(riga[i].get("titolo", "")) != "":
					_tag(rc.position + Vector2(cd.x / 2, 14), str(riga[i].titolo), f)   # la riga sotto copre la fascia del nome
			else:
				_posto(luogo, rc, riga[i])
	_rect_zona[id] = Rect2(Vector2(p.x - larg / 2, y0 - cd.y / 2), Vector2(larg, cd.y * (0.5 * (righe.size() - 1) + 1)))

## Richiesta 17 (Duel for Middle-earth): un tracciato a caselle con due pedine; sopra, la distanza tra loro sempre
## visibile. dati: {caselle: N, pos: [a, b], segni: {"i": "testo"}}; le pedine hanno il colore dei giocatori 0 e 1.
func _inseguimento(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var d: Dictionary = v if v is Dictionary else {}
	var n := maxi(2, int(d.get("caselle", 12)))
	var pos: Array = d.get("pos", [0, n - 1])
	var larg := float(z.get("larghezza", 0.8)) * size.x
	var cw := larg / n
	var ch := clampf(cw * 0.9, 28, 64)
	var x0 := p.x - larg / 2
	var segni: Dictionary = d.get("segni", {})
	for i in n:
		var rc := Rect2(Vector2(x0 + i * cw + 2, p.y - ch / 2), Vector2(cw - 4, ch))
		Stile._rett(self, rc, Color(Stile.PIANO_PANNELLO, 0.92), 6)
		_testo_centrato(f, str(segni.get(str(i), i)), Vector2(rc.get_center().x, rc.end.y - 6), 11, Color(Stile.PIANO_TESTO, 0.6))
		_posto({"zona": id, "indice": i}, rc)
	var cx := func(i: int) -> float: return x0 + (clampi(i, 0, n - 1) + 0.5) * cw
	for g in mini(2, pos.size()):
		Stile.pezzo(self, Vector2(cx.call(int(pos[g])), p.y - ch * 0.08 + g * 4), clampf(cw * 0.28, 9, 18), {"forma": "pedina", "colore": _colore_giocatore(g).to_html()})
	if pos.size() >= 2:
		var a: float = cx.call(int(pos[0]))
		var b: float = cx.call(int(pos[1]))
		var yb := p.y + ch / 2 + 12   # sotto il tracciato: sopra c'è il bordo del tavolo
		draw_line(Vector2(a, yb), Vector2(b, yb), Stile.PIANO_TESTO, 2.0, true)
		for x in [a, b]:
			draw_line(Vector2(x, yb - 6), Vector2(x, yb + 6), Stile.PIANO_TESTO, 2.0, true)
		_tag(Vector2((a + b) / 2, yb + 16), Lingua.t("distanza %d") % absi(int(pos[1]) - int(pos[0])), f)
	_rect_zona[id] = Rect2(Vector2(x0, p.y - ch / 2), Vector2(larg, ch + 40))

## Richiesta 17 (Kingdomino): tessere a due caselle (terreno e 0-3 corone per casella), in colonna, con il numero;
## il re di chi l'ha prenotata posato a sinistra. dati: [{terreni: [colore, colore], corone: [n, n], numero, re: g}]
func _tessere_fila(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var tessere: Array = v if v is Array else []
	var lato := clampf(float(z.get("altezza", 0.8)) * size.y / maxf(1, tessere.size()) * 0.78, 28, 72)
	var y0 := p.y - (tessere.size() - 1) * lato * 1.25 / 2
	for i in tessere.size():
		var t: Dictionary = tessere[i] if tessere[i] is Dictionary else {}
		var rc := Rect2(Vector2(p.x - lato, y0 + i * lato * 1.25 - lato / 2), Vector2(lato * 2, lato))
		Stile._rett(self, Rect2(rc.position + Vector2(2, 4), rc.size), Color(0, 0, 0, 0.3), 6)
		var terreni: Array = t.get("terreni", ["#7FB24A", "#4A8FC2"])
		var corone: Array = t.get("corone", [0, 0])
		for k in 2:
			var cella := Rect2(rc.position + Vector2(k * lato, 0), Vector2(lato, lato))
			Stile._rett(self, cella.grow(-1), Color(str(terreni[k] if k < terreni.size() else "#999999")), 5)
			var nc := int(corone[k]) if k < corone.size() else 0
			for q in nc:
				_corona(cella.position + Vector2(lato * (0.22 + q * 0.26), lato * 0.22), lato * 0.11)
		draw_rect(rc, Color(Stile.CARTA_SCURA, 0.8), false, 1.5)
		if t.has("numero"):
			_tag(Vector2(rc.end.x + 22, rc.get_center().y), str(t.numero), f)
		var luogo := {"zona": id, "indice": i}
		if t.has("re") and int(t.re) >= 0:
			Stile.pezzo(self, Vector2(rc.position.x - lato * 0.45, rc.get_center().y), lato * 0.3, {"forma": "pedina", "colore": _colore_giocatore(int(t.re)).to_html()})
		elif _ruolo(luogo) != "":
			Stile._bordo(self, rc.grow(3), Stile.ui.accent, 7, 2)
		_posto(luogo, rc, t)
	_rect_zona[id] = Rect2(Vector2(p.x - lato * 1.6, y0 - lato / 2), Vector2(lato * 3.4, tessere.size() * lato * 1.25))

## Richiesta 17 (1830): la borsa a griglia. dati: {prezzi: [[valore o null, ...], ...] (righe dall'alto),
## zone: {"valore": colore} per le caselle colorate, segnalini: [{nome, colore, riga, col}]}; i segnalini sulla stessa
## casella si impilano. Le caselle si cliccano con {zona, riga, col}.
func _borsa(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var d: Dictionary = v if v is Dictionary else {}
	var prezzi: Array = d.get("prezzi", [])
	if prezzi.is_empty():
		return
	var ncol := 1
	for riga in prezzi:
		ncol = maxi(ncol, (riga as Array).size())
	var tot := Vector2(float(z.get("larghezza", 0.8)) * size.x, float(z.get("altezza", 0.6)) * size.y)
	var cs := minf(tot.x / ncol, tot.y / prezzi.size())
	var o := p - Vector2(cs * ncol, cs * prezzi.size()) / 2
	var zone: Dictionary = d.get("zone", {})
	var mono := Stile.font_mono(500)
	for rr in prezzi.size():
		for cc in (prezzi[rr] as Array).size():
			var val = prezzi[rr][cc]
			if val == null:
				continue
			var rc := Rect2(o + Vector2(cc, rr) * cs, Vector2(cs, cs)).grow(-1.5)
			Stile._rett(self, rc, Color(str(zone.get(str(val), "#F3EEE4"))), 4)
			draw_string(mono, rc.position + Vector2(4, 13), str(val), HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Stile.CARTA_SCURA)
			_posto({"zona": id, "riga": rr, "col": cc}, rc)
	var conta := {}
	for sg in d.get("segnalini", []):
		var k := "%d,%d" % [int(sg.get("riga", 0)), int(sg.get("col", 0))]
		var n := int(conta.get(k, 0))
		conta[k] = n + 1
		var c := o + Vector2(int(sg.get("col", 0)) + 0.5 + n * 0.12, int(sg.get("riga", 0)) + 0.72) * cs
		Stile.pezzo(self, c, cs * 0.2, {"forma": "disco", "colore": str(sg.get("colore", "#555555")), "testo": str(sg.get("nome", "")).left(2)})
	_rect_zona[id] = Rect2(o, Vector2(cs * ncol, cs * prezzi.size()))

## Richiesta 17 (Acquire): una tabella con intestazioni e righe; la prima colonna con il colore della riga.
## dati: {colonne: [titoli], righe: [{nome, colore, valori: [...]}], acceso: [riga, col]}
func _tabella(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var d: Dictionary = v if v is Dictionary else {}
	var colonne: Array = d.get("colonne", [])
	var righe: Array = d.get("righe", [])
	var tot := Vector2(float(z.get("larghezza", 0.6)) * size.x, float(z.get("altezza", 0.5)) * size.y)
	var hr := minf(30.0, tot.y / (righe.size() + 1))
	var w0 := tot.x * 0.3
	var wc := (tot.x - w0) / maxf(1, colonne.size())
	var o := p - Vector2(tot.x, hr * (righe.size() + 1)) / 2
	var mono := Stile.font_mono(500)
	var acceso: Array = d.get("acceso", [])
	Stile._rett(self, Rect2(o, Vector2(tot.x, hr * (righe.size() + 1))), Color(Stile.PIANO_PANNELLO, 0.95), 8)
	for k in colonne.size():
		_testo_centrato(mono, str(colonne[k]), o + Vector2(w0 + (k + 0.5) * wc, hr * 0.68), 11, Color(Stile.PIANO_TESTO, 0.7))
	for i in righe.size():
		var rg: Dictionary = righe[i] if righe[i] is Dictionary else {}
		var y := o.y + (i + 1) * hr
		draw_line(Vector2(o.x + 8, y), Vector2(o.x + tot.x - 8, y), Color(Stile.PIANO_TESTO, 0.15), 1.0)
		Stile._rett(self, Rect2(Vector2(o.x + 10, y + hr * 0.25), Vector2(hr * 0.5, hr * 0.5)), Color(str(rg.get("colore", "#888888"))), 3)
		draw_string(f, Vector2(o.x + 16 + hr * 0.5, y + hr * 0.68), str(rg.get("nome", "")), HORIZONTAL_ALIGNMENT_LEFT, w0 - hr * 0.5 - 20, 13, Stile.PIANO_TESTO)
		var valori: Array = rg.get("valori", [])
		for k in valori.size():
			var cc := Vector2(o.x + w0 + (k + 0.5) * wc, y + hr / 2)
			if acceso.size() == 2 and int(acceso[0]) == i and int(acceso[1]) == k:
				Stile._rett(self, Rect2(cc - Vector2(wc / 2 - 3, hr / 2 - 3), Vector2(wc - 6, hr - 6)), Color(Stile.PIANO_TESTO, 0.9), 5)
				_testo_centrato(mono, str(valori[k]), cc + Vector2(0, 5), 12, Stile.CARTA_SCURA)
			else:
				_testo_centrato(mono, str(valori[k]), cc + Vector2(0, 5), 12, Stile.PIANO_TESTO)
	_rect_zona[id] = Rect2(o, Vector2(tot.x, hr * (righe.size() + 1)))

## Richiesta 17 (Modern Art, Zoo Vadis): un piccolo paravento a tre ante nel colore del giocatore.
func _paravento(c: Vector2, r: float, g: int) -> void:
	var col := _colore_giocatore(g)
	var ante := [[Vector2(-1.5, -0.6), Vector2(-0.55, -0.9), Vector2(-0.55, 0.7), Vector2(-1.5, 0.5)], [Vector2(-0.55, -0.9), Vector2(0.55, -0.9), Vector2(0.55, 0.7), Vector2(-0.55, 0.7)], [Vector2(0.55, -0.9), Vector2(1.5, -0.6), Vector2(1.5, 0.5), Vector2(0.55, 0.7)]]
	for k in 3:
		var pts := PackedVector2Array()
		for q in ante[k]:
			pts.append(c + q * r)
		draw_colored_polygon(pts, col.darkened(0.2 if k != 1 else 0.0))
		draw_polyline(pts + PackedVector2Array([pts[0]]), col.darkened(0.5), 1.5, true)

## Richiesta 17 (Patchwork): le tessere in anello attorno al centro, la pedina neutra prima della prossima e le 3
## tessere sceglibili (quelle dopo la pedina) evidenziate. dati: {tessere: [poliomini], pedina: indice}
func _anello_tessere(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var d: Dictionary = v if v is Dictionary else {}
	var tessere: Array = d.get("tessere", [])
	var n := tessere.size()
	if n == 0:
		return
	var semi := Vector2(float(z.get("larghezza", 0.8)) * size.x, float(z.get("altezza", 0.8)) * size.y) * 0.4
	var l := clampf(TAU * minf(semi.x, semi.y) / (n + 1) * 0.75, 24, 64)
	var cella := l / 4.0   # la stessa cella per tutte le tessere: le forme si confrontano a colpo d'occhio
	var ped := int(d.get("pedina", 0))
	for i in n:
		var a := -PI / 2 + TAU * (i + (1 if i > ped else 0)) / (n + 1)   # la pedina occupa il suo posto sull'ellisse
		var c := p + Vector2(cos(a) * semi.x, sin(a) * semi.y)
		var dopo := posmod(i - ped, n)
		var sceglibile := dopo >= 1 and dopo <= int(z.get("scelte", 3))
		var luogo := {"zona": id, "indice": i}
		if sceglibile:
			draw_circle(c, l * 0.62, Color(Stile.PIANO_TESTO, 0.16))
			draw_arc(c, l * 0.62, 0, TAU, 32, Color(Stile.PIANO_TESTO, 0.85), 2.0, true)
		var ts: Dictionary = tessere[i] if tessere[i] is Dictionary else {}
		Stile.poliomino(self, c, l, ts, _ruolo(luogo) != "", cella, 1.0 if sceglibile else 0.55)
		if ts.has("costo") or ts.has("tempo"):
			_tag(c + Vector2(0, l * 0.62 + 10), "%s · t%s" % [str(ts.get("costo", 0)), str(ts.get("tempo", 0))], f)
		if sceglibile:
			_posto(luogo, Rect2(c - Vector2(l, l) * 0.6, Vector2(l, l) * 1.2), tessere[i])
	# la pedina neutra: tra la tessera prima di lei e la prossima
	var ap := -PI / 2 + TAU * (ped + 1) / (n + 1)
	Stile.pezzo(self, p + Vector2(cos(ap) * semi.x, sin(ap) * semi.y), l * 0.24, {"forma": "pedina", "colore": "#2A2A2E"})
	_rect_zona[id] = Rect2(p - semi - Vector2(l, l), (semi + Vector2(l, l)) * 2)

## Richiesta 17 (Slay the Spire): una fila per giocatore con l'eroe a sinistra e i nemici di fronte; il boss occupa
## tutte le righe. dati: {righe: [{eroe: {nome, vita, max, blocco}, nemici: [{nome, vita, max, intento}]}], boss: {...}}
func _combattimento(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var d: Dictionary = v if v is Dictionary else {}
	var righe: Array = d.get("righe", [])
	var tot := Vector2(float(z.get("larghezza", 0.9)) * size.x, float(z.get("altezza", 0.8)) * size.y)
	var o := p - tot / 2
	var boss = d.get("boss")
	var largo := tot.x * (0.72 if boss is Dictionary else 1.0)
	var hr := tot.y / maxf(1, righe.size())
	var scheda := func(rc: Rect2, u: Dictionary, g: int) -> void:
		Stile._rett(self, rc, Stile.PIANO_PANNELLO, 10)
		if g >= 0:
			Stile._rett(self, Rect2(rc.position, Vector2(4, rc.size.y)), _colore_giocatore(g), 2)
		draw_string(f, rc.position + Vector2(12, 20), str(u.get("nome", "")), HORIZONTAL_ALIGNMENT_LEFT, rc.size.x - 20, 13, Stile.PIANO_TESTO)
		var vita := int(u.get("vita", 0))
		var mx := maxi(1, int(u.get("max", vita)))
		var barra := Rect2(rc.position + Vector2(12, rc.size.y - 20), Vector2(rc.size.x - 24, 8))
		Stile._rett(self, barra, Color(0, 0, 0, 0.4), 4)
		Stile._rett(self, Rect2(barra.position, Vector2(barra.size.x * clampf(float(vita) / mx, 0, 1), 8)), Color("#B8392E"), 4)
		_testo_centrato(Stile.font_mono(500), "%d/%d" % [vita, mx], barra.get_center() + Vector2(0, -6), 11, Stile.PIANO_TESTO)
		if int(u.get("blocco", 0)) > 0:
			_tag(rc.position + Vector2(rc.size.x - 34, 16), "▣ %d" % int(u.blocco), f)
		if str(u.get("intento", "")) != "":
			_tag(Vector2(rc.get_center().x, rc.position.y - 10), str(u.intento), f)
	for i in righe.size():
		var rg: Dictionary = righe[i] if righe[i] is Dictionary else {}
		var y := o.y + i * hr
		Stile._rett(self, Rect2(Vector2(o.x, y + 4), Vector2(largo, hr - 8)), Color(0, 0, 0, 0.18), 12)
		var ch := minf(hr - 30, 110.0)
		scheda.call(Rect2(Vector2(o.x + 10, y + (hr - ch) / 2), Vector2(largo * 0.26, ch)), rg.get("eroe", {}), int(rg.get("giocatore", i)))
		var nemici: Array = rg.get("nemici", [])
		for k in nemici.size():
			var w := largo * 0.2
			scheda.call(Rect2(Vector2(o.x + largo - 10 - (nemici.size() - k) * (w + 10), y + (hr - ch) / 2 + 8), Vector2(w, ch - 8)), nemici[k], -1)
	if boss is Dictionary:
		scheda.call(Rect2(Vector2(o.x + largo + 10, o.y + 16), Vector2(tot.x - largo - 10, tot.y - 20)), boss, -1)
	_rect_zona[id] = Rect2(o, tot)

## Richiesta 17 (Cluedo): il taccuino privato, sempre a lato. dati: {sezioni: [{titolo, voci}], colonne: [nomi],
## segni: {"voce|colonna": "x" | "v" | "?"}}; ogni casella si clicca con {zona, voce, col} e cambia segno.
func _taccuino(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var d: Dictionary = v if v is Dictionary else {}
	var colonne: Array = d.get("colonne", [])
	var segni: Dictionary = d.get("segni", {})
	var righe := []
	for sz in d.get("sezioni", []):
		righe.append({"titolo": str(sz.get("titolo", ""))})
		for vc in sz.get("voci", []):
			righe.append({"voce": str(vc)})
	var tot := Vector2(float(z.get("larghezza", 0.3)) * size.x, float(z.get("altezza", 0.9)) * size.y)
	var hr := minf(22.0, tot.y / (righe.size() + 1))
	var w0 := tot.x * 0.46
	var wc := (tot.x - w0 - 12) / maxf(1, colonne.size())
	var o := p - Vector2(tot.x, hr * (righe.size() + 1)) / 2
	Stile._rett(self, Rect2(o, Vector2(tot.x, hr * (righe.size() + 1) + 8)), Color("#F4EFE3"), 8)
	var mono := Stile.font_mono(500)
	for k in colonne.size():
		_testo_centrato(mono, str(colonne[k]).left(3), o + Vector2(w0 + (k + 0.5) * wc, hr * 0.75), 10, Stile.CARTA_SCURA)
	for i in righe.size():
		var y := o.y + (i + 1) * hr
		var rg: Dictionary = righe[i]
		if rg.has("titolo"):
			draw_string(mono, Vector2(o.x + 8, y + hr * 0.72), str(rg.titolo).to_upper(), HORIZONTAL_ALIGNMENT_LEFT, -1, 10, Color(Stile.CARTA_SCURA, 0.6))
			continue
		draw_line(Vector2(o.x + 8, y + hr), Vector2(o.x + tot.x - 8, y + hr), Color(Stile.CARTA_SCURA, 0.12), 1.0)
		draw_string(f, Vector2(o.x + 8, y + hr * 0.72), str(rg.voce), HORIZONTAL_ALIGNMENT_LEFT, w0 - 10, 12, Stile.CARTA_SCURA)
		for k in colonne.size():
			var cc := Vector2(o.x + w0 + (k + 0.5) * wc, y + hr / 2)
			var sg := str(segni.get("%s|%s" % [rg.voce, colonne[k]], ""))
			if sg != "":
				_testo_centrato(f, {"x": "✕", "v": "✓", "?": "?"}.get(sg, sg), cc + Vector2(0, 5), 13, Color("#B8392E") if sg == "x" else Color("#1F8A4C") if sg == "v" else Stile.CARTA_SCURA)
			_posto({"zona": id, "voce": rg.voce, "col": k}, Rect2(cc - Vector2(wc, hr) / 2, Vector2(wc, hr)))
	_rect_zona[id] = Rect2(o, Vector2(tot.x, hr * (righe.size() + 1) + 8))

## Una corona piccola (Kingdomino).
func _corona(c: Vector2, r: float) -> void:
	var pts := PackedVector2Array([c + Vector2(-r, r * 0.6), c + Vector2(-r, -r * 0.3), c + Vector2(-r * 0.5, r * 0.1), c + Vector2(0, -r * 0.7), c + Vector2(r * 0.5, r * 0.1), c + Vector2(r, -r * 0.3), c + Vector2(r, r * 0.6)])
	draw_colored_polygon(pts, Color("#F2CF4A"))
	draw_polyline(pts + PackedVector2Array([pts[0]]), Color("#0B0B0C", 0.6), 1.0, true)

## Una fiche da poker (The Gang): disco del colore con il bordo a tacche e da 1 a 6 stelle in cerchio.
func _fiche(c: Vector2, r: float, fi: Dictionary, acceso := false) -> void:
	var col := Color(str(fi.get("colore", "#D64541")))
	draw_circle(c + Vector2(0, 3), r, Color(0, 0, 0, 0.3))
	draw_circle(c, r, col)
	for k in 8:   # le tacche bianche sul bordo
		var a := TAU * k / 8.0
		draw_line(c + Vector2(cos(a), sin(a)) * r * 0.78, c + Vector2(cos(a), sin(a)) * r * 0.98, Color(1, 1, 1, 0.85), r * 0.16, true)
	draw_circle(c, r * 0.62, col.lightened(0.15))
	var n := clampi(int(fi.get("stelle", 1)), 1, 6)
	for k in n:
		var cs := c + (Vector2.ZERO if n == 1 else Vector2(cos(TAU * k / n - PI / 2), sin(TAU * k / n - PI / 2)) * r * 0.33)
		var pts := PackedVector2Array()
		for j in 10:
			var a := -PI / 2 + TAU * j / 10.0
			pts.append(cs + Vector2(cos(a), sin(a)) * (r * 0.2 if j % 2 == 0 else r * 0.09))
		draw_colored_polygon(pts, Color("#FFF4C8"))
	if acceso:
		draw_arc(c, r + 4, 0, TAU, 32, Stile.ui.accent, 3.0, true)

## Richiesta 16 (Bang!): i giocatori in cerchio attorno al centro, chi guarda in basso. dati: [{vita, vita_max, carte,
## personaggio}] per giocatore; sopra ogni posto la distanza da chi guarda (solo chi è in gioco) e "a tiro" se la
## distanza è entro "portata" (chiave dello stato: un numero, o uno per giocatore). Il ruolo resta coperto finché non
## è di chi guarda o il giocatore è eliminato (stato.ruoli).
func _cerchio(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var n: int = v.size() if v is Array else 0
	if n == 0:
		return
	var semi := Vector2(float(z.get("larghezza", 0.8)) * size.x, float(z.get("altezza", 0.7)) * size.y) * 0.4
	var vivi := range(n).filter(func(h): return not (_segno_g(h) in ["fuori", "eliminato"]))
	var portata_v = _da_zona(z, "portata")
	var portata := int(portata_v[io]) if portata_v is Array and io < portata_v.size() else int(portata_v) if portata_v != null else 0
	var dp := Vector2(150, 92)
	for g in n:
		var a := PI / 2 + TAU * float(posmod(g - io, n)) / n   # io in basso, poi in senso orario
		var c := p + Vector2(cos(a) * semi.x, sin(a) * semi.y)
		var d: Dictionary = v[g] if v[g] is Dictionary else {}
		var r := Rect2(c - dp / 2, dp)
		Stile._rett(self, Rect2(r.position + Vector2(0, 4), r.size), Color(0, 0, 0, 0.3), 12)
		Stile._rett(self, r, Stile.PIANO_PANNELLO, 12)
		Stile._rett(self, Rect2(r.position, Vector2(4, r.size.y)), _colore_giocatore(g), 3)
		if int(vista.get("turno", -1)) == g:
			Stile._bordo(self, r.grow(2), Stile.PIANO_TESTO, 14, 2)   # il turno: filo chiaro, il colore resta nella striscia
		draw_string(f, r.position + Vector2(14, 20), _nome(g), HORIZONTAL_ALIGNMENT_LEFT, dp.x - 50, 14, Stile.PIANO_TESTO)
		if g == io:
			_tag(r.position + Vector2(14 + f.get_string_size(_nome(g), HORIZONTAL_ALIGNMENT_LEFT, -1, 14).x + 8 + (f.get_string_size(Lingua.t("tu"), HORIZONTAL_ALIGNMENT_LEFT, -1, 12).x + 16) / 2, 15), Lingua.t("tu"), f)
		var fuori_g := _segno_g(g) in ["fuori", "eliminato"]
		if d.has("personaggio"):
			draw_string(f, r.position + Vector2(14, 37), str(d.personaggio), HORIZONTAL_ALIGNMENT_LEFT, dp.x - 24, 12, Stile.PIANO_TENUE)
		# la vita: cuori pieni e vuoti
		var vm := int(d.get("vita_max", d.get("vita", 0))) if not fuori_g else 0
		for k in mini(vm, 8):
			var ch := r.position + Vector2(16 + k * 15, 54)
			draw_circle(ch, 5.5, Color("#B8392E") if k < int(d.get("vita", 0)) else Color(1, 1, 1, 0.18))
		# le carte in gioco davanti (piccole)
		var carte_g: Array = d.get("carte", []) if not fuori_g else []
		for k in mini(carte_g.size(), 5):
			Stile.carta(self, Rect2(r.position + Vector2(14 + k * 24, 64), Vector2(20, 24)), carte_g[k] if carte_g[k] is Dictionary else {"titolo": str(carte_g[k])})
		# il ruolo: coperto, scoperto per chi guarda e alla morte
		var ruoli = vista.get("ruoli")
		var ruolo = ruoli[g] if ruoli is Array and g < ruoli.size() else null
		if ruolo != null and not fuori_g:   # eliminato: il ruolo è nella targhetta
			var rr := Rect2(r.end - Vector2(34, 46), Vector2(26, 38))
			var vis: bool = g == io or _segno_g(g) == "eliminato" or (ruolo is Dictionary and bool(ruolo.get("scoperto", false)))
			Stile.carta(self, rr, (ruolo if ruolo is Dictionary else {"titolo": str(ruolo)}) if vis and str(ruolo) != "" else {"coperta": true})
		# la distanza da chi guarda, sopra il posto
		if g != io and g in vivi and io in vivi and portata_v != null:
			var dd := absi(vivi.find(g) - vivi.find(io))
			dd = mini(dd, vivi.size() - dd)
			var a_tiro := portata > 0 and dd <= portata
			var cd := Vector2(c.x, r.position.y - 14)
			_tag(cd, Lingua.t("distanza %d") % dd + (" · " + Lingua.t("a tiro") if a_tiro else ""), f)
		# richiesta 17 (Avalon): la squadra scelta ha l'alone; il voto resta coperto finché non si scopre per tutti
		var squadra = _da_zona(z, "squadra")
		if squadra is Array and g in squadra:
			Stile._bordo(self, r.grow(6), Color(Stile.ui.accent, 0.9), 16, 3)
		var voti = _da_zona(z, "voti")
		if voti is Dictionary and voti.has(str(g)):
			var scoperti := bool(_da_zona(z, "voti_scoperti")) if z.has("voti_scoperti") else false
			var vr := Rect2(Vector2(r.end.x - 22, r.position.y - 18), Vector2(26, 36))
			if scoperti:
				var si := str(voti[str(g)]) == "si"
				Stile._rett(self, vr, Color("#2E9E5B") if si else Color("#B8392E"), 4)
				_testo_centrato(f, Lingua.t("sì") if si else Lingua.t("no"), vr.get_center() + Vector2(0, 5), 12, Stile.PIANO_TESTO)
			else:
				Stile.carta(self, vr, {"coperta": true})
		var luogo_c := {"zona": id, "indice": g}
		_luce(r, luogo_c, 12)
		_posto(luogo_c, r)
		if fuori_g:
			# il posto al 45% e la riga del segno al posto dei cuori, senza coprire nulla
			Stile._rett(self, r, Color(Color(str(aspetto.get("tavolo", {}).get("colore", "#2F4A3A"))), 0.55), 12)
			var w_tag := f.get_string_size(_testo_segno(g), HORIZONTAL_ALIGNMENT_LEFT, -1, 12).x + 16
			_tag(Vector2(r.position.x + 12 + w_tag / 2, r.position.y + 56), _testo_segno(g), f)
		elif _segno_g(g) == "protetto":
			_segni_su(r, g, f)
	_rect_zona[id] = Rect2(p - semi - dp / 2, semi * 2 + dp)

## Richiesta 16: il segno sul giocatore (stato.segni_giocatori, Regole.segna): "fuori", "eliminato", "protetto" o "".
func _segno_g(g: int) -> String:
	return str((vista.get("segni_giocatori", {}) as Dictionary).get(str(g), "")) if vista.get("segni_giocatori") is Dictionary else ""

## Uno scudo piccolo (protetto per un giro), centrato in c.
func _scudo(c: Vector2, r: float) -> void:
	var pts := PackedVector2Array([c + Vector2(-r, -r * 0.9), c + Vector2(r, -r * 0.9), c + Vector2(r, 0), c + Vector2(0, r * 1.1), c + Vector2(-r, 0)])
	draw_colored_polygon(pts, Stile.PIANO_TESTO)

## Una targhetta scura (#0B0B0C 85%, testo chiaro 12 px) centrata in c, con lo scudo davanti se serve.
func _tag(c: Vector2, t: String, f: Font, scudo := false) -> Rect2:
	var w := f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, 12).x + 16 + (14.0 if scudo else 0.0)
	var r := Rect2(c - Vector2(w / 2, 10), Vector2(w, 20))
	Stile._rett(self, r, Color("#0B0B0C", 0.85), 6)
	var x := r.position.x + 8
	if scudo:
		_scudo(Vector2(x + 5, c.y), 5)
		x += 14
	draw_string(f, Vector2(x, c.y + 4), t, HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Stile.PIANO_TESTO)
	return r

## Il testo del segno: "fuori dal round", "eliminato · <ruolo>" (il ruolo si scopre alla morte), "protetto".
func _testo_segno(g: int) -> String:
	var s := _segno_g(g)
	var t := Lingua.t({"fuori": "fuori dal round", "eliminato": "eliminato", "protetto": "protetto"}.get(s, " ") as String).strip_edges()
	var ruolo = (vista.get("ruoli", []) as Array)[g] if vista.get("ruoli") is Array and g < (vista.ruoli as Array).size() else null
	if s == "eliminato" and ruolo != null and str(ruolo) != "":
		t += " · " + (str(ruolo.get("nome", ruolo.get("titolo", ""))) if ruolo is Dictionary else str(ruolo))
	return t

## Sopra il riquadro di un giocatore: fuori o eliminato, il riquadro al 45% (velo del colore del tavolo) e la targhetta;
## protetto, la targhetta con lo scudo in alto a destra.
func _segni_su(r: Rect2, g: int, f: Font) -> void:
	var s := _segno_g(g)
	if s in ["fuori", "eliminato"]:
		Stile._rett(self, r, Color(Color(str(aspetto.get("tavolo", {}).get("colore", "#2F4A3A"))), 0.55), 14)
		_tag(r.get_center(), _testo_segno(g), f)
	elif s == "protetto":
		var w := f.get_string_size("protetto", HORIZONTAL_ALIGNMENT_LEFT, -1, 12).x + 30
		_tag(Vector2(r.end.x - w / 2 - 8, r.position.y - 4), Lingua.t("protetto"), f, true)

func _targa_giocatore(f: Font, g: int, c: Vector2, dim: int) -> void:
	var turno := int(vista.get("turno", -1)) == g
	var segno := _segno_g(g)
	var t: String = _nome(g) + ("  ·  " + Lingua.t("di turno") if turno else "") + ("  ·  " + Lingua.t("fuori dal round" if segno == "fuori" else "eliminato") if segno in ["fuori", "eliminato"] else "")
	var w := f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x
	var pal := dim * 0.7 if turno else 0.0
	c.y = clampf(c.y, dim * 0.8 + 12, size.y - dim * 0.4 - 12)
	var r := Rect2(Vector2(c.x - (w + pal) / 2 - 8, c.y - dim * 0.75 - 2), Vector2(w + pal + 16, dim * 1.5 + 4))
	Stile._rett(self, r, Stile.PIANO_PANNELLO, 8)
	if turno:
		draw_circle(Vector2(r.position.x + 8 + dim * 0.25, c.y), dim * 0.25, _colore_giocatore(g), true, -1.0, true)
	draw_string(f, Vector2(r.position.x + 8 + pal, c.y + (f.get_ascent(dim) - f.get_descent(dim)) / 2), t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim, Color(Stile.PIANO_TESTO, 0.5 if segno in ["fuori", "eliminato"] else 1.0))
	if segno == "protetto":
		_tag(Vector2(r.end.x + 46, c.y), Lingua.t("protetto"), f, true)

func _testo_centrato(f: Font, t: String, c: Vector2, dim: int, col: Color) -> void:
	if dim <= 0:
		return
	if not _rot_corrente.is_empty() and col == Stile.PIANO_TENUE:   # M37.1: il nome della zona resta dritto
		var rc := _rot_corrente
		_rot_corrente = {}
		Stile.trasf = rc.base0
		draw_set_transform_matrix(rc.base0)
		_testo_centrato(f, t, _fuori_ruota(rc, c), dim, col)
		Stile.trasf = _base
		draw_set_transform_matrix(_base)
		_rot_corrente = rc
		return
	c.y = clampf(c.y, dim * 0.8 + 12, size.y - dim * 0.4 - 12)   # le etichette restano dentro il piano
	var w := f.get_string_size(t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x
	if col == Stile.PIANO_TENUE:
		# etichetta del tavolo (con o senza tema): pillola PANNELLO con testo avorio, leggibile su qualunque fondo,
		# almeno 12 px dentro i bordi del tavolo (richiesta 16: niente testo grigio sciolto sul panno)
		var pil := Rect2(c + Vector2(-w / 2 - 8, -dim * 0.95 - 2), Vector2(w + 16, dim * 1.3 + 4))
		pil.position.x = clampf(pil.position.x, 12, maxf(12, size.x - 12 - pil.size.x))
		Stile._rett(self, pil, Stile.PIANO_PANNELLO, 8)
		draw_string(f, Vector2(pil.position.x + 8, c.y), t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim, Stile.PIANO_TESTO)
		return
	draw_string(f, c - Vector2(w / 2, 0), t, HORIZONTAL_ALIGNMENT_LEFT, -1, dim, col)

# ---------- clic e trascinamento ----------

func _luogo_in(pt: Vector2) -> Dictionary:
	for i in range(_posti.size() - 1, -1, -1):
		if _tocca(_posti[i], pt):
			return _posti[i].luogo
	return {}

func _scegli(l: Dictionary) -> void:
	match _ruolo(l):
		"mossa", "meta":
			var m := _mossa_per(l)
			var tutte: Array = legali.filter(func(x): return not x.has("da") and _qui(l, x)) if _carte_a_dati() else []
			_scelto = {}
			if tutte.size() > 1:
				piu_mosse.emit(tutte)
			elif not m.is_empty():
				mossa_scelta.emit(m)
		"sorgente":
			_scelto = l
		_:
			_scelto = {}

## M30.4: lo zoom verso un punto dello schermo (resta fermo sotto il dito o il mouse).
## Una rotazione o scala locale del disegno, sopra lo zoom (al posto di draw_set_transform, che lo azzererebbe).
func _trasf(pos: Vector2, ang: float = 0.0, scala: Vector2 = Vector2.ONE) -> void:
	draw_set_transform_matrix(_base * Transform2D(ang, scala, 0.0, pos))

func zoom_a(punto: Vector2, nuovo: float) -> void:
	nuovo = clampf(nuovo, 1.0, ZOOM_MAX)
	var t := (punto - pan) / zoom
	zoom = nuovo
	pan = punto - t * zoom
	_limita_pan()
	queue_redraw()

func vista_intera() -> void:
	zoom = 1.0
	pan = Vector2.ZERO
	queue_redraw()

func _limita_pan() -> void:
	pan = pan.clamp(size * (1.0 - zoom), Vector2.ZERO)

func _rect_vista_intera() -> Rect2:
	return Rect2(Vector2(size.x - 150, 10), Vector2(140, 30))

func _disegna_vista_intera(f: Font) -> void:
	var r := _rect_vista_intera()
	Stile._rett(self, r, Color(Stile.PIANO_PANNELLO, 0.92), 15)
	draw_string(f, r.position + Vector2(14, 20), Lingua.t("Vista intera  (0)"), HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Stile.PIANO_TESTO)

func _unhandled_key_input(e: InputEvent) -> void:
	if disponi and e is InputEventKey and e.pressed and not e.echo:
		var ctrl: bool = e.ctrl_pressed or e.meta_pressed
		var azione := ""
		if e.keycode == KEY_ESCAPE:
			_pila_aperta = {}
			_selezione = []
			_sel_carta = {}
			queue_redraw()
			get_viewport().set_input_as_handled()
			return
		elif ctrl and e.keycode == KEY_G:
			azione = "separa" if e.shift_pressed else "raggruppa"
		elif e.keycode in [KEY_DELETE, KEY_BACKSPACE] and not _selezione.is_empty() and _sel_carta.is_empty():
			if _elimina_gruppi():
				get_viewport().set_input_as_handled()
				return
		elif ctrl and e.keycode == KEY_L:
			azione = "sblocca" if _selezione.all(func(x): return _bloccata(str(x))) else "blocca"
		if azione != "" and _voci_ctx().any(func(v): return v[0] == azione):
			_azione_ctx(azione)
			get_viewport().set_input_as_handled()
			return
	if _lente and e is InputEventKey and e.pressed and e.keycode == KEY_ESCAPE:
		_lente = null
		queue_redraw()
		get_viewport().set_input_as_handled()
		return
	# M51.6: F gira la carta a due facce nel dettaglio o sotto il mouse
	if e is InputEventKey and e.pressed and not e.echo and e.keycode == KEY_F and not in_modifica and not (e.ctrl_pressed or e.meta_pressed):
		var da_girare: Dictionary = _dettaglio if not _dettaglio.is_empty() else (_sopra_carta.get("carta", {}) if _sopra_carta.get("carta") is Dictionary else {})
		if Stile.gira_in_vista(da_girare):
			queue_redraw()
			get_viewport().set_input_as_handled()
			return
	if e is InputEventKey and e.pressed and not _dettaglio.is_empty() and not in_modifica:
		match e.keycode:
			KEY_LEFT, KEY_RIGHT:
				_scorri_dettaglio(-1 if e.keycode == KEY_LEFT else 1)
				get_viewport().set_input_as_handled()
				return
			KEY_ESCAPE:
				_dettaglio = {}
				queue_redraw()
				get_viewport().set_input_as_handled()
				return
	if e is InputEventKey and e.pressed and not e.echo and zoom > 1.0 and e.keycode in [KEY_0, KEY_KP_0, KEY_HOME]:
		vista_intera()
		get_viewport().set_input_as_handled()

## M35 (Design): il riquadro di quello che la zona disegna davvero (le sue carte e i suoi posti), dentro il tavolo.
func _rect_disegnato(id: String) -> Rect2:
	var r := Rect2()
	for ps in _posti:
		if str(ps.get("zona_disegno", ps.luogo.get("zona", ""))) == id:
			r = ps.rect if r.size == Vector2.ZERO else r.merge(ps.rect)
	if r.size == Vector2.ZERO:
		r = _rect_zona.get(id, Rect2())
	else:
		r = r.merge(_rect_zona.get(id, r)) if _rect_zona.has(id) and (_rect_zona[id] as Rect2).encloses(r) else r
	return r.intersection(Rect2(Vector2.ZERO, size / zoom)) if r.size != Vector2.ZERO else r

## Una zona è vuota se non ha niente da mostrare (mano senza carte, fila vuota, carte degli avversari che non ci sono).
func _vuoto(v) -> bool:
	if v == null:
		return true
	if v is Array:
		return v.all(func(x): return _vuoto(x))
	if v is Dictionary:
		return v.is_empty()
	return false

## M33.2: la zona sotto il punto (coordinate del tavolo): l'ultima disegnata vince.
func _zona_in(pt: Vector2) -> Dictionary:
	var zone: Array = aspetto.get("zone", [])
	for k in range(zone.size() - 1, -1, -1):
		var id := str(zone[k].get("id", ""))
		if _rect_zona.has(id) and _rect_disegnato(id).grow(8).has_point(pt):
			return zone[k]
	return {}

## Le linee delle zone ferme (sinistra, centro, destra; alto, centro, basso) per le guide di allineamento.
func _linee_ferme(escludi: String) -> Dictionary:
	var xs: Array = []
	var ys: Array = []
	for id in _rect_zona:
		if str(id) == escludi:
			continue
		var r: Rect2 = _rect_disegnato(str(id))
		xs.append_array([r.position.x, r.get_center().x, r.end.x])
		ys.append_array([r.position.y, r.get_center().y, r.end.y])
	return {"x": xs, "y": ys}

func _input_disponi(e: InputEvent) -> void:
	if e is InputEventMouseMotion and not _pila_aperta.is_empty():   # M41.5: la carta del ventaglio sotto il puntatore
		_mouse = (e.position - pan) / zoom
		queue_redraw()
		return
	if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
		if e.pressed:
			_premi_disponi(e)
		else:
			_lascia_disponi(e)
		queue_redraw()
	elif e is InputEventMouseMotion:
		var pt: Vector2 = (e.position - pan) / zoom
		if not _sposta.is_empty():
			var d: Vector2 = (e.position - _sposta.da) / zoom
			_sposta.mosso = _sposta.mosso or d.length() > 4.0
			if bool(_sposta.mosso) and _fermo == null and not _catturo:
				_avvia_fermo()
			match str(_sposta.modo):
				"carta": _sposta.pt = pt
				"angolo": _ridimensiona(d)
				"riquadro": _sposta.a = pt
				"gruppo": _sposta_zona(d)
				"ruota": _ruota_sel(pt, e.shift_pressed)
		var sopra := _zona_in(pt)
		_hover_zona = str(sopra.get("id", ""))
		var cr := _centro_rot()
		if cr != Vector2.INF and pt.distance_to(cr) <= 13.0 / zoom or (not _sposta.is_empty() and _sposta.modo == "ruota"):
			mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
			queue_redraw()
			return
		var ang := _angolo_sel(pt)
		if not _sposta.is_empty() and _sposta.modo == "angolo":
			ang = {"angolo": _sposta.angolo}
		if not ang.is_empty():
			var a: Vector2 = ang.angolo
			mouse_default_cursor_shape = Control.CURSOR_HSIZE if a.y == 0 else Control.CURSOR_VSIZE if a.x == 0 else Control.CURSOR_FDIAGSIZE if a.x == a.y else Control.CURSOR_BDIAGSIZE
		else:
			mouse_default_cursor_shape = Control.CURSOR_MOVE if not sopra.is_empty() or (not _sposta.is_empty() and _sposta.modo == "gruppo") else Control.CURSOR_ARROW
		var stato_hover := "%s|%s" % [_hover_zona, ang.get("angolo", "")]
		if not _sposta.is_empty() or stato_hover != _hover_prima:   # M41.2: al solo passaggio niente ridisegno a ogni movimento
			_hover_prima = stato_hover
			_maniglia_sopra = ang.get("angolo", Vector2.INF)
			queue_redraw()

# ---------- M37.3: selezione come in Canva ----------
var _selezione: Array = []       # id delle zone scelte (un gruppo entra intero)
var _sel_carta := {}             # la carta scelta con il doppio clic: {zona, carta}
var _hover_zona := ""
var _hover_prima := ""
var _maniglia_sopra := Vector2.INF   # la maniglia sotto il puntatore (si ingrandisce)
var _barra_ctx: Array = []       # le voci della barra contestuale: [{r: Rect2 (schermo), azione}]
var _avviso_bloccato := {}       # {pos (schermo), fino}
var _lingue_messe: Array = []    # [rect (tavolo), id zona]: le linguette disegnate in questo frame

func _zona_id(id: String) -> Dictionary:
	for z in aspetto.get("zone", []):
		if str(z.get("id", "")) == id:
			return z
	return {}

## Le zone dello stesso gruppo (Raggruppa) di una zona, lei compresa.
func _membri(id: String) -> Array:
	var g := str(_zona_id(id).get("gruppo_vista", ""))
	if g == "":
		return [id]
	return (aspetto.get("zone", []) as Array).filter(func(z): return str(z.get("gruppo_vista", "")) == g).map(func(z): return str(z.id))

func _bloccata(id: String) -> bool:
	return bool(_zona_id(id).get("bloccata", false))

func _rect_selezione() -> Rect2:
	var r := Rect2()
	for id in _selezione:
		var q := _rect_disegnato(str(id)).grow(6)
		r = q if r.size == Vector2.ZERO else r.merge(q)
	return r

## Gli angoli per ridimensionare: solo con una zona sola selezionata, non bloccata.
func _angolo_sel(pt: Vector2) -> Dictionary:
	if _selezione.size() != 1 or _bloccata(str(_selezione[0])) or not _sel_carta.is_empty() or int(_zona_id(str(_selezione[0])).get("rotazione", 0)) % 90 != 0:
		return {}
	var r: Rect2 = _rect_disegnato(str(_selezione[0])).grow(6)
	for a in MANIGLIE:   # M41.2: area di presa 24 px attorno a ogni maniglia
		var c := _pos_maniglia(r, a)
		if absf(pt.x - c.x) <= 12.0 / zoom and absf(pt.y - c.y) <= 12.0 / zoom:
			return {"z": _zona_id(str(_selezione[0])), "angolo": a}
	return {}

## M43.2: dove sta una maniglia; se uscirebbe dal tavolo visibile rientra nel riquadro, come in Canva.
func _pos_maniglia(r: Rect2, a: Vector2) -> Vector2:
	var m := Vector2(10, 10) / zoom
	var vis := Rect2(-pan / zoom, size / zoom)
	return (r.get_center() + r.size / 2.0 * a).clamp(vis.position + m, vis.end - m)

const MANIGLIE := [Vector2(-1, -1), Vector2(1, -1), Vector2(-1, 1), Vector2(1, 1), Vector2(0, -1), Vector2(1, 0), Vector2(0, 1), Vector2(-1, 0)]

func _centro_rot() -> Vector2:
	if _selezione.is_empty() or not _sel_carta.is_empty() or _selezione.any(func(x): return _bloccata(str(x))):
		return Vector2.INF
	var r := _rect_selezione().grow(4 if _selezione.size() > 1 else 0)
	var c := Vector2(r.get_center().x, r.end.y + 24.0 / zoom)
	if c.y + 12.0 / zoom > size.y / zoom:
		c.y = r.position.y - 24.0 / zoom
	return c

func _premi_disponi(e: InputEventMouseButton) -> void:
	if not suggerimento_chiuso and _rect_chiudi_sugg.has_point(e.position):
		suggerimento_chiuso = true
		return
	for voce in _barra_ctx:
		if (voce.r as Rect2).has_point(e.position):
			if not bool(voce.get("spenta", false)):
				_azione_ctx(str(voce.azione))
			return
	# M41.3: un clic sulla pillola del lucchetto sblocca la zona (e il suo gruppo)
	var pt_l: Vector2 = (e.position - pan) / zoom
	var tav_l := Rect2(Vector2.ZERO, size / zoom)
	for z in aspetto.get("zone", []):
		var idl := str(z.get("id", ""))
		if bool(z.get("bloccata", false)) and _rect_zona.has(idl):
			var rl: Rect2 = _rect_disegnato(idl).grow(6).intersection(tav_l)
			if Rect2(rl.position + Vector2(4, 4), Vector2(18, 18)).grow(3).has_point(pt_l):
				for x in _membri(idl):
					_zona_id(str(x)).erase("bloccata")
				_selezione = _membri(idl)
				disposta.emit(idl)
				queue_redraw()
				return
	var pt: Vector2 = (e.position - pan) / zoom
	if not _pila_aperta.is_empty():   # M41.5: clic su una carta del ventaglio la sceglie; fuori lo chiude
		var rr: Array = _pila_aperta.rects
		for k in range(rr.size() - 1, -1, -1):
			if (rr[k] as Rect2).has_point(pt):
				_sel_carta = {"zona": str(_pila_aperta.zona), "carta": _pila_aperta.carte[k]}
				_selezione = [str(_pila_aperta.zona)]
				break
		_pila_aperta = {}
		queue_redraw()
		return
	if e.alt_pressed:   # M41.5: Alt+clic prende la carta sotto il puntatore, a qualsiasi profondità
		for k in range(_posti.size() - 1, -1, -1):
			var ps: Dictionary = _posti[k]
			if ps.has("carta") and _tocca(ps, pt) and _divisibile(str(ps.get("zona_disegno", ""))):
				_sel_carta = {"zona": str(ps.zona_disegno), "carta": ps.carta}
				_selezione = [str(ps.zona_disegno)]
				queue_redraw()
				return
	var cr := _centro_rot()
	if cr != Vector2.INF and pt.distance_to(cr) <= 13.0 / zoom:
		var centro := _rect_selezione().get_center()
		var partenze := {}
		for x in _selezione:
			var zx := _zona_id(str(x))
			partenze[str(x)] = [_pos(zx), float(zx.get("rotazione", 0))]
		_sposta = {"modo": "ruota", "ids": _selezione.duplicate(), "partenze": partenze, "centro": centro, "a0": (pt - centro).angle(), "da": e.position, "mosso": false, "id": str(_selezione[0]), "gradi": 0.0}
		return
	var ang := _angolo_sel(pt)
	if not ang.is_empty():
		var z: Dictionary = ang.z
		var id := str(z.id)
		_sposta = {"id": id, "z": z, "da": e.position, "x0": float(z.get("x", 0.5)), "y0": float(z.get("y", 0.5)), "mosso": false,
			"r0": _rect_disegnato(id), "modo": "angolo", "angolo": ang.angolo,
			"l0": float(z.get("larghezza", 0)), "a0": float(z.get("altezza", 0)), "s0": float(z.get("scala", 1.0)), "linee": _linee_ferme(id)}
		return
	# doppio clic: dentro la zona, la singola carta
	if e.double_click:
		for k in range(_posti.size() - 1, -1, -1):
			var ps: Dictionary = _posti[k]
			if ps.has("carta") and _tocca(ps, pt) and _divisibile(str(ps.get("zona_disegno", ""))):
				if _apri_ventaglio(k):
					return
				_sel_carta = {"zona": str(ps.zona_disegno), "carta": ps.carta}
				_selezione = [str(ps.zona_disegno)]
				return
	# la carta già scelta: si trascina fuori dalla lista (M36.7)
	if not _sel_carta.is_empty():
		for k in range(_posti.size() - 1, -1, -1):
			var ps: Dictionary = _posti[k]
			if ps.has("carta") and _tocca(ps, pt) and str(ps.get("zona_disegno", "")) == str(_sel_carta.zona) and chiave_carta(ps.carta) == chiave_carta(_sel_carta.carta):
				_sposta = {"modo": "carta", "carta": ps.carta, "da_zona": str(ps.zona_disegno), "pt": pt, "da": e.position, "mosso": false, "id": str(ps.zona_disegno)}
				return
	var z := _zona_in(pt)
	if z.is_empty():
		# tavolo vuoto: via la selezione (con Maiusc resta) e parte il rettangolo
		if not e.shift_pressed:
			_selezione = []
		_sel_carta = {}
		_sposta = {"modo": "riquadro", "da": e.position, "p0": pt, "a": pt, "mosso": false, "aggiungi": e.shift_pressed}
		return
	var ids := _membri(str(z.id))
	_sel_carta = {}
	if e.shift_pressed:
		var tutti := ids.all(func(x): return x in _selezione)
		for x in ids:
			if tutti:
				_selezione.erase(x)
			elif not x in _selezione:
				_selezione.append(x)
		return
	if not ids.all(func(x): return x in _selezione):
		_selezione = ids.duplicate()
	if _selezione.any(func(x): return _bloccata(str(x))):
		_avviso_bloccato = {"pos": e.position, "fino": Time.get_ticks_msec() / 1000.0 + 2.0}
		get_tree().create_timer(2.05).timeout.connect(queue_redraw)
		return
	var partenze := {}
	for x in _selezione:
		var zx := _zona_id(str(x))
		partenze[str(x)] = Vector2(float(zx.get("x", 0.5)), float(zx.get("y", 0.5)))
	var linee := _linee_ferme("")
	var escluse := _selezione.map(func(x): return _rect_disegnato(str(x)))
	linee.x = (linee.x as Array).filter(func(v): return not escluse.any(func(r): return absf(float(v) - r.position.x) < 0.1 or absf(float(v) - r.get_center().x) < 0.1 or absf(float(v) - r.end.x) < 0.1))
	linee.y = (linee.y as Array).filter(func(v): return not escluse.any(func(r): return absf(float(v) - r.position.y) < 0.1 or absf(float(v) - r.get_center().y) < 0.1 or absf(float(v) - r.end.y) < 0.1))
	_sposta = {"modo": "gruppo", "ids": _selezione.duplicate(), "partenze": partenze, "da": e.position, "mosso": false, "r0": _rect_selezione().grow(-6), "linee": linee, "id": str(z.id)}

## M41.5: la pila sotto il posto k (carte della stessa zona che si coprono almeno per un quarto) si apre a ventaglio
## sopra di sé: carte affiancate, ognuna scoperta al 60%. false se non è una pila (una carta sola: vale M37).
var _pila_aperta := {}   # {"zona", "carte": [...], "rects": [Rect2 nel tavolo]}
func _apri_ventaglio(k: int) -> bool:
	var base: Dictionary = _posti[k]
	var r0: Rect2 = base.rect
	var carte := []
	var pila_r := r0
	for ps in _posti:
		if ps.has("carta") and str(ps.get("zona_disegno", "")) == str(base.zona_disegno):
			var r: Rect2 = ps.rect
			var dentro := r.intersection(r0)
			if dentro.get_area() >= r0.get_area() * 0.25:
				carte.append(ps.carta)
				pila_r = pila_r.merge(r)
	if carte.size() < 2:
		return false
	# Design M41: affiancate a 8 px, sopra la pila (sotto se sopra non c'è posto); al 60% se non ci stanno
	var tav := Rect2((-pan) / zoom, size / zoom).grow(-8.0)
	var dim := r0.size
	if 8.0 * (carte.size() - 1) + dim.x * carte.size() > tav.size.x:
		dim *= 0.6
	var per_riga := maxi(1, mini(carte.size(), int((tav.size.x + 8.0) / (dim.x + 8.0))))
	var righe := ceili(carte.size() / float(per_riga))
	var largo := per_riga * dim.x + (per_riga - 1) * 8.0
	var alto := righe * dim.y + (righe - 1) * 8.0
	# lo spazio libero (Design M41): su una griglia di 24 px vince il posto che copre meno zone; a parità il più
	# vicino alla pila, e sopra prima che sotto
	var x0 := tav.position.x
	var y0 := tav.position.y
	var meglio := INF
	var zone_r: Array = _rect_zona.keys().map(func(id): return _rect_disegnato(str(id)))
	var yc := tav.position.y
	while yc <= maxf(tav.position.y, tav.end.y - alto):
		var xc := tav.position.x
		while xc <= maxf(tav.position.x, tav.end.x - largo):
			var qui := Rect2(xc, yc, largo, alto)
			var costo := qui.get_center().distance_to(r0.get_center()) * 2.0 + (0.0 if qui.end.y <= r0.position.y else 400.0)
			for zr in zone_r:
				costo += qui.intersection(zr).get_area()
			if costo < meglio:
				meglio = costo
				x0 = xc
				y0 = yc
			xc += 24.0
		yc += 24.0
	var rects := []
	for i in carte.size():
		rects.append(Rect2(Vector2(x0 + (i % per_riga) * (dim.x + 8.0), y0 + (i / per_riga) * (dim.y + 8.0)), dim))
	_pila_aperta = {"zona": str(base.zona_disegno), "carte": carte, "rects": rects, "pila": pila_r}
	_selezione = [str(base.zona_disegno)]
	_sel_carta = {}
	queue_redraw()
	return true

# ---------- M42.6: la scelta in sovrimpressione (nucleo) ----------
# Un gioco la chiede con mosse che portano "sovrimpressione": "<titolo>" e "carta": {la carta da mostrare};
# principale.gd la apre quando tutte le mosse di chi guarda sono così. Clic su una carta = quella mossa.
var _scelta := {}   # {titolo, mosse, rects (schermo), sopra}

func mostra_scelta(titolo: String, mosse: Array) -> void:
	if not _scelta.is_empty() and _scelta.titolo == titolo and _scelta.mosse == mosse:
		return
	_scelta = {"titolo": titolo, "mosse": mosse, "rects": [], "sopra": -1}
	queue_redraw()

func togli_scelta() -> void:
	if not _scelta.is_empty():
		_scelta = {}
		queue_redraw()

func _disegna_scelta() -> void:
	if _scelta.is_empty() or disponi:   # in Modifica il tavolo si dispone, non si sceglie
		return
	draw_set_transform_matrix(Transform2D.IDENTITY)
	Stile.trasf = Transform2D.IDENTITY
	draw_rect(Rect2(Vector2.ZERO, size), Stile.ui.scrim)   # richiesta 26: il velo nero al 35% della Finestra di scelta dello studio
	var n: int = (_scelta.mosse as Array).size()
	var dim := Vector2(180, 252)
	var largo := n * dim.x + (n - 1) * 16.0
	if largo > size.x - 48.0:   # non ci stanno: si rimpiccioliscono
		dim *= (size.x - 48.0 - (n - 1) * 16.0) / (n * dim.x)
		largo = size.x - 48.0
	var o := Vector2((size.x - largo) / 2.0, (size.y - dim.y) / 2.0 + 20.0)
	var f := Stile.font_ui(600)
	var dt := Stile._adatta(f, str(_scelta.titolo), size.x - 32.0, 24)   # telefono: un titolo lungo si rimpicciolisce invece di uscire
	var lt := f.get_string_size(str(_scelta.titolo), HORIZONTAL_ALIGNMENT_LEFT, -1, dt).x
	Stile._rett(self, Rect2(Vector2((size.x - lt) / 2.0 - 20.0, o.y - 64.0), Vector2(lt + 40.0, 44.0)), Color("#0B0B0C"), 22)
	draw_string(f, Vector2(0, o.y - 34.0), str(_scelta.titolo), HORIZONTAL_ALIGNMENT_CENTER, size.x, dt, Stile.PIANO_TESTO)
	var rects := []
	for i in n:
		var r := Rect2(o + Vector2(i * (dim.x + 16.0), 0), dim)
		if i == int(_scelta.sopra):
			r = r.grow(4)
		rects.append(r)
		for g in [6.0, 3.0]:
			Stile._rett(self, Rect2(r.position + Vector2(0, 4), r.size).grow(g), Color(0, 0, 0, 0.12), 8 + g)
		Stile.carta(self, r, _scelta.mosse[i].get("carta", {}))
		if i == int(_scelta.sopra):
			Stile._bordo(self, r.grow(3), Stile.CHIARO.accent, 8, 3)
	_scelta.rects = rects
	draw_set_transform_matrix(_base)
	Stile.trasf = _base

func _input_scelta(e: InputEventMouse) -> void:
	var sopra := -1
	for i in (_scelta.rects as Array).size():
		if (_scelta.rects[i] as Rect2).has_point(e.position):
			sopra = i
	mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND if sopra >= 0 else Control.CURSOR_ARROW
	if sopra != int(_scelta.sopra):
		_scelta.sopra = sopra
		queue_redraw()
	if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT and sopra >= 0:
		var m: Dictionary = _scelta.mosse[sopra]
		togli_scelta()
		mossa_scelta.emit(m)

func _disegna_ventaglio() -> void:
	if _pila_aperta.is_empty():
		return
	draw_rect(Rect2(Vector2(-10000, -10000), Vector2(20000, 20000)), Color(0, 0, 0, 0.3))
	Stile._bordo(self, (_pila_aperta.pila as Rect2).grow(3), Stile.CHIARO.accent, 6, 2)   # da dove vengono le carte
	var sopra := -1   # la carta più in alto sotto il puntatore
	for i in (_pila_aperta.rects as Array).size():
		if (_pila_aperta.rects[i] as Rect2).has_point(_mouse):
			sopra = i
	for i in (_pila_aperta.rects as Array).size():
		var r: Rect2 = _pila_aperta.rects[i]
		for g in [6.0, 3.0]:   # ombra morbida
			Stile._rett(self, Rect2(r.position + Vector2(0, 4), r.size).grow(g), Color(0, 0, 0, 0.08), 8 + g)
		Stile.carta(self, r, _pila_aperta.carte[i])
		if i == sopra:
			Stile._bordo(self, r.grow(3), Stile.CHIARO.accent, 6, 2)

## M37.1: scatti di 90°, libera con Maiusc. Più elementi girano attorno al centro comune; uno solo resta dov'è.
func _ruota_sel(pt: Vector2, libera: bool) -> void:
	var g := rad_to_deg((pt - _sposta.centro).angle() - float(_sposta.a0))
	g = roundf(g) if libera else roundf(g / 90.0) * 90.0
	_sposta.gradi = g
	for id in _sposta.ids:
		var p0: Array = _sposta.partenze[id]
		var zx := _zona_id(str(id))
		zx["rotazione"] = int(fposmod(float(p0[1]) + g, 360.0))
		if _sposta.ids.size() > 1:
			var p: Vector2 = _sposta.centro + ((p0[0] as Vector2) - _sposta.centro).rotated(deg_to_rad(g))
			zx["x"] = clampf(p.x / size.x, 0.02, 0.98)
			zx["y"] = clampf(p.y / size.y, 0.02, 0.98)

func _lascia_disponi(e: InputEventMouseButton) -> void:
	if _sposta.is_empty():
		return
	var fatto: Dictionary = _sposta
	_sposta = {}
	_guide = []
	_ferma_gesto()
	if bool(fatto.get("mosso", false)) and str(fatto.get("modo", "")) in ["gruppo", "angolo", "ruota"]:
		for idm in (fatto.ids if fatto.has("ids") else [fatto.id]):
			var zm := _zona_id(str(idm))
			if not zm.has("originale"):   # com'era prima del gesto: dalle partenze
				var o := {}
				for k in CHIAVI_FORMA:
					o[k] = zm.get(k, null)
				match str(fatto.modo):
					"gruppo":
						var p0: Vector2 = fatto.partenze[str(idm)]
						o.x = p0.x
						o.y = p0.y
					"angolo":
						o.x = fatto.x0
						o.y = fatto.y0
						o.scala = fatto.s0 if zm.has("scala") else null
						o.larghezza = fatto.l0 if float(fatto.l0) > 0 else null
						o.altezza = fatto.a0 if float(fatto.a0) > 0 else null
					"ruota":
						o.rotazione = (fatto.partenze[str(idm)] as Array)[1]
				zm["originale"] = o
	match str(fatto.modo):
		"carta":
			if bool(fatto.mosso):
				_lascia_carta(fatto, (e.position - pan) / zoom)
				_sel_carta = {}
				disposta.emit(str(fatto.da_zona))
		"riquadro":
			var r := Rect2(fatto.p0, Vector2.ZERO).expand(fatto.a)
			if not bool(fatto.aggiungi):
				_selezione = []
			for z in aspetto.get("zone", []):
				var id := str(z.get("id", ""))
				if _rect_zona.has(id) and r.intersects(_rect_disegnato(id)) and not _bloccata(id):
					for x in _membri(id):
						if not x in _selezione:
							_selezione.append(x)
		_:
			if bool(fatto.mosso):
				disposta.emit(str(fatto.id))

## Le voci della barra: Raggruppa · Separa · Blocca/Sblocca (Ruota con M37.1).
func _azione_ctx(azione: String) -> void:
	match azione:
		"raggruppa":
			var g := "g%d" % Time.get_ticks_msec()
			var bloccato := _selezione.any(func(x): return _bloccata(str(x)))
			for x in _selezione:
				_zona_id(str(x))["gruppo_vista"] = g
				if bloccato:
					_zona_id(str(x))["bloccata"] = true
		"impila":
			_impila()
		"separa":
			if _selezione.size() == 1 and bool(_zona_id(str(_selezione[0])).get("impilata", false)):
				_disimpila(str(_selezione[0]))
			for x in _selezione:
				_zona_id(str(x)).erase("gruppo_vista")
		"blocca", "sblocca":
			for x in _selezione:
				if azione == "blocca":
					_zona_id(str(x))["bloccata"] = true
				else:
					_zona_id(str(x)).erase("bloccata")
		"ripristina":
			_ripristina()
		"ruota":
			for x in _selezione:
				var zx := _zona_id(str(x))
				if not bool(zx.get("bloccata", false)):
					_segna_originale(str(x))
					zx["rotazione"] = (int(zx.get("rotazione", 0)) + 90) % 360
	disposta.emit(str(_selezione[0]) if not _selezione.is_empty() else "")
	queue_redraw()

func _voci_ctx() -> Array:
	var out := []
	if _selezione.is_empty() or not _sel_carta.is_empty():
		return out
	var gruppi := {}
	for x in _selezione:
		gruppi[str(_zona_id(str(x)).get("gruppo_vista", "-"))] = true
	var un_gruppo := gruppi.size() == 1 and not gruppi.has("-")
	# M42.5: Impila con 2+ carte (gruppi di carte M36.7); di liste diverse non si può
	if _selezione.size() >= 2 and _selezione.all(func(x): return _zona_id(str(x)).has("origine") and not _bloccata(str(x))):
		var stessa := _selezione.all(func(x): return str(_zona_id(str(x)).origine) == str(_zona_id(str(_selezione[0])).origine))
		out.append(["impila", "Impila", "Le carte in una pila sola" if stessa else "Impila solo carte della stessa fila", not stessa])
	if _selezione.size() == 1 and bool(_zona_id(str(_selezione[0])).get("impilata", false)):
		out.append(["separa", "Separa", "Rimette le carte dove erano"])
	if _selezione.size() >= 2 and not un_gruppo:
		out.append(["raggruppa", "Raggruppa", "Ctrl+G"])
	if un_gruppo:
		out.append(["separa", "Separa", "Ctrl+Maiusc+G"])
	var bloccato := _selezione.all(func(x): return _bloccata(str(x)))
	var tip_r := "Torna a dimensione, rotazione e posizione originali"
	if bloccato:   # M41.3: come Canva, un bloccato offre solo Sblocca
		return [["ripristina", "Ripristina", tip_r, true], ["sblocca", "Sblocca", "Ctrl+L"]]
	if not _selezione.any(func(x): return _bloccata(str(x))):
		out.append(["ruota", "Ruota", "+90°"])
	out.append(["ripristina", "Ripristina", tip_r, not _ripristinabile()])
	out.append(["blocca", "Blocca", "Ctrl+L"])
	return out

# ---------- M41.3: Ripristina ----------
const CHIAVI_FORMA := ["x", "y", "scala", "larghezza", "altezza", "rotazione"]

## La prima volta che una zona cambia forma si ricorda com'era (in aspetto.json, "originale"); Ripristina ci torna.
func _segna_originale(id: String) -> void:
	var z := _zona_id(id)
	if z.is_empty() or z.has("originale"):
		return
	var o := {}
	for k in CHIAVI_FORMA:
		o[k] = z.get(k, null)
	z["originale"] = o

func _diversa_da_originale(z: Dictionary) -> bool:
	if not z.has("originale"):
		return false
	for k in CHIAVI_FORMA:
		var a = z.originale.get(k, null)
		var b = z.get(k, null)
		if (a == null) != (b == null) or (a != null and absf(float(a) - float(b)) > 0.0001):
			return true
	return false

func _ripristinabile() -> bool:
	return _selezione.any(func(x): return not _bloccata(str(x)) and _diversa_da_originale(_zona_id(str(x))))

func _ripristina() -> void:
	for x in _selezione:
		var z := _zona_id(str(x))
		if _bloccata(str(x)) or not z.has("originale"):
			continue
		for k in CHIAVI_FORMA:
			var v = z.originale.get(k, null)
			if v == null:
				z.erase(k)
			else:
				z[k] = v
		z.erase("originale")

## La barra contestuale (schermo): sopra la selezione a 8 px, centrata; sotto se sopra non c'è posto.
func _disegna_barra_ctx() -> void:
	_barra_ctx = []
	var voci := _voci_ctx()
	if voci.is_empty() or not _sposta.is_empty() or not _pila_aperta.is_empty():
		return
	var f := Stile.font_ui(500)
	var sel := _rect_selezione().grow(4 if _selezione.size() > 1 else 0)
	var cima := sel
	for l in _lingue_messe:   # 8 px sopra la linguetta, non sopra il contorno
		if str(l[1]) in _selezione:
			cima = cima.merge(l[0])
	var rs := Rect2(sel.position * zoom + pan, sel.size * zoom)
	var larghe: Array = voci.map(func(v): return 16.0 + 6.0 + f.get_string_size(Lingua.t(str(v[1])), HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x + 24.0)
	var w: float = larghe.reduce(func(a, b): return a + b, 0.0) + (voci.size() - 1)
	var y := cima.position.y * zoom + pan.y - 8.0 - 40.0
	var x := clampf(rs.get_center().x - w / 2.0, 4.0, size.x - w - 4.0)
	if y < 4.0:
		# sotto: si scorre di lato fino al primo posto che non copre linguette, zone o carte (come le sovrimpressioni M31)
		y = rs.end.y + 8.0
		var cr := _centro_rot()
		if cr != Vector2.INF:
			y = maxf(y, (cr.y + 12.0 / zoom) * zoom + pan.y + 8.0)
		var occupati: Array = _lingue_messe.map(func(l): return Rect2((l[0] as Rect2).position * zoom + pan, (l[0] as Rect2).size * zoom).grow(4))
		for id in _rect_zona:
			if not id in _selezione and not _vuoto(_valore(_zona_id(str(id)))):
				occupati.append(Rect2((_rect_zona[id] as Rect2).position * zoom + pan, (_rect_zona[id] as Rect2).size * zoom).grow(4))
		for p in _posti:
			if not str(p.get("zona_disegno", "")) in _selezione:
				occupati.append(Rect2((p.rect as Rect2).position * zoom + pan, (p.rect as Rect2).size * zoom).grow(4))
		var x0 := x
		var y0 := y
		var meno := INF
		var yy := y0
		while yy <= minf(size.y - 44.0, y0 + 160.0) and meno > 0.0:   # riga per riga verso il basso; in ogni riga dal centro verso i lati
			for passo in range(0, int(size.x / 8.0)):
				for verso in [1, -1]:
					var xx: float = x0 + verso * passo * 8.0
					if xx < 4.0 or xx > size.x - w - 4.0:
						continue
					var rb := Rect2(Vector2(xx, yy), Vector2(w, 40))
					var area := 0.0
					for o in occupati:
						area += rb.intersection(o).get_area()
					if area < meno - 0.5:
						meno = area
						x = xx
						y = yy
				if meno <= 0.0:
					break
			yy += 8.0
	Stile._rett(self, Rect2(Vector2(x, y), Vector2(w, 40)), Color(Color("#0B0B0C"), 0.85), 10)
	for k in voci.size():
		var r := Rect2(Vector2(x, y), Vector2(larghe[k], 40))
		if k > 0:
			draw_line(Vector2(x, y + 8), Vector2(x, y + 32), Color(Stile.PIANO_TESTO, 0.2), 1.0)
		var spenta: bool = voci[k].size() > 3 and bool(voci[k][3])
		_icona_ctx(str(voci[k][0]), r.position + Vector2(12, 12), 0.4 if spenta else 1.0)
		draw_string(f, r.position + Vector2(34, 25), Lingua.t(str(voci[k][1])), HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(Stile.PIANO_TESTO, 0.4 if spenta else 1.0))
		_barra_ctx.append({"r": r, "azione": voci[k][0], "tip": voci[k][2], "spenta": spenta})
		x += larghe[k] + 1

## Le icone da 16 px della barra, disegnate (avorio).
func _icona_ctx(azione: String, o: Vector2, alfa := 1.0) -> void:
	var c := Color(Stile.PIANO_TESTO, alfa)
	match azione:
		"ripristina":   # M41.3: freccia antioraria
			draw_arc(o + Vector2(8, 8), 6, -PI * 1.3, PI * 0.2, 18, c, 1.6, true)
			draw_colored_polygon(PackedVector2Array([o + Vector2(2, 2), o + Vector2(1, 8), o + Vector2(7, 6)]), c)
		"impila":   # M42.5: tre strati
			for k in 3:
				draw_rect(Rect2(o + Vector2(2 + k * 2, 2 + k * 2) - Vector2(2, 2), Vector2(10, 10)), c, false, 1.5)
		"raggruppa":
			draw_rect(Rect2(o, Vector2(9, 9)), c, false, 1.5)
			draw_rect(Rect2(o + Vector2(6, 6), Vector2(9, 9)), c, false, 1.5)
			draw_rect(Rect2(o - Vector2(1, 1), Vector2(18, 18)), Color(c, 0.5), false, 1.0)
		"separa":
			draw_rect(Rect2(o, Vector2(7, 7)), c, false, 1.5)
			draw_rect(Rect2(o + Vector2(9, 9), Vector2(7, 7)), c, false, 1.5)
		"ruota":
			draw_arc(o + Vector2(8, 8), 6, -PI * 0.2, PI * 1.5, 18, c, 1.6, true)
			draw_colored_polygon(PackedVector2Array([o + Vector2(14, 2), o + Vector2(15, 8), o + Vector2(9, 6)]), c)
		_:
			_lucchetto(o + Vector2(8, 8), c, azione == "sblocca")

func _lucchetto(c: Vector2, col: Color, aperto := false) -> void:
	draw_rect(Rect2(c + Vector2(-5, -1), Vector2(10, 8)), col)
	draw_arc(c + Vector2(0, -1) + (Vector2(3, -1) if aperto else Vector2.ZERO), 3.5, PI, TAU, 10, col, 1.6, true)

## M36.7: una zona si può dividere se mostra una lista di carte (fila, colonne, mercato…), o se è già un gruppo.
func _divisibile(id: String) -> bool:
	for z in aspetto.get("zone", []):
		if str(z.get("id", "")) == id:
			if z.has("origine"):
				return true
			var v = vista
			for parte in str(z.get("dati", "")).split("."):
				v = v.get(parte) if v is Dictionary else null
			return v is Array and not (v as Array).is_empty() and (v as Array).all(func(c): return c is Dictionary)
	return false

## M36.7: lasciata la carta. Su un gruppo della stessa zona → ci va; sulla zona d'origine → torna lì; sul tavolo vuoto →
## nasce un gruppo nuovo in quel punto. I gruppi rimasti vuoti spariscono.
func _lascia_carta(fatto: Dictionary, pt: Vector2) -> void:
	var zone: Array = aspetto.get("zone", [])
	var da: Dictionary = {}
	for z in zone:
		if str(z.get("id", "")) == str(fatto.da_zona):
			da = z
	if da.is_empty():
		return
	var origine := str(da.get("origine", da.get("id", "")))
	var chiave := chiave_carta(fatto.carta)
	var dove := _zona_in(pt)
	if not dove.is_empty() and str(dove.get("id", "")) == str(da.get("id", "")):
		return   # lasciata dove era
	if not dove.is_empty() and str(dove.get("id", "")) != origine and str(dove.get("origine", "")) != origine:
		dove = {}   # su un'altra zona (anche vuota): nasce un gruppo nuovo in quel punto, le carte non cambiano zona
	for z in zone:   # via dal gruppo in cui era
		if str(z.get("origine", "")) == origine:
			(z.get("solo", []) as Array).erase(chiave)
	if not dove.is_empty() and str(dove.get("origine", "")) == origine:
		var solo: Array = dove.get("solo", [])
		solo.append(chiave)
		dove["solo"] = solo
	elif dove.is_empty():
		var base: Dictionary = {}
		for z in zone:
			if str(z.get("id", "")) == origine:
				base = z.duplicate(true)
		var n := 1
		while zone.any(func(z): return str(z.get("id", "")) == "%s-gruppo-%d" % [origine, n]):
			n += 1
		base.erase("auto")
		base["id"] = "%s-gruppo-%d" % [origine, n]
		base["origine"] = origine
		base["solo"] = [chiave]
		base["etichetta"] = Lingua.t("%s · gruppo %d") % [str(base.get("etichetta", origine)).split(" (")[0], n]
		base["x"] = clampf(pt.x / (size.x / zoom), 0.05, 0.95)
		base["y"] = clampf(pt.y / (size.y / zoom), 0.05, 0.95)
		zone.append(base)
	_pulisci_gruppi()

# ---------- M42.5: Impila ----------
var _impila_anim := {}   # {"t0": quando, "da": {chiave carta: Rect2 da cui scivola}}

## Le carte dei gruppi selezionati vanno nel primo: una pila sola che si muove insieme. Si ricorda com'erano per Separa.
func _impila() -> void:
	var prima := _zona_id(str(_selezione[0]))
	var da := {}
	for ps in _posti:
		if ps.has("carta") and str(ps.get("zona_disegno", "")) in _selezione.map(func(x): return str(x)):
			da[chiave_carta(ps.carta)] = ps.rect
	var com_erano := [{"id": str(prima.id), "solo": (prima.get("solo", []) as Array).duplicate()}]
	var solo: Array = (prima.get("solo", []) as Array).duplicate()
	var zone: Array = aspetto.get("zone", [])
	for x in _selezione.slice(1):
		var z := _zona_id(str(x))
		com_erano.append(z.duplicate(true))
		for c in z.get("solo", []):
			if not c in solo:
				solo.append(c)
		zone.erase(z)
	prima["solo"] = solo
	prima["impilata"] = true
	prima["pila_da"] = com_erano
	_selezione = [str(prima.id)]
	_impila_anim = {"t0": Time.get_ticks_msec() / 1000.0, "da": da}

## Separa una pila: i gruppi tornano com'erano (le carte nella pila prima di Impila restano alla prima).
func _disimpila(id: String) -> void:
	var z := _zona_id(id)
	var com_erano: Array = z.get("pila_da", [])
	if com_erano.is_empty():
		return
	z["solo"] = com_erano[0].solo
	z.erase("impilata")
	z.erase("pila_da")
	var zone: Array = aspetto.get("zone", [])
	_selezione = [id]
	for g in com_erano.slice(1):
		zone.append(g)
		_selezione.append(str(g.id))

## M41.6: via i gruppi di carte vuoti: senza carte scelte, o con carte che nella zona d'origine non ci sono più (comprate, scartate).
func _pulisci_gruppi() -> void:
	if vista.is_empty():
		return   # senza partita non si sa quali carte ci sono
	var zone: Array = aspetto.get("zone", [])
	var tolto := false
	for k in range(zone.size() - 1, -1, -1):
		var z: Dictionary = zone[k]
		if not z.has("origine"):
			continue
		var solo: Array = z.get("solo", [])
		var lista = null
		for o in zone:
			if str(o.get("id", "")) == str(z.origine):
				lista = vista
				for parte in str(o.get("dati", "")).split("."):
					lista = lista.get(parte) if lista is Dictionary else null
		var presenti := lista is Array and (lista as Array).any(func(c): return chiave_carta(c) in solo)
		if solo.is_empty() or not presenti:
			zone.remove_at(k)
			_selezione.erase(str(z.get("id", "")))
			tolto = true
	# un gruppo di zone rimasto con una zona sola non è più un gruppo
	var conta := {}
	for z in zone:
		var gv := str(z.get("gruppo_vista", ""))
		if gv != "":
			conta[gv] = int(conta.get(gv, 0)) + 1
	for z in zone:
		if str(z.get("gruppo_vista", "")) != "" and int(conta[str(z.gruppo_vista)]) < 2:
			z.erase("gruppo_vista")
			tolto = true
	if tolto:
		queue_redraw()

## M41.6: Canc sui gruppi selezionati. Un gruppo di carte si elimina (le carte tornano nella zona d'origine); un gruppo di zone si separa.
func _elimina_gruppi() -> bool:
	var zone: Array = aspetto.get("zone", [])
	var fatto := false
	for id in _selezione.duplicate():
		var z := _zona_id(str(id))
		if z.has("origine") and not bool(z.get("bloccata", false)):
			zone.erase(z)
			_selezione.erase(id)
			fatto = true
	if not fatto and _voci_ctx().any(func(v): return v[0] == "separa"):
		_azione_ctx("separa")
		return true
	if fatto:
		queue_redraw()
	return fatto

## Sposta la zona: il riquadro si aggancia alla griglia di 24 px, e alle linee delle altre zone (entro 6 px) con una guida.
func _sposta_zona(d: Vector2) -> void:
	var r0: Rect2 = _sposta.r0
	var r := Rect2(r0.position + d, r0.size)
	# griglia: l'angolo in alto a sinistra sui punti
	var g := Vector2(snappedf(r.position.x, PASSO_GRIGLIA), snappedf(r.position.y, PASSO_GRIGLIA)) - r.position
	g = Vector2(g.x if absf(g.x) <= 6.0 else 0.0, g.y if absf(g.y) <= 6.0 else 0.0)   # M41.2: magnetico entro 6 px
	_guide = []
	var linee: Dictionary = _sposta.linee
	var miglior_x := INF
	for mia in [r.position.x, r.get_center().x, r.end.x]:
		for altra in linee.x:
			if absf(float(altra) - mia) < 6.0 and absf(float(altra) - mia) < absf(miglior_x):
				miglior_x = float(altra) - mia
	var miglior_y := INF
	for mia in [r.position.y, r.get_center().y, r.end.y]:
		for altra in linee.y:
			if absf(float(altra) - mia) < 6.0 and absf(float(altra) - mia) < absf(miglior_y):
				miglior_y = float(altra) - mia
	var sx := miglior_x if miglior_x != INF else g.x
	var sy := miglior_y if miglior_y != INF else g.y
	r.position += Vector2(sx, sy)
	# M42.4: dentro il tavolo, con posto in alto per linguetta e maniglie (a filo del bordo il riquadro restava tagliato e non si riprendeva)
	r.position = r.position.clamp(Vector2(8, 28), (size / zoom - r.size - Vector2(8, 8)).max(Vector2(8, 28)))
	if miglior_x != INF:
		for mia in [r.position.x, r.get_center().x, r.end.x]:
			if (linee.x as Array).any(func(v): return absf(float(v) - mia) < 0.5):
				_guide.append({"x": mia})
	if miglior_y != INF:
		for mia in [r.position.y, r.get_center().y, r.end.y]:
			if (linee.y as Array).any(func(v): return absf(float(v) - mia) < 0.5):
				_guide.append({"y": mia})
	var spost := r.get_center() - r0.get_center()
	for id in _sposta.ids:
		var p0: Vector2 = _sposta.partenze[id]
		var zx := _zona_id(str(id))
		zx["x"] = clampf(p0.x + spost.x / size.x, 0.02, 0.98)
		zx["y"] = clampf(p0.y + spost.y / size.y, 0.02, 0.98)

## M41.2: la misura si aggancia alla griglia solo entro 6 px.
func _magnete(v: float) -> float:
	var g := snappedf(v, PASSO_GRIGLIA)
	return g if absf(g - v) <= 6.0 else v

## Ridimensiona dall'angolo preso: l'angolo opposto resta fermo. Con larghezza e altezza le cambia, altrimenti cambia la scala.
func _ridimensiona(d: Vector2) -> void:
	var giro := deg_to_rad(float(_sposta.z.get("rotazione", 0)))
	var r0: Rect2 = _sposta.r0
	if int(_sposta.z.get("rotazione", 0)) % 180 == 90:   # il riquadro dritto ha i lati scambiati
		r0 = Rect2(r0.get_center() - Vector2(r0.size.y, r0.size.x) / 2.0, Vector2(r0.size.y, r0.size.x))
	d = d.rotated(-giro)
	var a: Vector2 = (_sposta.angolo as Vector2).rotated(-giro).round()
	var w := maxf(40.0, _magnete(r0.size.x + d.x * a.x))
	var h := maxf(40.0, _magnete(r0.size.y + d.y * a.y))
	var z: Dictionary = _sposta.z
	if z.has("larghezza") or z.has("altezza"):
		z["larghezza"] = clampf(float(_sposta.l0 if _sposta.l0 > 0 else r0.size.x / size.x) * w / r0.size.x, 0.05, 1.0)
		z["altezza"] = clampf(float(_sposta.a0 if _sposta.a0 > 0 else r0.size.y / size.y) * h / r0.size.y, 0.05, 1.0)
	else:
		# M43.2: dal lato conta solo l'asse preso (con il max un lato poteva solo allungare, mai accorciare)
		var k := maxf(w / r0.size.x, h / r0.size.y) if a.x != 0 and a.y != 0 else (h / r0.size.y if a.x == 0 else w / r0.size.x)
		z["scala"] = clampf(float(_sposta.s0) * k, 0.3, 3.0)
		k = float(z.scala) / float(_sposta.s0)   # al limite della scala il riquadro non scivola
		w = r0.size.x * k
		h = r0.size.y * k
	# il centro si sposta di metà della crescita, verso l'angolo preso
	var spost := Vector2((w - r0.size.x) / 2.0 * a.x, (h - r0.size.y) / 2.0 * a.y).rotated(giro)
	z["x"] = clampf(float(_sposta.x0) + spost.x / size.x, 0.02, 0.98)
	z["y"] = clampf(float(_sposta.y0) + spost.y / size.y, 0.02, 0.98)

## Il nome di una zona per le persone: la sua etichetta, o un nome dal tipo ("Avversari", "La tua plancia").
func _nome_zona(z: Dictionary) -> String:
	var et := str(z.get("etichetta", ""))
	if et != "":
		return et
	var di_io := str(z.get("di", "io")) == "io"
	match str(z.get("tipo", "")):
		"plancia": return "La tua plancia" if di_io else "Avversari"
		"mano": return tr("La tua mano") if di_io else tr("Mani degli avversari")
		"pila": return tr("La tua pila") if di_io else tr("Pile degli avversari")
		"mazzo": return "Mazzo"
	return str(z.get("id", "")).capitalize()

## M33.2: in modo Disponi ogni zona ha il suo contorno menta e il nome; quella che si trascina è piena.
func _disegna_disponi() -> void:
	if not disponi:
		return
	var f := Stile.font_ui(600)
	# M40.4: solo i colori di DESIGN.md (menta, menta-velo, rosso-errore, avorio), dalle costanti di Stile
	var COB: Color = Stile.CHIARO.accent
	var VELO: Color = Stile.CHIARO.accent_soft
	var ERR: Color = Stile.CHIARO.err
	var ERR_VELO: Color = Stile.CHIARO.err_soft
	var sopra := _sovrapposte()   # {"trascinate": [...], "sotto": [...]} solo mentre si trascina
	# la griglia di punti avorio ogni 24 px, al 12%
	var gx := 0.0
	while gx <= size.x:
		var gy := 0.0
		while gy <= size.y:
			draw_rect(Rect2(Vector2(gx, gy) - Vector2(1, 1), Vector2(2, 2)), Color(Stile.PIANO_TESTO, 0.12))
			gy += PASSO_GRIGLIA
		gx += PASSO_GRIGLIA
	# le guide di allineamento
	# Design: le guide tratteggiate avorio all'80% (non sembrano contorni)
	for gd in _guide:
		if gd.has("x"):
			draw_dashed_line(Vector2(float(gd.x), 0), Vector2(float(gd.x), size.y), Color(Stile.PIANO_TESTO, 0.8), 1.0, 6.0)
		else:
			draw_dashed_line(Vector2(0, float(gd.y)), Vector2(size.x, float(gd.y)), Color(Stile.PIANO_TESTO, 0.8), 1.0, 6.0)
	var tavolo_r := Rect2(Vector2.ZERO, size / zoom)
	var linguette: Array = []   # [rect, nome]: si disegnano dopo, sopra contorni e maniglie
	var mouse_t := _mouse
	for z in aspetto.get("zone", []):
		var id := str(z.get("id", ""))
		if not _rect_zona.has(id):
			continue
		var r: Rect2 = _rect_disegnato(id).grow(6).intersection(tavolo_r)
		var attiva: bool = not _sposta.is_empty() and _sposta.get("modo", "") == "gruppo" and id in _sposta.ids
		var scelta: bool = id in _selezione
		var vuota := _vuoto(_valore(z)) and not attiva and not scelta
		var rossa: bool = id in sopra.trascinate
		if attiva or scelta:
			Stile._rett(self, r, Color(ERR if rossa else COB, 0.1), 8)
		if vuota:
			# zona vuota: tratteggio 1 px al 70%, velo menta al 6%, maniglie solo quando ci passi sopra
			Stile._rett(self, r, Color(COB, 0.06), 8)
			for lato in [[r.position, Vector2(r.end.x, r.position.y)], [Vector2(r.end.x, r.position.y), r.end], [r.end, Vector2(r.position.x, r.end.y)], [Vector2(r.position.x, r.end.y), r.position]]:
				draw_dashed_line(lato[0], lato[1], Color(COB, 0.7), 1.0, 5.0)
		elif scelta and bool(z.get("bloccata", false)):
			Stile._bordo(self, r, Color(Stile.PIANO_TESTO, 0.6), 8, 2)   # bloccata: avorio, niente maniglie
		elif rossa:
			Stile._bordo(self, r, ERR, 8, 2)
		elif scelta:
			Stile._bordo(self, r, COB, 8, 2 if _selezione.size() == 1 else 1)
		elif id in sopra.sotto:
			Stile._bordo(self, r, ERR, 8, 1)
		elif id == _hover_zona:
			Stile._bordo(self, r, Color(COB, 0.5), 8, 1)
		else:
			Stile._bordo(self, r, Color(COB, 0.35), 8, 1)
		if bool(z.get("bloccata", false)):   # il lucchetto in una pillola scura da 18 px, in alto a sinistra
			Stile._rett(self, Rect2(r.position + Vector2(4, 4), Vector2(18, 18)), Color(Color("#0B0B0C"), 0.85), 9)
			_lucchetto(r.position + Vector2(13, 13), Stile.PIANO_TESTO)
		if scelta and _selezione.size() == 1 and not bool(z.get("bloccata", false)) and _sel_carta.is_empty() and int(z.get("rotazione", 0)) % 90 == 0:
			# M41.2: angoli 12 px (14 al passaggio), lati a pillola 6x16; bianchi con bordo menta 2 px
			for a in MANIGLIE:
				var c := _pos_maniglia(r, a)
				var m: Rect2
				if a.x != 0 and a.y != 0:
					var l := 14.0 if a == _maniglia_sopra else 12.0
					m = Rect2(c - Vector2(l, l) / 2.0, Vector2(l, l))
					draw_rect(m, Color.WHITE)
					draw_rect(m, COB, false, 2.0)
				else:
					var dm := Vector2(16, 6) if a.x == 0 else Vector2(6, 16)
					if a == _maniglia_sopra:
						dm += Vector2(2, 2)
					m = Rect2(c - dm / 2.0, dm)
					Stile._rett(self, m, Color.WHITE, 3)
					Stile._bordo(self, m, COB, 3, 2)
		var nome := _nome_zona(z)
		if str(z.get("gruppo_vista", "")) != "" and scelta:
			nome = Lingua.t("Gruppo · %d") % _membri(id).size()
			if linguette.any(func(l): return str(l[1]) == nome):
				continue
		var w := f.get_string_size(nome, HORIZONTAL_ALIGNMENT_LEFT, -1, 12).x + 16
		var fuori := r.position.y >= 22.0
		var lg := Rect2(r.position + (Vector2(0, -20) if fuori else Vector2(0, 0)), Vector2(w, 20))
		linguette.append([lg, nome, fuori, id, rossa])
	# più elementi: il riquadro comune da 2 px con le maniglie
	if _selezione.size() > 1:
		var rc := _rect_selezione().grow(4)
		var blocc := _selezione.any(func(x): return _bloccata(str(x)))
		Stile._bordo(self, rc, Color(Stile.PIANO_TESTO, 0.6) if blocc else COB, 8, 2)
		for a in ([] if blocc else [Vector2(-1, -1), Vector2(1, -1), Vector2(-1, 1), Vector2(1, 1)]):
			var c: Vector2 = rc.get_center() + rc.size / 2.0 * a
			draw_rect(Rect2(c - Vector2(5, 5), Vector2(10, 10)), Color.WHITE)
			draw_rect(Rect2(c - Vector2(5, 5), Vector2(10, 10)), COB, false, 2.0)
	# M37.1: la maniglia di rotazione (cerchio bianco 24 px, bordo menta, ↻) e, mentre si gira, l'angolo
	var cr := _centro_rot()
	if cr != Vector2.INF and (_sposta.is_empty() or _sposta.get("modo", "") == "ruota"):
		var rg := 12.0 / zoom
		draw_circle(cr, rg, Color.WHITE)
		draw_arc(cr, rg, 0, TAU, 32, COB, 2.0 / zoom, true)
		draw_arc(cr, 5.0 / zoom, -PI * 0.2, PI * 1.5, 18, COB, 1.6 / zoom, true)
		var pa := cr + Vector2(5.0, -5.0).rotated(-PI * 0.2) / zoom
		draw_colored_polygon(PackedVector2Array([pa + Vector2(-3, -1) / zoom, pa + Vector2(2, -3) / zoom, pa + Vector2(1, 3) / zoom]), COB)
		if not _sposta.is_empty():
			var fm := Stile.font_mono()
			var tg := "%d°" % int(_zona_id(str(_sposta.ids[0])).get("rotazione", 0))
			var wg := (fm.get_string_size(tg, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x + 16) / zoom
			var pp := cr + Vector2(20.0, -12.0) / zoom
			Stile._rett(self, Rect2(pp, Vector2(wg, 24.0 / zoom)), Color(Color("#0B0B0C"), 0.85), 12.0 / zoom)
			draw_string(fm, pp + Vector2(8, 17) / zoom, tg, HORIZONTAL_ALIGNMENT_LEFT, -1, int(13 / zoom), Stile.PIANO_TESTO)
	# la carta scelta con il doppio clic
	if not _sel_carta.is_empty():
		for ps in _posti:
			if ps.has("carta") and str(ps.get("zona_disegno", "")) == str(_sel_carta.zona) and chiave_carta(ps.carta) == chiave_carta(_sel_carta.carta):
				Stile._bordo(self, (ps.rect as Rect2).grow(3), COB, 6, 2)
	# il rettangolo di selezione
	if not _sposta.is_empty() and _sposta.get("modo", "") == "riquadro":
		var rr := Rect2(_sposta.p0, Vector2.ZERO).expand(_sposta.a)
		draw_rect(rr, Color(COB, 0.08))
		draw_rect(rr, COB, false, 1.0)
	# le linguette sopra tutto; se due si toccano, la seconda va a destra dopo la fine della prima
	var messe: Array = []
	_lingue_messe = []
	for lgn in linguette:
		var lg: Rect2 = lgn[0]
		var spostata := true
		while spostata:
			spostata = false
			for m in messe:
				if (m as Rect2).grow(2).intersects(lg):
					lg.position.x = (m as Rect2).end.x + 6
					spostata = true
		messe.append(lg)
		_lingue_messe.append([lg, str(lgn[3])])
		# la linguetta: velo menta, testo menta 12 px 600 (rossa se la zona trascinata ne copre un'altra)
		Stile._rett(self, lg, ERR_VELO if bool(lgn[4]) else VELO, 6)
		draw_rect(Rect2(lg.position + Vector2(0, 10 if bool(lgn[2]) else 0), Vector2(lg.size.x, 10)), ERR_VELO if bool(lgn[4]) else VELO)
		draw_string(f, lg.position + Vector2(8, 14), str(lgn[1]), HORIZONTAL_ALIGNMENT_LEFT, -1, 12, ERR if bool(lgn[4]) else COB)
	if not _sposta.is_empty() and _sposta.get("modo", "") == "carta" and bool(_sposta.mosso):
		var dc := _dim_carta() * 0.8
		var pt: Vector2 = _sposta.pt
		Stile.carta(self, Rect2(pt - dc / 2.0, dc), _sposta.carta, true, 0.85)
		var dove := _zona_in(pt)
		var parente: bool = not dove.is_empty() and (str(dove.get("origine", dove.get("id", ""))) == str(_sposta.da_zona).split("-gruppo-")[0])
		var testo := Lingua.t("Nuovo gruppo") if not parente else (Lingua.t("Rimetti qui") if str(dove.get("id", "")) == str(_sposta.da_zona) else Lingua.t("Aggiungi a %s") % _nome_zona(dove))
		var w2 := f.get_string_size(testo, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x + 18
		Stile._rett(self, Rect2(pt + Vector2(-w2 / 2.0, dc.y / 2.0 + 6), Vector2(w2, 24)), COB, 12)
		draw_string(f, pt + Vector2(-w2 / 2.0 + 9, dc.y / 2.0 + 23), testo, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color.WHITE)


## M40.4: mentre si trascinano zone, quali ne coprono altre (rosse) e quali sono coperte. Il rilascio resta permesso.
func _sovrapposte() -> Dictionary:
	var out := {"trascinate": [], "sotto": []}
	if _sposta.is_empty() or _sposta.get("modo", "") != "gruppo" or not bool(_sposta.get("mosso", true)):
		return out
	var ids: Array = _sposta.ids
	for a in ids:
		if not _rect_zona.has(str(a)):
			continue
		var ra: Rect2 = _rect_disegnato(str(a)).grow(-2)
		for z in aspetto.get("zone", []):
			var id := str(z.get("id", ""))
			if id in ids or not _rect_zona.has(id) or _rect_disegnato(id).size.x <= 20:
				continue
			if ra.intersects(_rect_disegnato(id).grow(-2)):
				if not str(a) in out.trascinate:
					out.trascinate.append(str(a))
				if not id in out.sotto:
					out.sotto.append(id)
	return out


## Zoom, spostamento e doppio clic; poi l'evento con le coordinate del tavolo va a _input_tavolo.
func _gui_input(e: InputEvent) -> void:
	if not _scelta.is_empty() and not disponi and e is InputEventMouse:   # M42.6: la scelta in sovrimpressione prende tutto il tavolo
		_input_scelta(e)
		accept_event()
		return
	if componenti != null and not _lente and e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT and componenti.clic(e.position):
		queue_redraw()   # M57.8c: foglio della plancia e tracciato al telefono
		accept_event()
		return
	if _lente and e is InputEventMouseButton:   # la lightbox: un clic fuori la chiude, sulla plancia non fa niente
		if e.pressed and e.button_index == MOUSE_BUTTON_LEFT and not _rect_lente.has_point(e.position):
			_lente = null
			queue_redraw()
		accept_event()
		return
	if _posti_tav.has("tel") and not disponi and _dettaglio.is_empty() and e is InputEventMouse and _input_telefono(e):   # M63 §4
		accept_event()
		return
	if in_modifica and e is InputEventMouseButton:   # M38: mentre si modifica il dettaglio resta aperto
		accept_event()
		return
	if not _dettaglio.is_empty() and e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT and _rect_gira.has_point(e.position):
		Stile.gira_in_vista(_dettaglio)
		queue_redraw()
		accept_event()
		return
	if not _dettaglio.is_empty() and e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT and _rect_modifica.has_point(e.position):
		modifica_carta.emit(_dettaglio)
		accept_event()
		return
	if not _dettaglio.is_empty() and e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT:
		for verso in _rect_freccia:
			if (_rect_freccia[verso] as Rect2).has_point(e.position):
				_scorri_dettaglio(-1 if verso == "indietro" else 1)
				accept_event()
				return
	if disponi and (e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT or e is InputEventMouseMotion):
		_input_disponi(e)
		accept_event()
		return
	if vista3d:
		_input_tavolo(e)
		return
	if e is InputEventMouseButton and e.pressed and e.button_index in [MOUSE_BUTTON_WHEEL_UP, MOUSE_BUTTON_WHEEL_DOWN]:
		zoom_a(e.position, zoom * (1.15 if e.button_index == MOUSE_BUTTON_WHEEL_UP else 1.0 / 1.15))
		accept_event()
		return
	if _posti_tav.has("tel") and (e is InputEventMagnifyGesture or e is InputEventPanGesture or (e is InputEventScreenDrag and _tocchi.size() == 2)):
		accept_event()   # shortcut: al telefono niente zoom a due dita (i posti sono a scala 1; il comune entra intero nel centro); da fare se un tabellone grande non si legge
		return
	if e is InputEventMagnifyGesture:
		zoom_a(e.position, zoom * e.factor)
		accept_event()
		return
	if e is InputEventPanGesture:
		pan -= e.delta * 12.0
		_limita_pan()
		queue_redraw()
		accept_event()
		return
	# pizzico con due dita (web e tablet)
	if e is InputEventScreenTouch:
		if e.pressed: _tocchi[e.index] = e.position
		else: _tocchi.erase(e.index)
	elif e is InputEventScreenDrag and _tocchi.size() == 2 and _tocchi.has(e.index):
		var altro: Vector2 = _tocchi[_tocchi.keys()[0] if _tocchi.keys()[0] != e.index else _tocchi.keys()[1]]
		var prima := altro.distance_to(_tocchi[e.index])
		_tocchi[e.index] = e.position
		if prima > 10.0:
			zoom_a((altro + e.position) / 2.0, zoom * altro.distance_to(e.position) / prima)
		accept_event()
		return
	if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT and not _sintesi.is_empty() and _rect_puntina.grow(4).has_point(e.position):
		_sintesi.fissata = not bool(_sintesi.get("fissata", false))
		_sintesi.fino = _ora() + 4.0
		queue_redraw()
		accept_event()
		return
	if e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT and zoom > 1.0 and _rect_vista_intera().has_point(e.position) and _dettaglio.is_empty():
		vista_intera()
		return
	var t: InputEvent = e
	if e is InputEventMouse:
		t = e.duplicate()
		t.position = (e.position - pan) / zoom
	# doppio clic su una carta (o un obiettivo): la carta nel dettaglio
	if t is InputEventMouseButton and t.pressed and t.double_click and t.button_index == MOUSE_BUTTON_LEFT:
		for i in range(_posti.size() - 1, -1, -1):
			if _posti[i].has("carta") and _tocca(_posti[i], t.position):
				_apri_dettaglio(i)
				_sopra_carta = {}
				queue_redraw()
				return
	# con lo zoom, tasto centrale o tasto sinistro su un punto vuoto del tavolo: si trascina il tavolo
	if t is InputEventMouseButton and t.button_index in [MOUSE_BUTTON_LEFT, MOUSE_BUTTON_MIDDLE]:
		if t.pressed and zoom > 1.0 and _dettaglio.is_empty() and (t.button_index == MOUSE_BUTTON_MIDDLE or (_luogo_in(t.position).is_empty() and _sopra_carta.is_empty())):
			_pan_da = {"schermo": e.position, "pan": pan}
			return
		if not t.pressed and not _pan_da.is_empty():
			_pan_da = {}
			return
	if e is InputEventMouseMotion and not _pan_da.is_empty():
		pan = _pan_da.pan + (e.position - _pan_da.schermo)
		_limita_pan()
		queue_redraw()
		return
	_input_tavolo(t)

func _input_tavolo(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
		_premuto = {"pos": e.position, "t0": _t} if e.pressed else {}
		if not e.pressed:
			queue_redraw()
	if e is InputEventMouseMotion:
		if not _premuto.is_empty() and (e.position as Vector2).distance_to(_premuto.pos) > 8.0:
			_premuto = {}
		_mouse = e.position
		var conta := -1
		for k in _conte.size():
			if (_conte[k].r as Rect2).has_point(e.position):
				conta = k
		if conta >= 0 or conta != _conta_sopra:
			_conta_sopra = conta
			queue_redraw()
		var sc := {}
		for i in range(_posti.size() - 1, -1, -1):
			if _posti[i].has("carta") and _tocca(_posti[i], e.position):
				sc = _posti[i]
				break
		if sc.is_empty():
			if not _sopra_carta.is_empty():
				_sopra_carta = {}
				queue_redraw()
		elif _sopra_carta.is_empty() or _sopra_carta.carta != sc.carta:
			_sopra_carta = {"carta": sc.carta, "rect": sc.rect, "t0": _t}
		if not _trascina.is_empty():
			_trascina.pos = e.position
			if (e.position as Vector2).distance_to(_trascina.inizio) > 8.0:
				_trascina.mosso = true
			queue_redraw()
		var l := _luogo_in(e.position)
		if l != _sopra:
			_sopra = l
			var su := not l.is_empty() and (_ruolo(l) != "" or str(l.get("zona", "")) == "__plancia")
			mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND if su else Control.CURSOR_ARROW
			queue_redraw()
		if l.is_empty():   # sulla plancia disegnata il puntatore dice che si apre in grande
			mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND if _plancia_sotto(e.position) else Control.CURSOR_ARROW
	elif e is InputEventMouseButton and e.pressed and not _dettaglio.is_empty():
		_dettaglio = {}
		queue_redraw()
		return
	elif e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
		if e.pressed and (_guarda >= 0 or _apri_sacchetto != ""):
			_guarda = -1
			_apri_sacchetto = ""
			queue_redraw()
			return
		var l := _luogo_in(e.position)
		if e.pressed:
			if str(l.get("zona", "")) == "__plancia":
				_guarda = int(l.indice)
				Suoni.suona("plancia-apre")
				queue_redraw()
				return
			var pl := _plancia_sotto(e.position)
			if pl:
				_lente = pl
				queue_redraw()
				return
			if l.has("quadrante") and attivo:
				for m in legali:
					if str(m.get("zona", "")) == str(l.zona) and bool(m.get("angolo", false)):
						var e2: Dictionary = {}
						for x in _posti:
							if x.luogo == l:
								e2 = x
						var cq: Vector2 = e2.get("centro", e.position)
						var m2: Dictionary = m.duplicate()
						m2["valore"] = int(round(rad_to_deg((e.position - cq).angle()) + 180.0)) % 360
						mossa_scelta.emit(m2)
						return
			if str(l.get("zona", "")) == "__clessidra":
				_gira_clessidra(str(l.id))
				return
			if not attivo or in_evento():
				return
			var meta := _meta_tocco(l) if _ruolo(l) == "mossa" else ""
			if _ruolo(l) == "sorgente":
				_scelto = l
				_trascina = {"inizio": e.position, "pos": e.position, "mosso": false}
			elif meta != "":   # M57.8c: una carta a tocco si può anche trascinare sulla zona dove la mossa la mette
				_scelto = l
				_trascina = {"inizio": e.position, "pos": e.position, "mosso": false, "meta": meta, "luogo": l}
			else:
				_scegli(l)
			queue_redraw()
		elif not _trascina.is_empty():
			# rilascio: se il pezzo è stato trascinato, va dove lo lasci (o torna a posto)
			var mosso := bool(_trascina.mosso)
			var tr := _trascina
			_trascina = {}
			if tr.has("meta"):   # un tocco, o lasciata sulla meta: la mossa; altrove torna in mano
				_scelto = {}
				var rm = componenti.rect_zona(str(tr.meta)) if componenti != null else null
				var rz: Rect2 = rm if rm != null else _rect_zona.get(tr.meta, Rect2())
				if not mosso or rz.grow(24).has_point(Transform2D(0.0, Vector2(zoom, zoom), 0.0, pan).affine_inverse() * e.position):
					_scegli(tr.luogo)
				else:
					rifiutata.emit()
			elif mosso:
				if _ruolo(l) == "meta":
					_scegli(l)
				else:
					_scelto = {}
					rifiutata.emit()
			queue_redraw()
	elif e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_RIGHT:
		# tasto destro su una carta: la carta nel dettaglio
		for i in range(_posti.size() - 1, -1, -1):
			if _posti[i].has("carta") and _tocca(_posti[i], e.position):
				_apri_dettaglio(i)
				_sopra_carta = {}
				queue_redraw()
				return
		var l := _luogo_in(e.position)
		var z: Dictionary = _zone_id.get(str(l.get("zona", "")), {})
		_scelto = {}
		_trascina = {}
		_guarda = -1
		_apri_sacchetto = ""
		match str(z.get("tipo", "")):
			"dadi":
				var dadi = _valore(z)
				if dadi is Array and int(l.indice) < dadi.size():
					modifica_dado.emit(str(z.get("dati", "")), int(l.indice), dadi[int(l.indice)] if dadi[int(l.indice)] is Dictionary else {"valore": dadi[int(l.indice)]})
			"sacchetto":
				_apri_sacchetto = str(z.id)
		queue_redraw()

# ---------- regioni: isole e territori disegnati dalle loro capitali ----------

const COLORI_TERRENI := {"montagna": "#8E8A84", "giungla": "#3E7D3A", "sabbia": "#E2C98A", "palude": "#5E8A7A", "pianura": "#B8C97A", "foresta": "#2F6B3A", "deserto": "#E8C77A", "collina": "#9AAE6A", "lago": "#4A90C2", "citta": "#B5A58A"}

## Regioni (come le terre di Spirit Island o le regioni di Pax Pamir): ogni regione è l'area più vicina al suo punto.
## dati = {"forma": "isola" | "rettangolo", "seme", "regioni": [{x, y, terreno o colore, nome, numero, pezzi, costa}],
## "confini": {"i-j": [pezzi]} (pezzi sul confine tra due regioni, come le strade di Pax Pamir)}.
## La mappa la crea genera_isola(rng, tavole) in regole.gd; le regioni si cliccano con {zona, nodo: i}.
func _regioni(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var dati: Dictionary = v if v is Dictionary else {}
	var regioni: Array = dati.get("regioni", [])
	var tot := Vector2(float(z.get("larghezza", 0.6)) * size.x, float(z.get("altezza", 0.6)) * size.y)
	var o := p - tot / 2
	var isola := str(dati.get("forma", z.get("forma", "isola"))) == "isola"
	var chiave := "%s|%s|%s" % [str(tot), str(o), JSON.stringify(regioni.map(func(r): return [r.x, r.y])) + str(dati.get("seme", 0)) + str(isola)]
	if not _cache_regioni.has(id) or _cache_regioni[id].chiave != chiave:
		_cache_regioni[id] = {"chiave": chiave, "poli": _calcola_regioni(regioni, o, tot, isola, int(dati.get("seme", 0)))}
	var poli: Array = _cache_regioni[id].poli
	if isola:
		_fondo_pieno(Rect2(o, tot).grow(8), Color("#3E6F8E"), 14, z)
		var rng := RandomNumberGenerator.new()
		rng.seed = 5
		for k in 40:   # onde
			var c := o + Vector2(rng.randf(), rng.randf()) * tot
			draw_arc(c, 6, PI * 1.1, PI * 1.9, 6, Color(1, 1, 1, 0.25), 1.5)
	else:
		_fondo_pieno(Rect2(o, tot).grow(8), Color("#6B4A2A"), 10, z)
	var colori: Dictionary = z.get("colori", {})
	var etichette := []   # nomi e coste: targhette disegnate per ultime, sopra frecce e confini
	var rr := minf(tot.x, tot.y) * 0.035
	for i in regioni.size():
		var reg: Dictionary = regioni[i]
		var pol: PackedVector2Array = poli[i] if i < poli.size() else PackedVector2Array()
		if pol.size() < 3:
			continue
		var terreno := str(reg.get("terreno", ""))
		var col := Color(str(reg.get("colore", colori.get(terreno, COLORI_TERRENI.get(terreno, "#C9B48A")))))
		if bool(reg.get("mare", false)) and not reg.has("colore"):
			col = Color("#7FA9C6")   # richiesta 17 (Diplomacy): i mari sono regioni come le altre, in azzurro
		draw_colored_polygon(pol, col)
		_motivo_terreno(pol, terreno, col, i)
		var luogo := {"zona": id, "nodo": i}
		var ruolo := _ruolo(luogo)
		if ruolo != "":
			draw_colored_polygon(pol, Color(Stile.ui.accent, 0.15 + (0.15 if _sopra == luogo else 0.0)))
		draw_polyline(pol + PackedVector2Array([pol[0]]), Stile.ui.accent if ruolo != "" else Color("#2A1D12", 0.85), 3.0 if ruolo != "" else 2.0, true)
		var c := o + Vector2(float(reg.x), float(reg.y)) * tot
		var etich := str(reg.get("nome", reg.get("numero", "")))
		if etich != "":
			etichette.append([c + Vector2(0, -rr * 1.9), etich])
		# le coste doppie (Spagna costa nord / costa sud): una targhetta per costa, verso il suo lato
		var coste: Dictionary = reg.get("coste", {})
		for cs in coste:
			var dir := Vector2(coste[cs][0], coste[cs][1]) if coste[cs] is Array else Vector2.ZERO
			etichette.append([c + dir * minf(tot.x, tot.y) * 0.1, Lingua.t("costa %s") % str(cs)])
		var pz: Array = reg.get("pezzi", [])
		for k in pz.size():
			var off := Vector2((k - (pz.size() - 1) / 2.0) * rr * 2.2, rr * 0.9)
			_pz(c + off, rr, pz[k], false, luogo)
		var box := Rect2(pol[0], Vector2.ZERO)
		for q in pol:
			box = box.expand(q)
		_posti.append({"luogo": luogo, "rect": box, "poli": pol})
	# pezzi sui confini (strade, muri, eserciti in movimento)
	var confini: Dictionary = dati.get("confini", {})
	for k in confini:
		var ij := str(k).split("-")
		if ij.size() != 2 or int(ij[0]) >= regioni.size() or int(ij[1]) >= regioni.size():
			continue
		var a := o + Vector2(float(regioni[int(ij[0])].x), float(regioni[int(ij[0])].y)) * tot
		var b := o + Vector2(float(regioni[int(ij[1])].x), float(regioni[int(ij[1])].y)) * tot
		var m := a.lerp(b, 0.5)
		var pz: Array = confini[k]
		for q in pz.size():
			var p2: Dictionary = (pz[q] as Dictionary).duplicate()
			if not p2.has("angolo"):
				p2["angolo"] = rad_to_deg((b - a).angle()) + 90.0
			_pz(m + (b - a).normalized() * (q - (pz.size() - 1) / 2.0) * 14.0, minf(tot.x, tot.y) * 0.03, p2, false, {"zona": id, "lato": str(k)})
	# richiesta 17 (Diplomacy): le frecce degli ordini dopo la risoluzione. ordini: [{da, a, tipo, esito, giocatore}]:
	# muovi = freccia piena, sostieni = tratteggiata verso la regione sostenuta, tieni = anello; fallito = sbiadito con una X
	for od in dati.get("ordini", []):
		if not od is Dictionary or int(od.get("da", -1)) < 0 or int(od.da) >= regioni.size():
			continue
		var col_o := _colore_giocatore(int(od.get("giocatore", 0)))
		var fallito := str(od.get("esito", "")) == "fallito"
		if fallito:
			col_o = Color(col_o, 0.55)
		var a := o + Vector2(float(regioni[int(od.da)].x), float(regioni[int(od.da)].y)) * tot
		a += Vector2(0, rr * 0.9)   # le frecce partono e arrivano all'unità, sotto il nome
		if str(od.get("tipo", "muovi")) == "tieni" or not od.has("a"):
			draw_arc(a, rr * 1.5, 0, TAU, 32, col_o, 3.0, true)
			continue
		var b := o + Vector2(float(regioni[int(od.a)].x), float(regioni[int(od.a)].y)) * tot + Vector2(0, rr * 0.9)
		var dir := (b - a).normalized()
		var a2 := a + dir * rr * 1.4
		var b2 := b - dir * (rr * 1.4 + 12)
		if str(od.get("tipo", "")) == "sostieni":
			var t := 0.0
			var lung := a2.distance_to(b2)
			while t < lung:
				draw_line(a2 + dir * t, a2 + dir * minf(t + 9, lung), col_o, 3.0, true)
				t += 15
		else:
			draw_line(a2, b2, Color(0, 0, 0, 0.35), 6.0, true)
			draw_line(a2, b2, col_o, 4.0, true)
		draw_colored_polygon(PackedVector2Array([b2 + dir * 12, b2 + dir.orthogonal() * 8, b2 - dir.orthogonal() * 8]), col_o)
		if fallito:
			var m2 := a2.lerp(b2, 0.5)
			for d in [Vector2(1, 1), Vector2(1, -1)]:
				draw_line(m2 - d * 7, m2 + d * 7, Color("#0B0B0C"), 3.0, true)
	for e in etichette:
		_tag(e[0], e[1], f)
	_rect_zona[id] = Rect2(o, tot)

## I poligoni delle regioni: si parte dalla forma (isola dal contorno frastagliato o rettangolo) e la si taglia con
## i semipiani tra ogni coppia di punti (diagramma di Voronoi).
func _calcola_regioni(regioni: Array, o: Vector2, tot: Vector2, isola: bool, seme: int) -> Array:
	var forma := PackedVector2Array()
	if isola:
		var rng := RandomNumberGenerator.new()
		rng.seed = seme
		var fase := [rng.randf() * TAU, rng.randf() * TAU, rng.randf() * TAU]
		for k in 72:
			var a := TAU * k / 72
			var rumore := 1.0 + 0.07 * sin(a * 3 + fase[0]) + 0.05 * sin(a * 7 + fase[1]) + 0.03 * sin(a * 13 + fase[2])
			forma.append(o + tot / 2 + Vector2(cos(a) * tot.x * 0.47, sin(a) * tot.y * 0.46) * rumore)
	else:
		forma = PackedVector2Array([o, Vector2(o.x + tot.x, o.y), o + tot, Vector2(o.x, o.y + tot.y)])
	var centri := regioni.map(func(r): return o + Vector2(float(r.x), float(r.y)) * tot)
	var grande := (tot.x + tot.y) * 4.0
	var out := []
	for i in centri.size():
		var pol := forma
		var ci: Vector2 = centri[i]
		for j in centri.size():
			if j == i or pol.size() < 3:
				continue
			var cj: Vector2 = centri[j]
			var m := (ci + cj) / 2
			var nrm := (cj - ci).normalized()
			var tan := nrm.orthogonal()
			var semipiano := PackedVector2Array([m + tan * grande, m - tan * grande, m - tan * grande - nrm * grande, m + tan * grande - nrm * grande])
			var tagli := Geometry2D.intersect_polygons(pol, semipiano)
			pol = tagli[0] if tagli.size() else PackedVector2Array()
		out.append(pol)
	return out

## Un motivo leggero che fa riconoscere il terreno anche senza colori (montagne, alberi, dune, canne).
func _motivo_terreno(pol: PackedVector2Array, terreno: String, col: Color, seme: int) -> void:
	var box := Rect2(pol[0], Vector2.ZERO)
	for q in pol:
		box = box.expand(q)
	var rng := RandomNumberGenerator.new()
	rng.seed = seme * 31 + 7
	var segno := col.darkened(0.3)
	for k in int(box.get_area() / 900.0):
		var c := box.position + Vector2(rng.randf(), rng.randf()) * box.size
		if not Geometry2D.is_point_in_polygon(c, pol):
			continue
		match terreno:
			"montagna", "collina":
				draw_colored_polygon(PackedVector2Array([c, c + Vector2(-6, 9), c + Vector2(6, 9)]), segno)
			"giungla", "foresta":
				draw_circle(c, 4, segno)
			"sabbia", "deserto":
				draw_arc(c, 5, PI * 1.15, PI * 1.85, 6, segno, 1.5)
			"palude", "lago":
				draw_line(c, c + Vector2(0, -7), segno, 1.5)
				draw_line(c + Vector2(3, 1), c + Vector2(3, -5), segno, 1.5)

# ---------- ingranaggi che girano (come Tzolk'in) ----------

## dati = {"ruote": [{nome, x, y, raggio, colore, posti: [testo…], pezzi: {"i": pezzo}}], "giro": n}. A ogni giro
## le ruote avanzano di un posto (animate). Un posto si clicca con {zona, slot: "ruota,i"}.
func _ingranaggi(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var dati: Dictionary = v if v is Dictionary else {}
	var ruote: Array = dati.get("ruote", z.get("ruote", []))
	var tot := Vector2(float(z.get("larghezza", 0.6)) * size.x, float(z.get("altezza", 0.6)) * size.y)
	var o := p - tot / 2
	if not _rot_ingranaggi.has(id):
		_rot_ingranaggi[id] = {"ora": float(dati.get("giro", 0)), "meta": float(dati.get("giro", 0))}
	_rot_ingranaggi[id].meta = float(dati.get("giro", 0))
	var giro: float = _rot_ingranaggi[id].ora
	Stile._rett(self, Rect2(o, tot).grow(8), Color(str(z.get("colore", "#3A5A4A"))), 14)
	for w in ruote.size():
		var ru: Dictionary = ruote[w]
		var c := o + Vector2(float(ru.get("x", 0.5)), float(ru.get("y", 0.5))) * tot
		var R := float(ru.get("raggio", 0.18)) * minf(tot.x, tot.y)
		var posti: Array = ru.get("posti", [])
		var n := maxi(1, posti.size())
		var verso := 1.0 if w % 2 == 0 else -1.0
		var ang0 := verso * giro * TAU / n
		var col := Color(str(ru.get("colore", "#C9A86A")))
		# la ruota dentata
		var denti := PackedVector2Array()
		var nd := n * 2
		for k in nd * 2:
			var a := ang0 + TAU * k / (nd * 2)
			var rr := R * (1.0 if k % 2 == 0 else 0.9)
			denti.append(c + Vector2(cos(a), sin(a)) * rr)
		draw_colored_polygon(denti, col.darkened(0.2))
		draw_polyline(denti + PackedVector2Array([denti[0]]), col.darkened(0.5), 2.0, true)
		draw_circle(c, R * 0.78, col)
		draw_circle(c, R * 0.3, col.darkened(0.35))
		_testo_centrato(f, str(ru.get("nome", "")), c + Vector2(0, 5), int(clampf(R * 0.16, 10, 16)), Stile.PIANO_TESTO)
		var pz: Dictionary = ru.get("pezzi", {})
		for i in n:
			var a := ang0 + TAU * i / n - PI / 2
			var q := c + Vector2(cos(a), sin(a)) * R * 0.58
			var rp := R * 0.13
			draw_circle(q, rp, Color("#F4EAD2"))
			draw_arc(q, rp, 0, TAU, 20, col.darkened(0.5), 1.5, true)
			if i < posti.size():
				_testo_centrato(f, str(posti[i]), q + Vector2(0, rp * 0.4), int(rp * 0.9), Stile.CARTA_SCURA)
			var luogo := {"zona": id, "slot": "%d,%d" % [w, i]}
			if pz.has(str(i)):
				_pz(q, rp * 0.9, pz[str(i)], false, luogo, "ruota:%s:%d:%d" % [id, w, i])
			_luce(Rect2(q - Vector2(rp, rp), Vector2(rp, rp) * 2), luogo, rp)
			_posto(luogo, Rect2(q - Vector2(rp, rp), Vector2(rp, rp) * 2))
	_rect_zona[id] = Rect2(o, tot)

# ---------- lati: staccionate, fiumi, muri, porte ----------

## Un lato con un tipo (sugli esagoni e sulle griglie): fiume (blu ondulato, come Scythe), muro, porta (chiusa o
## "aperta": true, come Gloomhaven), tunnel, staccionata (o qualsiasi pezzo con "forma"/"modello").
func _lato_con_tipo(a: Vector2, b: Vector2, d: Dictionary, lato: float) -> void:
	var m := a.lerp(b, 0.5)
	var dir := (b - a).normalized()
	var lun := a.distance_to(b)
	match str(d.get("tipo", "")):
		"fiume":
			var pts := PackedVector2Array()
			for k in 13:
				pts.append(a.lerp(b, k / 12.0) + dir.orthogonal() * sin(k * 1.3) * lato * 0.05)
			draw_polyline(pts, Color("#3E7FB8"), lato * 0.14, true)
			draw_polyline(pts, Color("#8FC3E8"), lato * 0.04, true)
		"muro":
			draw_line(a, b, Color("#1B1512"), lato * 0.14, true)
		"porta":
			draw_line(a, b, Color("#1B1512"), lato * 0.14, true)
			var col := Color("#C9A86A") if bool(d.get("aperta", false)) else Color("#8A5A2B")
			draw_line(m - dir * lun * 0.25, m + dir * lun * 0.25, col, lato * 0.2, true)
			if bool(d.get("aperta", false)):
				draw_line(m - dir * lun * 0.2, m + dir * lun * 0.2, Color("#E9DCC0"), lato * 0.08, true)
		"tunnel":
			draw_circle(m, lato * 0.16, Color("#3A2E24"))
			draw_arc(m, lato * 0.16, PI, TAU, 10, Color("#8A7A5A"), 2.0, true)
		_:
			var p2 := d.duplicate()
			p2.erase("tipo")
			if not p2.has("forma") and not p2.has("modello"):
				p2["forma"] = "strada"
			p2["angolo"] = rad_to_deg(dir.angle())
			_pz(m, lun / 2.9, p2, false, {})

## I lati di una griglia (staccionate e recinti di Agricola, divisori dei roll & write): "lati" = chiave dello stato
## con {"h:x,y" | "v:x,y": pezzo o {"tipo": …}} (nomi in regole.gd: lati_cella, recinti). Un lato si clicca con
## {zona, lato: "h:x,y"}.
func _lati_griglia(z: Dictionary, o: Vector2, lato: float, cols: int, righe: int) -> void:
	var id := str(z.id)
	var occupati = vista.get(str(z.lati), {})
	if not occupati is Dictionary:
		occupati = {}
	for y in righe + 1:
		for x in cols + 1:
			for verso in ["h", "v"]:
				if (verso == "h" and x >= cols) or (verso == "v" and y >= righe):
					continue
				var nome := "%s:%d,%d" % [verso, x, y]
				var a := o + Vector2(x, y) * lato
				var b := a + (Vector2(lato, 0) if verso == "h" else Vector2(0, lato))
				var d = occupati.get(nome)
				if d is Dictionary:
					var d2: Dictionary = d.duplicate()
					if not d2.has("tipo") and not d2.has("forma") and not d2.has("modello"):
						d2["tipo"] = "staccionata"
					_lato_con_tipo(a, b, d2, lato)
				var luogo := {"zona": id, "lato": nome}
				if _ruolo(luogo) != "":
					draw_line(a.lerp(b, 0.12), a.lerp(b, 0.88), Color(Stile.ui.accent, 0.45 + 0.35 * sin(_t * 5.0)), lato * 0.12, true)
					_posto(luogo, Rect2(a.lerp(b, 0.5) - Vector2(lato, lato) * 0.22, Vector2(lato, lato) * 0.44))

# ---------- intenzioni degli avversari e carta ingrandita ----------

## Sopra il luogo di ogni intenzione (o sopra la sua zona) un fumetto con icona e numero: cosa farà l'avversario.
func _disegna_intenzioni(f: Font) -> void:
	for it in intenzioni:
		if not it is Dictionary:
			continue
		var bersaglio := {}
		for k in it:
			if k in _CHIAVI or k == "zona":
				bersaglio[k] = it[k]
		var r := Rect2()
		var trovato := false
		for e in _posti:
			if bersaglio.size() > 1 and _stesso(e.luogo, bersaglio):
				r = e.rect
				trovato = true
				break
		if not trovato:
			if not _rect_zona.has(str(it.get("zona", ""))):
				continue
			r = _rect_zona[str(it.zona)]
		var testo := ("%s %s" % [str(it.get("icona", "")), str(it.get("testo", ""))]).strip_edges()
		var dim := 16
		var w := f.get_string_size(testo, HORIZONTAL_ALIGNMENT_LEFT, -1, dim).x + 18
		var su := 2.0 * sin(_t * 3.0)
		var box := Rect2(Vector2(r.get_center().x - w / 2, r.position.y - 30 + su), Vector2(w, 24))
		var col := Color(str(it.get("colore", "#B03A2E")))
		Stile._rett(self, box, col, 12)
		draw_colored_polygon(PackedVector2Array([Vector2(box.get_center().x - 6, box.end.y), Vector2(box.get_center().x + 6, box.end.y), Vector2(box.get_center().x, box.end.y + 7)]), col)
		draw_string(f, box.position + Vector2(9, 17), testo, HORIZONTAL_ALIGNMENT_LEFT, -1, dim, Stile.PIANO_TESTO)

## M36.3: apre il dettaglio della carta del posto i; le carte della stessa zona, in ordine, si scorrono con le frecce.
signal modifica_carta(carta: Dictionary)   # M38: il designer vuole modificare i dati della carta nel dettaglio
var puo_modificare := false   # M38: solo il designer
var in_modifica := false      # M38: la scheda di modifica è aperta: la carta a sinistra, niente frecce né chiusura
var _rect_modifica := Rect2()
var _rect_gira := Rect2()   # M51.6: "Gira" nel dettaglio di una carta a due facce

func _apri_dettaglio(i: int) -> void:
	var zona = _posti[i].get("zona_disegno", _posti[i].luogo.get("zona", ""))
	_dettaglio_lista = []
	for ps in _posti:
		if ps.has("carta") and ps.get("zona_disegno", ps.luogo.get("zona", "")) == zona:
			_dettaglio_lista.append(ps.carta)
	_dettaglio_i = maxi(0, _dettaglio_lista.find(_posti[i].carta))
	if _dettaglio_lista.is_empty():
		_dettaglio_lista = [_posti[i].carta]
	_dettaglio = _dettaglio_lista[_dettaglio_i]
	_sopra_carta = {}
	queue_redraw()

func _scorri_dettaglio(passo: int) -> void:
	if _dettaglio_lista.size() < 2:
		return
	_dettaglio_i = posmod(_dettaglio_i + passo, _dettaglio_lista.size())
	_dettaglio = _dettaglio_lista[_dettaglio_i]
	queue_redraw()

## La carta nel dettaglio: alta quasi quanto la finestra, al centro, sopra un velo scuro; un clic qualsiasi la chiude.
func _disegna_dettaglio(f: Font) -> void:
	if _dettaglio.is_empty():
		return
	draw_rect(Rect2(Vector2.ZERO, size), Color(0, 0, 0, 0.6))
	var dc := _dim_carta()
	var k := minf(size.y * 0.84 / dc.y, size.x * 0.8 / dc.x)
	var dim := dc * k
	var rc := Rect2((size - dim) / 2 - Vector2(0, 10), dim)
	_rect_freccia = {}
	_rect_modifica = Rect2()
	_rect_gira = Rect2()
	if in_modifica:   # M38: la carta a sinistra, grande; a destra il pannello da 320 px (principale.gd)
		k = minf(size.y * 0.84 / dc.y, (size.x - 344.0 - 48.0) / dc.x)
		dim = dc * k
		rc = Rect2(Vector2((size.x - 344.0 - dim.x) / 2.0, (size.y - dim.y) / 2.0), dim)
		Stile.carta(self, rc, _dettaglio)
		return
	Stile.carta(self, rc, _dettaglio)
	if _dettaglio.get("retro") is Dictionary:   # M51.6: Gira, sotto la carta a sinistra
		var fg := Stile.font_ui(600)
		var wg := 18.0 + fg.get_string_size(Lingua.t("↻  Gira  (F)"), HORIZONTAL_ALIGNMENT_LEFT, -1, 16).x + 18.0
		_rect_gira = Rect2(Vector2(maxf(rc.position.x - wg - 16.0, 16.0), rc.end.y - 44.0), Vector2(wg, 44))
		Stile._rett(self, _rect_gira, Stile.PIANO_TESTO, 12)
		draw_string(fg, _rect_gira.position + Vector2(18, 28), Lingua.t("↻  Gira  (F)"), HORIZONTAL_ALIGNMENT_LEFT, -1, 16, Color("#0B0B0C"))
	var nota := tr("Clic per chiudere")
	if _dettaglio_lista.size() > 1:
		nota = Lingua.t("%d di %d  ·  ‹ › per scorrere  ·  clic fuori per chiudere") % [_dettaglio_i + 1, _dettaglio_lista.size()]
		for verso in ["indietro", "avanti"]:
			var cx := rc.position.x - 44.0 if verso == "indietro" else rc.end.x + 44.0
			var c := Vector2(cx, rc.get_center().y)
			_rect_freccia[verso] = Rect2(c - Vector2(26, 26), Vector2(52, 52))
			draw_circle(c, 26, Color(Stile.PIANO_TESTO, 0.92))
			var d := -1.0 if verso == "indietro" else 1.0
			draw_colored_polygon(PackedVector2Array([c + Vector2(9 * d, 0), c + Vector2(-5 * d, -10), c + Vector2(-5 * d, 10)]), Color("#0B0B0C"))
	draw_string(f, Vector2((size.x - f.get_string_size(nota, HORIZONTAL_ALIGNMENT_LEFT, -1, 14).x) / 2, size.y - 14), nota, HORIZONTAL_ALIGNMENT_LEFT, -1, 14, Color(1, 1, 1, 0.8))
	# M38/M41.4: "Modifica" accanto alla carta, in basso a destra, avorio pieno e grande: si vede anche nell'anteprima rimpicciolita; solo per il designer
	if puo_modificare and (_dettaglio.get("nome") is String or _dettaglio.get("titolo") is String):
		var fm := Stile.font_ui(600)
		var w := 16.0 + 18.0 + 10.0 + fm.get_string_size(Lingua.t("Modifica"), HORIZONTAL_ALIGNMENT_LEFT, -1, 18).x + 18.0
		_rect_modifica = Rect2(Vector2(minf(rc.end.x + 16.0, size.x - w - 16.0), rc.end.y - 48.0), Vector2(w, 48))
		Stile._rett(self, _rect_modifica, Stile.PIANO_TESTO, 12)
		var inchiostro := Color("#0B0B0C")
		var o := _rect_modifica.position + Vector2(16, 14)
		draw_line(o + Vector2(2, 17), o + Vector2(15, 4), inchiostro, 2.4, true)
		draw_line(o + Vector2(13, 1), o + Vector2(18, 6), inchiostro, 2.4, true)
		draw_line(o + Vector2(1, 18), o + Vector2(5, 18), inchiostro, 1.8, true)
		draw_string(fm, _rect_modifica.position + Vector2(44, 31), Lingua.t("Modifica"), HORIZONTAL_ALIGNMENT_LEFT, -1, 18, inchiostro)

## C'è una carta ingrandita sotto il mouse (allora i pannelli sopra il tavolo si nascondono, Design M63).
func _ingrandita_attiva() -> bool:
	return not disponi and not _sopra_carta.is_empty() and _t - float(_sopra_carta.t0) >= 0.35 and _trascina.is_empty()

## La carta sotto il mouse, grande, accanto al puntatore, con la spiegazione delle parole chiave del glossario.
func _disegna_carta_ingrandita(f: Font) -> void:
	if not _ingrandita_attiva():
		return
	var carta: Dictionary = _sopra_carta.carta
	var dc := _dim_carta() * 1.9
	var ms := _mouse * zoom + pan
	var pos := ms + Vector2(24, -dc.y / 2)
	if pos.x + dc.x > size.x - 10:
		pos.x = ms.x - 24 - dc.x
	pos.y = clampf(pos.y, 10, size.y - dc.y - 10)
	Stile.carta(self, Rect2(pos, dc), carta)
	if DisplayServer.is_touchscreen_available():   # M57.8d: col dito il tasto destro non c'è
		return
	var nota := tr("Tasto destro: dettaglio")
	var ln := f.get_string_size(nota, HORIZONTAL_ALIGNMENT_LEFT, -1, 12).x + 14
	var bn := Rect2(Vector2(pos.x + (dc.x - ln) / 2, pos.y + dc.y - 26), Vector2(ln, 20))
	Stile._rett(self, bn, Color(Stile.PIANO_PANNELLO, 0.9), 8)
	draw_string(f, bn.position + Vector2(7, 14), nota, HORIZONTAL_ALIGNMENT_LEFT, -1, 12, Stile.PIANO_TESTO)
	if glossario.is_empty():
		return
	var testo_carta := " ".join([str(carta.get("titolo", "")), str(carta.get("testo", "")), str(carta.get("tipo", "")), str(carta.get("sopra", "")), str(carta.get("sotto", "")), str(carta.get("potenziato", ""))]).to_lower()
	var voci := []
	for parola in glossario:
		if testo_carta.contains(str(parola).to_lower()):
			voci.append("%s: %s" % [parola, glossario[parola]])
	if voci.is_empty():
		return
	var larg := maxf(dc.x, 260.0)
	var testo := "\n".join(voci)
	var alt := f.get_multiline_string_size(testo, HORIZONTAL_ALIGNMENT_LEFT, larg - 20, 14).y + 16
	var box := Rect2(Vector2(pos.x, minf(pos.y + dc.y + 8, size.y - alt - 6)), Vector2(larg, alt))
	Stile._rett(self, box, Color(Stile.PIANO_PANNELLO, 0.94), 10)
	draw_multiline_string(f, box.position + Vector2(10, 20), testo, HORIZONTAL_ALIGNMENT_LEFT, larg - 20, 14, -1, Stile.PIANO_TESTO)

# ---------- mercati speciali ----------

## Mercato a prezzi crescenti (Power Grid, Brass): una fila di caselle con il prezzo, ognuna con "per_casella" posti;
## le risorse disponibili occupano le caselle più care (il mercato si rifornisce da lì), si compra la più economica.
## dati = {"risorsa", "prezzi": [1, 2, …], "per_casella", "disponibili"}; si clicca con {zona, indice: 0} (compra).
func _mercato(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var d: Dictionary = v if v is Dictionary else {}
	var prezzi: Array = d.get("prezzi", [1, 2, 3, 4, 5, 6, 7, 8])
	var per := maxi(1, int(d.get("per_casella", 3)))
	var disp := int(d.get("disponibili", 0))
	var tot_posti := prezzi.size() * per
	var lato := minf(float(z.get("larghezza", 0.5)) * size.x / prezzi.size(), float(z.get("altezza", 0.12)) * size.y)
	var o := p - Vector2(prezzi.size() * lato, lato) / 2
	var rr := lato / (per + 1.5) * 0.55
	for i in prezzi.size():
		var r := Rect2(o + Vector2(i * lato, 0), Vector2(lato, lato)).grow(-2)
		Stile._rett(self, r, Color("#EFE4CC"), 6)
		_testo_centrato(f, str(prezzi[i]), r.position + Vector2(lato / 2, lato * 0.28), int(lato * 0.22), Color("#6B4A2A"))
		for k in per:
			var posto := i * per + k
			var c := r.position + Vector2(lato * (k + 1) / (per + 1), lato * 0.68)
			if posto >= tot_posti - disp:
				Stile.risorsa(self, c, rr, str(d.get("risorsa", "")))
			else:
				draw_arc(c, rr, 0, TAU, 16, Color(0, 0, 0, 0.25), 1.0, true)
	var luogo := {"zona": id, "indice": 0}
	var tutto := Rect2(o, Vector2(prezzi.size() * lato, lato))
	_luce(tutto, luogo, 6)
	_posto(luogo, tutto)
	var et := str(z.get("etichetta", d.get("risorsa", "")))
	if et != "":
		_testo_centrato(f, et, p + Vector2(0, -lato / 2 - 8), 15, Stile.PIANO_TENUE)
	_rect_zona[id] = tutto

## Espositori in cerchio con un'area centrale (Azul): dati = {"dischi": [[pezzi], …], "centro": [pezzi]}. Un pezzo
## di un disco si clicca con {zona, slot: "d,i"}, uno del centro con {zona, slot: "c,i"}.
func _espositori(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var d: Dictionary = v if v is Dictionary else {}
	var dischi: Array = d.get("dischi", [])
	var raggio := minf(float(z.get("larghezza", 0.4)) * size.x, float(z.get("altezza", 0.5)) * size.y) * 0.5
	var rd := raggio * minf(0.28, 1.6 / maxf(1, dischi.size()))
	var rp := rd * 0.26
	for k in dischi.size():
		var a := TAU * k / dischi.size() - PI / 2
		var c := p + Vector2(cos(a), sin(a)) * (raggio - rd)
		draw_circle(c + Vector2(3, 4), rd, Color(0, 0, 0, 0.25))
		draw_circle(c, rd, Color(str(z.get("colore", "#E9DCC0"))))
		draw_arc(c, rd, 0, TAU, 36, Color("#8A6A3A"), 2.0, true)
		var pezzi: Array = dischi[k] if dischi[k] is Array else []
		for i in pezzi.size():
			var q := c + Vector2((i % 2 - 0.5) * rd * 0.75, (i / 2 - 0.5) * rd * 0.75) if pezzi.size() <= 4 else c + Vector2(cos(TAU * i / pezzi.size()), sin(TAU * i / pezzi.size())) * rd * 0.55
			var luogo := {"zona": id, "slot": "%d,%d" % [k, i]}
			_pz(q, rp, pezzi[i], false, luogo)
			_luce(Rect2(q - Vector2(rp, rp) * 1.3, Vector2(rp, rp) * 2.6), luogo, rp)
			_posto(luogo, Rect2(q - Vector2(rp, rp) * 1.3, Vector2(rp, rp) * 2.6))
	var centro: Array = d.get("centro", [])
	var per_riga := maxi(1, ceili(sqrt(float(centro.size()))))
	for i in centro.size():
		var q := p + Vector2((i % per_riga - (per_riga - 1) / 2.0) * rp * 2.6, (i / per_riga - (ceili(float(centro.size()) / per_riga) - 1) / 2.0) * rp * 2.6)
		var luogo := {"zona": id, "slot": "c,%d" % i}
		_pz(q, rp, centro[i], false, luogo)
		_luce(Rect2(q - Vector2(rp, rp) * 1.3, Vector2(rp, rp) * 2.6), luogo, rp)
		_posto(luogo, Rect2(q - Vector2(rp, rp) * 1.3, Vector2(rp, rp) * 2.6))
	_rect_zona[id] = Rect2(p - Vector2(raggio, raggio), Vector2(raggio, raggio) * 2)

# ---------- zone per giochi particolari ----------

## Pile a ventaglio (Innovation): dati = [{carte: […], verso: "" | "sinistra" | "destra" | "su", colore}] — una pila per
## colore; il ventaglio scopre una parte delle carte sotto e il motore conta le icone visibili (icone_visibili).
func _ventaglio(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var pile: Array = v if v is Array else []
	if str(z.get("di", "")) == "io" and v is Array and io < v.size():
		pile = v[io] if v[io] is Array else []
	var dc := _dim_carta() * float(z.get("scala", 0.8))
	var passo := dc.x * 1.6
	var totale := {}
	for i in pile.size():
		var pl: Dictionary = pile[i] if pile[i] is Dictionary else {}
		var carte: Array = pl.get("carte", [])
		var verso := str(pl.get("verso", ""))
		var base := p + Vector2((i - (pile.size() - 1) / 2.0) * passo, 0)
		var off: Vector2 = {"sinistra": Vector2(-dc.x * 0.18, 0), "destra": Vector2(dc.x * 0.42, 0), "su": Vector2(0, -dc.y * 0.2)}.get(verso, Vector2.ZERO)
		for k in carte.size():
			var r := Rect2(base - dc / 2 + off * (k - (carte.size() - 1)), dc)
			var cc: Dictionary = (carte[k] as Dictionary).duplicate() if carte[k] is Dictionary else {"titolo": str(carte[k])}
			if not cc.has("stile"):
				cc["stile"] = "bordi"
			Stile.carta(self, r, cc)
			if k == carte.size() - 1:
				_posto({"zona": id, "indice": i}, r, cc)
				_luce(r, {"zona": id, "indice": i}, 6)
		if verso != "":
			_testo_centrato(f, {"sinistra": "◀", "destra": "▶", "su": "▲"}[verso], base + Vector2(0, dc.y / 2 + 16), 14, Stile.PIANO_TESTO)
		var conta := Regole.icone_visibili(carte, verso)
		for ic in conta:
			totale[ic] = int(totale.get(ic, 0)) + int(conta[ic])
	var testo := "  ".join(totale.keys().map(func(k): return "%s %d" % [k, totale[k]]))
	if testo != "":
		_testo_centrato(f, Lingua.t("Icone visibili:") + " " + testo, p + Vector2(0, -dc.y / 2 - 14), 15, Stile.PIANO_TESTO)
	_rect_zona[id] = Rect2(p - Vector2(passo * maxf(1, pile.size()) / 2, dc.y / 2), Vector2(passo * maxf(1, pile.size()), dc.y))

## Quadrante a semicerchio (Wavelength): dati = {"sinistra", "destra" (gli estremi), "bersaglio": gradi o null se
## nascosto, "lancetta": gradi}; 0° = tutto a sinistra, 180° = tutto a destra. Una mossa {"zona": id, "angolo": true}
## si fa cliccando sul quadrante: arriva alle regole con "valore" = i gradi.
func _quadrante(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var d: Dictionary = v if v is Dictionary else {}
	var R := minf(float(z.get("larghezza", 0.5)) * size.x / 2, float(z.get("altezza", 0.5)) * size.y)
	var c := p + Vector2(0, R / 2)
	var arco := PackedVector2Array([c])
	for k in 61:
		var a := PI + PI * k / 60.0
		arco.append(c + Vector2(cos(a), sin(a)) * R)
	draw_colored_polygon(arco, Color("#1E3A5F"))
	if d.get("bersaglio") != null:
		# fasce del bersaglio: 4 al centro, 3 e 2 ai lati (ogni fascia 6°)
		var b := float(d.bersaglio)
		for fascia in [[2, 15, "#E8B04A"], [3, 9, "#E8742A"], [4, 3, "#C0392B"]]:
			var pts := PackedVector2Array([c])
			for k in 9:
				var a := PI + deg_to_rad(b - fascia[1] + 2.0 * fascia[1] * k / 8.0)
				pts.append(c + Vector2(cos(a), sin(a)) * R * 0.97)
			draw_colored_polygon(pts, Color(fascia[2]))
	else:
		draw_colored_polygon(arco, Color("#2B4E78"))
		_testo_centrato(f, Lingua.t("bersaglio nascosto"), c + Vector2(0, -R * 0.5), 15, Color(1, 1, 1, 0.5))
	draw_polyline(arco.slice(1), Color("#E9DCC0"), 3.0, true)
	var lan := deg_to_rad(float(d.get("lancetta", 90)))
	draw_line(c, c + Vector2(cos(PI + lan), sin(PI + lan)) * R * 0.95, Stile.PIANO_TESTO, 5.0, true)
	draw_circle(c, R * 0.06, Stile.PIANO_TESTO)
	_testo_centrato(f, str(d.get("sinistra", "")), c + Vector2(-R * 0.75, 22), 15, Stile.PIANO_TESTO)
	_testo_centrato(f, str(d.get("destra", "")), c + Vector2(R * 0.75, 22), 15, Stile.PIANO_TESTO)
	_rect_zona[id] = Rect2(c - Vector2(R, R), Vector2(R * 2, R))
	_posti.append({"luogo": {"zona": id, "quadrante": true}, "rect": Rect2(c - Vector2(R, R), Vector2(R * 2, R)), "centro": c})

## La tabella degli elementi (Gloomhaven): dati = {"fuoco": 2, "ghiaccio": 1, …} con 2 forte, 1 calante, 0 spento.
func _elementi(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var d: Dictionary = v if v is Dictionary else {}
	var colori := {"fuoco": "#E8742A", "ghiaccio": "#7FB2D9", "aria": "#C9D6E0", "terra": "#6E9A5A", "luce": "#F2C232", "buio": "#4A3A6A"}
	var r := size.y * float(z.get("dimensione", 0.03))
	var i := 0
	for el in d:
		var c := p + Vector2((i - (d.size() - 1) / 2.0) * r * 2.8, 0)
		var stato := int(d[el])
		var col := Color(str(colori.get(el, "#9A9A9A")))
		draw_circle(c, r, col if stato == 2 else (col.darkened(0.45) if stato == 1 else Color("#2A2D33")))
		draw_arc(c, r, 0, TAU, 24, col.lightened(0.2), 2.0, true)
		if stato == 1:   # calante: metà piena
			draw_arc(c, r * 0.6, PI / 2, PI * 1.5, 12, col, r * 0.5)
		_testo_centrato(f, str(el), c + Vector2(0, r + 16), 12, Stile.PIANO_TENUE)
		i += 1
	_rect_zona[id] = Rect2(p - Vector2(d.size() * r * 1.4, r), Vector2(d.size() * r * 2.8, r * 2))

## Sistemi di pianeti per giocatore attorno a un centro (Cosmic Encounter): dati = {"sistemi": [[{navi: {g: n}}…5]…],
## "warp": {g: n}, "cono": {"verso": [giocatore, pianeta], "navi": {g: n}}}. Pianeta cliccabile {zona, slot: "g,p"}.
func _sistemi(z: Dictionary, v, p: Vector2, f: Font) -> void:
	var id := str(z.id)
	var d: Dictionary = v if v is Dictionary else {}
	var sistemi: Array = d.get("sistemi", [])
	var R := minf(float(z.get("larghezza", 0.6)) * size.x, float(z.get("altezza", 0.8)) * size.y) * 0.42
	var rp := R * 0.09
	var pos_pianeti := {}
	for g in sistemi.size():
		var ag := TAU * g / maxf(1, sistemi.size()) - PI / 2
		var cs := p + Vector2(cos(ag), sin(ag)) * R * 0.75
		var pianeti: Array = sistemi[g]
		for k in pianeti.size():
			var ak := ag + (k - (pianeti.size() - 1) / 2.0) * 0.32
			var q := p + Vector2(cos(ak), sin(ak)) * R * (0.68 + 0.14 * (k % 2))
			pos_pianeti["%d,%d" % [g, k]] = q
			Stile.pezzo(self, q, rp, {"forma": "pianeta", "colore": _colore_giocatore(g).to_html()})
			var navi: Dictionary = pianeti[k].get("navi", {}) if pianeti[k] is Dictionary else {}
			var j := 0
			for chi in navi:
				for n in mini(int(navi[chi]), 4):
					Stile.pezzo(self, q + Vector2(rp * 1.3 + n * rp * 0.25, -rp * 0.6 + j * rp * 0.55), rp * 0.3, {"forma": "cubo", "colore": _colore_giocatore(int(chi)).to_html()})
				if int(navi[chi]) > 4:
					draw_string(f, q + Vector2(rp * 2.5, -rp * 0.4 + j * rp * 0.55), "×%d" % int(navi[chi]), HORIZONTAL_ALIGNMENT_LEFT, -1, 11, Stile.PIANO_TESTO)
				j += 1
			var luogo := {"zona": id, "slot": "%d,%d" % [g, k]}
			_luce(Rect2(q - Vector2(rp, rp) * 1.4, Vector2(rp, rp) * 2.8), luogo, rp)
			_posto(luogo, Rect2(q - Vector2(rp, rp) * 1.4, Vector2(rp, rp) * 2.8))
		_testo_centrato(f, _nome(g), cs + Vector2(cos(ag), sin(ag)) * R * 0.38, 14, _colore_giocatore(g).lightened(0.3))
	# il warp al centro
	draw_circle(p, R * 0.16, Color("#1B1B2E"))
	draw_arc(p, R * 0.16, 0, TAU, 32, Color("#7D4FC4"), 2.0, true)
	var warp: Dictionary = d.get("warp", {})
	var wi := 0
	for chi in warp:
		_testo_centrato(f, "%d" % int(warp[chi]), p + Vector2((wi - (warp.size() - 1) / 2.0) * R * 0.09, 5), 13, _colore_giocatore(int(chi)).lightened(0.3))
		wi += 1
	# il cono: larga alla base, punta sul pianeta bersaglio
	var cono: Dictionary = d.get("cono", {})
	if cono.get("verso") is Array and pos_pianeti.has("%d,%d" % [int(cono.verso[0]), int(cono.verso[1])]):
		var bersaglio: Vector2 = pos_pianeti["%d,%d" % [int(cono.verso[0]), int(cono.verso[1])]]
		var dir := (bersaglio - p).normalized()
		var base := p + dir * R * 0.2
		var punta := bersaglio - dir * rp * 1.3
		draw_colored_polygon(PackedVector2Array([base + dir.orthogonal() * R * 0.14, punta, base - dir.orthogonal() * R * 0.14]), Color("#E2B84A", 0.75))
		var navi_c: Dictionary = cono.get("navi", {})
		var k2 := 0
		for chi in navi_c:
			for n in mini(int(navi_c[chi]), 4):
				Stile.pezzo(self, base + dir * R * 0.08 + dir.orthogonal() * ((k2 + n) - 1.5) * rp * 0.5, rp * 0.28, {"forma": "cubo", "colore": _colore_giocatore(int(chi)).to_html()})
			k2 += int(navi_c[chi])
	_rect_zona[id] = Rect2(p - Vector2(R, R), Vector2(R, R) * 2)
