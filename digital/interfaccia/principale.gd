extends Control
## La versione digitale di un gioco: menu, preparazione del tavolo (da 1 a 20 posti: umani, AI, personas),
## partita (contro l'AI, in locale passandosi il dispositivo, online), fine partita.
## Il gioco si sceglie con --gioco <slug> (cartella res://giochi/<slug>/ con regole.gd e aspetto.json).
## Argomenti: --gioco <slug> · --modo ai|locale|demo|tutorial · --livello facile|normale|difficile · --giocatori N
##            --server <url> · --schermata <file.png> · --componenti <file.png> (M2: le carte del gioco in un foglio)

const Stile = preload("res://interfaccia/stile.gd")
const Lingua = preload("res://interfaccia/lingua.gd")
const Tavolo = preload("res://interfaccia/tavolo.gd")
const Tavolo3D = preload("res://interfaccia/tavolo3d.gd")
const Componenti = preload("res://interfaccia/componenti.gd")   # M57.8c
const Blocco = preload("res://interfaccia/blocco.gd")
const Suoni = preload("res://interfaccia/suoni.gd")   # M77
const Partita = preload("res://nucleo/partita.gd")
const IA = preload("res://nucleo/ia.gd")
const Rete = preload("res://nucleo/rete.gd")
const Regole = preload("res://nucleo/regole.gd")
const Archivio = preload("res://nucleo/archivio.gd")   # M66.1
const COLORI := ["#D64541", "#2E6FD8", "#2E9E5B", "#F2C232", "#7D4FC4", "#EE8A2E", "#1FA6A6", "#C2457A", "#8A6A3A", "#5C6B7A",
	"#9ACD32", "#FF8C69", "#4B6CB7", "#B5651D", "#6A5ACD", "#20B2AA", "#DC143C", "#708090", "#DAA520", "#3CB371"]
const MAX_POSTI := 20
## Personas di riserva, se il gioco non ne ha (le vere arrivano dalla dashboard: persone/ e playtest/persone/).
const PERSONAS_BASE := [
	{"slug": "novizio", "nome": "Novizio", "forza": 0.25, "casualita": 0.4, "rischio": 0.5, "orizzonte_turni": 1},
	{"slug": "esperto-ottimizzatore", "nome": "Esperto ottimizzatore", "forza": 0.95, "casualita": 0.02, "rischio": 0.4, "orizzonte_turni": 0},
	{"slug": "azzardo", "nome": "Amante dell'azzardo", "forza": 0.5, "casualita": 0.15, "rischio": 0.95, "orizzonte_turni": 2},
	{"slug": "prudente", "nome": "Prudente", "forza": 0.6, "casualita": 0.05, "rischio": 0.1, "orizzonte_turni": 3},
	{"slug": "casual-sociale", "nome": "Casual sociale", "forza": 0.35, "casualita": 0.3, "rischio": 0.6, "orizzonte_turni": 1},
	{"slug": "aggressivo", "nome": "Aggressivo", "forza": 0.6, "casualita": 0.1, "rischio": 0.7, "orizzonte_turni": 2, "interazione": 0.95},
	{"slug": "accumulatore", "nome": "Accumulatore", "forza": 0.6, "casualita": 0.05, "rischio": 0.3, "orizzonte_turni": 3, "interazione": 0.2, "accumulo": 0.9},
]

var gioco := ""
var regole
var info := {}
var aspetto := {}
var partita
var modo := "ai"            # ai · locale · online · demo
var livello := "normale"
var _livello_scelto := false   # il livello arriva dalle scelte (menu, --scelte): il link per gli editori non lo cambia
var umani: Array = []       # per ogni posto: true se umano su questo dispositivo
var posti: Array = []       # come è preparato il tavolo: [{tipo: umano|ai, nome, livello, persona}]
var chi_guarda := 0
var rete
var _attesa_ai := false
var _n_cli := 0
var _personas_posti: Array = []   # M20: per ogni posto AI, in ordine, lo slug della persona ("" = AI normale)
var _attesa_scatto := 4.0
var _cli_3d := false   # --3d: parte con il tavolo in 3D

var schermo: Control
var tavolo
var barra_mosse: HFlowContainer
var stato_label: Label
var log_label: RichTextLabel
var punti_box: HBoxContainer
var copertura: Control
var copertura_label: Label
var copertura_bottone: Button   # M63 (richiesta 37 §3): «Sono [nome]»
var copertura_gioco: Label
var riepilogo_box: HBoxContainer
var effetti_box: VBoxContainer
var effetti_testo: RichTextLabel
var annuncio_label: Label     # richiesta 22: cosa sta succedendo, accanto alla pillola "Tocca a …" (era il banner sul tavolo)
var _fondo: ColorRect
var _schermata := ""          # menu · partita · altro: cosa ridisegnare quando si cambia chiaro/scuro
var _t3
var _altro: Button
var _primario_dialogo: Button   # Invio preme il primario del dialogo aperto (senza mostrare l'anello finché non si usa la tastiera)
var _mostra := ""
var _tema_forzato := ""   # --tema <id>: prova un tema visivo su un gioco qualsiasi (schermate)
var breve := {}              # richiesta 24: regole-brevi.json (con "stato" e "dal" messi dal server)
var regolamento := ""        # regolamento.md (la Versione di Reiner), per la scheda "Regolamento"
var originale := {}          # originale.json: il file caricato dal designer (fonti/), per la scheda "Originale"
var _avviso_regole := false
var _annuncio_fermo := 0.0   # fino a quando un avviso importante resta nella riga di stato

var _tut_attivo := false     # la prossima partita è un tutorial (contro l'AI facile)
var _tut: Array = []
var _tut_i := 0
var _tut_pannello: PanelContainer
var _tut_testo: Label
var _tut_avanti: Button
var _era_mio := false
var _sint_chi := -1
var _nomi_posti: Array = []
var _strategie_posti: Array = []
var _riga_posizione: HBoxContainer
var _lato: Control                   # M37.2: la colonna di effetti e cronaca
var _foglio_cronaca: Control          # M57.8d: al telefono in verticale la cronaca è un foglio che sale dal basso
var _pillola_cronaca: Button          # M37.2: "Cronaca ‹" sul tavolo, quando la colonna è chiusa
var _punto_cronaca: Panel
var _righe_viste := 0                 # le voci di cronaca che c'erano alla chiusura (per il punto menta)   # M36.5: il controllo della posizione nel mazzo, accanto alla pillola
var _tuo_testo := ""                 # M31: il testo di "Tocca a te" mostrato; se la fase cambia nel turno si aggiorna   # M36.6: la strategia del gioco scelta per ogni posto AI ("" = nessuna)   # M36.4: il nome che il designer ha dato a ogni posto AI ("" = il nome di base)
# M33.2: la disposizione del tavolo, solo per il designer (finestra aperta dalla dashboard o anteprima con ?designer=1)
var _designer := false
var _partite := ""   # M66.1: la cartella dove archiviare le partite finite (--partite, solo dalla dashboard)
var _g_link := ""   # M70.2: il gioco come lo dice l'indirizzo del link (slug, o id opaco se protetto): va in /api/traccia
var _protetto := false   # M70.3: il gioco è arrivato da un link protetto da password (pacchetto decifrato dalla pagina)
var _registra := false   # M68 (richiesta 39 §4): partita avviata da «Registra una partita» di AI Playtest (--registra, ?registra)
var _bot_disponi: Button
var _zone_prima = []
var _bot_annulla: Button
var _bot_ricomincia: Button
var _velo_disponi: Control
var _fine_box: HBoxContainer
var _barra_azioni: Container   # M35: Fine grande e Annulla modifiche in basso a destra del tavolo
const ICONA_MODIFICA := "<svg xmlns='http://www.w3.org/2000/svg' width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='#0B0B0C' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><rect x='3' y='3' width='7' height='9' rx='1'/><rect x='14' y='3' width='7' height='5' rx='1'/><rect x='14' y='12' width='7' height='9' rx='1'/><rect x='3' y='16' width='7' height='5' rx='1'/></svg>"         # id → [x, y] all'inizio del trascinamento: Annulla ci torna           # M31: di chi è il riassunto che si sta scrivendo (più mosse di fila dello stesso giocatore AI)
var _sint_righe: Array = []
var _bip: AudioStreamPlayer
var _ultima := {}            # per "Ricomincia": modo e posti dell'ultima partita
var _foglietti := 0
var _programmate := {}       # tempo reale: giocatore AI → {mossa, quando, n}
var _link := ""       # M59.7: l'id del link (?link=…); vuoto = nessun tracciamento (dashboard, sviluppo)
var _sessione := ""   # M59.7: casuale a ogni apertura, non identifica l'editore
var _fine_tracciata := false
var _inizio_ms := 0   # M59.7: inizio della partita (il cronometro _tm conta solo col timer visibile)
const ORIGINI_PACCHETTI := []   # M59.2: l'archivio online (es. "https://…"), oltre all'origine della pagina
var radice := "res://giochi/"   # M59: "user://giochi/" quando il gioco arriva da un link (?pacchetto=<url>)

func _ready() -> void:
	Stile.prepara_caratteri()
	Lingua.scegli(OS.get_cmdline_user_args())   # M61.5: prima di costruire l'interfaccia
	set_anchors_preset(Control.PRESET_FULL_RECT)
	get_tree().root.size_changed.connect(_adatta_scala)
	_adatta_scala()
	var args := OS.get_cmdline_user_args()
	_scegli_interfaccia(args)
	Suoni.muto = bool(_interfacce_ricordate().get(MUTO, false))
	add_child(Suoni.new())
	var schermata := ""
	var componenti := ""   # M2: --componenti <file.png> salva un foglio con le carte del gioco ridisegnate
	for i in args.size():
		match args[i]:
			"--gioco": gioco = args[i + 1] if i + 1 < args.size() else ""
			"--modo": modo = args[i + 1] if i + 1 < args.size() else modo
			"--livello": livello = args[i + 1] if i + 1 < args.size() else livello
			"--schermata": schermata = args[i + 1] if i + 1 < args.size() else ""
			"--componenti": componenti = args[i + 1] if i + 1 < args.size() else ""
			"--giocatori": _n_cli = int(args[i + 1]) if i + 1 < args.size() else 0
			"--3d": _cli_3d = true
			"--tema": _tema_forzato = args[i + 1] if i + 1 < args.size() else ""
			"--mostra": _mostra = args[i + 1] if i + 1 < args.size() else ""   # per le schermate: altro (menu ⋯) · fine (dialogo di fine)
			"--attesa": _attesa_scatto = float(args[i + 1]) if i + 1 < args.size() else 4.0
	if gioco == "":
		gioco = await _scarica_pacchetto()
	if gioco == "" and FileAccess.file_exists("res://gioco_predefinito.txt"):
		gioco = FileAccess.get_file_as_string("res://gioco_predefinito.txt").strip_edges()   # scritto prima di esportare per il web
	if gioco == "":
		var tutti := DirAccess.get_directories_at("res://giochi")
		gioco = tutti[0] if tutti.size() else ""
	if not _carica_gioco():
		_errore(tr("Gioco «%s» non trovato o regole con errori.") % gioco)
		if "--componenti" in args:
			get_tree().quit(1)   # l'anteprima della dashboard non resta appesa fino al suo tempo massimo
		return
	_leggi_scelte(args)
	rete = Rete.new()
	add_child(rete)
	for i in args.size():
		if args[i] == "--server" and i + 1 < args.size():
			rete.base = args[i + 1]
	_designer = "--designer" in args
	_registra = "--registra" in args
	var ip := args.find("--partite")
	if ip >= 0 and ip + 1 < args.size():
		_partite = args[ip + 1]
	if OS.has_feature("web"):
		_registra = str(JavaScriptBridge.eval("new URLSearchParams(location.search).has('registra') ? 'si' : ''", true)) == "si"
		_designer = str(JavaScriptBridge.eval("new URLSearchParams(location.search).has('designer') ? 'si' : ''", true)) == "si"   # contesto globale: senza, location non è quella della pagina
	if "--modo" in args:
		_tut_attivo = modo == "tutorial"
		_nuova_partita("ai" if modo == "tutorial" else modo)
	elif OS.has_feature("web") and str(JavaScriptBridge.eval("new URLSearchParams(location.search).get('modo') || ''", true)) == "ai":
		# richiesta del proprietario (2026-12-16): l'editore gioca contro l'AI forte, quella con la politica del gioco
		if not _livello_scelto and "--livello" not in args:
			livello = "difficile"
		_nuova_partita("ai")   # M59.5: «Gioca contro l'AI» dalla pagina di arrivo
	elif _stanza_dal_link() != "":
		_entra_online(_stanza_dal_link(), "")   # M59.6: il link porta la stanza, niente codice da scrivere
	else:
		_menu()
	if schermata != "":
		if _mostra != "":
			await get_tree().create_timer(_attesa_scatto * 0.6).timeout
			if _mostra == "altro" and _altro:
				_apri_altro()
			elif _mostra == "fine" and partita:
				_fine()
			elif _mostra in ["regole", "regolamento", "originale"]:
				_mostra_regole(["regole", "regolamento", "originale"].find(_mostra) if _mostra != "regole" else -1)
		await get_tree().create_timer(_attesa_scatto).timeout
		# M30.4: --zoom <fattore> per le schermate: lo zoom verso il centro del tavolo
		if "--disponi" in args and _designer and _bot_disponi:   # M33.2: la schermata del modo Disponi
			_alterna_disponi()
			await get_tree().process_frame
			if "--dividi" in args:   # M36.7: due carte di una lista in un gruppo nuovo, come con il mouse; poi fuori dalla modifica
				var fatte := 0
				var gruppo_pt := Vector2(tavolo.size.x * 0.42, tavolo.size.y * 0.6)
				for k in tavolo._posti.size():
					var ps: Dictionary = tavolo._posti[k]
					if fatte < 2 and ps.has("carta") and tavolo._divisibile(str(ps.get("zona_disegno", ""))) and not str(ps.zona_disegno).contains("gruppo") and (str(ps.zona_disegno) == "animali" or not tavolo._rect_zona.has("animali")):
						tavolo._lascia_carta({"carta": ps.carta, "da_zona": ps.zona_disegno}, gruppo_pt)
						fatte += 1
						tavolo.queue_redraw()
						await get_tree().process_frame
						await get_tree().process_frame
				if not "--resta" in args:
					_imposta_disponi(false)
				await get_tree().process_frame
			if "--dialogo-disponi" in args:   # la schermata della domanda: una zona spostata, poi Fine
				var z0: Dictionary = aspetto.get("zone", [])[0]
				z0["x"] = float(z0.get("x", 0.5)) + 0.05
				_alterna_disponi()
				await get_tree().process_frame
		if "--cronaca-chiusa" in args:   # M37.2: la schermata con la cronaca chiusa
			_imposta_cronaca(false, false)
			_righe_viste = 0   # per la schermata: il punto delle voci nuove
			_aggiorna_log()
			await get_tree().process_frame
			await get_tree().process_frame
		if "--dettaglio" in args:   # M36.3: la schermata del dettaglio di una carta con le frecce
			for k in tavolo._posti.size():
				if tavolo._posti[k].has("carta"):
					tavolo._apri_dettaglio(k)
					tavolo._scorri_dettaglio(2)
					break
			await get_tree().process_frame
		# M31: --agisci <n> per le schermate: il giocatore umano fa le sue prime n mosse (la prima legale)
		var ia := args.find("--agisci")
		if ia >= 0 and ia + 1 < args.size() and partita:
			for k in int(args[ia + 1]):
				var t: int = partita.di_turno()
				if partita.finita() or not umani[t] or partita.mosse(t).is_empty():
					break
				_mossa_umana(partita.mosse(t)[0], true)
				await get_tree().create_timer(0.6).timeout
		var iz := args.find("--zoom")
		if iz >= 0 and iz + 1 < args.size() and tavolo:
			tavolo.zoom_a(tavolo.size / 2.0, float(args[iz + 1]))
			await get_tree().process_frame
			await get_tree().process_frame
		get_viewport().get_texture().get_image().save_png(schermata)
		get_tree().quit()
	elif componenti != "":
		await get_tree().create_timer(minf(_attesa_scatto, 1.5)).timeout
		await _foglio_componenti(componenti)
		get_tree().quit()

## Chiaro o scuro all'avvio: la scelta dello studio (--interfaccia, o ?interfaccia= nel web) vince; poi quella
## ricordata per questo gioco; poi il sistema.
func _scegli_interfaccia(args: Array) -> void:
	var scelta := ""
	var i := args.find("--interfaccia")
	if i >= 0 and i + 1 < args.size():
		scelta = str(args[i + 1])
	if scelta == "" and OS.has_feature("web"):
		scelta = str(JavaScriptBridge.eval("new URLSearchParams(location.search).get('interfaccia') || ''", true))
	var ricordate := _interfacce_ricordate()
	var g := gioco if gioco != "" else (FileAccess.get_file_as_string("res://gioco_predefinito.txt").strip_edges() if FileAccess.file_exists("res://gioco_predefinito.txt") else "")
	if scelta not in ["chiaro", "scuro"]:
		scelta = str(ricordate.get(g, ""))
	Stile.imposta_scuro(scelta == "scuro" if scelta in ["chiaro", "scuro"] else DisplayServer.is_dark_mode())
	theme = Stile.tema()

const MUTO := " muto"   # accanto agli slug dei giochi in interfaccia.json: con lo spazio non è mai uno slug

func _ricorda(chiave: String, valore) -> void:
	var d := _interfacce_ricordate()
	d[chiave] = valore
	var fa := FileAccess.open("user://interfaccia.json", FileAccess.WRITE)
	if fa:
		fa.store_string(JSON.stringify(d))

func _interfacce_ricordate() -> Dictionary:
	var d = JSON.parse_string(FileAccess.get_file_as_string("user://interfaccia.json")) if FileAccess.file_exists("user://interfaccia.json") else {}
	return d if d is Dictionary else {}

## Chiaro/Scuro dal menu o da ⋯: si ricorda per gioco e ridisegna la cornice (il piano non cambia).
func _cambia_interfaccia(scuro: bool) -> void:
	if scuro == Stile.scuro:
		return
	Stile.imposta_scuro(scuro)
	_ricorda(gioco, "scuro" if scuro else "chiaro")
	theme = Stile.tema()
	if _fondo:
		_fondo.color = Stile.ui.bg
		_vesti_fondo()
	if _t3 and is_instance_valid(_t3):
		_t3.aggiorna_fondo()
	if _schermata == "menu":
		_menu()
	elif _schermata == "partita":
		_aggiorna_punti()
		_aggiorna_log()
		queue_redraw()

## M2: le carte del gioco come le disegna il motore, prese dallo stato della partita appena preparata (le prime
## 8 diverse); se lo stato non ne ha, il mazzo di aspetto.json. Senza carte resta lo scatto del tavolo.
func _foglio_componenti(file: String) -> void:
	var carte := []
	var viste := {}
	var raccogli := func(x, prof: int, f: Callable) -> void:
		if prof > 6 or carte.size() >= 8:
			return
		if x is Dictionary:
			if x.has("titolo") or (x.has("seme") and x.has("valore")):
				var k := JSON.stringify(x)
				if not viste.has(k):
					viste[k] = true
					carte.append(x)
				return
			for v in x.values():
				f.call(v, prof + 1, f)
		elif x is Array:
			for v in x:
				f.call(v, prof + 1, f)
	if partita != null:
		raccogli.call(partita.stato, 0, raccogli)
	if carte.is_empty() and aspetto.get("carte") is Dictionary:
		for c in regole.mazzo():
			raccogli.call(c, 0, raccogli)
	if not carte.is_empty():
		var foglio := Control.new()
		foglio.set_anchors_preset(Control.PRESET_FULL_RECT)
		foglio.draw.connect(func():
			foglio.draw_rect(Rect2(Vector2.ZERO, foglio.size), Stile.FONDO_TAVOLO)
			var n := carte.size()
			var cols := mini(n, 4)
			var righe := ceili(n / 4.0)
			var ch := minf((foglio.size.y - 40) / righe - 16, (foglio.size.x - 40) / cols / 0.64 - 16)
			var cw := ch * 0.64
			var o := (foglio.size - Vector2(cols * (cw + 16), righe * (ch + 16))) / 2
			for i in n:
				Stile.carta(foglio, Rect2(o + Vector2(i % cols, i / cols) * Vector2(cw + 16, ch + 16), Vector2(cw, ch)), carte[i]))
		add_child(foglio)
		for i in 3:
			await RenderingServer.frame_post_draw
	get_viewport().get_texture().get_image().save_png(file)

## M59.0: sul web, ?pacchetto=<url> scarica il gioco come dati ({gioco, file: {percorso: base64}}) in user://giochi/<slug>/;
## regole.gd si compila lì, accanto ad aspetto.json e alle immagini. "" se non c'è pacchetto o non si scarica.
func _scarica_pacchetto() -> String:
	if not OS.has_feature("web"):
		return ""
	var url := str(JavaScriptBridge.eval("(p => p ? new URL(p, location.href).href : '')(new URLSearchParams(location.search).get('pacchetto'))", true))   # contesto globale: location della pagina
	if url == "":
		return ""
	# shortcut: regole.gd del pacchetto è codice che gira nella pagina; basta l'origine fidata finché i pacchetti li
	# pubblichiamo solo noi (dashboard o archivio). Con i pacchetti dei designer servono pacchetti firmati.
	var origine := str(JavaScriptBridge.eval("location.origin", true))
	if not ([origine] + ORIGINI_PACCHETTI).any(func(o): return url.begins_with(str(o) + "/")):
		push_error("Pacchetto rifiutato: %s non viene da un'origine fidata" % url)
		return ""
	# dalla nostra origine solo l'indirizzo dei pacchetti, che il server controlla: /raw darebbe anche i file di un gioco ricevuto
	if url.begins_with(origine + "/") and RegEx.create_from_string("^(/s/[A-Za-z0-9_-]+)?/pacchetto/[^/]+\\.json$").search(url.substr(origine.length()).split("?")[0].split("#")[0]) == null:
		push_error("Pacchetto rifiutato: %s non è l'indirizzo di un pacchetto" % url)
		return ""
	var http := HTTPRequest.new()
	# il corpo si legge a un blocco per frame: con i 64 KB predefiniti un pacchetto da 15 MB chiede ~230 frame (minuti su un telefono lento)
	http.download_chunk_size = 4 * 1024 * 1024
	add_child(http)
	var r: Array = [HTTPRequest.RESULT_CANT_CONNECT, 0, [], PackedByteArray()]
	_fase("gioco", 0)
	# M70.3: link protetto da password: la pagina di arrivo (che ci contiene) ha già scaricato e decifrato il pacchetto.
	# Copiato in un ArrayBuffer di questa finestra: JavaScriptBridge riconosce solo quelli del proprio contesto.
	var chiaro = JavaScriptBridge.eval("(()=>{try{const b=parent!==window&&parent.tabulaPacchettoChiaro;return Object.prototype.toString.call(b)==='[object ArrayBuffer]'?new Uint8Array(b).slice().buffer:null}catch(e){return null}})()", true)
	if chiaro is PackedByteArray and not chiaro.is_empty():
		r = [HTTPRequest.RESULT_SUCCESS, 200, [], chiaro]
		_protetto = true
	elif http.request(url) == OK:
		var esito := []   # la lambda non può riassegnare r: riempie questo
		http.request_completed.connect(func(a, b, c, d): esito.append_array([a, b, c, d]))
		while esito.is_empty():
			if http.get_body_size() > 0:
				_fase("gioco", 100.0 * http.get_downloaded_bytes() / http.get_body_size())
			await get_tree().process_frame
		r = esito
	http.queue_free()
	var p = JSON.parse_string((r[3] as PackedByteArray).get_string_from_utf8()) if r[0] == HTTPRequest.RESULT_SUCCESS and r[1] == 200 else null
	if not (p is Dictionary and p.get("file") is Dictionary):
		push_error("Pacchetto non scaricato: %s (%s, HTTP %s)" % [url, r[0], r[1]])
		_fase("errore", int(r[1]))   # M59.5: la pagina di arrivo mostra l'errore (410 = link disattivato)
		return ""
	var slug := str(p.get("gioco", "gioco")).validate_filename()
	var dir := "user://giochi/".path_join(slug)
	var fatti := 0
	for rel in p.file:
		fatti += 1
		_fase("immagini", 100.0 * fatti / p.file.size())
		if ".." in str(rel) or str(rel).begins_with("/"):
			continue   # il pacchetto scrive solo dentro la sua cartella
		var dest := dir.path_join(str(rel))
		DirAccess.make_dir_recursive_absolute(dest.get_base_dir())
		var fa := FileAccess.open(dest, FileAccess.WRITE)
		if fa:
			fa.store_buffer(Marshalls.base64_to_raw(str(p.file[rel])))
	radice = "user://giochi/"
	Regole.pacchetto = dir.path_join("res")
	_fase("pronto", 100)
	return slug

## M59.6: la stanza scritta nel link (?stanza=ABCD), "" senza.
func _stanza_dal_link() -> String:
	if not OS.has_feature("web"):
		return ""
	var s := str(JavaScriptBridge.eval("new URLSearchParams(location.search).get('stanza') || ''", true)).to_upper()
	return s if s.length() == 4 and s.is_valid_identifier() else ""

## M59.7: un evento del link per la dashboard (aperto, partita, fine, uscita). Solo con l'id del link; niente cookie, niente IP
## (il server non lo salva), niente nomi: i giocatori restano posti. sendBeacon: parte anche se la pagina si chiude.
func _traccia(evento: String, dati := {}) -> void:
	if _link == "":
		return

## M59.7: lo stato che l'evento "uscita" porta con sé (dove si è fermato).
func _stato_traccia() -> void:
	if _link == "" or partita == null:
		return

## M59.7: minuti dall'inizio della partita.
func _minuti() -> float:
	return snappedf((Time.get_ticks_msec() - _inizio_ms) / 60000.0, 0.1)

## M59.1b: la fase del caricamento per la pagina (window.tabulaCaricamento e l'evento "tabula-caricamento", script
## nell'head del preset "Web motore"): motore → avvio → gioco → immagini → pronto, con la percentuale.
func _fase(fase: String, percento: float) -> void:
	JavaScriptBridge.eval("window.tabulaFase && tabulaFase('%s', %d)" % [fase, int(percento)], true)

func _carica_gioco() -> bool:
	var percorso := radice + "%s/regole.gd" % gioco
	if not ResourceLoader.exists(percorso):
		return false
	var s = load(percorso)
	if s == null or not s.can_instantiate():
		return false
	regole = s.new()
	info = regole.info()
	# M61.7: in inglese i testi del gioco da inglese(), e nome, descrizione e regole brevi dai loro campi _en se ci sono
	Lingua.imposta_gioco(regole.inglese() if regole.has_method("inglese") else {})
	if Lingua.straniera():
		for k in ["nome", "descrizione", "regole_brevi"]:
			if str(info.get(k + "_en", "")) != "":
				info[k] = info[k + "_en"]
	Stile.base = radice + "%s/" % gioco   # le immagini di carte e pezzi si cercano qui
	aspetto = JSON.parse_string(FileAccess.get_file_as_string(radice + "%s/aspetto.json" % gioco)) if FileAccess.file_exists(radice + "%s/aspetto.json" % gioco) else {}
	if aspetto == null:
		aspetto = {}
	Suoni.acceso = aspetto.get("audio") is bool and aspetto.audio
	if Lingua.straniera():   # M61.7: i nomi delle zone dal dizionario inglese del gioco (i gruppi fatti a mano no: Disponi li salva interi)
		for z in aspetto.get("zone", []):
			if z is Dictionary and not z.has("origine"):
				for k in ["etichetta", "titolo"]:
					if z.get(k) is String:
						z[k] = Lingua.g(z[k])
	var a_dati: bool = aspetto.get("caselle") is Array or (aspetto.get("partita") is Dictionary and str(aspetto.partita.get("tipo", "")) == "carte")
	if a_dati and not aspetto.has("zone") and regole.has_method("zone_caselle"):   # M13, M81.4: un gioco fatto solo di caselle o di carte a dati
		aspetto["zone"] = regole.zone_caselle(aspetto)
	Stile.risorse = aspetto.get("risorse", {})
	# "carte": {"mazzo": "<id>"} prende il mazzo dal catalogo (componenti/mazzi/mazzi.json); i campi scritti a mano vincono
	var carte_cfg: Dictionary = regole.carte_complete(aspetto.get("carte", {})) if aspetto.get("carte") is Dictionary else {}
	Stile.stile_carte = str(carte_cfg.get("stile", "classica"))
	Stile.carte_finite = bool(carte_cfg.get("finite", false))
	Stile.carte_a_dati = aspetto.get("partita") is Dictionary and str(aspetto.partita.get("tipo", "")) == "carte" and not carte_cfg.has("stile")
	var semi_g: Array = aspetto.partita.get("mazzo", {}).get("semi", {}).keys() if Stile.carte_a_dati and aspetto.partita.get("mazzo") is Dictionary and aspetto.partita.mazzo.get("semi") is Dictionary else []
	Stile.semi_tradizionali = semi_g.all(func(s): return Stile.SEMI_NAP.has(s)) or semi_g.all(func(s): return Stile.SEMI_FR.has(s))
	var dorso_dati = carte_cfg.get("dorso", {})
	# "dorso": "asset/carte/dorso.png" (mazzi-digitali.md) vale come {"immagine": …}
	Stile.dorso = {"immagine": dorso_dati} if dorso_dati is String else (dorso_dati if dorso_dati is Dictionary else {})
	Stile.base_carte = str(carte_cfg.get("base", ""))
	Stile.zone_carte = carte_cfg.get("zone", {}) if carte_cfg.get("zone") is Dictionary else {}
	# il tema visivo veste il tavolo; gli asset del designer (dorso, immagini delle risorse) vincono sempre
	Stile.tema_visivo = _tema_forzato if _tema_forzato != "" else str(aspetto.get("tema", ""))
	_carica_voce_tema()
	Stile.scegli_veste(_testo_di(aspetto.get("interfaccia")), _testo_di(aspetto.get("materiale")))   # M76: prima di qui il gioco non c'è ancora
	theme = Stile.tema()
	if Stile.tema_visivo != "":
		if str(Stile.dorso.get("immagine", "")) == "" and Stile.da_tema("dorso.png"):
			Stile.dorso = Stile.dorso.duplicate()
			Stile.dorso["immagine"] = Stile.percorso_tema("dorso.png")
		Stile.risorse = Stile.risorse.duplicate(true)
		for k in Stile.risorse:
			var ris: Dictionary = Stile.risorse[k]
			var seg := Stile.percorso_tema("ritagli/segnalini-%s.png" % str(ris.get("segnalino", k)))
			if str(ris.get("immagine", "")) == "" and seg != "" and (FileAccess.file_exists(Regole.risolvi(seg)) or ResourceLoader.exists(seg)):
				ris["immagine"] = seg
	var fb := radice + "%s/regole-brevi.json" % gioco
	var b = JSON.parse_string(FileAccess.get_file_as_string(fb)) if FileAccess.file_exists(fb) else null
	breve = b if b is Dictionary else {}
	var fr := radice + "%s/regolamento.md" % gioco
	regolamento = FileAccess.get_file_as_string(fr) if FileAccess.file_exists(fr) else ""
	var fo := radice + "%s/originale.json" % gioco
	var oj = JSON.parse_string(FileAccess.get_file_as_string(fo)) if FileAccess.file_exists(fo) else null
	originale = oj if oj is Dictionary else {}
	get_window().title = "Mintboard · %s" % info.get("nome", gioco)   # M16: il titolo della finestra (la proprietà del Window, che vince sul nome del progetto)
	return true

func _min_max() -> Vector2i:
	if not info.get("giocatori") is Dictionary:
		return Vector2i(2, 4)   # M19.1: il regolamento non lo dice, 2-4 (scritto accanto al selettore)
	var gi: Dictionary = info.get("giocatori", {})
	var mn := clampi(int(gi.get("min", 2)), 1, MAX_POSTI)
	return Vector2i(mn, clampi(int(gi.get("max", mn)), mn, MAX_POSTI))

func _pulisci() -> void:
	for c in get_children():
		if c != rete and c != Suoni.nodo:
			remove_child(c)
			c.queue_free()

## Un campo dell'aspetto che dev'essere un testo: tutto il resto vale come assente.
static func _testo_di(v) -> String:
	return v if v is String else ""

func _sfondo() -> void:
	_fondo = ColorRect.new()
	_fondo.color = Stile.ui.bg
	_fondo.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(_fondo)
	_vesti_fondo()

## M76: la trama della veste (o il materiale) sopra il colore piatto, ripetuta.
func _vesti_fondo() -> void:
	for c in _fondo.get_children():
		c.queue_free()
	var tex := Stile.fondo()
	if tex:
		var tr := TextureRect.new()
		tr.texture = tex
		tr.stretch_mode = TextureRect.STRETCH_TILE
		tr.set_anchors_preset(Control.PRESET_FULL_RECT)
		tr.mouse_filter = Control.MOUSE_FILTER_IGNORE
		_fondo.add_child(tr)

## Sul fondo con la trama il testo sta sempre su un pannello: lo mette attorno al contenitore dato, o niente se il fondo è piatto.
func _su_pannello(padre: Container, dentro: Control, margine: int) -> void:
	if Stile.fondo() == null:
		padre.add_child(dentro)
		return
	var fuori := MarginContainer.new()
	fuori.size_flags_horizontal = dentro.size_flags_horizontal
	for lato in ["left", "top", "right", "bottom"]:
		fuori.add_theme_constant_override("margin_" + lato, margine)
	var p := PanelContainer.new()
	p.theme_type_variation = "Sollevato"
	padre.add_child(fuori)
	fuori.add_child(p)
	p.add_child(dentro)

func _errore(t: String) -> void:
	_pulisci()
	_sfondo()
	var c := CenterContainer.new()
	c.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(c)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 14)
	c.add_child(v)
	Stile.etichetta(v, t, 22)
	if regole != null:
		Stile.bottone(v, "Torna al menu", _menu)

func _centro() -> VBoxContainer:
	_pulisci()
	_sfondo()
	_schermata = "altro"
	var c := CenterContainer.new()
	c.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(c)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 14)
	v.custom_minimum_size = Vector2(minf(560, get_viewport_rect().size.x - 40), 0)   # richiesta 34 §6: 20 px di margine sul telefono
	_su_pannello(c, v, 12)
	return v

# ---------- menu ----------

## M36.5 (Design): "Rimetti la carta:" · [−] n [+] · di N · In cima · In fondo · Rimetti, su una riga accanto alla pillola.
func _crea_riga_posizione(di_posizione: Array, massimo: int) -> void:
	var bh := stato_label.get_parent().get_parent()
	_riga_posizione = HBoxContainer.new()
	_riga_posizione.add_theme_constant_override("separation", 8)
	_riga_posizione.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	bh.add_child(_riga_posizione)
	bh.move_child(_riga_posizione, stato_label.get_parent().get_index() + 1)
	annuncio_label.text = ""   # niente "scegli sul tavolo": si sceglie qui
	var testo := "Rimetti"
	for m in di_posizione:   # il testo della mossa "… in cima", senza "in cima"
		if int(m.posizione) == 0:
			testo = str(m.get("testo", "Rimetti in cima")).trim_suffix(" in cima")
	Stile.etichetta(_riga_posizione, "%s:" % testo, 14).size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var valore := [1]
	var num := Stile.etichetta(_riga_posizione, "1", 15, null, "Mono")
	var meno := Stile.bottone(_riga_posizione, "−", func(): valore[0] = maxi(1, valore[0] - 1); num.text = str(valore[0]), "Ghost")
	var piu := Stile.bottone(_riga_posizione, "+", func(): valore[0] = mini(massimo + 1, valore[0] + 1); num.text = str(valore[0]), "Ghost")
	for b in [meno, piu]:
		b.custom_minimum_size = Vector2(32, 32)
	num.custom_minimum_size.x = 28
	num.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	num.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	_riga_posizione.move_child(num, meno.get_index())   # [−] n [+]: tolto num, l'indice di meno è quello dopo meno
	Stile.etichetta(_riga_posizione, tr("di %d") % (massimo + 1), 13, null, "Attenuato").size_flags_vertical = Control.SIZE_SHRINK_CENTER
	Stile.bottone(_riga_posizione, "In cima", func(): valore[0] = 1; num.text = "1", "Ghost")
	Stile.bottone(_riga_posizione, "In fondo", func(): valore[0] = massimo + 1; num.text = str(massimo + 1), "Ghost")
	Stile.bottone(_riga_posizione, "Rimetti", func():
		for m in di_posizione:
			if int(m.posizione) == valore[0] - 1:
				_mossa_umana(m)
				return, true)

## M37.2 (Design): "Cronaca ‹" in alto a destra del tavolo, con un punto menta da 8 px se arrivano voci nuove.
func _crea_pillola_cronaca() -> void:
	_pillola_cronaca = Button.new()
	_pillola_cronaca.text = "Cronaca"
	_pillola_cronaca.icon = _icona_freccia(false)
	_pillola_cronaca.icon_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_pillola_cronaca.tooltip_text = "Apri la cronaca"
	_pillola_cronaca.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	_pillola_cronaca.theme_type_variation = "Piccolo"
	_pillola_cronaca.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	_pillola_cronaca.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	_pillola_cronaca.offset_right = -12
	_pillola_cronaca.offset_top = 12
	_pillola_cronaca.visible = false
	_pillola_cronaca.pressed.connect(func(): _imposta_cronaca(true))
	tavolo.add_child(_pillola_cronaca)
	_punto_cronaca = Panel.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Stile.ui.accent
	sb.set_corner_radius_all(4)
	_punto_cronaca.add_theme_stylebox_override("panel", sb)
	_punto_cronaca.set_anchors_preset(Control.PRESET_TOP_RIGHT)   # nell'angolo in alto a destra della pillola
	_punto_cronaca.offset_left = -10
	_punto_cronaca.offset_right = -2
	_punto_cronaca.offset_top = 2
	_punto_cronaca.offset_bottom = 10
	_punto_cronaca.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_punto_cronaca.visible = false
	_pillola_cronaca.add_child(_punto_cronaca)
	if _cronaca_chiusa() or _tel_gioco():   # M57.8d: al telefono il foglio parte chiuso
		_imposta_cronaca.call_deferred(false, false)

## M37.2: apre o chiude la colonna. Chiudendo esce a destra in 200 ms (ease-out) e il tavolo torna alla vista intera.
func _imposta_cronaca(aperta: bool, anima := true) -> void:
	if _foglio_cronaca:   # M57.8d, telefono: il foglio si apre e si chiude, la scelta del desktop resta com'è
		_foglio_cronaca.visible = aperta
		_pillola_cronaca.visible = false
		_righe_viste = (partita.stato.get("log", []) as Array).size() if partita else 0
		return
	_salva_cronaca_chiusa(not aperta)
	_pillola_cronaca.visible = not aperta
	_punto_cronaca.visible = false
	_righe_viste = (partita.stato.get("log", []) as Array).size() if partita else 0
	if aperta:
		_lato.visible = true
		_lato.modulate.a = 1.0
		_lato.custom_minimum_size.x = 336
	elif anima:
		var tw := create_tween().set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_CUBIC)
		tw.tween_property(_lato, "custom_minimum_size:x", 0.0, 0.2)
		tw.parallel().tween_property(_lato, "modulate:a", 0.0, 0.2)
		tw.tween_callback(func(): _lato.visible = false)
	else:
		_lato.visible = false
	if tavolo:
		tavolo.vista_intera.call_deferred()

## M37.2: la freccia della linguetta della cronaca: verso destra (chiude) quando è aperta, verso sinistra (apre) quando è chiusa.
func _icona_freccia(verso_destra: bool) -> Texture2D:
	var d := "M9 6l6 6-6 6" if verso_destra else "M15 6l-6 6 6 6"
	var svg := "<svg xmlns='http://www.w3.org/2000/svg' width='18' height='18' viewBox='0 0 24 24' fill='none' stroke='%s' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'><path d='%s'/></svg>" % ["#EDEDEF" if Stile.scuro else "#0B0B0C", d]
	var img := Image.new()
	if img.load_svg_from_string(svg, 1.0) != OK:
		return null
	return ImageTexture.create_from_image(img)

## M37.2: chiusa o aperta resta per ogni gioco (user://, anche nel web).
func _cronaca_chiusa() -> bool:
	var cfg := ConfigFile.new()
	cfg.load("user://interfaccia.cfg")
	return bool(cfg.get_value("cronaca_chiusa", gioco, false))

func _salva_cronaca_chiusa(chiusa: bool) -> void:
	var cfg := ConfigFile.new()
	cfg.load("user://interfaccia.cfg")
	cfg.set_value("cronaca_chiusa", gioco, chiusa)
	cfg.save("user://interfaccia.cfg")

## M36.4: rinomina un giocatore AI durante la partita; il nome nuovo resta per le partite dopo.
func _rinomina(i: int) -> void:
	var d := AcceptDialog.new()
	d.title = "Nome del giocatore"
	d.ok_button_text = "Salva"
	var ed := LineEdit.new()
	ed.text = str(partita.stato.giocatori[i].nome)
	ed.max_length = 20
	ed.custom_minimum_size.x = 260
	d.add_child(ed)
	add_child(d)
	var salva := func():
		var t := ed.text.strip_edges()
		if t != "":
			partita.stato.giocatori[i]["nome"] = t
			posti[i]["nome"] = t
			var k := i - 1 if modo == "ai" else i
			while _nomi_posti.size() <= k:
				_nomi_posti.append("")
			if k >= 0:
				_nomi_posti[k] = t
			_salva_scelte()
			_aggiorna()
		d.queue_free()
	d.confirmed.connect(salva)
	ed.text_submitted.connect(func(_t): salva.call())
	d.canceled.connect(d.queue_free)
	d.popup_centered()
	ed.grab_focus.call_deferred()
	ed.select_all.call_deferred()

## M20.1: le scelte del menu (giocatori, livello, personas) arrivano da --scelte (JSON codificato come URL) o, nel
## web, da ?scelte= o dal localStorage che l'anteprima della dashboard condivide (stessa origine).
func _leggi_scelte(args: Array) -> void:
	var testo := ""
	var i := args.find("--scelte")
	if i >= 0 and i + 1 < args.size():
		testo = str(args[i + 1]).uri_decode()
	elif OS.has_feature("web"):
		testo = str(JavaScriptBridge.eval("(function(){try{return new URLSearchParams(location.search).get('scelte')||localStorage.getItem('reiner-scelte-%s')||''}catch(e){return ''}})()" % gioco, true))
	var s = JSON.parse_string(testo) if testo != "" else null
	if not s is Dictionary:
		return
	if int(s.get("giocatori", 0)) > 0:
		_n_cli = int(s.giocatori)
	if str(s.get("livello", "")) in ["facile", "normale", "difficile", "personalizzato"]:
		livello = str(s.livello)
		_livello_scelto = true
	if s.get("personas") is Array:
		_personas_posti = (s.personas as Array).map(func(x): return str(x))
	if s.get("nomi") is Array:   # M36.4: i nomi dati ai posti AI
		_nomi_posti = (s.nomi as Array).map(func(x): return str(x))
	if s.get("strategie") is Array:
		_strategie_posti = (s.strategie as Array).map(func(x): return str(x))

## Nel web le scelte restano nel localStorage: Gioca e Apri il link della dashboard le leggono da lì.
func _salva_scelte() -> void:
	if OS.has_feature("web"):
		var j := JSON.stringify({"giocatori": _n_cli, "livello": livello, "personas": _personas_posti, "nomi": _nomi_posti, "strategie": _strategie_posti})
		JavaScriptBridge.eval("try{localStorage.setItem('reiner-scelte-%s', %s)}catch(e){}" % [gioco, JSON.stringify(j)])

## La persona scelta per il k-esimo posto AI, o {} per l'AI normale.
## M44.3 (Design): Personalizzato, una riga per posto AI: il nome (si riscrive, M36.4) e un menu solo con l'archetipo
## (Equilibrato = l'AI base, poi gli archetipi del gioco con la descrizione, poi le personas). Nei cooperativi: "Stile del compagno".
func _posti_su_misura(gruppo: Control, n_ai: int) -> void:
	var archetipi: Array = regole.strategie() if regole.has_method("strategie") else []
	var personas := _personas()
	var coop := bool(regole.info().get("cooperativo", false))
	var griglia := GridContainer.new()
	griglia.columns = 2
	griglia.add_theme_constant_override("h_separation", 10)
	griglia.add_theme_constant_override("v_separation", 8)
	gruppo.add_child(griglia)
	for lista in [_personas_posti, _nomi_posti, _strategie_posti]:
		while lista.size() < n_ai:
			lista.append("")
	for k in n_ai:
		if k == 0:
			Stile.etichetta(griglia, "Stile del compagno" if coop else "Avversari", 16).size_flags_vertical = Control.SIZE_SHRINK_BEGIN
		else:
			griglia.add_child(Control.new())
		var col := VBoxContainer.new()
		col.add_theme_constant_override("separation", 2)
		col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		griglia.add_child(col)
		var riga := HBoxContainer.new()
		riga.add_theme_constant_override("separation", 8)
		col.add_child(riga)
		var pallino := ColorRect.new()
		pallino.color = Color(COLORI[(k + 1) % COLORI.size()])
		pallino.custom_minimum_size = Vector2(12, 12)
		pallino.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		riga.add_child(pallino)
		var nome_ed := LineEdit.new()
		nome_ed.text = str(_nomi_posti[k])
		nome_ed.custom_minimum_size.x = 110
		nome_ed.max_length = 20
		nome_ed.tooltip_text = "Il nome di questo giocatore AI"
		nome_ed.text_changed.connect(func(t): _nomi_posti[k] = t.strip_edges(); _salva_scelte())
		riga.add_child(nome_ed)
		var ob := OptionButton.new()
		ob.fit_to_longest_item = false
		ob.clip_text = true
		ob.custom_minimum_size.x = 160
		ob.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		ob.add_item("Equilibrato")
		var voci: Array = [["", ""]]   # [archetipo, persona] per ogni voce
		for a in archetipi:
			ob.add_item(str(a.get("nome", a.get("id", "?"))))
			ob.set_item_tooltip(ob.item_count - 1, str(a.get("descrizione", "")))
			voci.append([str(a.get("id", "")), ""])
		if not personas.is_empty():
			ob.add_separator("Personas")
			voci.append(["", ""])
			for p in personas:
				ob.add_item(str(p.get("nome", p.get("slug", "?"))))
				voci.append(["", str(p.get("slug", p.get("nome", "")))])
		var sel := 0
		for j in voci.size():
			if (voci[j][0] != "" and voci[j][0] == str(_strategie_posti[k])) or (voci[j][1] != "" and voci[j][1] == str(_personas_posti[k])):
				sel = j
		ob.select(sel)
		riga.add_child(ob)
		var descr := Stile.etichetta(col, "", 13, null, "Attenuato")
		descr.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		descr.custom_minimum_size.x = 280
		var aggiorna := func(j: int):
			var arch := str(voci[j][0])
			descr.text = "L'AI di base, senza uno stile preferito" if j == 0 else (str(archetipi.filter(func(a): return str(a.get("id", "")) == arch)[0].get("descrizione", "")) if arch != "" else "Una persona: gioca con il suo stile")
			nome_ed.placeholder_text = _nome_archetipo(arch, "AI %d" % (k + 1)) if arch != "" else (ob.get_item_text(j) if str(voci[j][1]) != "" else "AI %d" % (k + 1))
		aggiorna.call(sel)
		ob.item_selected.connect(func(j):
			_strategie_posti[k] = str(voci[j][0])
			_personas_posti[k] = str(voci[j][1])
			aggiorna.call(j)
			_salva_scelte())

func _nome_archetipo(id: String, altrimenti: String) -> String:
	for a in (regole.strategie() if regole.has_method("strategie") else []):
		if str(a.get("id", "")) == id:
			return str(a.get("nome", altrimenti))
	return altrimenti

func _persona_posto(k: int) -> Dictionary:
	if k < _personas_posti.size() and _personas_posti[k] != "":
		for p in _personas():
			if str(p.get("slug", p.get("nome", ""))) == _personas_posti[k]:
				return p
	return {}

## M20.3: in una finestra piccola (l'anteprima della dashboard) non si rimpicciolisce: sotto 0,8 si passa a 1:1,
## così testo e controlli restano alle misure dello studio (corpo 13+, Label mono 11+) e il menu scorre.
func _adatta_scala() -> void:
	_scala_schermata()
	if _schermata == "menu":
		_menu.call_deferred()   # stretto: il menu si ridisegna senza l'immagine
	elif _schermata == "partita" and _tel_gioco() != _tel_partita:
		_rifai_partita.call_deferred()

## M57.8d: il telefono girato (o la finestra allargata oltre i 600 px) ricostruisce barra, cronaca e tavolo; la partita resta.
var _tel_partita := false
func _rifai_partita() -> void:
	if _schermata != "partita" or partita == null or _tel_gioco() == _tel_partita:
		return
	_schermo_partita()
	_aggiorna()
	if not _tut.is_empty():
		_passo_tutorial()

## M40.2: la partita si adatta sempre (1600x900, aspect expand: niente tagli); 1:1 solo per il menu, che scorre.
var _in_scala := false
func _scala_schermata() -> void:
	# assegnare content_scale_size emette size_changed, che richiama _adatta_scala (anche di un'altra interfaccia nella
	# stessa finestra, come nel test online): senza questi due controlli è un ciclo infinito
	if _in_scala:
		return
	var w := get_window()
	# sul web la finestra è in pixel fisici: su un telefono a 3x un menu 1:1 avrebbe il testo a un terzo; si ragiona in
	# pixel CSS (devicePixelRatio). Sul desktop screen_get_scale vale 1 su Windows: lì non cambia nulla
	var px := Vector2(w.size) / (maxf(1.0, DisplayServer.screen_get_scale()) if OS.has_feature("web") else 1.0)
	px *= maxf(1.0, 360.0 / px.x)   # richiesta 34 §5: il menu verticale sta in 360 px; sotto, si rimpicciolisce invece di uscire a destra
	var s := minf(px.x / 1600.0, px.y / 900.0)
	var tel := px.x < 600.0 and px.y > px.x   # M57.8d: il telefono in verticale gioca 1:1 in px CSS, come il menu (se no tutto a un terzo)
	var nuova := Vector2i(1600, 900) if (s >= 0.8 or _schermata == "partita") and not tel else Vector2i(px)
	if _schermata == "partita" and not tel and px.y <= 500.0:
		nuova = Vector2i(1000, 560)   # M63 §4 (Design): telefono in orizzontale, nessun testo sotto gli 11 px
	if w.content_scale_size != nuova:
		_in_scala = true
		w.content_scale_size = nuova
		_in_scala = false

## "Tocca a Luca", "Tocca ad Anna": ad davanti a vocale.
static func _tocca(nome: String) -> String:
	if Lingua.de():
		return "Du bist am Zug" if nome == "Du" else "%s ist am Zug" % nome
	if Lingua.en():   # M61.5: «AI 1's turn», «Your turn»
		return "Your turn" if nome == "You" else "%s's turn" % nome
	return ("Tocca ad %s" if nome.substr(0, 1).to_lower() in ["a", "e", "i", "o", "u"] else "Tocca a %s") % nome

func _menu() -> void:
	partita = null
	_pulisci()
	_sfondo()
	_schermata = "menu"
	_scala_schermata()
	var h := HBoxContainer.new()
	h.set_anchors_preset(Control.PRESET_FULL_RECT)
	h.add_theme_constant_override("separation", 0)
	add_child(h)
	# a sinistra l'immagine del gioco: la copertina, o l'ambiente del tema; senza, il marchio grande su fondo incassato
	var arte := Arte.new()
	arte.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var cop := radice + "%s/copertina.png" % gioco
	arte.immagine = Stile.texture(cop) if FileAccess.file_exists(cop) else Stile.da_tema("ambiente.png")
	arte.chip = (tr("Tema: ") + _nome_tema()) if arte.immagine and _nome_tema() != "" else ""
	arte.carte = arte.immagine == null and aspetto.get("carte") is Dictionary
	arte.nome = str(info.get("nome", gioco))
	var ma := MarginContainer.new()
	ma.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	for lato in ["left", "top", "bottom"]:
		ma.add_theme_constant_override("margin_" + lato, 24)
	ma.add_child(arte)
	h.add_child(ma)
	ma.visible = get_viewport_rect().size.x >= 1000   # M20.3: in una finestra stretta resta solo la colonna del menu
	var tel := _menu_verticale()   # richiesta 34 §5: telefono in verticale, una colonna sola con l'immagine in alto
	var alto := 48 if tel else 40   # area di tocco: 44 px almeno sul telefono, 48 il bottone principale
	# a destra la colonna di 560 px
	var col := MarginContainer.new()
	col.custom_minimum_size = Vector2(560, 0)
	if not ma.visible:
		col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		col.custom_minimum_size.x = 0
	col.add_theme_constant_override("margin_left", 64 if ma.visible else 16 if tel else 20)
	col.add_theme_constant_override("margin_right", 64 if ma.visible else 16 if tel else 20)
	col.add_theme_constant_override("margin_top", 72 if ma.visible else 24)
	col.add_theme_constant_override("margin_bottom", 32 if ma.visible else 16)
	if Stile.fondo():   # il pannello ha già il suo margine
		for lato in ["left", "top", "right", "bottom"]:
			col.add_theme_constant_override("margin_" + lato, 16 if ma.visible else 0)
	_su_pannello(h, col, 24 if ma.visible else 8)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 22 if ma.visible else 16)
	if ma.visible:
		col.add_child(v)
	else:   # stretto: la colonna scorre
		var sc := ScrollContainer.new()
		sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
		if tel:   # sul telefono si scorre col dito: la barra toglierebbe margine a destra
			sc.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_SHOW_NEVER
		col.add_child(sc)
		v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		v.size_flags_vertical = Control.SIZE_EXPAND_FILL
		sc.add_child(v)
	if tel:   # l'immagine sale in cima alla colonna: a tutta larghezza, alta al massimo il 38 % dello schermo
		var vp := get_viewport_rect().size
		ma.remove_child(arte)
		arte.custom_minimum_size.y = minf(vp.y * 0.38, (vp.x - 32) * 0.75)
		v.add_child(arte)
	var mm := _min_max()
	var n_txt := (tr("%d giocatori") % mm.x) if mm.x == mm.y else (tr("%d-%d giocatori") % [mm.x, mm.y])
	var durata := str(info.get("durata", ""))
	Stile.etichetta(v, " · ".join([tr("Gioco da tavolo"), n_txt] + ([durata + (" min" if durata.is_valid_int() else "")] if durata != "" else [])).to_upper(), 12, null, "Etichetta")
	var testa := VBoxContainer.new()
	testa.add_theme_constant_override("separation", 12)
	v.add_child(testa)
	var dim_t := 32 if tel else 44
	var titolo := Stile.etichetta(testa, str(info.get("nome", gioco)), dim_t, null, "Titolo")
	titolo.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	# interlinea 1,1 sul titolo su due righe (il font la darebbe intorno a 1,5)
	titolo.add_theme_constant_override("line_spacing", roundi(dim_t * 1.1 - titolo.get_theme_font("font").get_height(dim_t)))
	var d := Stile.etichetta(testa, str(info.get("descrizione", "")), 16, null, "Attenuato")
	d.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	if tel:
		d.max_lines_visible = 3
		d.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	d.custom_minimum_size = Vector2(0, 0)
	d.visible = d.text != ""
	var gruppo := VBoxContainer.new()
	gruppo.add_theme_constant_override("separation", 10)
	v.add_child(gruppo)
	# M19.1: quanti giocatori (i posti in più li prendono le AI); vale per Gioca contro l'AI e per la partita tra AI
	if mm.x < mm.y:
		var riga_n := HBoxContainer.new()
		riga_n.add_theme_constant_override("separation", 10)
		gruppo.add_child(riga_n)
		Stile.etichetta(riga_n, "Giocatori", 16).size_flags_vertical = Control.SIZE_SHRINK_CENTER
		_n_cli = clampi(_n_cli if _n_cli > 0 else mm.x, mm.x, mm.y)
		if mm.y - mm.x <= 5:
			var nn := range(mm.x, mm.y + 1)
			_segmentate(riga_n, nn.map(func(k): return str(k)), _n_cli - mm.x, func(k): _n_cli = nn[k]; _salva_scelte(); _menu.call_deferred())
		else:
			var sp := SpinBox.new()
			sp.min_value = mm.x
			sp.max_value = mm.y
			sp.value = _n_cli
			sp.value_changed.connect(func(x): _n_cli = int(x); _salva_scelte(); _menu.call_deferred())
			riga_n.add_child(sp)
		if not info.get("giocatori") is Dictionary or bool(info.giocatori.get("ipotesi", false)):
			Stile.etichetta(riga_n, "2-4: il regolamento non lo dice", 13, null, "Attenuato").size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var n_ai := clampi(_n_cli if _n_cli > 0 else mm.x, mm.x, mm.y) - 1
	var riga_ai: Container = VBoxContainer.new() if tel else HBoxContainer.new() if ma.visible else HFlowContainer.new()   # stretto: la difficoltà va a capo; telefono: sotto, a tutta larghezza
	riga_ai.add_theme_constant_override("separation", 10)
	riga_ai.add_theme_constant_override("h_separation", 10)
	riga_ai.add_theme_constant_override("v_separation", 8)
	gruppo.add_child(riga_ai)
	var b := Stile.bottone(riga_ai, "Gioca contro l'AI", func(): _nuova_partita("ai"), true)
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.custom_minimum_size.y = alto
	var livelli := ["facile", "normale", "difficile", "personalizzato"]
	var diff := _segmentate(riga_ai, ["Facile", "Normale", "Difficile", "Su misura" if tel else "Personalizzato"], livelli.find(livello), func(k):
		var cambia_righe: bool = (livelli[k] == "personalizzato") != (livello == "personalizzato")
		livello = livelli[k]
		_salva_scelte()
		if cambia_righe:
			_menu.call_deferred())
	if tel:
		_a_tutta_larghezza(diff)
	if livello == "personalizzato" and n_ai > 0:
		_posti_su_misura(gruppo, n_ai)
	var loc := Stile.bottone(gruppo, "Partita in locale · passatevi il dispositivo", _prepara)
	loc.custom_minimum_size.y = 44 if tel else 40
	if tel:
		loc.text = "Partita in locale"
	loc.tooltip_text = "Scegli quanti siete e chi siede a ogni posto: persone, AI o personas"
	gruppo.add_child(HSeparator.new())
	var on := VBoxContainer.new()
	on.add_theme_constant_override("separation", 10)
	if tel:   # «Gioca online ›» apre e chiude il blocco, chiuso all'avvio
		var apri := Stile.bottone(v, "Gioca online", func(): pass, "Ghost")
		apri.alignment = HORIZONTAL_ALIGNMENT_LEFT
		apri.custom_minimum_size.y = 44
		# la stessa › del chiuso, ruotata di 90° quando è aperto (150 ms; ferma con il movimento ridotto)
		var freccia := Label.new()
		freccia.text = "›"
		freccia.mouse_filter = Control.MOUSE_FILTER_IGNORE
		apri.add_child(freccia)
		freccia.add_theme_color_override("font_color", apri.get_theme_color("font_color"))
		freccia.add_theme_font_size_override("font_size", apri.get_theme_font_size("font_size"))
		var metti := func():
			var fs := apri.get_theme_font_size("font_size")
			var w := apri.get_theme_font("font").get_string_size(apri.tr(apri.text), HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x   # il testo tradotto, non quello italiano
			freccia.reset_size()
			freccia.position = Vector2(apri.get_theme_stylebox("normal").content_margin_left + w + 6, (apri.size.y - freccia.size.y) / 2)
			freccia.pivot_offset = freccia.size / 2
		apri.resized.connect(metti)
		apri.pressed.connect(func():
			on.visible = not on.visible
			create_tween().tween_property(freccia, "rotation", PI / 2 if on.visible else 0.0, 0.0 if _movimento_ridotto() else 0.15))
		on.visible = false
	v.add_child(on)
	if not tel:
		Stile.etichetta(on, "ONLINE", 12, null, "Etichetta")
	var r1 := HBoxContainer.new()
	r1.add_theme_constant_override("separation", 10)
	on.add_child(r1)
	var nome := LineEdit.new()
	nome.placeholder_text = "Il tuo nome"
	nome.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	nome.custom_minimum_size.y = 44 if tel else 40
	r1.add_child(nome)
	Stile.bottone(r1, "Crea partita", func(): _crea_online(nome.text if nome.text.strip_edges() != "" else "Giocatore")).custom_minimum_size.y = 44 if tel else 40
	var r2 := HBoxContainer.new()
	r2.add_theme_constant_override("separation", 10)
	on.add_child(r2)
	var codice := LineEdit.new()
	codice.placeholder_text = "Codice"
	codice.theme_type_variation = "Codice"
	codice.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	codice.custom_minimum_size.y = 44 if tel else 40
	r2.add_child(codice)
	Stile.bottone(r2, "Entra", func(): _entra_online(codice.text.strip_edges().to_upper(), nome.text if nome.text.strip_edges() != "" else "Giocatore")).custom_minimum_size.y = 44 if tel else 40
	var altri: Container = HFlowContainer.new() if tel else HBoxContainer.new()   # telefono: affiancati, il terzo va a capo
	altri.add_theme_constant_override("separation", 4)
	altri.add_theme_constant_override("h_separation", 4)
	v.add_child(altri)
	for bb in [Stile.bottone(altri, "Come si gioca", _come_si_gioca, "Ghost"),
			Stile.bottone(altri, "Guarda due AI" if tel else "Guarda due AI che giocano", func(): _nuova_partita("demo"), "Ghost"),
			Stile.bottone(altri, "Tutorial", func(): _tut_attivo = true; _nuova_partita("ai"), "Ghost")]:
		if tel:
			bb.custom_minimum_size.y = 44
	var vuoto := Control.new()
	vuoto.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(vuoto)
	var piede := HBoxContainer.new()
	piede.add_theme_constant_override("separation", 10)
	v.add_child(piede)
	var m := Marchio.new()
	m.custom_minimum_size = Vector2(22, 22)
	m.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	piede.add_child(m)
	var fatto := Stile.etichetta(piede, "Fatto con Mintboard", 13, null, "Tenue")
	fatto.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_segmentate(piede, ["Chiaro", "Scuro"], 1 if Stile.scuro else 0, func(k): _cambia_interfaccia.call_deferred(k == 1))

## Le tab segmentate dello studio (difficoltà, Chiaro/Scuro): fondo incassato, la voce attiva in superficie.
## ⋯: un pannello ancorato sotto il bottone, allineato a destra, a 8 px. Veloce e Vista 3D con l'interruttore,
## Chiaro/Scuro come tab segmentate in fondo.
## M33.2: entra o esce dal modo Disponi. Dentro, il tavolo non prende mosse: si spostano solo le zone.
## M35: la fotografia della disposizione (posizione e misura di ogni zona), per Annulla modifiche e per capire se qualcosa è cambiato.
func _fotografa_zone():
	return (aspetto.get("zone", []) as Array).duplicate(true)

func _annulla_modifiche() -> void:
	var zone: Array = aspetto.get("zone", [])
	zone.clear()
	zone.append_array((_zone_prima as Array).duplicate(true))   # M36.7: anche i gruppi nuovi vanno via
	_imposta_disponi(false)

func _alterna_disponi() -> void:
	if not tavolo.disponi:
		_zone_prima = _fotografa_zone()
		_imposta_disponi(true)
		return
	# Fine: se qualcosa è cambiato, una domanda sola (Design)
	var mosso: bool = _fotografa_zone() != _zone_prima
	if not mosso:
		_imposta_disponi(false)
		return
	_velo_disponi = _dialogo("Salvo questa disposizione per il gioco?", Control.new(), [
		["Torna a disporre", func(): _velo_disponi = null, false, "Ghost", true],
		["Solo per questa partita", func(): _velo_disponi = null; _imposta_disponi(false), false, false],
		["Salva", func(): _velo_disponi = null; _salva_disposizione(); _imposta_disponi(false), true, true]])

func _imposta_disponi(on: bool) -> void:
	tavolo.disponi = on
	_bot_disponi.text = "Fine" if on else "Modifica il tavolo"
	_bot_disponi.theme_type_variation = "PrimarioPiccolo" if on else "Piccolo"
	_bot_disponi.icon = null if on else _icona_modifica()
	if _fine_box:
		_fine_box.visible = on
	for b in [_bot_annulla, _bot_ricomincia]:
		if b:
			b.disabled = on
	var pill := stato_label.get_parent() as PanelContainer
	if on:
		var sb := StyleBoxFlat.new()
		sb.bg_color = Stile.ui.accent
		sb.set_corner_radius_all(99)
		sb.content_margin_left = 14
		sb.content_margin_right = 14
		sb.content_margin_top = 7
		sb.content_margin_bottom = 7
		pill.add_theme_stylebox_override("panel", sb)
		stato_label.text = "Disponi"
		stato_label.add_theme_color_override("font_color", Stile.ui.on_accent)   # M65: sul menta scuro il testo è inchiostro
		# niente mosse evidenziate mentre si dispone: si spostano solo le zone
		tavolo.aggiorna(regole.vista(partita.stato, chi_guarda), [], chi_guarda, false)
		_annuncio_per("", 86400.0)   # M37 (Design): solo la pillola; il suggerimento sul tavolo dice già cosa fare
	else:
		pill.remove_theme_stylebox_override("panel")
		stato_label.remove_theme_color_override("font_color")
		_annuncio_fermo = 0.0   # l'avviso della modifica era fermo per 4 s: si toglie subito
		_annuncio("")
		_aggiorna()
	tavolo.queue_redraw()

func _zone_prima_aggiorna() -> void:
	_zone_prima = _fotografa_zone()

func _icona_modifica() -> Texture2D:
	var img := Image.new()
	if img.load_svg_from_string(ICONA_MODIFICA.replace("#0B0B0C", "#EDEDEF" if Stile.scuro else "#0B0B0C"), 1.0) != OK:
		return null
	return ImageTexture.create_from_image(img)

## M35: il bottone "Modifica il tavolo" (solo il designer) e, sul tavolo, Fine grande con Annulla modifiche.
func _crea_comandi_disponi(ah: Container) -> void:
	_bot_disponi = Stile.bottone(ah, "Modifica il tavolo", _alterna_disponi, "Piccolo")
	_bot_disponi.icon = _icona_modifica()
	_bot_disponi.tooltip_text = "Sposta e ridimensiona zone e componenti del tavolo (solo tu, il designer)"
	# Design: primo a destra, subito prima di Annulla (o di Regole, se Annulla non c'è)
	var prima_di: Control = _bot_annulla if _bot_annulla else null
	if prima_di and prima_di.get_parent() == ah:
		ah.move_child(_bot_disponi, prima_di.get_index())
	_fine_box = HBoxContainer.new()
	_fine_box.add_theme_constant_override("separation", 10)
	_fine_box.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	_fine_box.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	_fine_box.grow_vertical = Control.GROW_DIRECTION_BEGIN
	_fine_box.offset_right = -16
	_fine_box.offset_bottom = -16
	_fine_box.visible = false
	tavolo.add_child(_fine_box)
	var annulla := Stile.bottone(_fine_box, "Annulla modifiche", _annulla_modifiche, "Ghost")
	annulla.custom_minimum_size.y = 44
	# fantasma sul tavolo: testo avorio su un velo scuro, se no sul piano non si legge
	for st in ["normal", "hover", "pressed", "focus"]:
		var sb := StyleBoxFlat.new()
		sb.bg_color = Color(Color("#0B0B0C"), 0.55 if st == "normal" else 0.75)
		sb.set_corner_radius_all(22)
		sb.content_margin_left = 18
		sb.content_margin_right = 18
		if st == "focus":
			sb.draw_center = false
			sb.border_color = Stile.ui.accent
			sb.set_border_width_all(2)
		annulla.add_theme_stylebox_override(st, sb)
	for c in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		annulla.add_theme_color_override(c, Stile.PIANO_TESTO)
	var fine := Stile.bottone(_fine_box, "Fine", _alterna_disponi, true)
	fine.custom_minimum_size = Vector2(110, 44)

## Salva: le posizioni vanno in aspetto.json del gioco (dalla dashboard), e valgono per le partite dopo.
func _salva_disposizione() -> void:
	_zone_prima_aggiorna()
	var zone := {}
	for z in aspetto.get("zone", []):
		var d := {}
		for k in Tavolo.CHIAVI_DISPOSIZIONE:
			if z.has(k):
				d[k] = z[k]
		for k in Tavolo.CHIAVI_VISTA:   # M37: gruppo, blocco e rotazione (null = tolto)
			d[k] = z.get(k)
		zone[str(z.get("id", ""))] = d
	# M36.7: i gruppi fatti a mano vanno salvati interi
	var gruppi: Array = (aspetto.get("zone", []) as Array).filter(func(z): return z.has("origine"))
	_manda_disposizione("POST", {"zone": zone, "gruppi": gruppi})

func _manda_disposizione(metodo: String, dati: Dictionary) -> void:
	var base: String = rete.base
	if OS.has_feature("web"):
		base = str(JavaScriptBridge.eval("location.origin"))
	var h := HTTPRequest.new()
	add_child(h)
	h.request_completed.connect(func(esito, codice, _t, _b):
		_annuncio_per("Disposizione salvata nel gioco" if esito == OK and codice == 200 else "Non riesco a salvare: la dashboard è accesa?", 3.0)
		h.queue_free())
	h.request("%s/api/digital/disposizione?g=%s" % [base, gioco.uri_encode()], ["Content-Type: application/json"], HTTPClient.METHOD_POST if metodo == "POST" else HTTPClient.METHOD_DELETE, JSON.stringify(dati))

func _disposizione_automatica() -> void:
	_manda_disposizione("DELETE", {})
	var tutte: Array = aspetto.get("zone", [])
	for k in range(tutte.size() - 1, -1, -1):   # M36.7: via i gruppi
		if tutte[k].has("origine"):
			tutte.remove_at(k)
	for z in aspetto.get("zone", []):
		if z.get("auto") is Dictionary:
			for k in z.auto:
				if z.auto[k] == null:
					z.erase(k)
				else:
					z[k] = z.auto[k]
			z.erase("auto")
	tavolo.queue_redraw()

func _apri_altro() -> void:
	var pp := PopupPanel.new()
	add_child(pp)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 2)
	v.custom_minimum_size = Vector2(240, 0)
	pp.add_child(v)
	if _foglio_cronaca:   # M57.8d, telefono: i comandi che non stanno nella barra, in colonna
		var tit := Stile.etichetta(v, str(info.get("nome", gioco)), 17, null, "Titolo")
		tit.custom_minimum_size.y = 40
		tit.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
		var voci := [["Regole", _mostra_regole]]
		if modo != "online":
			voci = [["Annulla", _annulla], ["Regole", _mostra_regole], ["Ricomincia", _ricomincia]]
		for vc in voci:   # righe in inchiostro come quelle sotto, non grigie (sembravano spente)
			var b := Button.new()
			b.text = vc[0]
			b.flat = true
			b.alignment = HORIZONTAL_ALIGNMENT_LEFT
			b.custom_minimum_size.y = 44
			b.add_theme_font_size_override("font_size", 14)
			for col in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
				b.add_theme_color_override(col, Stile.ui.ink)
			for st in ["normal", "pressed", "focus"]:
				b.add_theme_stylebox_override(st, StyleBoxEmpty.new())
			var sh := StyleBoxFlat.new()
			sh.bg_color = Stile.ui.sunk
			sh.set_corner_radius_all(8)
			b.add_theme_stylebox_override("hover", sh)
			b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
			b.pressed.connect(func(): pp.hide(); vc[1].call())
			v.add_child(b)
		v.add_child(HSeparator.new())
	var voci_int := [["Veloce", Stile.veloce, func(on): Stile.veloce = on], ["Vista 3D", _t3.attiva, func(on): Stile.vista3d = on; _t3.imposta(on)], ["Timer", _timer_acceso(), func(on): _accendi_timer(on)]]
	if Suoni.acceso:   # M77: il muto di chi gioca, solo se il gioco ha i suoni
		voci_int.insert(2, ["Suoni", not Suoni.muto, func(on): Suoni.muto = not on; _ricorda(MUTO, not on)])
	for voce in voci_int:
		if str(voce[0]) == "Timer":   # M41.1: il Foglietto sta qui, sopra Timer (non più nella barra)
			var bf := Button.new()
			bf.text = "Foglietto"
			bf.icon = _icona_foglietto()
			bf.flat = true
			bf.alignment = HORIZONTAL_ALIGNMENT_LEFT
			bf.custom_minimum_size.y = 36
			bf.tooltip_text = "Un foglietto per scrivere e disegnare"
			bf.add_theme_font_size_override("font_size", 14)
			bf.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
			for st in ["normal", "hover", "pressed", "focus"]:   # allineato a sinistra come le altre righe
				bf.add_theme_stylebox_override(st, StyleBoxEmpty.new())
			bf.pressed.connect(func(): pp.hide(); _nuovo_foglietto())
			v.add_child(bf)
			if _designer:   # M44.4: Insegna alle AI, icona lampadina
				var bi: Button = bf.duplicate(0)   # senza i segnali del Foglietto
				bi.text = "Insegna alle AI"
				bi.icon = _icona_svg("<path d='M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5M9 18h6M10 22h4'/>")
				bi.tooltip_text = "Scrivi un trucco o una strategia: le AI lo imparano"
				bi.pressed.connect(func(): pp.hide(); _apri_insegna())
				v.add_child(bi)
		var riga := HBoxContainer.new()
		riga.custom_minimum_size.y = 36
		v.add_child(riga)
		var l := Stile.etichetta(riga, str(voce[0]), 14)
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		l.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		var sw := Interruttore.new()
		sw.acceso = bool(voce[1])
		sw.cambiato.connect(voce[2])
		riga.add_child(sw)
	var sep := HSeparator.new()
	v.add_child(sep)
	var basso := HBoxContainer.new()
	basso.custom_minimum_size.y = 40
	basso.alignment = BoxContainer.ALIGNMENT_CENTER
	v.add_child(basso)
	var seg := _segmentate(basso, ["Chiaro", "Scuro"], 1 if Stile.scuro else 0, func(k): _cambia_interfaccia.call_deferred(k == 1); pp.hide.call_deferred())
	if _designer:
		Stile.bottone(v, "Torna alla disposizione automatica", func(): _disposizione_automatica(); pp.hide.call_deferred(), "Ghost")
	pp.popup_hide.connect(pp.queue_free)
	pp.reset_size()
	var r := _altro.get_global_rect()
	var dim := pp.get_contents_minimum_size()
	pp.popup(Rect2i(Vector2i(int(r.end.x - dim.x), int(r.end.y + 8)), Vector2i(dim)))

# ---------- M39: il timer della partita (spento di default, acceso dal menu ⋯) ----------
var _tm := {"partita": 0.0, "turno": 0.0, "di": -1, "pausa": false, "finiti": {}}   # finiti: giocatore → [secondi, turni]
var _pill_timer: Button
var _pannello_timer: PopupPanel
var _valori_timer := {}   # le etichette dei valori del pannello aperto
var _timer_mostrato := ""

func _timer_acceso() -> bool:
	var cfg := ConfigFile.new()
	cfg.load("user://interfaccia.cfg")
	return bool(cfg.get_value("timer", "acceso", false))

func _accendi_timer(on: bool) -> void:
	var cfg := ConfigFile.new()
	cfg.load("user://interfaccia.cfg")
	cfg.set_value("timer", "acceso", on)
	cfg.save("user://interfaccia.cfg")
	_azzera_timer()   # acceso, parte subito da zero
	if _pill_timer:
		_pill_timer.visible = on

func _azzera_timer() -> void:
	_tm = {"partita": 0.0, "turno": 0.0, "di": partita.di_turno() if partita else -1, "pausa": false, "finiti": {}}
	_timer_mostrato = ""

func _crea_pillola_timer(padre: Node) -> void:
	_azzera_timer()
	_pill_timer = Button.new()
	_pill_timer.theme_type_variation = "Piccolo"   # secondaria, bordo 1 px
	_pill_timer.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	_pill_timer.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	_pill_timer.tooltip_text = "Timer della partita"
	_pill_timer.add_theme_font_override("font", Stile.font_mono(400))
	_pill_timer.add_theme_font_size_override("font_size", 13)
	_pill_timer.visible = _timer_acceso()
	_pill_timer.pressed.connect(_apri_pannello_timer)
	padre.add_child(_pill_timer)
	var spazio := Control.new()
	spazio.custom_minimum_size.x = 8
	padre.add_child(spazio)
	_ridisegna_timer()

## M41.1: il blocco note da 16 px del menu ⋯.
func _icona_svg(corpo: String) -> Texture2D:
	var col := "#EDEDEF" if Stile.scuro else "#0B0B0C"
	var img := Image.new()
	if img.load_svg_from_string("<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%s' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'>%s</svg>" % [col, corpo], 1.0) != OK:
		return null
	return ImageTexture.create_from_image(img)

# ---------- M44.4: Insegna alle AI ----------
var _ins := {}   # {pannello, messaggi, campo, invia, testo, storia, attesa}

## Il pannello scuro M38, largo 420: il trucco, al massimo 3 domande della chat (ognuna si salta), poi diventa una fonte di strategia.
func _apri_insegna() -> void:
	if is_instance_valid(_ins.get("pannello")):
		return
	var p := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(Color("#0B0B0C"), 0.96)
	sb.set_corner_radius_all(12)
	sb.set_content_margin_all(20)
	p.add_theme_stylebox_override("panel", sb)
	p.anchor_left = 1.0
	p.anchor_right = 1.0
	p.offset_left = -444
	p.offset_right = -24
	p.offset_top = 24
	var velo: ColorRect = null
	if not tavolo._scelta.is_empty():   # un'altra sovrimpressione è aperta: velo 30% e pannello a centro-destra
		velo = ColorRect.new()
		velo.color = Color(0, 0, 0, 0.3)
		velo.set_anchors_preset(Control.PRESET_FULL_RECT)
		tavolo.add_child(velo)
		p.anchor_top = 0.5
		p.anchor_bottom = 0.5
		p.offset_top = 0
		p.grow_vertical = Control.GROW_DIRECTION_BOTH
	tavolo.add_child(p)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 12)
	p.add_child(v)
	var testa := HBoxContainer.new()
	v.add_child(testa)
	var t := Stile.etichetta(testa, "Insegna alle AI", 18, Stile.PIANO_TESTO)
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var chiudi := _bottone_avorio(testa, "Chiudi", false)
	chiudi.pressed.connect(_chiudi_insegna)
	var msg := VBoxContainer.new()
	msg.add_theme_constant_override("separation", 8)
	v.add_child(msg)
	var campo := TextEdit.new()
	campo.placeholder_text = "Scrivi un trucco o una strategia (es. senza gallo, punta agli insetti presto)"
	campo.wrap_mode = TextEdit.LINE_WRAPPING_BOUNDARY
	campo.custom_minimum_size = Vector2(0, 96)
	v.add_child(campo)
	var riga := HBoxContainer.new()
	riga.alignment = BoxContainer.ALIGNMENT_END
	v.add_child(riga)
	var invia := _bottone_avorio(riga, "Invia", true)
	invia.pressed.connect(_invia_insegna)
	_ins = {"pannello": p, "velo": velo, "messaggi": msg, "campo": campo, "invia": invia, "testo": "", "storia": [], "attesa": false}
	campo.grab_focus.call_deferred()

func _chiudi_insegna() -> void:
	if is_instance_valid(_ins.get("pannello")):
		_ins.pannello.queue_free()
	if is_instance_valid(_ins.get("velo")):
		_ins.velo.queue_free()
	_ins = {}

## Un bottone sul pannello scuro: avorio pieno (Invia) o solo testo avorio.
func _bottone_avorio(padre: Control, testo: String, pieno: bool) -> Button:
	var b := Button.new()
	b.text = testo
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	b.custom_minimum_size.y = 36
	for st in ["normal", "hover", "pressed", "focus", "disabled"]:
		var x := StyleBoxFlat.new()
		x.bg_color = Color(Stile.PIANO_TESTO, (0.85 if st == "hover" else 0.4 if st == "disabled" else 1.0)) if pieno else Color(1, 1, 1, 0.08 if st == "hover" else 0.0)
		x.set_corner_radius_all(18)
		x.content_margin_left = 16
		x.content_margin_right = 16
		if st == "focus":
			x.draw_center = false
			x.border_color = Stile.ui.accent
			x.set_border_width_all(2)
		b.add_theme_stylebox_override(st, x)
	for k in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		b.add_theme_color_override(k, Color("#0B0B0C") if pieno else Stile.PIANO_TESTO)
	padre.add_child(b)
	return b

## Il designer parla in una bolla a destra (avorio 12%); la chat risponde a sinistra, senza bolla.
func _messaggio_insegna(testo: String, mio: bool, colore = null) -> Control:
	if not mio:
		var l := Stile.etichetta(_ins.messaggi, testo, 15, colore if colore != null else Stile.PIANO_TESTO)
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.custom_minimum_size.x = 360
		return l
	var bolla := PanelContainer.new()
	bolla.size_flags_horizontal = Control.SIZE_SHRINK_END
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(Stile.PIANO_TESTO, 0.12)
	sb.set_corner_radius_all(12)
	sb.content_margin_left = 12
	sb.content_margin_right = 12
	sb.content_margin_top = 8
	sb.content_margin_bottom = 8
	bolla.add_theme_stylebox_override("panel", sb)
	_ins.messaggi.add_child(bolla)
	var l := Stile.etichetta(bolla, testo, 15, Stile.PIANO_TESTO)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size.x = minf(300.0, l.get_theme_font("font").get_string_size(testo, HORIZONTAL_ALIGNMENT_LEFT, -1, 15).x + 2.0)
	return bolla

func _invia_insegna(salta := false) -> void:
	if _ins.is_empty() or bool(_ins.attesa):
		return
	var testo := str(_ins.campo.text).strip_edges()
	if str(_ins.testo) == "":
		if testo == "":
			return
		_ins.testo = testo
		_messaggio_insegna(testo, true)
	elif not salta:
		if testo == "":
			return
		(_ins.storia as Array).back().risposta = testo
		_messaggio_insegna(testo, true)
	else:
		_messaggio_insegna("Saltata", true)
	_ins.campo.text = ""
	_ins.attesa = true
	_ins.invia.disabled = true
	var pensa := _messaggio_insegna("Ci penso…", false, Color(Stile.PIANO_TESTO, 0.5))
	var base: String = rete.base
	if OS.has_feature("web"):
		base = str(JavaScriptBridge.eval("location.origin", true))
	var h := HTTPRequest.new()
	add_child(h)
	h.request_completed.connect(func(esito, codice, _t, corpo):
		h.queue_free()
		if _ins.is_empty():
			return
		pensa.queue_free()
		_ins.attesa = false
		_ins.invia.disabled = false
		var d = JSON.parse_string(corpo.get_string_from_utf8()) if esito == OK else null
		if esito != OK or codice != 200 or not d is Dictionary:
			_messaggio_insegna("Non riesco a salvarlo: la dashboard è accesa?" if esito != OK else str((d if d is Dictionary else {}).get("errore", tr("Errore %d") % codice)), false, Stile.ui.err)
			if (_ins.storia as Array).is_empty() and str(_ins.testo) != "" and esito != OK:
				_ins.testo = ""   # si può riprovare con lo stesso testo
			return
		if d.has("domanda"):
			(_ins.storia as Array).append({"domanda": str(d.domanda), "risposta": ""})
			var blocco := VBoxContainer.new()
			blocco.add_theme_constant_override("separation", 4)
			_ins.messaggi.add_child(blocco)
			Stile.etichetta(blocco, tr("Domanda %d di 3") % (_ins.storia as Array).size(), 12, Color(Stile.PIANO_TESTO, 0.6)).add_theme_font_override("font", Stile.font_mono(400))
			var riga := HBoxContainer.new()
			blocco.add_child(riga)
			var l := Stile.etichetta(riga, str(d.domanda), 15, Stile.PIANO_TESTO)
			l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			var sl := _bottone_avorio(riga, "Salta", false)
			sl.pressed.connect(func(): sl.disabled = true; _invia_insegna(true))
			_ins.campo.grab_focus()
		else:
			_messaggio_insegna("Salvato nelle fonti: le AI lo useranno dalla prossima Prova il gioco", false, Color("#4ADE80"))
			_ins.campo.editable = false
			_ins.invia.disabled = true)
	if h.request("%s/api/strategia/insegna?g=%s" % [base, gioco.uri_encode()], ["Content-Type: application/json"], HTTPClient.METHOD_POST, JSON.stringify({"testo": _ins.testo, "storia": _ins.storia})) != OK:
		h.request_completed.emit(ERR_CANT_CONNECT, 0, PackedStringArray(), PackedByteArray())

func _icona_foglietto() -> Texture2D:
	var col := "#EDEDEF" if Stile.scuro else "#0B0B0C"
	var img := Image.new()
	if img.load_svg_from_string("<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%s' stroke-width='2' stroke-linecap='round'><rect x='5' y='4' width='14' height='17' rx='2'/><path d='M9 2v4M15 2v4M8.5 11h7M8.5 15h5'/></svg>" % col, 1.0) != OK:
		return null
	return ImageTexture.create_from_image(img)

func _icona_timer(pausa: bool) -> Texture2D:
	var col := "#EDEDEF" if Stile.scuro else "#0B0B0C"
	var d := "<rect x='7' y='6' width='3.5' height='12' rx='1' fill='%s'/><rect x='13.5' y='6' width='3.5' height='12' rx='1' fill='%s'/>" % [col, col] if pausa 		else "<circle cx='12' cy='13' r='8' fill='none' stroke='%s' stroke-width='2'/><path d='M12 9v4l2.5 2.5M10 3h4' fill='none' stroke='%s' stroke-width='2' stroke-linecap='round'/>" % [col, col]
	var img := Image.new()
	if img.load_svg_from_string("<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24'>%s</svg>" % d, 1.0) != OK:
		return null
	return ImageTexture.create_from_image(img)

## 12:34, oltre l'ora 1:02:03.
func _durata(sec: float) -> String:
	var t := int(sec)
	return ("%d:%02d:%02d" % [t / 3600, (t / 60) % 60, t % 60]) if t >= 3600 else ("%d:%02d" % [t / 60, t % 60])

func _process(delta: float) -> void:
	if _pill_timer == null or not is_instance_valid(_pill_timer) or not _pill_timer.visible or partita == null:
		return
	var di: int = partita.di_turno()
	if di != int(_tm.di):   # cambio turno: il turno finito va nella media di chi l'ha giocato, il turno riparte
		if int(_tm.di) >= 0 and float(_tm.turno) > 0.0:
			var f: Array = _tm.finiti.get(int(_tm.di), [0.0, 0])
			_tm.finiti[int(_tm.di)] = [float(f[0]) + float(_tm.turno), int(f[1]) + 1]
		_tm.turno = 0.0
		_tm.di = di
	if not bool(_tm.pausa) and not partita.finita():
		_tm.partita += delta
		_tm.turno += delta
	_ridisegna_timer()

func _ridisegna_timer() -> void:
	if _pill_timer == null:
		return
	# shortcut: "poco spazio" = finestra sotto i 1100 px; misurare la barra se serve più precisione
	var stretto := get_viewport_rect().size.x < 1100
	var testo := _durata(_tm.partita) + ("" if stretto else " · turno " + _durata(_tm.turno))
	var chiave := testo + str(_tm.pausa)
	if chiave == _timer_mostrato:
		return
	_timer_mostrato = chiave
	_pill_timer.text = testo
	_pill_timer.icon = _icona_timer(bool(_tm.pausa))
	var cifre := Color(Stile.ui.ink, 0.5 if bool(_tm.pausa) else 1.0)
	for st in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		_pill_timer.add_theme_color_override(st, cifre)
	if _pannello_timer and is_instance_valid(_pannello_timer) and _pannello_timer.visible:
		_aggiorna_pannello_timer()

func _medie_timer() -> Dictionary:
	var somma := 0.0
	var n := 0
	for g in _tm.finiti:
		somma += float(_tm.finiti[g][0])
		n += int(_tm.finiti[g][1])
	return {"tutti": somma / n if n > 0 else 0.0, "n": n}

## Il pannello sotto la pillola: Partita, Turno (di chi), Media del turno, la media di ogni giocatore; Azzera e Pausa/Riprendi.
func _apri_pannello_timer() -> void:
	_pannello_timer = PopupPanel.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(Color("#0B0B0C"), 0.96)
	sb.set_corner_radius_all(10)
	sb.set_content_margin_all(16)
	_pannello_timer.add_theme_stylebox_override("panel", sb)
	add_child(_pannello_timer)
	var v := VBoxContainer.new()
	v.custom_minimum_size = Vector2(228, 0)
	v.add_theme_constant_override("separation", 6)
	_pannello_timer.add_child(v)
	_valori_timer = {}
	var riga := func(chiave: String, etichetta: String):
		var r := HBoxContainer.new()
		v.add_child(r)
		var l := Stile.etichetta(r, etichetta, 13, Color(Stile.PIANO_TESTO, 0.7))
		l.add_theme_color_override("font_color", Color(Stile.PIANO_TESTO, 0.7))
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		var val := Stile.etichetta(r, "", 13, Stile.PIANO_TESTO)
		val.add_theme_color_override("font_color", Stile.PIANO_TESTO)
		val.add_theme_font_override("font", Stile.font_mono(400))
		_valori_timer[chiave] = val
	riga.call("partita", "Partita")
	riga.call("turno", "Turno")
	riga.call("media", "Media del turno")
	v.add_child(HSeparator.new())
	var nomi := _nomi()
	for g in nomi.size():
		riga.call("g%d" % g, str(nomi[g]))
	var basso := HBoxContainer.new()
	basso.alignment = BoxContainer.ALIGNMENT_END
	basso.add_theme_constant_override("separation", 8)
	v.add_child(basso)
	Stile.bottone(basso, "Azzera", func():
		_pannello_timer.hide()
		_dialogo("Azzerare il timer?", Control.new(), [["Annulla", null, false, "Ghost"], ["Azzera", _azzera_timer, true]]))
	_su_scuro(basso.get_child(0), false)
	_valori_timer["pausa"] = Stile.bottone(basso, "", func():
		_tm.pausa = not bool(_tm.pausa)
		_ridisegna_timer()
		_aggiorna_pannello_timer())
	_su_scuro(_valori_timer.pausa, true)
	_aggiorna_pannello_timer()
	_pannello_timer.popup_hide.connect(_pannello_timer.queue_free)
	var r := _pill_timer.get_global_rect()
	_pannello_timer.popup(Rect2i(Vector2i(int(r.position.x), int(r.end.y + 8)), Vector2i(260, 0)))

func _aggiorna_pannello_timer() -> void:
	if _valori_timer.is_empty():
		return
	var nomi := _nomi()
	_valori_timer.partita.text = _durata(_tm.partita)
	_valori_timer.turno.text = _durata(_tm.turno) + ((" di " + str(nomi[int(_tm.di)])) if int(_tm.di) >= 0 and int(_tm.di) < nomi.size() else "")
	var m := _medie_timer()
	_valori_timer.media.text = _durata(m.tutti) if int(m.n) > 0 else "–"
	for g in nomi.size():
		var f: Array = _tm.finiti.get(g, [0.0, 0])
		_valori_timer["g%d" % g].text = _durata(float(f[0]) / int(f[1])) if int(f[1]) > 0 else "–"
	(_valori_timer.pausa as Button).text = "Riprendi" if bool(_tm.pausa) else "Pausa"

func _segmentate(padre: Node, voci: Array, attiva: int, scegli: Callable) -> PanelContainer:
	var p := PanelContainer.new()
	p.theme_type_variation = "Segmentate"
	p.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	padre.add_child(p)
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 2)
	p.add_child(h)
	var bottoni: Array = []
	for k in voci.size():
		var b := Button.new()
		b.text = str(voci[k])
		b.theme_type_variation = "TabAttiva" if k == attiva else "Tab"
		b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		h.add_child(b)
		bottoni.append(b)
		b.pressed.connect(_segmenta.bind(bottoni, k, scegli))
	return p

## Richiesta 34 §5: il telefono in verticale (sotto i 600 px CSS di larghezza) ha il menu in una colonna sola.
## M63 §4: il telefono in partita: in verticale, o in orizzontale basso (≤ 500 px CSS): barra corta, cronaca in un foglio.
func _tel_gioco() -> bool:
	return _menu_verticale() or _px_css().y <= 500.0

## La finestra in pixel CSS (sul web la finestra è in pixel fisici).
func _px_css() -> Vector2:
	return Vector2(get_window().size) / (maxf(1.0, DisplayServer.screen_get_scale()) if OS.has_feature("web") else 1.0)

## M63 §4 (Design): sul telefono in orizzontale la partita è scalata (base 1000x560, circa 0,7): i testi dell'interfaccia
## (barra, riga di stato, cronaca) crescono quanto basta per restare ad almeno 11 px CSS. Il tavolo pensa ai suoi.
func _testi_leggibili() -> void:
	if _menu_verticale() or not _tel_gioco():
		return
	var px := _px_css()
	var minimo := ceili(11.0 / minf(1.0, minf(px.x / 1000.0, px.y / 560.0)))
	var coda: Array = get_children()
	while not coda.is_empty():
		var n = coda.pop_back()
		if n == tavolo or n == _t3:
			continue
		var voce := "normal_font_size" if n is RichTextLabel else "font_size"
		if (n is Label or n is Button or n is LineEdit or n is RichTextLabel) and n.get_theme_font_size(voce) < minimo:
			n.add_theme_font_size_override(voce, minimo)
		coda.append_array(n.get_children())

func _menu_verticale() -> bool:
	var s := get_viewport_rect().size
	return s.x < 600 and s.y > s.x

## Le tab segmentate allargate alla riga, ogni voce alta 44 px (telefono).
func _a_tutta_larghezza(p: PanelContainer) -> void:
	p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	for b in p.get_child(0).get_children():
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.custom_minimum_size.y = 44
		b.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS   # in 360 px nessuna voce allarga la riga
		b.add_theme_font_size_override("font_size", 14)
		# larghe quanto il loro testo (più il margine della tab): nessuna voce si tronca finché la riga ci sta
		b.size_flags_stretch_ratio = b.get_theme_font("font").get_string_size(b.text, HORIZONTAL_ALIGNMENT_LEFT, -1, 14).x + 32.0

func _segmenta(bottoni: Array, k: int, scegli: Callable) -> void:
	for j in bottoni.size():
		bottoni[j].theme_type_variation = "TabAttiva" if j == k else "Tab"
	scegli.call(k)

func _nome_tema() -> String:
	return str(Stile.tema_voce.get("nome", "")) if Stile.tema_visivo != "" else ""

## La voce del tema: per "su-misura" tema/tema.json del gioco (con la riserva), altrimenti la riga di temi.json.
func _carica_voce_tema() -> void:
	Stile.tema_voce = {}
	Stile.tema_riserva = ""
	if Stile.tema_visivo == "su-misura":
		var f := Stile.base.path_join("tema/tema.json")
		var v = JSON.parse_string(FileAccess.get_file_as_string(f)) if FileAccess.file_exists(f) else null
		Stile.tema_voce = v if v is Dictionary else {}
		Stile.tema_riserva = str(Stile.tema_voce.get("riserva", ""))
		return
	var d = JSON.parse_string(FileAccess.get_file_as_string("res://temi/temi.json")) if FileAccess.file_exists("res://temi/temi.json") else null
	for t in (d.get("temi", []) if d is Dictionary else []):
		if t is Dictionary and str(t.get("id", "")) == Stile.tema_visivo:
			Stile.tema_voce = t

func _come_si_gioca() -> void:
	var v := _centro()
	v.custom_minimum_size = Vector2(760, 0)
	Stile.etichetta(v, tr("Come si gioca a %s") % info.get("nome", gioco), 30, null, "Titolo")
	var t := Stile.etichetta(v, str(info.get("regole_brevi", "Le regole non sono ancora scritte.")), 19)
	t.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	Stile.bottone(v, "Torna al menu", _menu, true)

# ---------- preparazione del tavolo ----------

## Le personas per i posti AI: quelle del gioco (personas.json, scritte dalla dashboard), quelle importate qui, e
## in mancanza un piccolo gruppo di base.
func _personas() -> Array:
	var out := []
	for p in [radice + "%s/personas.json" % gioco, "user://personas.json"]:
		if FileAccess.file_exists(p):
			var a = JSON.parse_string(FileAccess.get_file_as_string(p))
			if a is Array:
				out.append_array(a)
	return out if not out.is_empty() else PERSONAS_BASE.duplicate(true)

func _prepara() -> void:
	var mm := _min_max()
	if posti.size() < mm.x or posti.size() > mm.y:
		posti = []
		for i in mm.x:
			posti.append({"tipo": "umano" if i == 0 else "ai", "nome": tr("Tu") if i == 0 else "AI %d" % i, "livello": "normale", "persona": {}})
	var v := _centro()
	v.custom_minimum_size = Vector2(760, 0)
	Stile.etichetta(v, "Prepara il tavolo", 34, null, "Titolo")
	var guida := Stile.etichetta(v, "Scegli quanti siete e chi siede a ogni posto: persone su questo dispositivo (vi passate lo schermo), AI di un livello o una persona, cioè un tipo di giocatore (novizio, esperto, amante del rischio…) per provare il gioco con giocatori diversi.", 16, null, "Attenuato")
	guida.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	var riga := HBoxContainer.new()
	riga.add_theme_constant_override("separation", 10)
	v.add_child(riga)
	Stile.etichetta(riga, "Giocatori", 18)
	var quanti := SpinBox.new()
	quanti.min_value = mm.x
	quanti.max_value = mm.y
	quanti.value = posti.size()
	quanti.editable = mm.x != mm.y
	riga.add_child(quanti)
	if mm.x == mm.y:
		Stile.etichetta(riga, tr("(questo gioco si gioca in %d)") % mm.x, 15, null, "Attenuato")
	var scorri := ScrollContainer.new()
	scorri.custom_minimum_size = Vector2(740, mini(420, 50 * maxi(4, posti.size())))
	scorri.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	v.add_child(scorri)
	var lista := VBoxContainer.new()
	lista.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	lista.add_theme_constant_override("separation", 6)
	scorri.add_child(lista)
	var personas := _personas()
	var voci := ["Persona su questo dispositivo", "AI facile", "AI normale", "AI difficile"]
	for p in personas:
		voci.append(tr("Persona AI: %s") % str(p.get("nome", p.get("slug", "?"))))
	var ridisegna := func():
		for c in lista.get_children():
			lista.remove_child(c)
			c.queue_free()
		for i in posti.size():
			var h := HBoxContainer.new()
			h.add_theme_constant_override("separation", 8)
			lista.add_child(h)
			var pallino := ColorRect.new()
			pallino.color = Color(COLORI[i % COLORI.size()])
			pallino.custom_minimum_size = Vector2(14, 14)
			pallino.size_flags_vertical = Control.SIZE_SHRINK_CENTER
			h.add_child(pallino)
			var nome := LineEdit.new()
			nome.text = str(posti[i].nome)
			nome.custom_minimum_size = Vector2(220, 0)
			nome.text_changed.connect(func(t): posti[i].nome = t)
			h.add_child(nome)
			var tipo := OptionButton.new()
			for x in voci:
				tipo.add_item(x)
			tipo.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			var sel := 0
			if posti[i].tipo == "ai":
				sel = 1 + ["facile", "normale", "difficile"].find(str(posti[i].livello))
				var ps: Dictionary = posti[i].get("persona", {})
				if not ps.is_empty():
					for k in personas.size():
						if str(personas[k].get("slug", personas[k].get("nome"))) == str(ps.get("slug", ps.get("nome"))):
							sel = 4 + k
			tipo.select(sel)
			tipo.item_selected.connect(func(k):
				if k == 0:
					posti[i] = {"tipo": "umano", "nome": posti[i].nome, "livello": "normale", "persona": {}}
				elif k <= 3:
					posti[i] = {"tipo": "ai", "nome": posti[i].nome, "livello": ["facile", "normale", "difficile"][k - 1], "persona": {}}
				else:
					posti[i] = {"tipo": "ai", "nome": str(personas[k - 4].get("nome", posti[i].nome)), "livello": "normale", "persona": personas[k - 4]}
					nome.text = posti[i].nome)
			h.add_child(tipo)
	ridisegna.call()
	quanti.value_changed.connect(func(x):
		var n := int(x)
		while posti.size() < n:
			posti.append({"tipo": "ai", "nome": "AI %d" % posti.size(), "livello": "normale", "persona": {}})
		posti.resize(n)
		ridisegna.call())
	var h2 := HBoxContainer.new()
	h2.add_theme_constant_override("separation", 10)
	v.add_child(h2)
	Stile.bottone(h2, "Inizia la partita", func(): _nuova_partita("tavolo"), true)
	if not OS.has_feature("web"):
		Stile.bottone(h2, "Importa una persona (.md o .json)", _importa_persona)
	Stile.bottone(h2, "Indietro", _menu)

## Importa una scheda persona (il formato delle personas della dashboard: frontmatter con forza, casualita,
## rischio, orizzonte_turni) e la salva in user://personas.json, così resta disponibile.
func _importa_persona() -> void:
	var fd := FileDialog.new()
	fd.file_mode = FileDialog.FILE_MODE_OPEN_FILE
	fd.access = FileDialog.ACCESS_FILESYSTEM
	fd.filters = PackedStringArray(["*.md, *.json ; Persona"])
	fd.size = Vector2i(900, 600)
	add_child(fd)
	fd.file_selected.connect(func(percorso: String):
		var p := _leggi_persona(percorso)
		if not p.is_empty():
			var tutte := []
			if FileAccess.file_exists("user://personas.json"):
				var a = JSON.parse_string(FileAccess.get_file_as_string("user://personas.json"))
				if a is Array:
					tutte = a
			tutte.append(p)
			var f := FileAccess.open("user://personas.json", FileAccess.WRITE)
			f.store_string(JSON.stringify(tutte))
			f.close()
		_prepara())
	fd.popup_centered()

static func _leggi_persona(percorso: String) -> Dictionary:
	var testo := FileAccess.get_file_as_string(percorso)
	if percorso.get_extension().to_lower() == "json":
		var j = JSON.parse_string(testo)
		return j if j is Dictionary else {}
	var p := {"slug": percorso.get_file().get_basename(), "nome": percorso.get_file().get_basename().capitalize()}
	var parti := testo.split("---")
	if parti.size() < 3:
		return p
	for riga in parti[1].split("\n"):
		var kv := riga.split(":", true, 1)
		if kv.size() == 2:
			var val := kv[1].strip_edges()
			p[kv[0].strip_edges()] = float(val) if val.is_valid_float() else val
	return p

# ---------- partita ----------

func _giocatori(n: int, nomi_dati: Array = []) -> Array:
	var out := []
	for i in n:
		var nome := ""
		if i < nomi_dati.size():
			nome = str(nomi_dati[i])
		elif i < posti.size():
			nome = str(posti[i].nome)
		out.append({"nome": nome if nome != "" else tr("Giocatore %d") % (i + 1), "colore": COLORI[i % COLORI.size()]})
	return out

## m: ai (tu contro l'AI) · locale (tutti umani) · demo (tutte AI) · tavolo (come preparato) · online.
func _nuova_partita(m: String, seme := -1, nomi_dati: Array = [], mio_posto := 0) -> void:
	_esci_storia()
	var mm := _min_max()
	var n := clampi(_n_cli if _n_cli > 0 else mm.x, mm.x, mm.y)
	if nomi_dati.size():
		n = nomi_dati.size()
	match m:
		"ai", "locale", "demo":
			posti = []
			for i in n:
				var umano := m == "locale" or (m == "ai" and i == 0)
				var su_misura := livello == "personalizzato"
				var ps: Dictionary = {} if umano or not su_misura else _persona_posto(i - 1 if m == "ai" else i)
				var nome_ai: String = str(ps.get("nome", "")) if not ps.is_empty() else "AI %d" % (i if m == "ai" else i + 1)
				var k_ai := i - 1 if m == "ai" else i
				if k_ai >= 0 and k_ai < _nomi_posti.size() and str(_nomi_posti[k_ai]) != "":
					nome_ai = str(_nomi_posti[k_ai])
				var strat := str(_strategie_posti[k_ai]) if su_misura and not umano and k_ai >= 0 and k_ai < _strategie_posti.size() else ""
				if strat != "" and (k_ai >= _nomi_posti.size() or str(_nomi_posti[k_ai]) == ""):
					nome_ai = _nome_archetipo(strat, nome_ai)   # M44.3: l'archetipo è una persona dell'AI, con il suo nome
				posti.append({"tipo": "umano" if umano else "ai", "nome": (tr("Tu") if m == "ai" and i == 0 else (tr("Giocatore %d") % (i + 1) if umano else nome_ai)), "livello": "normale" if su_misura else livello, "persona": ps, "strategia": strat})
		"online":
			posti = []
			for i in n:
				posti.append({"tipo": "umano" if i == mio_posto else "remoto", "nome": str(nomi_dati[i]), "livello": livello, "persona": {}})
	umani = posti.map(func(p): return p.tipo == "umano")
	var n_umani := umani.count(true)
	modo = "online" if m == "online" else ("demo" if n_umani == 0 else ("locale" if n_umani > 1 else "ai"))
	chi_guarda = mio_posto if m == "online" else maxi(0, umani.find(true))
	_ultima = {"m": "tavolo" if m != "online" else "online", "posti": posti.duplicate(true)}
	partita = Partita.new(regole, _giocatori(posti.size(), nomi_dati), seme if seme >= 0 else randi())
	_fine_tracciata = false
	_inizio_ms = Time.get_ticks_msec()
	_traccia("partita", {"modo": m, "giocatori": posti.size()})
	_programmate = {}
	_era_mio = false
	_tut = regole.tutorial() if _tut_attivo else []
	_tut_i = 0
	_tut_attivo = false
	if not _tut.is_empty():
		for p in posti:
			if p.tipo == "ai":
				p.livello = "facile"
	_schermo_partita()
	_aggiorna()
	_passo_tutorial()

func _ricomincia() -> void:
	if modo == "online" or _ultima.is_empty():
		return
	posti = (_ultima.posti as Array).duplicate(true)
	_nuova_partita("tavolo")

func _schermo_partita() -> void:
	_pulisci()
	_sfondo()
	_schermata = "partita"
	_scala_schermata()
	var v := VBoxContainer.new()
	v.set_anchors_preset(Control.PRESET_FULL_RECT)
	v.add_theme_constant_override("separation", 0)
	add_child(v)
	# la barra in alto (56 px): marchio, nome, punteggi a pillola · round, comandi, ⋯, Menu
	var alto := PanelContainer.new()
	alto.theme_type_variation = "Barra"
	alto.custom_minimum_size.y = 56
	v.add_child(alto)
	alto.resized.connect(func(): _sistema_barre.call_deferred())   # finestra allargata o telefono girato
	var ah := HBoxContainer.new()
	ah.add_theme_constant_override("separation", 6)
	alto.add_child(ah)
	var m := Marchio.new()
	m.custom_minimum_size = Vector2(22, 22)
	m.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	ah.add_child(m)
	var spazio := Control.new()
	spazio.custom_minimum_size.x = 6
	ah.add_child(spazio)
	var tel := _tel_gioco()
	_tel_partita = tel   # M57.8d: telefono in verticale (la partita lì è 1:1): barra corta, cronaca in un foglio
	var nome := Stile.etichetta(ah, str(info.get("nome", gioco)), 17, null, "Titolo")
	nome.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	nome.visible = not tel   # al telefono il nome sta in cima al menu ⋯
	if _registra:   # richiesta 39 §4: la partita verrà analizzata da AI Playtest
		var reg := HBoxContainer.new()
		reg.add_theme_constant_override("separation", 6)
		reg.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		reg.tooltip_text = tr("La partita verrà analizzata da AI Playtest")
		var spazio_reg := Control.new()
		spazio_reg.custom_minimum_size.x = 6
		ah.add_child(spazio_reg)
		ah.add_child(reg)
		var pal := Pallino.new()
		pal.colore = Stile.ui.err
		pal.custom_minimum_size = Vector2(8, 8)
		pal.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		reg.add_child(pal)
		Stile.etichetta(reg, tr("Registrazione"), 12).size_flags_vertical = Control.SIZE_SHRINK_CENTER
	punti_box = HBoxContainer.new()
	punti_box.add_theme_constant_override("separation", 8)
	punti_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	punti_box.clip_contents = true
	var mp := MarginContainer.new()
	mp.add_theme_constant_override("margin_left", 8 if tel else 18)
	mp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	if tel:   # al telefono le pillole dei giocatori scorrono invece di allargare la barra oltre lo schermo
		var sc := ScrollContainer.new()
		sc.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
		sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_SHOW_NEVER
		sc.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		sc.add_child(punti_box)
		mp.add_child(sc)
	else:
		mp.add_child(punti_box)
	ah.add_child(mp)
	# i contatori sempre visibili (round, mazzo, mani degli altri): riepilogo() delle regole, in mono tenue
	_crea_pillola_timer(ah)   # M39
	riepilogo_box = HBoxContainer.new()
	riepilogo_box.add_theme_constant_override("separation", 5)
	riepilogo_box.visible = not tel   # al telefono i contatori non ci stanno: li dice il tavolo
	_riep_scorre = ScrollContainer.new()   # M81.4: contatori lunghi scorrono invece di spingere i bottoni fuori dallo schermo
	_riep_scorre.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_riep_scorre.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_SHOW_NEVER
	_riep_scorre.visible = not tel
	riepilogo_box.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_riep_scorre.add_child(riepilogo_box)
	ah.add_child(_riep_scorre)
	var dopo := Control.new()
	dopo.custom_minimum_size.x = 6
	ah.add_child(dopo)
	_bot_annulla = null
	_bot_ricomincia = null
	if tel:   # Annulla, Regole e Ricomincia vanno nel menu ⋯; qui la Cronaca, che apre il suo foglio
		Stile.bottone(ah, "Cronaca", func(): _imposta_cronaca(not _foglio_cronaca.visible), "Ghost")
	else:
		if modo != "online":
			_bot_annulla = Stile.bottone(ah, tr("Annulla", "mossa"), _annulla, "Ghost")
			_bot_annulla.auto_translate_mode = Node.AUTO_TRANSLATE_MODE_DISABLED   # «Undo», non il «Cancel» dei dialoghi
			_bot_annulla.tooltip_text = "Torna indietro di una mossa (Ctrl+Z)"
		Stile.bottone(ah, "Regole", _mostra_regole, "Ghost")
		if modo != "online":
			_bot_ricomincia = Stile.bottone(ah, "Ricomincia", _ricomincia, "Piccolo")
			_bot_ricomincia.tooltip_text = "Nuova partita da zero con gli stessi giocatori"
	_barra_azioni = ah
	var altro := Stile.bottone(ah, "···", _apri_altro, "Icona")   # tre punti medi: "⋯" manca nel font del web
	altro.custom_minimum_size = Vector2(32, 32)
	altro.tooltip_text = "Altre opzioni"
	_altro = altro
	Stile.bottone(ah, "Menu", _menu, "PrimarioPiccolo")
	# il corpo su fondo incassato: il piano a sinistra, la colonna (effetti e cronaca) a destra
	var corpo := PanelContainer.new()
	corpo.theme_type_variation = "Incassato"
	corpo.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(corpo)
	var centro := HBoxContainer.new()
	centro.add_theme_constant_override("separation", 14)
	corpo.add_child(centro)
	tavolo = Tavolo.new()
	tavolo.aspetto = aspetto
	tavolo.glossario = regole.glossario()
	var comp = Componenti.new(regole.carte_json() if regole.has_method("carte_json") else {})   # M57.8c
	tavolo.componenti = null if comp.vuoto() else comp
	if tel and not comp.segnapunti.is_empty():   # M57.8d: al telefono i punti li dice già la pillola sul tavolo
		punti_box.visible = false   # il margine resta: spinge Cronaca, ⋯ e Menu a destra
	tavolo.anteprima = func(m: Dictionary):   # M57.8c: la mossa provata su una copia, per sapere dove va la carta trascinata
		var s: Dictionary = partita.stato.duplicate(true)
		var r := RandomNumberGenerator.new()
		r.seed = partita.rng.seed
		r.state = partita.rng.state
		regole.applica(s, m, r)
		return regole.vista(s, tavolo.io)
	tavolo.movimento_ridotto = _movimento_ridotto()
	tavolo.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	tavolo.resized.connect(_nascondi_pillole)   # al primo disegno il tavolo non ha ancora una misura
	tavolo.mossa_scelta.connect(_mossa_umana)
	tavolo.piu_mosse.connect(_scegli_tra)
	tavolo.puo_modificare = _designer   # M38
	tavolo.modifica_carta.connect(_apri_modifica)
	tavolo.evento_finito.connect(_aggiorna)
	tavolo.modifica_dado.connect(_scegli_dado)
	tavolo.clessidra_finita.connect(_tempo_scaduto)
	# richiesta 26 (Design): gli eventi del tavolo restano nella Cronaca; la riga di stato dice cosa fa chi è di turno
	tavolo.disposta.connect(func(_id): pass)   # la domanda arriva una volta sola, a Fine
	if _designer and _barra_azioni:   # la barra c'è già, il tavolo ora: Modifica il tavolo e Fine (M35)
		_crea_comandi_disponi(_barra_azioni)
	var t3 := Tavolo3D.new(tavolo)
	_t3 = t3
	centro.add_child(t3)
	var cornice := Cornice.new()   # angoli di 14 px e bordo sottile attorno al piano
	cornice.set_anchors_preset(Control.PRESET_FULL_RECT)
	cornice.mouse_filter = Control.MOUSE_FILTER_IGNORE
	cornice.z_index = 10   # sopra il tavolo anche quando torna dal 3D (reparent lo rimette in fondo)
	t3.add_child(cornice)
	_crea_pillola_cronaca()
	var in3d: bool = Stile.vista3d if Stile.vista3d != null else (str((aspetto.get("tavolo", {}) as Dictionary).get("vista", "")) == "3d" or _cli_3d)
	t3.imposta.call_deferred(in3d)
	var lato := VBoxContainer.new()
	lato.custom_minimum_size = Vector2(0 if tel else 336, 0)
	lato.add_theme_constant_override("separation", 14)
	_foglio_cronaca = null
	if tel:   # M57.8d: un foglio dal basso, sopra il tavolo, alto metà schermo; si apre dalla barra
		var foglio := PanelContainer.new()
		foglio.set_anchors_preset(Control.PRESET_FULL_RECT)
		foglio.anchor_top = 0.5
		foglio.z_index = 20
		foglio.visible = false
		add_child(foglio)
		foglio.add_child(lato)
		_foglio_cronaca = foglio
	else:
		centro.add_child(lato)
	_lato = lato
	# gli effetti permanenti in gioco: effetti() delle regole (nascosto se non ce ne sono)
	effetti_box = VBoxContainer.new()
	var pe := PanelContainer.new()
	pe.add_child(effetti_box)
	lato.add_child(pe)
	effetti_box.add_theme_constant_override("separation", 8)
	Stile.etichetta(effetti_box, "EFFETTI IN GIOCO", 12, null, "Etichetta")
	effetti_testo = RichTextLabel.new()
	effetti_testo.fit_content = true
	effetti_testo.add_theme_font_size_override("normal_font_size", 14)
	effetti_box.add_child(effetti_testo)
	effetti_box.visibility_changed.connect(func(): pe.visible = effetti_box.visible)
	effetti_box.visible = false
	pe.visible = false
	var pc := PanelContainer.new()
	pc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	if tel:   # M57.8d: il foglio fa già da cornice, dentro niente bordo
		pc.add_theme_stylebox_override("panel", StyleBoxEmpty.new())
	lato.add_child(pc)
	var cv0 := VBoxContainer.new()
	cv0.add_theme_constant_override("separation", 10)
	pc.add_child(cv0)
	# M37.2 (Design): l'intestazione con il bottone rotondo da 28 px che chiude la cronaca
	var testa := HBoxContainer.new()
	testa.add_theme_constant_override("separation", 8)
	cv0.add_child(testa)
	var chiudi := Button.new()
	chiudi.custom_minimum_size = Vector2(28, 28)
	chiudi.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	chiudi.icon = _icona_svg("<path d='M6 9l6 6 6-6'/>") if tel else _icona_freccia(true)   # il foglio scende: freccia in giù
	chiudi.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER
	chiudi.tooltip_text = "Chiudi la cronaca"
	chiudi.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	for st in ["normal", "hover", "pressed", "focus"]:
		var sb := StyleBoxFlat.new()
		sb.set_corner_radius_all(14)
		sb.bg_color = Stile.ui.surface if st == "normal" else Stile.ui.sunk
		sb.border_color = Stile.ui.accent if st == "focus" else Stile.ui.border
		sb.set_border_width_all(2 if st == "focus" else 1)
		chiudi.add_theme_stylebox_override(st, sb)
	chiudi.pressed.connect(func(): _imposta_cronaca(false))
	testa.add_child(chiudi)
	var tit := Stile.etichetta(testa, "CRONACA", 12, null, "Etichetta")
	tit.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	log_label = RichTextLabel.new()
	log_label.size_flags_vertical = Control.SIZE_EXPAND_FILL
	log_label.bbcode_enabled = true
	log_label.add_theme_font_size_override("normal_font_size", 14)
	log_label.add_theme_font_size_override("bold_font_size", 14)
	log_label.add_theme_constant_override("line_separation", 8)
	cv0.add_child(log_label)
	# la riga di stato (52 px): pillola inchiostro "Tocca a …", il testo di cosa succede, a destra le mosse senza zona
	var basso := PanelContainer.new()
	basso.theme_type_variation = "Barra"
	basso.custom_minimum_size.y = 52
	v.add_child(basso)
	var bv := VBoxContainer.new()   # M81.4: la seconda riga serve solo quando le mosse non ci stanno accanto al testo
	bv.add_theme_constant_override("separation", 8)
	bv.alignment = BoxContainer.ALIGNMENT_CENTER
	var mb := MarginContainer.new()
	mb.add_child(bv)
	basso.add_child(mb)
	var bh := HBoxContainer.new()
	bh.add_theme_constant_override("separation", 10)
	bv.add_child(bh)
	_riga_stato = bh
	var sx := Control.new()
	sx.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	bh.add_child(sx)
	var pill := PanelContainer.new()
	pill.theme_type_variation = "PillolaInk"
	pill.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	bh.add_child(pill)
	stato_label = Stile.etichetta(pill, "", 14)
	stato_label.add_theme_font_override("font", Stile.font_ui(500))
	stato_label.theme_type_variation = "SuInk"
	annuncio_label = Stile.etichetta(bh, "", 14, null, "Attenuato")
	annuncio_label.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	# richiesta 16: la finestra di risposta ha una barra che si svuota nei secondi che restano
	_barra_fin = ColorRect.new()
	_barra_fin.color = Stile.ui.border
	_barra_fin.custom_minimum_size = Vector2(120, 6)
	_barra_fin.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	_barra_fin.visible = false
	bh.add_child(_barra_fin)
	_barra_fin_piena = ColorRect.new()
	_barra_fin_piena.color = Stile.ui.accent
	_barra_fin_piena.size = Vector2(120, 6)
	_barra_fin.add_child(_barra_fin_piena)
	var dx := Control.new()
	dx.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	bh.add_child(dx)
	barra_mosse = HFlowContainer.new()
	barra_mosse.alignment = FlowContainer.ALIGNMENT_END
	barra_mosse.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	barra_mosse.add_theme_constant_override("h_separation", 8)
	barra_mosse.add_theme_constant_override("v_separation", 6)
	bh.add_child(barra_mosse)
	# copertura per il passa-e-gioca: chi prende il dispositivo non vede la mano dell'altro
	copertura = ColorRect.new()
	(copertura as ColorRect).color = Stile.ui.bg
	copertura.set_anchors_preset(Control.PRESET_FULL_RECT)
	copertura.visible = false
	add_child(copertura)
	var cc := CenterContainer.new()
	cc.set_anchors_preset(Control.PRESET_FULL_RECT)
	copertura.add_child(cc)
	var cv := VBoxContainer.new()
	cv.add_theme_constant_override("separation", 16)
	cc.add_child(cv)
	copertura_gioco = Stile.etichetta(cv, "", 13, Stile.ui.muted)   # Design M63: il nome del gioco sopra il titolo
	copertura_label = Stile.etichetta(cv, "", 32, null, "Titolo")
	var copertura_nota := Stile.etichetta(cv, "Le carte degli altri restano coperte.", 15, Stile.ui.muted)
	for l in [copertura_gioco, copertura_label, copertura_nota]:
		(l as Label).horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	copertura_bottone = Stile.bottone(cv, "Sono pronto", func(): copertura.visible = false; _aggiorna(), true)
	copertura_bottone.custom_minimum_size.y = 44
	copertura_bottone.add_theme_font_size_override("font_size", 15)
	_bip = AudioStreamPlayer.new()
	_bip.stream = _suono_turno()
	add_child(_bip)
	Suoni.suona("carte-mischia" if aspetto.get("zone", []).any(func(z): return z is Dictionary and str(z.get("tipo", "")) in ["mano", "mazzo", "fila"]) else "plancia-apre")
	if _tut.is_empty():
		return
	# il riquadro del tutorial copre la cronaca (a destra), così non nasconde il tavolo
	_tut_pannello = PanelContainer.new()
	_tut_pannello.theme_type_variation = "Foglietto"
	_tut_pannello.custom_minimum_size = Vector2(300, 0)
	_tut_pannello.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	_tut_pannello.position = Vector2(-300, 70)
	add_child(_tut_pannello)
	var tv := VBoxContainer.new()
	tv.add_theme_constant_override("separation", 10)
	_tut_pannello.add_child(tv)
	_tut_testo = Stile.etichetta(tv, "", 20)
	_tut_testo.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	var th := HBoxContainer.new()
	th.alignment = BoxContainer.ALIGNMENT_END
	th.add_theme_constant_override("separation", 8)
	tv.add_child(th)
	Stile.bottone(th, "Salta il tutorial", _fine_tutorial)
	_tut_avanti = Stile.bottone(th, "Avanti", func(): _tut_i += 1; _passo_tutorial(), true)

func _passo_tutorial() -> void:
	if _tut_pannello == null:
		return
	if _tut_i >= _tut.size():
		_fine_tutorial()
		return
	var passo: Dictionary = _tut[_tut_i]
	_tut_testo.text = "%d/%d  ·  %s" % [_tut_i + 1, _tut.size(), Lingua.g(str(passo.get("testo", "")))]
	_tut_avanti.visible = str(passo.get("attendi", "")) != "mossa"
	_tut_avanti.text = "Gioca" if _tut_i == _tut.size() - 1 else "Avanti"
	tavolo.evidenzia_zona = str(passo.get("zona", ""))

func _fine_tutorial() -> void:
	_tut = []
	if tavolo != null:
		tavolo.evidenzia_zona = ""
	if _tut_pannello != null:
		_tut_pannello.queue_free()
		_tut_pannello = null

# ---------- foglietti ----------

## Un foglietto volante (post-it) per appunti e disegni: si sposta trascinando la testata, × lo chiude.
func _nuovo_foglietto() -> void:
	var gialli := ["#FFF3A8", "#FFD6E0", "#D4F5D0", "#D6E8FF"]
	var p := PanelContainer.new()
	p.theme_type_variation = "Foglietto"
	p.size = Vector2(420, 360)
	p.position = Vector2(80 + (_foglietti % 5) * 36, 90 + (_foglietti % 5) * 30)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 0)
	p.add_child(v)
	var testa := HBoxContainer.new()
	v.add_child(testa)
	var t := Stile.etichetta(testa, tr("FOGLIETTO %d") % (_foglietti + 1), 12, null, "Etichetta")
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	t.mouse_filter = Control.MOUSE_FILTER_STOP
	t.mouse_default_cursor_shape = Control.CURSOR_MOVE
	t.gui_input.connect(func(e):
		if e is InputEventMouseMotion and (e.button_mask & MOUSE_BUTTON_MASK_LEFT):
			p.position += e.relative)
	Stile.bottone(testa, "×", p.queue_free)
	var b = Blocco.new()
	b.carta = Color(gialli[_foglietti % gialli.size()])
	b.size_flags_vertical = Control.SIZE_EXPAND_FILL
	b.custom_minimum_size = Vector2(400, 310)
	v.add_child(b)
	add_child(p)
	_foglietti += 1

# ---------- notifiche di turno ----------

## Due note brevi, generate (niente file audio da importare).
func _suono_turno() -> AudioStreamWAV:
	var hz := 22050
	var dati := PackedByteArray()
	for nota in [[880.0, 0.09], [1320.0, 0.14]]:
		var n := int(hz * float(nota[1]))
		for i in n:
			var inv := minf(1.0, minf(i, n - i) / (hz * 0.01))   # attacco e rilascio di 10 ms, senza clic
			var s := int(sin(TAU * float(nota[0]) * i / hz) * 9000.0 * inv)
			dati.append(s & 0xFF)
			dati.append((s >> 8) & 0xFF)
	var w := AudioStreamWAV.new()
	w.format = AudioStreamWAV.FORMAT_16_BITS
	w.mix_rate = hz
	w.data = dati
	return w

func _notifica_turno() -> void:
	if modo == "demo":
		return
	tavolo.mostra_banner(tr("Tocca a te") if modo != "locale" else _tocca(_nomi()[partita.di_turno()]))
	if _bip:
		_bip.play()
	if modo != "online":
		return
	if not get_window().has_focus():
		DisplayServer.window_request_attention()
	if OS.has_feature("web"):
		var corpo := JSON.stringify(tr("È il tuo turno a %s") % info.get("nome", gioco))
		JavaScriptBridge.eval("""(function(){
			if(!window.__reinerTitolo){window.__reinerTitolo=document.title;
				document.addEventListener('visibilitychange',function(){if(!document.hidden)document.title=window.__reinerTitolo;});}
			if(document.hidden){document.title='● Tocca a te · '+window.__reinerTitolo;
				if(window.Notification&&Notification.permission==='granted'){new Notification('Tocca a te',{body:%s});}}
		})()""" % corpo)

func _chiedi_permesso_notifiche() -> void:
	if OS.has_feature("web"):
		JavaScriptBridge.eval("if(window.Notification&&Notification.permission==='default'){Notification.requestPermission();}")

# ---------- aggiornamento ----------

func _nomi() -> Array:
	return partita.stato.get("giocatori", []).map(func(g): return str(g.nome))

func _aggiorna() -> void:
	if partita == null or tavolo == null:
		return
	_testi_leggibili.call_deferred()
	_sistema_barre.call_deferred()
	var turno: int = partita.di_turno()
	if modo == "locale" and umani[turno] and turno != chi_guarda and not partita.finita():
		chi_guarda = turno
		copertura_gioco.text = str(info.get("nome", gioco))
		copertura_label.text = tr("Passa il dispositivo a %s") % _nomi()[turno]
		copertura_bottone.text = tr("Sono %s") % _nomi()[turno]
		copertura.visible = bool(aspetto.get("nascosto", true))
	var mio: bool = not partita.finita() and umani[turno] and turno == chi_guarda and not copertura.visible
	if _tempo_reale():
		# senza turni: chi guarda può muovere quando ha mosse; le AI decidono da sole quando
		mio = not partita.finita() and umani[chi_guarda] and not partita.mosse(chi_guarda).is_empty()
		turno = chi_guarda
		_ciclo_tempo_reale()
		_timer_finestra()
	if not _storia.is_empty():
		mio = false
	tavolo.nomi = _nomi()
	tavolo.punteggi = _punti_ora()   # M6: la cornice dei punti
	tavolo.intenzioni = regole.intenzioni(partita.stato, chi_guarda)
	_aggiorna_riepilogo()
	tavolo.aggiorna(regole.vista(partita.stato, chi_guarda), partita.mosse(turno) if mio else [], chi_guarda, mio)
	if not _avviso_regole and str(breve.get("stato", "")) == "prototipo_indietro":
		_avviso_regole = true
		var testo_avv := tr("Questa partita usa le regole di prima del %s") % _data_breve()
		_annuncio_per(testo_avv, 4.0)
	_aggiorna_log()
	_aggiorna_punti()
	for c in barra_mosse.get_children():
		barra_mosse.remove_child(c)
		c.queue_free()
	if _riga_posizione:
		_riga_posizione.queue_free()
		_riga_posizione = null
	if not _storia.is_empty():
		_barra_storia()
		return
	_stato_traccia()
	if partita.finita() and not _fine_tracciata:
		_fine_tracciata = true
		Archivio.salva(_partite, {"posti": posti}, partita, regole.punteggi(partita.stato))
		var vince: int = regole.vincitore(partita.stato)
		_traccia("fine", {"modo": modo, "mosse": partita.mosse_fatte.size(), "minuti": _minuti(),
			"esito": "pareggio" if vince < 0 else (("vinta" if umani[vince] else "persa") if modo == "ai" else "posto %d" % (vince + 1))})
	if partita.finita():
		annuncio_label.text = ""
		tavolo.togli_scelta()
		var w: int = regole.vincitore(partita.stato)
		stato_label.text = tr("Partita finita · ") + (tr("pareggio") if w < 0 else tr("vince %s") % _nomi()[w])
		if not tavolo.in_evento():
			_fine()
		return
	var ora_mio: bool = mio and not tavolo.in_evento()
	var tuo_ora: String = ((tr("Tocca a te") if modo != "locale" else _tocca(_nomi()[turno])) + ": " + _cosa_fare(turno)) if ora_mio else ""
	# M41.7: Fine turno "serve" quando è l'unica mossa rimasta
	var mosse_ora: Array = partita.mosse(turno) if ora_mio else []
	var fine_serve: bool = mosse_ora.size() == 1 and str(mosse_ora[0].get("testo", "")) == "Fine turno"
	# M42.6: una scelta che il gioco vuole in sovrimpressione (mosse con "sovrimpressione" e "carta")
	var sovr := ""
	if not mosse_ora.is_empty() and mosse_ora.all(func(m): return m.has("sovrimpressione") and m.has("carta")):
		sovr = Lingua.g(str(mosse_ora[0].sovrimpressione))
		tavolo.mostra_scelta(sovr, mosse_ora)
	else:
		tavolo.togli_scelta()
	if fine_serve:
		tuo_ora = "Hai finito le mosse: premi Fine turno"
		if _fine_da < 0.0:
			_fine_da = Time.get_ticks_msec() / 1000.0
			var da := _fine_da
			get_tree().create_timer(10.0).timeout.connect(func(): if _fine_da == da: tavolo.mostra_tuo(tuo_ora, Color(COLORI[turno % COLORI.size()])))   # ricompare una volta
	else:
		_fine_da = -1.0
	if sovr != "":   # richiesta 26: con la scelta aperta niente targhetta (anche in 3D); ricompare quando si chiude
		tavolo.togli_tuo()
		tuo_ora = ""
	elif ora_mio and modo != "demo" and (not _era_mio or tuo_ora != _tuo_testo):
		# M31: il pannello "Tocca a te" con cosa fare, anche al primo turno e quando nel turno cambia la fase
		tavolo.mostra_tuo(tuo_ora, Color(COLORI[turno % COLORI.size()]))
		_sint_chi = -1
	_tuo_testo = tuo_ora
	if ora_mio and not _era_mio and not (modo == "ai" and partita.mosse_fatte.is_empty()):
		_notifica_turno()
	_era_mio = ora_mio
	if mio:
		var fin_l = partita.stato.get("finestra")
		if _barra_fin and not fin_l is Dictionary:
			_barra_fin.visible = false
		stato_label.text = ("Il primo che clicca vince" if bool(fin_l.get("primo", false)) else "Puoi rispondere") if fin_l is Dictionary else (("Gioca quando vuoi" if _tempo_reale() else "Tocca a te") if modo != "locale" else _tocca(_nomi()[turno]))
		_annuncio(("%sentro %d s" % [(str(fin_l.get("motivo", "")) + ", ") if str(fin_l.get("motivo", "")) != "" else "", int(fin_l.get("secondi", 6))]) if fin_l is Dictionary else "")
		var senza_zona: Array = partita.mosse(turno).filter(func(m): return not m.has("zona") and not m.has("da"))
		# M36.5: le mosse che differiscono solo per la posizione nel mazzo diventano un controllo solo
		var di_posizione: Array = senza_zona.filter(func(m): return m.has("posizione"))
		if di_posizione.size() > 1:
			senza_zona = senza_zona.filter(func(m): return not m.has("posizione"))
			var massimo := 0
			for m in di_posizione:
				massimo = maxi(massimo, int(m.posizione))
			_crea_riga_posizione(di_posizione, massimo)
		for m in senza_zona:
			if bool(m.get("chiede_testo", false)):
				# mossa a parole (indovinare, dichiarare, scrivere un numero): campo di testo e bottone
				var campo := LineEdit.new()
				campo.placeholder_text = str(m.get("suggerimento", "Scrivi qui"))
				campo.custom_minimum_size = Vector2(220, 0)
				barra_mosse.add_child(campo)
				var invia := func():
					var m2: Dictionary = m.duplicate(true)
					m2["valore"] = campo.text.strip_edges()
					_mossa_umana(m2)
				campo.text_submitted.connect(func(_t): invia.call())
				Stile.bottone(barra_mosse, Lingua.g(str(m.testo)), invia, true)
			elif str(m.testo) == "Fine turno":
				_bottone_fine(m, fine_serve)
			else:
				# aste: tante offerte, un bottone col solo numero (la frase intera sta nel suggerimento), se no coprono il tavolo
				var numero: bool = str(m.get("azione", "")) == "offri" and m.has("quante") and senza_zona.size() > 4
				var b := Stile.bottone(barra_mosse, str(int(m.quante)) if numero else Lingua.g(str(m.testo)), _mossa_umana.bind(m), true)
				if numero:
					b.tooltip_text = Lingua.g(str(m.testo))
		if sovr != "":   # M42.6 (Design): la riga in basso dice la stessa scelta della sovrimpressione
			_annuncio(sovr.left(1).to_lower() + sovr.substr(1))
		elif fine_serve:
			_annuncio("premi Fine turno")
		elif not fin_l is Dictionary and not _riga_posizione:
			_annuncio(_minuscola(_cosa_fare(turno)))
	else:
		tavolo.togli_tuo()
		stato_label.text = "Si gioca senza turni" if _tempo_reale() else _tocca(_nomi()[turno])
		_annuncio("" if _tempo_reale() else _terza_persona(_minuscola(_cosa_fare(turno))))
		if not umani[turno] and modo != "online" and not _attesa_ai and not _tempo_reale():
			_turno_ai()

var _riep_scorre: ScrollContainer
var _riga_stato: HBoxContainer

## M81.4: le due barre stanno sempre nello schermo. I contatori prendono lo spazio che resta; le mosse stanno in fila accanto al testo
## e, se non ci stanno, vanno a capo in una riga loro (telefono, o tante scelte come «Prometto 0…8»).
func _sistema_barre() -> void:
	if not is_instance_valid(barra_mosse) or not is_instance_valid(_riga_stato) or not is_instance_valid(_riep_scorre):
		return
	if _riep_scorre.visible:
		var ah := _riep_scorre.get_parent() as Control
		var serve := riepilogo_box.get_combined_minimum_size().x
		var altri := ah.get_combined_minimum_size().x - _riep_scorre.get_combined_minimum_size().x
		_riep_scorre.custom_minimum_size.x = clampf(size.x - 40.0 - altri, 0.0, serve)
	var largo := 0.0
	for c in barra_mosse.get_children():
		largo += (c as Control).get_combined_minimum_size().x + 8.0
	annuncio_label.autowrap_mode = TextServer.AUTOWRAP_OFF
	annuncio_label.custom_minimum_size.x = 0.0
	var testo := 0.0
	for c in _riga_stato.get_children():
		if c != barra_mosse and (c as Control).visible:
			testo += (c as Control).get_combined_minimum_size().x + 10.0
	var troppo := testo - (size.x - 40.0)
	if troppo > 0.0 and annuncio_label.visible:   # telefono: la frase va a capo invece di allargare la barra
		annuncio_label.custom_minimum_size.x = maxf(80.0, annuncio_label.get_combined_minimum_size().x - troppo)
		annuncio_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	var sotto := largo > 0.0 and largo + testo > size.x - 40.0
	var casa: Node = _riga_stato.get_parent() if sotto else _riga_stato
	if barra_mosse.get_parent() != casa:
		barra_mosse.reparent(casa, false)
	for lato in ["margin_top", "margin_bottom"]:   # con due righe serve aria dal bordo
		(_riga_stato.get_parent().get_parent() as Control).add_theme_constant_override(lato, 10 if sotto or annuncio_label.autowrap_mode != TextServer.AUTOWRAP_OFF else 0)
	barra_mosse.alignment = FlowContainer.ALIGNMENT_CENTER if sotto else FlowContainer.ALIGNMENT_END
	barra_mosse.custom_minimum_size.x = 0.0 if sotto else maxf(0.0, largo - 8.0)

## M41.7: Fine turno in basso a destra, pillola inchiostro 48 px (Invio lo preme); quando serve diventa menta
## con un alone che pulsa tre volte e poi resta un anello fermo (con movimento ridotto solo l'anello).
var _fine_da := -1.0   # quando Fine turno ha cominciato a servire (-1: non serve)

func _bottone_fine(m: Dictionary, serve: bool) -> void:
	var marg := MarginContainer.new()   # spazio per l'alone: nella barra non si taglia
	for lato in ["margin_top", "margin_bottom"]:
		marg.add_theme_constant_override(lato, 12)
	marg.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	barra_mosse.add_child(marg)
	var b := Stile.bottone(marg, Lingua.g(str(m.testo)), _mossa_umana.bind(m))
	b.custom_minimum_size = Vector2(168, 48)
	b.tooltip_text = "Fine turno (Invio)"
	b.add_theme_font_size_override("font_size", 16)
	b.add_theme_font_override("font", Stile.font_ui(600))
	var fondo: Color = Stile.ui.accent if serve else Stile.ui.ink
	var testo: Color = Stile.ui.on_accent if serve else Stile.ui.on_ink
	for st in ["normal", "hover", "pressed"]:
		var sb := StyleBoxFlat.new()
		sb.bg_color = (Stile.ui.accent_hover if st == "hover" else Stile.ui.accent_active if st == "pressed" else fondo) if serve else (fondo.lerp(Color.WHITE if not Stile.scuro else Color.BLACK, 0.12) if st == "hover" else fondo)
		sb.set_corner_radius_all(24)
		sb.content_margin_left = 24
		sb.content_margin_right = 24
		b.add_theme_stylebox_override(st, sb)
	for c in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		b.add_theme_color_override(c, testo)
	var sc := Shortcut.new()
	for k in [KEY_ENTER, KEY_KP_ENTER]:
		var ev := InputEventKey.new()
		ev.keycode = k
		sc.events.append(ev)
	b.shortcut = sc
	b.shortcut_in_tooltip = false
	barra_mosse.move_child(marg, -1)   # sempre l'ultimo a destra
	if not serve:
		return
	var alone := AloneFine.new()
	alone.colore = fondo
	b.add_child(alone)
	var gia := Time.get_ticks_msec() / 1000.0 - _fine_da
	alone.t = AloneFine.DURATA if _movimento_ridotto() else minf(gia, AloneFine.DURATA)
	if alone.t < AloneFine.DURATA:   # riparte da dove era: la barra si ricostruisce a ogni aggiornamento
		alone.create_tween().tween_property(alone, "t", AloneFine.DURATA, AloneFine.DURATA - alone.t)

func _movimento_ridotto() -> bool:
	return OS.has_feature("web") and bool(JavaScriptBridge.eval("matchMedia('(prefers-reduced-motion: reduce)').matches", true))

class AloneFine extends Control:
	const DURATA := 4.8   # tre pulsazioni da 1,6 s
	var colore := Color.BLUE
	var t := 0.0:
		set(v):
			t = v
			queue_redraw()
	func _ready() -> void:
		show_behind_parent = true
		mouse_filter = Control.MOUSE_FILTER_IGNORE
		get_parent().resized.connect(queue_redraw)
	func _draw() -> void:
		var sb := StyleBoxFlat.new()
		var g := 3.0
		if t < DURATA:   # l'alone si allarga da 0 a 10 px e svanisce
			var f := fmod(t, 1.6) / 1.6
			g = 10.0 * f
			sb.bg_color = Color(colore, 0.5 * (1.0 - f))
		else:            # l'anello fermo: 3 px al 40%
			sb.draw_center = false
			sb.set_border_width_all(3)
			sb.border_color = Color(colore, 0.4)
		sb.set_corner_radius_all(int(24 + g))
		sb.anti_aliasing = true
		draw_style_box(sb, Rect2(Vector2.ZERO, get_parent().size).grow(g))

func _aggiorna_riepilogo() -> void:
	for c in riepilogo_box.get_children():
		riepilogo_box.remove_child(c)
		c.queue_free()
	var voci: Array = regole.riepilogo(partita.stato, chi_guarda).filter(func(r): return r is Dictionary)
	tavolo.in_barra = voci.map(func(r): return str(r.get("testo", "")).to_lower())
	for k in voci.size():
		var testo := Lingua.g(str(voci[k].get("testo", "")))
		if k > 0:
			Stile.etichetta(riepilogo_box, "·", 13, null, "Tenue").size_flags_vertical = Control.SIZE_SHRINK_CENTER
		# una parola sola: "Mazzo 30"; una frase: "In mano ad AI 2: 3"
		Stile.etichetta(riepilogo_box, testo + (":" if " " in testo else ""), 13, null, "Attenuato").size_flags_vertical = Control.SIZE_SHRINK_CENTER
		var n := Stile.etichetta(riepilogo_box, str(voci[k].get("valore", "")), 13, null, "Attenuato")
		n.add_theme_font_override("font", Stile.font_mono(400))
		n.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var eff: Array = regole.effetti(partita.stato, chi_guarda)
	effetti_box.visible = not eff.is_empty()
	effetti_testo.text = "\n".join(eff.map(func(e): return "• %s%s%s" % [(str(e.get("chi", "")) + ": ") if str(e.get("chi", "")) != "" else "", Lingua.g(str(e.get("testo", ""))), (" (%s)" % Lingua.g(str(e.durata))) if str(e.get("durata", "")) != "" else ""] if e is Dictionary else "• " + str(e)))

## M81.4: in partita i giochi di carte a dati non contano ancora la penalità della mano (a inizio partita sembrava un errore).
func _punti_ora() -> Array:
	return regole.punti_in_vista(partita.stato) if regole.has_method("punti_in_vista") else regole.punteggi(partita.stato)

## M63 §4 (Design): al telefono i punti li dice la striscia degli avversari, le pillole in alto spariscono.
func _nascondi_pillole() -> void:
	if _tel_partita and tavolo and tavolo.striscia_attiva():
		punti_box.visible = false

func _aggiorna_punti() -> void:
	_nascondi_pillole()
	for c in punti_box.get_children():
		punti_box.remove_child(c)
		c.queue_free()
	var punti: Array = _punti_ora()
	var mostra: bool = bool(aspetto.get("mostra_punti", true)) or partita.finita()
	var nomi := _nomi()
	var piccoli := nomi.size() > 6
	for i in nomi.size():
		# pillola: pallino del colore del giocatore, nome, punti in mono; chi è di turno ha il contorno pieno
		var p := PanelContainer.new()
		p.theme_type_variation = "PillolaTurno" if i == partita.di_turno() and not partita.finita() else "Pillola"
		p.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		var h := HBoxContainer.new()
		h.add_theme_constant_override("separation", 7)
		p.add_child(h)
		var pal := Pallino.new()
		pal.colore = Color(COLORI[i % COLORI.size()])
		pal.custom_minimum_size = Vector2(10, 10)
		pal.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		h.add_child(pal)
		var nome: String = nomi[i] if not piccoli else (nomi[i] as String).left(7)
		Stile.etichetta(h, nome, 14 if not piccoli else 12).tooltip_text = nomi[i]
		if i < posti.size() and str(posti[i].get("tipo", "")) == "ai":   # M36.4: clic per rinominarlo
			p.mouse_filter = Control.MOUSE_FILTER_STOP
			p.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
			p.tooltip_text = "%s: clic per cambiare il nome" % nomi[i]
			p.gui_input.connect(func(ev): if ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT: _rinomina(i))
		if int(partita.stato.get("primo_giocatore", -1)) == i:   # M32: chi tiene il segnalino del primo giocatore
			# Design: lo stesso segnalino in piccolo, un disco avorio con "1" scuro, tra il nome e i punti
			var disco := PanelContainer.new()
			var sb := StyleBoxFlat.new()
			sb.bg_color = Stile.PIANO_TESTO
			sb.set_corner_radius_all(7)
			sb.border_color = Color("#0B0B0C")
			sb.set_border_width_all(1)
			disco.add_theme_stylebox_override("panel", sb)
			disco.custom_minimum_size = Vector2(14, 14)
			disco.size_flags_vertical = Control.SIZE_SHRINK_CENTER
			disco.tooltip_text = "Primo giocatore"
			var uno := Label.new()
			uno.text = "1"
			uno.add_theme_font_override("font", Stile.font_ui(600))
			uno.add_theme_font_size_override("font_size", 10)
			uno.add_theme_color_override("font_color", Color("#0B0B0C"))
			uno.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			uno.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
			disco.add_child(uno)
			h.add_child(disco)
		if mostra and i < punti.size():
			var pt := Stile.etichetta(h, str(punti[i]), 14 if not piccoli else 12, null, "Mono")
			pt.tooltip_text = nomi[i]
		punti_box.add_child(p)

## La cronaca: la voce più recente in alto e piena, le altre attenuate; il nome di chi agisce in 500.
func _aggiorna_log() -> void:
	if log_label == null or partita == null:
		return
	if not _storia.is_empty():
		_log_storia()
		return
	if _punto_cronaca and _pillola_cronaca.visible:
		_punto_cronaca.visible = (partita.stato.get("log", []) as Array).size() > _righe_viste
	var righe: Array = (partita.stato.get("log", []) as Array).slice(-60)
	righe.reverse()
	var nomi := _nomi()
	var out: Array = []
	for k in righe.size():
		var r := Lingua.g(str(righe[k])).replace("[", "[lb]")
		for n in nomi:
			if r.begins_with(str(n) + " "):
				r = "[b]%s[/b]%s" % [n, r.substr(str(n).length())]
				break
		out.append("[color=#%s]%s[/color]" % [(Stile.ui.text if k == 0 else Stile.ui.muted).to_html(false), r])
	log_label.text = "\n".join(out)

# ---------- mosse ----------

func _mossa_umana(m: Dictionary, confermata := false) -> void:
	if bool(m.get("chiede_testo", false)) and not m.has("valore"):
		_chiedi_testo(m)
		return
	tavolo.togli_tuo()   # M31: ha agito: resta la pillola "di turno" in alto
	if bool(m.get("conferma", false)) and not confermata:
		# solo le mosse irreversibili o costose chiedono conferma
		var d := ConfirmationDialog.new()
		d.dialog_text = tr("Confermi: %s?") % Lingua.g(str(m.get("testo", "")))
		d.ok_button_text = "Sì"
		d.cancel_button_text = "No"
		add_child(d)
		d.confirmed.connect(func(): _mossa_umana(m, true))
		d.popup_centered()
		return
	var n: int = partita.mosse_fatte.size()
	var tr := _tempo_reale()
	if tr and modo == "online":
		# senza turni due giocatori possono muovere nello stesso istante: decide l'ordine il server (la prima che arriva);
		# la mossa si applica quando torna dal server, uguale per tutti. Se un altro è arrivato prima, la mossa si perde.
		var mr: Dictionary = m.duplicate()
		mr["__da"] = chi_guarda
		stato_label.text = "Mossa inviata…"
		rete.invia(mr, n)
		return
	tavolo.ultimo_attore = chi_guarda if tr else partita.di_turno()
	if partita.gioca(m, [], chi_guarda if tr else -1):
		if modo == "online":
			rete.invia(m.duplicate(), n)
		if not _tut.is_empty() and _tut_i < _tut.size() and str(_tut[_tut_i].get("attendi", "")) == "mossa":
			_tut_i += 1
			_passo_tutorial()
		_aggiorna()

## Una mossa a parole fatta cliccando sul tavolo: chiede il testo in una finestrella.
func _chiedi_testo(m: Dictionary) -> void:
	var d := ConfirmationDialog.new()
	d.title = Lingua.g(str(m.get("testo", "Scrivi")))
	var campo := LineEdit.new()
	campo.placeholder_text = str(m.get("suggerimento", "Scrivi qui"))
	d.add_child(campo)
	add_child(d)
	d.confirmed.connect(func():
		var m2: Dictionary = m.duplicate(true)
		m2["valore"] = campo.text.strip_edges()
		_mossa_umana(m2))
	d.popup_centered(Vector2i(420, 140))
	campo.grab_focus()

func _tempo_reale() -> bool:
	# M12: anche una finestra di risposta fuori turno si gioca senza turni (chi può rispondere risponde)
	return bool(info.get("tempo_reale", false)) or (partita != null and partita.stato.get("finestra") is Dictionary)

## M12: alla scadenza della finestra, chi non ha risposto lascia passare (gli umani che non hanno cliccato).
var _finestra_vista := -1
var _barra_fin: ColorRect
var _barra_fin_piena: ColorRect
func _timer_finestra() -> void:
	var fin = partita.stato.get("finestra") if partita != null else null
	if not fin is Dictionary or int(fin.get("n", 0)) == _finestra_vista:
		return
	_finestra_vista = int(fin.get("n", 0))
	var n_fin := _finestra_vista
	var durata := float(fin.get("secondi", 6.0)) * (0.5 if Stile.veloce else 1.0)
	if _barra_fin:
		_barra_fin.visible = true
		_barra_fin_piena.size.x = 120
		var tw := create_tween()
		tw.tween_property(_barra_fin_piena, "size:x", 0.0, durata)
		tw.tween_callback(func(): _barra_fin.visible = false)
	get_tree().create_timer(durata).timeout.connect(func():
		var ora_fin = partita.stato.get("finestra") if partita != null else null
		if not ora_fin is Dictionary or int(ora_fin.get("n", 0)) != n_fin:
			return
		for g in (ora_fin.attesa as Array).duplicate():
			if umani[g]:
				for m in partita.mosse(g):
					if m.get("passa_finestra", false):
						partita.gioca(m, [], g)
						break
		_aggiorna())

## Tempo reale: ogni giocatore AI sceglie la sua mossa e la fa dopo l'attesa decisa dalle regole (attesa_ia); se intanto
## la partita cambia, ci ripensa. Chi sta per giocare compare nella barra in basso.
func _ciclo_tempo_reale() -> void:
	if partita == null or partita.finita() or modo == "online" or not _storia.is_empty():
		return
	var n: int = partita.mosse_fatte.size()
	var ora := Time.get_ticks_msec() / 1000.0
	for g in posti.size():
		if umani[g]:
			continue
		var pr: Dictionary = _programmate.get(g, {})
		if not pr.is_empty() and int(pr.n) == n:
			continue
		var legali: Array = partita.mosse(g)
		if legali.is_empty():
			_programmate.erase(g)
			continue
		var m: Dictionary = legali[0] if legali.size() == 1 else IA.scegli(regole, partita.stato, g, str(posti[g].get("livello", livello)), partita.rng, 200, posti[g].get("persona", {}), str(posti[g].get("strategia", "")))
		if partita.stato.get("finestra") is Dictionary:
			# M12: nella finestra l'AI risponde se ha una risposta (la prima), altrimenti lascia passare
			var risposte := legali.filter(func(x): return not x.get("passa_finestra", false))
			m = risposte[0] if not risposte.is_empty() else legali[0]
		var attesa := float(regole.attesa_ia(partita.stato, g, m)) * (0.5 if Stile.veloce else 1.0)
		var fin_p = partita.stato.get("finestra")
		if fin_p is Dictionary and bool(fin_p.get("primo", false)) and not m.get("passa_finestra", false):
			attesa = randf_range(0.7, 2.2)   # richiesta 16: "il primo che clicca", un tempo di reazione umano
		_programmate[g] = {"mossa": m, "quando": ora + attesa, "n": n}
		get_tree().create_timer(attesa).timeout.connect(_mossa_programmata.bind(g, n))
	var prossimo := -1
	var prima := INF
	for g in _programmate:
		if float(_programmate[g].quando) < prima:
			prima = float(_programmate[g].quando)
			prossimo = g
	if prossimo >= 0 and stato_label:
		stato_label.text = "%s sta per giocare…" % _nomi()[prossimo] if prima - ora < 1.0 else "Gioca quando vuoi"

func _mossa_programmata(g: int, n: int) -> void:
	if partita == null or partita.finita() or partita.mosse_fatte.size() != n or not _programmate.has(g):
		return
	var m: Dictionary = _programmate[g].mossa
	_programmate.erase(g)
	tavolo.ultimo_attore = g
	partita.gioca(m, [], g)
	_aggiorna()

func _turno_ai() -> void:
	_attesa_ai = true
	# M16: un ritmo leggibile: una pausa prima di ogni mossa dell'AI (Veloce per correre)
	await get_tree().create_timer((1.3 if modo == "ai" else 0.9) * (0.35 if Stile.veloce else 1.0)).timeout
	while tavolo != null and tavolo.in_evento():
		await tavolo.evento_finito
	_attesa_ai = false
	if partita == null or partita.finita() or umani[partita.di_turno()] or not _storia.is_empty():
		return
	var chi: int = partita.di_turno()
	var posto: Dictionary = posti[chi] if chi < posti.size() else {}
	var m: Dictionary = IA.scegli(regole, partita.stato, chi, str(posto.get("livello", livello)), partita.rng, 600, posto.get("persona", {}), str(posto.get("strategia", "")))
	tavolo.ultimo_attore = chi
	var righe_prima: int = (partita.stato.get("log", []) as Array).size()
	if not m.is_empty():
		partita.gioca(m)
	_aggiorna()
	# il banner dice cosa ha fatto: la riga nuova della cronaca ("Bot 2 gioca 7 di coppe"), o la mossa con il nome
	var nuove: Array = (partita.stato.get("log", []) as Array).slice(righe_prima)
	if not tavolo.in_evento() and not m.is_empty():
		tavolo.mostra_banner(Lingua.g(str(nuove[0])) if not nuove.is_empty() else "%s: %s" % [_nomi()[chi], Lingua.g(str(m.get("testo", "")))], 1.4 * (0.4 if Stile.veloce else 1.0))
	if not m.is_empty():
		_sintesi_ai(chi, nuove, m)

## M31: "Giada: muove il Walker a Mercato, compra Volpe". Le righe nuove della cronaca senza il nome davanti; senza cronaca, la mossa.
## Resta 4 s, più 1,5 s per ogni mossa oltre la prima (Veloce: la metà).
func _sintesi_ai(chi: int, nuove: Array, m: Dictionary) -> void:
	var nome: String = _nomi()[chi]
	if chi != _sint_chi:
		_sint_chi = chi
		_sint_righe = []
	var righe: Array = nuove if not nuove.is_empty() else [str(m.get("testo", ""))]
	for r in righe:
		var t := Lingua.g(str(r).strip_edges()).trim_suffix(".")
		if t.begins_with(nome + " "):
			t = t.substr(nome.length() + 1)
		elif t.begins_with(nome + ": "):
			t = t.substr(nome.length() + 2)
		if t != "":
			_sint_righe.append(t)
	tavolo.mostra_sintesi(chi, nome, ", ".join(_sint_righe), (2.0 + 0.8 * maxf(0, _sint_righe.size() - 1)) * (0.5 if Stile.veloce else 1.0))

## M31: cosa può fare chi è di turno, in poche parole: i verbi delle sue mosse ("muovi, compra o costruisci").
## Un gioco può dirlo meglio con regole.cosa_fare(stato, giocatore).
func _minuscola(t: String) -> String:
	return t.left(1).to_lower() + t.substr(1)

## Richiesta 26: l'istruzione per un avversario in terza persona ("scegli un mazzetto" → "sceglie un mazzetto").
## Gli imperativi in -a restano (gioca, pesca); in -i diventano -e (prendi → prende); i brevi irregolari dalla tabella.
func _terza_persona(t: String) -> String:
	var p := t.split(" ", true, 1)
	var v := str(p[0])
	var irr := {"fai": "fa", "vai": "va", "dai": "dà", "stai": "sta", "hai": "ha", "sei": "è", "puoi": "può", "di'": "dice", "tieni": "tiene", "vieni": "viene"}
	if irr.has(v):
		v = irr[v]
	elif v.ends_with("i") and v.length() > 2:
		v = v.left(-1) + "e"
	return v + ((" " + str(p[1])) if p.size() > 1 else "")

func _cosa_fare(turno: int) -> String:
	if regole.has_method("cosa_fare"):
		var t := str(regole.cosa_fare(partita.stato, turno))
		if t != "":
			return Lingua.g(t)
	var verbi: Array = []
	for mv in partita.mosse(turno):
		var v := Lingua.g(str(mv.get("testo", ""))).strip_edges().split(" ")[0].to_lower().trim_suffix(":")
		if v != "" and not v in verbi:
			verbi.append(v)
	if verbi.is_empty():
		return "scegli sul tavolo"
	verbi = verbi.slice(0, 4)
	return verbi[0] if verbi.size() == 1 else ", ".join(verbi.slice(0, verbi.size() - 1)) + " o " + verbi[-1]

func _annulla() -> void:
	if partita == null or modo == "online" or not _storia.is_empty():
		return
	# annulla fino all'ultima mossa di un umano (quelle dell'AI si rifanno)
	while partita.annulla():
		if umani[partita.di_turno()]:
			break
	_aggiorna()

## M38: Esc annulla e Ctrl+S salva, anche con il fuoco in un campo (prima che il campo prenda il tasto).
func _input(e: InputEvent) -> void:
	if not _storia.is_empty() and e is InputEventKey and e.pressed and e.keycode in [KEY_LEFT, KEY_RIGHT] and _mod.is_empty():
		_vai_turno(_turno_storia() + (1 if e.keycode == KEY_RIGHT else -1))   # M43.3: ← → tra i turni
		get_viewport().set_input_as_handled()
		return
	if _mod.is_empty() or not (e is InputEventKey) or not e.pressed or e.echo:
		return
	if _mod.has("dialogo") and is_instance_valid(_mod.dialogo):
		return
	if e.keycode == KEY_ESCAPE:
		_annulla_modifica_carta()
		get_viewport().set_input_as_handled()
	elif e.keycode == KEY_S and (e.ctrl_pressed or e.meta_pressed):
		_salva_carta()
		get_viewport().set_input_as_handled()

# ---------- M38: modificare i dati di una carta (solo il designer) ----------
var _mod := {}   # {pannello, bozza, originale, salva, errore, err_nome, cambiata, dialogo}
const NON_MODIFICABILI := ["n", "indice", "copie"]

func _apri_modifica(carta: Dictionary) -> void:
	var bozza := carta.duplicate(true)
	tavolo.in_modifica = true
	tavolo._dettaglio = bozza
	var p := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(Color("#0B0B0C"), 0.96)
	sb.set_corner_radius_all(12)
	sb.set_content_margin_all(20)
	p.add_theme_stylebox_override("panel", sb)
	p.set_anchors_preset(Control.PRESET_RIGHT_WIDE)
	p.offset_left = -344
	p.offset_right = -24
	p.offset_top = 24
	p.offset_bottom = -24
	tavolo.add_child(p)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 12)
	p.add_child(v)
	Stile.etichetta(v, "Modifica la carta", 18, Stile.PIANO_TESTO)
	var visti := {}
	var copie := _conta_carte(partita.stato, _chiave_carta(carta), visti)
	if copie > 1:
		Stile.etichetta(v, tr("Cambia tutte le %d copie") % copie, 13, Color(Stile.PIANO_TESTO, 0.6))
	var sc := ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	v.add_child(sc)
	var campi := VBoxContainer.new()
	campi.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	campi.add_theme_constant_override("separation", 6)
	sc.add_child(campi)
	_mod = {"pannello": p, "bozza": bozza, "originale": carta, "cambiata": false}
	var cambiata := func():
		_mod.cambiata = true
		tavolo.queue_redraw()
		_valida_modifica()
	var primo: Control = null
	var kn := "nome" if bozza.get("nome") is String else "titolo"
	_mod["kn"] = kn
	if bozza.get(kn) is String:
		_etichetta_campo(campi, "NOME")
		var le := LineEdit.new()
		le.text = bozza[kn]
		le.caret_column = le.text.length()
		le.add_theme_font_size_override("font_size", 14)
		campi.add_child(le)
		le.text_changed.connect(func(t): bozza[kn] = t; cambiata.call())
		primo = le
		var en := Stile.etichetta(campi, "Il nome non può essere vuoto", 12, Color("#E5484D"))
		en.visible = false
		_mod["err_nome"] = en
	if bozza.get("testo") is String:
		_etichetta_campo(campi, "TESTO")
		var te := TextEdit.new()
		te.text = bozza.testo
		te.custom_minimum_size.y = 110
		te.wrap_mode = TextEdit.LINE_WRAPPING_BOUNDARY
		te.add_theme_font_size_override("font_size", 14)
		campi.add_child(te)
		te.text_changed.connect(func(): bozza["testo"] = te.text; cambiata.call())
		if primo == null:
			primo = te
	for k in bozza:
		if (bozza[k] is int or bozza[k] is float) and not str(k) in NON_MODIFICABILI:
			_riga_numero(campi, str(k).to_upper(), bozza, k, cambiata)
	if bozza.get("costo") is Dictionary:
		for r in bozza.costo:
			_riga_numero(campi, "COSTO · %s" % str(r).to_upper(), bozza.costo, r, cambiata)
	if bozza.get("costi") is Array:
		var alt: Array = bozza.costi
		for i in alt.size():
			if alt[i] is Dictionary:
				for r in alt[i]:
					_riga_numero(campi, ("COSTO · %s" % str(r).to_upper()) + (" (OPPURE %d)" % (i + 1) if alt.size() > 1 else ""), alt[i], r, cambiata)
	var er := Stile.etichetta(v, "Non riesco a salvare: la dashboard è accesa?", 13, Color("#E5484D"))
	er.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	er.visible = false
	var riga := HBoxContainer.new()
	riga.alignment = BoxContainer.ALIGNMENT_END
	riga.add_theme_constant_override("separation", 10)
	v.add_child(riga)
	_su_scuro(Stile.bottone(riga, "Annulla", _annulla_modifica_carta), false)
	_mod["salva"] = _su_scuro(Stile.bottone(riga, "Salva", _salva_carta), true)
	_mod["errore"] = er
	if primo:
		primo.grab_focus.call_deferred()
	tavolo.queue_redraw()

## I bottoni sui pannelli scuri (Design M38-M39): azione = avorio pieno con testo #0B0B0C 600;
## fantasma = testo avorio all 85% e bordo avorio 1 px al 30%.
func _su_scuro(b: Button, azione: bool) -> Button:
	b.theme_type_variation = ""
	var avorio := Color("#F5F1E8")
	for st in ["normal", "hover", "pressed", "focus", "disabled"]:
		var sb := StyleBoxFlat.new()
		sb.set_corner_radius_all(8)
		sb.content_margin_left = 14
		sb.content_margin_right = 14
		if azione:
			sb.bg_color = avorio.darkened(0.08) if st in ["hover", "pressed"] else Color(avorio, 0.5 if st == "disabled" else 1.0)
		else:
			sb.bg_color = Color(avorio, 0.08) if st in ["hover", "pressed"] else Color(0, 0, 0, 0)
			sb.border_color = Color(avorio, 0.3)
			sb.set_border_width_all(1)
		if st == "focus":
			sb.draw_center = false
			sb.border_color = Stile.ui.accent
			sb.set_border_width_all(2)
		b.add_theme_stylebox_override(st, sb)
	var testo := Color("#0B0B0C") if azione else Color(avorio, 0.85)
	for c in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		b.add_theme_color_override(c, testo)
	b.add_theme_color_override("font_disabled_color", Color(testo, 0.6))
	if azione:
		b.add_theme_font_override("font", Stile.font_ui(600))
	return b

func _etichetta_campo(padre: Node, testo: String) -> void:
	var l := Stile.etichetta(padre, testo, 12, Color(Stile.PIANO_TESTO, 0.7), "Mono")
	l.add_theme_color_override("font_color", Color(Stile.PIANO_TESTO, 0.7))

## "etichetta · [−] n [+]": interi, minimo 0.
func _riga_numero(padre: Node, testo: String, d: Dictionary, k, cambiata: Callable) -> void:
	var r := HBoxContainer.new()
	r.add_theme_constant_override("separation", 6)
	padre.add_child(r)
	var l := Stile.etichetta(r, testo, 12, Color(Stile.PIANO_TESTO, 0.7), "Mono")
	l.add_theme_color_override("font_color", Color(Stile.PIANO_TESTO, 0.7))
	l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	l.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	l.clip_text = true
	var num := Label.new()
	var scrivi := func(n: int):
		d[k] = maxi(0, n)
		num.text = str(d[k])
		cambiata.call()
	var meno := Stile.bottone(r, "−", func(): scrivi.call(int(d[k]) - 1))
	num.text = str(int(d[k]))
	num.custom_minimum_size.x = 32
	num.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	num.add_theme_font_override("font", Stile.font_mono())
	num.add_theme_font_size_override("font_size", 14)
	num.add_theme_color_override("font_color", Stile.PIANO_TESTO)
	r.add_child(num)
	var piu := Stile.bottone(r, "+", func(): scrivi.call(int(d[k]) + 1))
	for b in [meno, piu]:
		_su_scuro(b, false)
		b.custom_minimum_size = Vector2(32, 32)
	d[k] = int(d[k])

## Come si riconosce una carta nei dati: il suo id, se no il nome (o titolo). Vuoto: non è una carta.
func _chiave_carta(x: Dictionary) -> String:
	if not (x.get("nome") is String or x.get("titolo") is String):
		return ""
	return str(x.get("id", x.get("nome", x.get("titolo", ""))))

func _valida_modifica() -> void:
	if _mod.is_empty():
		return
	var vuoto: bool = _mod.bozza.get(_mod.kn) is String and str(_mod.bozza[_mod.kn]).strip_edges() == ""
	if _mod.has("err_nome"):
		_mod.err_nome.visible = vuoto
	_mod.salva.disabled = vuoto

## Le copie di una carta nella partita; una copia che compare in due viste dello stato (stesso "n") conta una volta.
func _conta_carte(x, id: String, visti: Dictionary) -> int:
	if x is Dictionary:
		if _chiave_carta(x) == id:
			var chiave = x.get("n", visti.size())
			if visti.has(chiave):
				return 0
			visti[chiave] = true
			return 1
		return x.values().reduce(func(a, v): return a + _conta_carte(v, id, visti), 0)
	if x is Array:
		return x.reduce(func(a, v): return a + _conta_carte(v, id, visti), 0)
	return 0

## Tutte le carte con quell'id nella partita prendono i dati nuovi: la partita li usa subito.
func _applica_carta(x, id: String, campi: Dictionary) -> void:
	if x is Dictionary:
		if _chiave_carta(x) == id:
			for k in campi:
				if x.has(k):
					x[k] = campi[k].duplicate(true) if (campi[k] is Array or campi[k] is Dictionary) else campi[k]
			return
		for v in x.values():
			_applica_carta(v, id, campi)
	elif x is Array:
		for v in x:
			_applica_carta(v, id, campi)

func _salva_carta() -> void:
	if _mod.is_empty() or _mod.salva.disabled:
		return
	var bozza: Dictionary = _mod.bozza
	var campi := {}
	for k in bozza:
		if str(k) in ["nome", "titolo", "testo", "costi", "costo"] or ((bozza[k] is int or bozza[k] is float) and not str(k) in NON_MODIFICABILI):
			campi[k] = bozza[k]
	_mod.salva.text = "Salvo…"
	_mod.salva.disabled = true
	_mod.errore.visible = false
	var base: String = rete.base
	if OS.has_feature("web"):
		base = str(JavaScriptBridge.eval("location.origin", true))
	var h := HTTPRequest.new()
	add_child(h)
	var id := _chiave_carta(_mod.originale)
	h.request_completed.connect(func(esito, codice, _t, _b):
		h.queue_free()
		if _mod.is_empty():
			return
		if esito == OK and codice == 200:
			_applica_carta(partita.stato, id, campi)
			_applica_carta(_mod.originale, id, campi)
			var orig: Dictionary = _mod.originale
			_chiudi_modifica()
			_aggiorna()
			tavolo._dettaglio = orig
			tavolo.queue_redraw()
			_annuncio_per("Carta salvata", 3.0)
		else:
			_mod.salva.text = "Salva"
			_mod.salva.disabled = false
			_mod.errore.visible = true)
	if h.request("%s/api/digital/carta?g=%s" % [base, gioco.uri_encode()], ["Content-Type: application/json"], HTTPClient.METHOD_POST, JSON.stringify({"id": id, "campi": campi})) != OK:
		h.request_completed.emit(ERR_CANT_CONNECT, 0, PackedStringArray(), PackedByteArray())

func _annulla_modifica_carta() -> void:
	if _mod.is_empty():
		return
	if not bool(_mod.cambiata):
		var orig: Dictionary = _mod.originale
		_chiudi_modifica()
		tavolo._dettaglio = orig
		return
	var l := Label.new()
	l.text = "Le modifiche a questa carta non sono salvate."
	_mod["dialogo"] = _dialogo("Lasciare le modifiche?", l, [["Continua a modificare", null, false, "Ghost"], ["Lascia senza salvare", _lascia_modifica, true]])

func _lascia_modifica() -> void:
	var orig: Dictionary = _mod.originale
	_chiudi_modifica()
	tavolo._dettaglio = orig

func _chiudi_modifica() -> void:
	if _mod.is_empty():
		return
	(_mod.pannello as Node).queue_free()
	_mod = {}
	tavolo.in_modifica = false
	tavolo.queue_redraw()

func _unhandled_input(e: InputEvent) -> void:
	if _velo_disponi and is_instance_valid(_velo_disponi) and e.is_action_pressed("ui_cancel"):   # Esc: si torna a disporre
		_chiudi_dialogo(_velo_disponi, null)
		_velo_disponi = null
		get_viewport().set_input_as_handled()
		return
	if _primario_dialogo and is_instance_valid(_primario_dialogo) and e.is_action_pressed("ui_accept"):
		_primario_dialogo.pressed.emit()
		get_viewport().set_input_as_handled()
		return
	if e is InputEventKey and e.pressed and e.keycode == KEY_Z and (e.ctrl_pressed or e.meta_pressed) and partita != null:
		_annulla()

## M81.4: più mosse sulla stessa carta: un menu con i nomi delle mosse, accanto al tocco.
func _scegli_tra(mosse: Array) -> void:
	var menu := PopupMenu.new()
	menu.add_theme_font_size_override("font_size", 18)
	menu.add_theme_constant_override("v_separation", 22)   # voci alte almeno 44: si toccano col dito
	for i in mosse.size():
		menu.add_item(Lingua.g(str(mosse[i].get("testo", ""))), i)
	add_child(menu)
	menu.popup_hide.connect(menu.queue_free, CONNECT_DEFERRED)
	menu.id_pressed.connect(func(i: int): _mossa_umana(mosse[i]))
	menu.popup(Rect2i(Vector2i(get_global_mouse_position()), Vector2i(160, 0)))

## Tasto destro su un dado: scegli il risultato. La mossa che l'ha tirato si rigioca con quel risultato.
func _scegli_dado(percorso: String, indice: int, dado: Dictionary) -> void:
	if modo == "online" or partita == null:
		return
	var facce := int(dado.get("facce", 6))
	var simboli: Array = dado.get("simboli", [])
	var menu := PopupMenu.new()
	menu.add_theme_font_size_override("font_size", 18)
	for v in range(1, facce + 1):
		menu.add_item(str(simboli[v - 1]) if v <= simboli.size() else str(v), v)
	add_child(menu)
	menu.id_pressed.connect(func(v: int):
		var saltate: int = partita.cambia_dado(percorso, indice, v)
		_aggiorna()
		tavolo.mostra_banner(tr("Dado cambiato: %s") % (str(simboli[v - 1]) if v <= simboli.size() else str(v)) + (tr(" (%d mosse dopo non valgono più)") % saltate if saltate > 0 else "")))
	menu.popup(Rect2i(Vector2i(get_global_mouse_position()), Vector2i(80, 0)))

## La clessidra delle regole è finita: si gioca la mossa con "scaduto" di chi è di turno.
func _tempo_scaduto(_zona: String) -> void:
	if partita == null or partita.finita():
		return
	var chi: int = partita.di_turno()
	if modo == "online" and chi != chi_guarda:
		return
	for m in partita.mosse(chi):
		if bool(m.get("scaduto", false)):
			tavolo.ultimo_attore = chi
			partita.gioca(m)
			if modo == "online":
				rete.invia(m, partita.mosse_fatte.size() - 1)
			_aggiorna()
			return

func _mostra_regole(scheda := -1) -> void:
	Suoni.suona("foglio-gira")
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 14)
	v.custom_minimum_size = Vector2(432, 0)
	if str(breve.get("stato", "")) in ["prototipo_indietro", "regolamento_indietro"]:
		var avv := PanelContainer.new()
		var sb := Stile._box(Stile.ui.warn_soft, Color(0, 0, 0, 0), 10, 10, 8)
		avv.add_theme_stylebox_override("panel", sb)
		v.add_child(avv)
		var testo_avv := tr("Il prototipo gioca ancora le regole di prima del %s.") % _data_breve() if str(breve.stato) == "prototipo_indietro" else "Il prototipo ha regole che il regolamento non ha ancora."
		var la := Stile.etichetta(avv, testo_avv, 14, Stile.ui.warn)
		la.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	var corpo := VBoxContainer.new()
	var mostra := func(k):
		for c in corpo.get_children():
			c.queue_free()
		if k == 0:
			_breve_in(corpo)
		elif k == 1:
			_fascia(corpo, "Versione di Mintboard", "è quella che il prototipo gioca", true)
			_regolamento_in(corpo)
		else:
			_originale_in(corpo)
	var schede := ["In breve", "Regolamento"] + (["Originale"] if not originale.is_empty() else [])
	if (not breve.is_empty() and regolamento.strip_edges() != "") or not originale.is_empty():
		var h := HBoxContainer.new()
		v.add_child(h)
		_segmentate(h, schede, scheda if scheda >= 0 else (0 if not breve.is_empty() else 1), mostra)
	v.add_child(corpo)
	mostra.call(scheda if scheda >= 0 else (0 if not breve.is_empty() else 1))
	_dialogo("Come si gioca", v, [["Chiudi", null, true]])

## Le 5 voci del breve: etichetta in Label a sinistra (64 px), testo a destra; i passi del turno numerati in mono.
func _breve_in(padre: Control) -> void:
	if breve.is_empty():
		var t := Stile.etichetta(padre, str(info.get("regole_brevi", "Le regole non sono ancora scritte.")), 15, null, "Attenuato")
		t.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		return
	var info_r := " · ".join([("%s giocatori" % breve.giocatori) if str(breve.get("giocatori", "")) != "" else "", str(breve.get("durata", ""))].filter(func(x): return x != ""))
	if info_r != "":
		Stile.etichetta(padre, info_r, 13, null, "Tenue").add_theme_font_override("font", Stile.font_mono(400))
	var cambiato: Array = breve.get("cambiato", []) if breve.get("cambiato") is Array else []
	if not cambiato.is_empty():
		var c := Stile.etichetta(padre, "cambiato: " + " · ".join(cambiato), 14, null, "Attenuato")
		c.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	var g := GridContainer.new()
	g.columns = 2
	g.add_theme_constant_override("h_separation", 12)
	g.add_theme_constant_override("v_separation", 10)
	padre.add_child(g)
	for voce in [["scopo", "SCOPO"], ["preparazione", "PREPARA"], ["turno", "TURNO"], ["fine", "FINE"], ["vittoria", "VINCE"]]:
		var et := Stile.etichetta(g, voce[1], 12, null, "Etichetta")
		et.custom_minimum_size.x = 64
		et.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
		var destra := VBoxContainer.new()
		destra.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		destra.add_theme_constant_override("separation", 3)
		g.add_child(destra)
		var val = breve.get(voce[0], "")
		var righe: Array = val if val is Array else [val]
		for i in righe.size():
			var r := HBoxContainer.new()
			destra.add_child(r)
			if val is Array:
				Stile.etichetta(r, str(i + 1), 14, null, "Tenue").add_theme_font_override("font", Stile.font_mono(400))
			var t := Stile.etichetta(r, str(righe[i]), 15)
			t.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			t.custom_minimum_size.x = 300

## La fascia d'identità, in piccolo: cosa si sta leggendo (Versione di Reiner in menta, Originale su fondo incassato).
func _fascia(padre: Control, nome: String, cosa: String, reiner: bool) -> void:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", Stile._box(Stile.ui.accent_soft if reiner else Stile.ui.sunk, Color(0, 0, 0, 0), 8, 10, 6))
	padre.add_child(p)
	var t := Stile.etichetta(p, "%s  ·  %s" % [nome, cosa], 13, Stile.ui.accent if reiner else Stile.ui.text)
	t.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART

## L'Originale: il file caricato si apre fuori dal gioco (nel web una scheda col visore del browser, sul desktop il programma
## del sistema). Godot non sa mostrare un PDF dentro il dialogo.
func _originale_in(padre: Control) -> void:
	_fascia(padre, "Originale", "il file che hai caricato, così com'è", false)
	var nome := str(originale.get("file", "")).get_file()
	var pag := int(originale.get("pagine", 0)) if str(originale.get("tipo", "")) == "pdf" else 0
	Stile.etichetta(padre, nome + (" · %d pag." % pag if pag > 0 else ""), 13, null, "Tenue").add_theme_font_override("font", Stile.font_mono(400))
	var t := Stile.etichetta(padre, "Si apre fuori dal gioco, così com'è. Le regole che il prototipo gioca sono nella scheda Regolamento.", 14, null, "Attenuato")
	t.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	t.custom_minimum_size.x = 400
	var r := HBoxContainer.new()
	padre.add_child(r)
	Stile.bottone(r, "Apri l'originale", _apri_originale, true)

func _apri_originale() -> void:
	if OS.has_feature("web"):
		JavaScriptBridge.eval("window.open(%s, '_blank')" % JSON.stringify(str(originale.get("link", ""))))
	else:
		# digital/ è res://; il gioco sta in ../giochi/<slug>/
		OS.shell_open(ProjectSettings.globalize_path("res://").path_join("../giochi/%s/%s" % [gioco, str(originale.get("file", ""))]).simplify_path())

## regolamento.md con il sommario: i capitoli (numerati come nel foglio dello studio) portano alla sezione.
## Sommario a sinistra di 168 px, a capo su due righe; se lo schermo non dà al dialogo 600 px, una tendina "Capitoli".
func _regolamento_in(padre: Control) -> void:
	var stretto := get_viewport_rect().size.x < 720
	var h: BoxContainer = VBoxContainer.new() if stretto else HBoxContainer.new()
	h.add_theme_constant_override("separation", 12)
	padre.add_child(h)
	var som := VBoxContainer.new()
	som.add_theme_constant_override("separation", 2)
	var tendina := OptionButton.new()
	if stretto:
		tendina.add_item("Capitoli")
		tendina.set_item_disabled(0, true)
		h.add_child(tendina)
	else:
		som.custom_minimum_size.x = 168
		h.add_child(som)
	var testo := RichTextLabel.new()
	testo.bbcode_enabled = true
	testo.custom_minimum_size = Vector2(420 if not stretto else 300, 380)
	testo.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	testo.add_theme_font_size_override("normal_font_size", 14)
	testo.add_theme_font_size_override("bold_font_size", 16)
	testo.add_theme_constant_override("line_separation", 7)   # interlinea 1.5 sul corpo a 14 px
	testo.add_theme_constant_override("paragraph_separation", 1)
	h.add_child(testo)
	var out: Array = []
	var titoli: Array = []   # [paragrafo, titolo, livello]
	var capitoli := false   # prima del primo capitolo (##) il titolo e le note del modello per il co-designer non si mostrano
	var n := 0
	for riga in regolamento.split("\n"):
		var r := riga.strip_edges().replace("[", "[lb]")
		if r.begins_with("<!--"):
			continue
		capitoli = capitoli or r.begins_with("##")
		if not capitoli and (r.begins_with("#") or r.begins_with(">")):
			continue
		if r == "":
			continue   # le righe vuote del markdown facevano galleggiare i titoli: lo spazio lo danno separazione e spaziatore
		if r.begins_with("#"):
			if not out.is_empty():
				out.append("[font_size=6] [/font_size]")   # ~24 px prima del capitolo, 8 dopo (paragraph_separation)
			var liv := r.length() - r.lstrip("#").length()
			var t := r.lstrip("#").strip_edges()
			if liv <= 2:
				n += 1
				t = "%d  %s" % [n, t]
			titoli.append([out.size(), t, liv])
			out.append("[b]%s[/b]" % t)
		else:
			out.append(r.replace("**", ""))
	testo.text = "\n".join(out)
	for x in titoli:
		if stretto:
			tendina.add_item(("    " if int(x[2]) > 2 else "") + str(x[1]))
			continue
		var m := MarginContainer.new()
		m.add_theme_constant_override("margin_left", 12 if int(x[2]) > 2 else 0)
		som.add_child(m)
		var b := Stile.bottone(m, str(x[1]), testo.scroll_to_paragraph.bind(int(x[0])), "Ghost")
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		b.custom_minimum_size = Vector2(168 - (12 if int(x[2]) > 2 else 0), 28)
		b.size_flags_horizontal = Control.SIZE_FILL
		if int(x[2]) > 2:
			b.add_theme_color_override("font_color", Stile.ui.muted)
	if stretto:
		tendina.item_selected.connect(func(i): testo.scroll_to_paragraph(int(titoli[i - 1][0])))

func _data_breve() -> String:
	var d := str(breve.get("dal", ""))
	return "%s/%s" % [d.substr(8, 2), d.substr(5, 2)] if d.length() >= 10 else "l'ultimo cambio"

## M63 (Design, richiesta 37): accanto alla pillola «· Onora un animale…», iniziale maiuscola; il testo del gioco resta com'è.
static func _in_barra(t: String) -> String:
	return "" if t == "" else "· " + t.left(1).to_upper() + t.substr(1)

func _annuncio(t: String) -> void:
	if annuncio_label and Time.get_ticks_msec() / 1000.0 >= _annuncio_fermo:
		annuncio_label.text = _in_barra(t)

func _annuncio_per(testo: String, secondi: float) -> void:
	if annuncio_label == null:
		return
	annuncio_label.text = _in_barra(testo)
	_annuncio_fermo = Time.get_ticks_msec() / 1000.0 + secondi
	get_tree().create_timer(secondi).timeout.connect(_togli_annuncio.bind(testo))

func _togli_annuncio(testo: String) -> void:
	if annuncio_label and is_instance_valid(annuncio_label) and annuncio_label.text == _in_barra(testo):
		annuncio_label.text = ""

## Un dialogo dello studio: 480 px, angoli 16, ombra sollevata, velo dietro. bottoni: [[testo, azione o null, primario]].
func _dialogo(titolo: String, corpo: Control, bottoni: Array) -> Control:
	var velo := ColorRect.new()
	velo.color = Stile.ui.scrim
	velo.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(velo)
	var cc := CenterContainer.new()
	cc.set_anchors_preset(Control.PRESET_FULL_RECT)
	velo.add_child(cc)
	var p := PanelContainer.new()
	p.theme_type_variation = "Dialogo"
	p.custom_minimum_size = Vector2(480, 0)
	cc.add_child(p)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 16)
	p.add_child(v)
	Stile.etichetta(v, titolo, 26, null, "Titolo").autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	v.add_child(corpo)
	var h := HBoxContainer.new()
	h.alignment = BoxContainer.ALIGNMENT_END
	h.add_theme_constant_override("separation", 10)
	v.add_child(h)
	for b in bottoni:
		var bt := Stile.bottone(h, str(b[0]), _chiudi_dialogo.bind(velo, b[1]), b[3] if b.size() > 3 else bool(b[2]))
		if bool(b[2]):
			_primario_dialogo = bt
		if b.size() > 4 and bool(b[4]):
			bt.grab_focus.call_deferred()
	return velo

func _chiudi_dialogo(velo: Control, azione) -> void:
	_primario_dialogo = null
	velo.queue_free()
	if azione is Callable:
		azione.call()

func _fine() -> void:
	var w: int = regole.vincitore(partita.stato)
	var punti: Array = regole.punteggi(partita.stato)
	var titolo: String = "Pareggio!" if w < 0 else ("Hai vinto!" if umani[w] and modo == "ai" else tr("Vince %s") % _nomi()[w])
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 8)
	var ordine := range(punti.size())
	ordine.sort_custom(func(a, b): return float(punti[a]) > float(punti[b]))
	for i in ordine.slice(0, 10):
		var r := HBoxContainer.new()
		v.add_child(r)
		var pal := Pallino.new()
		pal.colore = Color(COLORI[i % COLORI.size()])
		pal.custom_minimum_size = Vector2(10, 10)
		pal.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		r.add_child(pal)
		var n := Stile.etichetta(r, "  " + str(_nomi()[i]), 16, null, "" if i == w else "Attenuato")
		n.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		Stile.etichetta(r, tr("%s punti") % str(punti[i]), 15, null, "Mono")
	# M43.3 (Design): Guarda il tavolo (fantasma) · Menu (fantasma) · Rivincita (inchiostro, ultimo)
	var bottoni := [] if modo == "online" else [["Guarda il tavolo", _guarda_tavolo, false, "Ghost"]]
	bottoni.append(["Menu", _menu, false, "Ghost"])
	if modo != "online":
		bottoni.append(["Rivincita", _ricomincia, true])
	_dialogo(titolo, v, bottoni)

# ---------- M43.3: a fine partita si guarda il tavolo e si torna a un turno ----------
var _storia := {}   # {"mosse": tutte le mosse, "inizi": la prima mossa di ogni turno, "log": il log finale, "log_a": righe di log a inizio turno}
var _banner_storia: Control

## Chiude il riquadro di fine: il tavolo finale, con la barra della storia al posto delle mosse.
func _guarda_tavolo() -> void:
	var inizi: Array = []
	var log_a: Array = []
	var round_a: Array = []
	var prima := -1
	for i in partita.mosse_fatte.size():   # un turno comincia quando cambia chi muove (le istantanee: lo stato prima di ogni mossa)
		var st: Dictionary = partita._istantanee[i].stato
		var chi: int = regole.di_turno(st)
		if chi != prima:
			inizi.append(i)
			log_a.append((st.get("log", []) as Array).size())
			round_a.append(int(st.get("round", -1)) if st.get("round") is int or st.get("round") is float else -1)
		prima = chi
	_storia = {"mosse": partita.mosse_fatte.duplicate(true), "inizi": inizi, "log": (partita.stato.get("log", []) as Array).duplicate(), "log_a": log_a, "round_a": round_a}
	_aggiorna()

func _esci_storia() -> void:
	_storia = {}
	if stato_label:
		stato_label.get_parent().visible = true
	if is_instance_valid(_banner_storia):
		_banner_storia.queue_free()
	_banner_storia = null

## Dove siamo: 0..M-1 l'inizio di quel turno, M la fine.
func _turno_storia() -> int:
	var n: int = partita.mosse_fatte.size()
	var inizi: Array = _storia.inizi
	if n >= (_storia.mosse as Array).size():
		return inizi.size()
	var j := 0
	for k in inizi.size():
		if int(inizi[k]) <= n:
			j = k
	return j

## Indietro con le istantanee (annulla), avanti rigiocando le mosse (stesso seme: stessa partita).
func _vai_turno(j: int) -> void:
	var inizi: Array = _storia.inizi
	j = clampi(j, 0, inizi.size())
	var meta: int = (_storia.mosse as Array).size() if j == inizi.size() else int(inizi[j])
	while partita.mosse_fatte.size() > meta and partita.annulla():
		pass
	while partita.mosse_fatte.size() < meta:
		if not partita.gioca(_storia.mosse[partita.mosse_fatte.size()]):
			break
	_aggiorna()

func _riprendi_storia() -> void:
	var v := VBoxContainer.new()
	Stile.etichetta(v, "I turni dopo si perdono.", 16, null, "Attenuato")
	_dialogo(tr("Riprendere dal turno %d?") % (_turno_storia() + 1), v, [["Annulla", func(): pass, false, "Ghost"], ["Riprendi", _riprendi_ora, true]])

func _riprendi_ora() -> void:
	_esci_storia()
	_era_mio = false
	_aggiorna()

## La barra della storia (Design): ⏮ ◀ · cursore con una tacca per turno · ▶ ⏭ · "Turno 7 di 12" · Riprendi da qui.
func _barra_storia() -> void:
	var m: int = (_storia.inizi as Array).size()
	var j := _turno_storia()
	var fine := j == m
	var w: int = regole.vincitore(partita.stato) if fine else -1
	stato_label.text = tr("Partita finita · ") + (tr("pareggio") if w < 0 else tr("vince %s") % _nomi()[w]) if fine else ""
	stato_label.get_parent().visible = fine   # Design: sui turni passati lo dice già il banner
	var ra: Array = _storia.round_a
	tavolo.togli_tuo()
	tavolo.togli_scelta()
	annuncio_label.text = ""
	var riga := HBoxContainer.new()   # una riga sola: nella barra a capo si spezzerebbe
	riga.add_theme_constant_override("separation", 8)
	barra_mosse.add_child(riga)
	_bottone_storia(riga, 0, "Al primo turno", j == 0, 0)
	_bottone_storia(riga, j - 1, "Turno prima (←)", j == 0, 1)
	var sl := HSlider.new()
	sl.min_value = 0
	sl.max_value = m
	sl.step = 1
	sl.value = j
	_stile_cursore(sl)
	var tacche := TaccheRound.new()   # una tacca all'inizio di ogni round (per turno sarebbero troppe)
	for k in ra.size():
		if int(ra[k]) >= 0 and (k == 0 or int(ra[k]) != int(ra[k - 1])):
			tacche.posizioni.append(float(k) / maxf(1.0, m))
	tacche.mouse_filter = Control.MOUSE_FILTER_IGNORE
	tacche.set_anchors_preset(Control.PRESET_FULL_RECT)
	sl.add_child(tacche)
	sl.custom_minimum_size = Vector2(clampf(m * 12.0, 160.0, 300.0), 36)
	sl.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	sl.focus_mode = Control.FOCUS_NONE   # ← → li prende la barra, non il cursore
	sl.value_changed.connect(func(x): _vai_turno(int(x)))
	riga.add_child(sl)
	_bottone_storia(riga, j + 1, "Turno dopo (→)", fine, 2)
	_bottone_storia(riga, m, "Alla fine", fine, 3)
	var testo_t := tr("Round %d · turno %d di %d") % [int(ra[j]), j + 1, m] if j < ra.size() and int(ra[j]) >= 0 else tr("Turno %d di %d") % [j + 1, m]
	var et := Stile.etichetta(riga, tr("Fine · %d turni") % m if fine else testo_t, 14, null, "Mono")
	et.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var rip := Stile.bottone(riga, "Riprendi da qui", _riprendi_storia, true)
	rip.disabled = fine
	rip.tooltip_text = "Alla fine non c'è niente da riprendere" if fine else tr("Si gioca di nuovo dal turno %d") % (j + 1)
	_banner_storia_su(fine, j, w)

func _bottone_storia(riga: Control, dest: int, tip: String, spento: bool, icona: int) -> void:
	var b := Stile.bottone(riga, "", _vai_turno.bind(dest), "Ghost")
	b.custom_minimum_size.x = 36
	b.tooltip_text = tip
	b.disabled = spento
	var ic := IconaStoria.new()
	ic.tipo = icona
	ic.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ic.set_anchors_preset(Control.PRESET_FULL_RECT)
	ic.modulate.a = 0.35 if spento else 1.0
	b.add_child(ic)

## In alto al centro: scuro (M31) "Partita finita · vince X · Risultati", oppure menta-velo "Stai guardando il turno N · Torna alla fine".
func _banner_storia_su(fine: bool, j: int, w: int) -> void:
	if is_instance_valid(_banner_storia):
		_banner_storia.queue_free()
	var p := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(Color("#0B0B0C"), 0.8) if fine else Stile.ui.accent_soft
	sb.set_corner_radius_all(12)
	sb.content_margin_left = 16
	sb.content_margin_right = 8
	sb.content_margin_top = 4
	sb.content_margin_bottom = 4
	p.add_theme_stylebox_override("panel", sb)
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 4)
	p.add_child(h)
	var col: Color = Stile.PIANO_TESTO if fine else Stile.ui.accent
	var testo := (tr("Partita finita · ") + (tr("pareggio") if w < 0 else tr("vince %s") % _nomi()[w])) if fine else tr("Stai guardando il turno %d ·") % (j + 1)
	var l := Stile.etichetta(h, testo, 16, col)
	l.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var b := Button.new()
	b.text = "Risultati" if fine else "Torna alla fine"
	b.flat = true
	b.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	for k in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		b.add_theme_color_override(k, col)
	b.add_theme_font_override("font", Stile.font_ui(600))
	b.add_theme_font_size_override("font_size", 16)
	b.pressed.connect(_fine if fine else _vai_turno.bind((_storia.inizi as Array).size()))
	h.add_child(b)
	if not fine:   # Design: il turno passato sta nella barra in basso, al posto della pillola: non copre mai il gioco
		sb.set_corner_radius_all(999)
		l.add_theme_font_size_override("font_size", 14)
		b.add_theme_font_size_override("font_size", 14)
		p.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		var pill := stato_label.get_parent()
		pill.get_parent().add_child(p)
		pill.get_parent().move_child(p, pill.get_index() + 1)
		_banner_storia = p
		return
	tavolo.add_child(p)
	p.modulate.a = 0.0
	_banner_storia = p
	await get_tree().process_frame
	if is_instance_valid(p):
		p.position = tavolo._posto_sovrimpressione(p.size, 12.0)
		p.modulate.a = 1.0

## La Cronaca guardando un turno: le righe di quel turno in evidenza, quelle dopo attenuate.
func _log_storia() -> void:
	var tutto: Array = _storia.log
	var la: Array = _storia.log_a
	var j := _turno_storia()
	var k0 := mini(j, la.size() - 1)
	var da: int = int(la[k0]) if k0 >= 0 else 0
	var a: int = int(la[k0 + 1]) if k0 + 1 < la.size() else tutto.size()
	var out: Array = []
	var cima := mini(tutto.size(), a + 8)   # in cima poche righe dopo (attenuate), poi il turno guardato
	for idx in range(cima - 1, maxi(-1, cima - 61), -1):
		var c: Color = Stile.ui.text if idx >= da and idx < a else Color(Stile.ui.muted, 0.4 if idx >= a else 1.0)
		out.append("[color=#%s]%s[/color]" % [c.to_html(true), str(tutto[idx]).replace("[", "[lb]")])
	log_label.text = "\n".join(out)

## Cursore della storia (Design): pista grigia, parte percorsa menta, pomello bianco 16 px con bordo menta 2 px.
func _stile_cursore(sl: HSlider) -> void:
	var pista := StyleBoxFlat.new()
	pista.bg_color = Stile.ui.border_strong
	pista.set_corner_radius_all(2)
	pista.content_margin_top = 2
	pista.content_margin_bottom = 2
	var fatta := pista.duplicate()
	fatta.bg_color = Stile.ui.accent
	sl.add_theme_stylebox_override("slider", pista)
	sl.add_theme_stylebox_override("grabber_area", fatta)
	sl.add_theme_stylebox_override("grabber_area_highlight", fatta)
	var img := Image.create(16, 16, false, Image.FORMAT_RGBA8)
	for x in 16:
		for y in 16:
			var d := Vector2(x + 0.5, y + 0.5).distance_to(Vector2(8, 8))
			img.set_pixel(x, y, Color(0, 0, 0, 0) if d > 8.0 else (Stile.ui.accent if d > 6.0 else Color.WHITE))
	var tex := ImageTexture.create_from_image(img)
	for k in ["grabber", "grabber_highlight"]:
		sl.add_theme_icon_override(k, tex)

class TaccheRound extends Control:
	var posizioni: Array = []
	func _draw() -> void:
		for f in posizioni:
			var x := 8.0 + float(f) * (size.x - 16.0)
			draw_line(Vector2(x, size.y / 2.0 + 5), Vector2(x, size.y / 2.0 + 10), Color(0.45, 0.45, 0.5, 0.7), 1.0)

class IconaStoria extends Control:
	var tipo := 0   # 0 ⏮, 1 ◀, 2 ▶, 3 ⏭
	func _draw() -> void:
		var c := size / 2.0
		var col: Color = get_parent().get_theme_color("font_color") if get_parent() is Button else Color.BLACK
		var dx := -1.0 if tipo < 2 else 1.0
		var tri := PackedVector2Array([c + Vector2(5 * dx, 0), c + Vector2(-4 * dx, -6), c + Vector2(-4 * dx, 6)])
		if tipo == 0 or tipo == 3:
			tri = PackedVector2Array([c + Vector2(3 * dx, 0), c + Vector2(-5 * dx, -6), c + Vector2(-5 * dx, 6)])
			draw_rect(Rect2(c + Vector2(4 * dx - 1, -6), Vector2(2, 12)), col)
		draw_colored_polygon(tri, col)

# ---------- online ----------

func _crea_online(nome: String) -> void:
	_chiedi_permesso_notifiche()
	var n := _min_max().x
	var codice: String = await rete.crea(gioco, n, nome, randi() % 1000000)
	if codice == "":
		_errore(tr("Non riesco a creare la stanza: il server della dashboard è acceso? (%s)") % rete.base)
		return
	_attendi_online(codice)

func _entra_online(codice: String, nome: String) -> void:
	_chiedi_permesso_notifiche()
	if codice == "" or not await rete.entra(codice, nome):
		_errore(tr("Stanza «%s» non trovata o piena.") % codice)
		return
	_attendi_online(codice)

func _attendi_online(codice: String) -> void:
	var v := _centro()
	Stile.etichetta(v, "STANZA", 12, null, "Etichetta")
	Stile.etichetta(v, codice, 48, null, "Mono")   # richiesta 34 §6: il codice grande, in mono
	Stile.etichetta(v, "Dai questo codice agli altri giocatori. La partita parte quando tutti i posti sono presi.", 16, null, "Attenuato").autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	if OS.has_feature("web"):   # M59.6: oppure il link, che entra da solo
		# M59.5: dalla pagina di arrivo il link d'invito è il suo (?invito=), non quello del motore
		var invito := str(JavaScriptBridge.eval("(p => { const u = new URL(p.get('invito') || location.href, location.href); if (u.origin !== location.origin) return ''; u.searchParams.set('stanza', '%s'); return u.href; })(new URLSearchParams(location.search))" % codice, true))
		var campo := LineEdit.new()
		campo.text = invito
		campo.editable = false
		campo.add_theme_color_override("font_uneditable_color", Stile.ui.text)   # leggibile: il link va controllato a occhio
		campo.custom_minimum_size = Vector2(0, 44)
		v.add_child(campo)
		# §6: fondo superficie e bordo deciso, mai incassato; il tema si legge solo con il campo già nell'albero
		campo.add_theme_stylebox_override("read_only", campo.get_theme_stylebox("normal"))
		var riga := HBoxContainer.new()
		riga.add_theme_constant_override("separation", 8)
		v.add_child(riga)
		var copia := Stile.bottone(riga, "Copia il link per gli altri", func(): DisplayServer.clipboard_set(invito), true)
		copia.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		copia.custom_minimum_size.y = 44
		copia.pressed.connect(func(): copia.text = "Link copiato")
		# §6: sul telefono, accanto, Condividi (Web Share); solo dove il browser lo offre
		if bool(JavaScriptBridge.eval("!!navigator.share && matchMedia('(pointer: coarse)').matches", true)):
			var cond := Stile.bottone(riga, "Condividi", func(): JavaScriptBridge.eval("navigator.share({url: %s}).catch(() => {})" % JSON.stringify(invito), true))
			cond.custom_minimum_size.y = 44
		if _protetto:   # richiesta 41 §3: chi entra dall'invito vedrà la richiesta della password
			Stile.etichetta(v, "Ti serve la password del prototipo: chiedila a chi ti ha invitato.", 14, null, "Attenuato").autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	var chi := Stile.etichetta(v, "", 16)
	chi.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	Stile.bottone(v, "Esci", _menu, "Ghost").custom_minimum_size.y = 44
	var avviata := [false]
	var rif: WeakRef = weakref(chi)   # chi sparisce con la sala d'attesa; la lambda resta connessa
	rete.stanza_pronta.connect(func(d):
		var chi_: Label = rif.get_ref()
		if avviata[0] or chi_ == null:
			return   # la sala d'attesa non c'è più: la partita è già partita
		var posti_s: Array = d.get("posti", [])
		chi_.text = tr("Al tavolo: ") + ", ".join(posti_s.filter(func(p): return p != null))
		if not avviata[0] and posti_s.size() and posti_s.all(func(p): return p != null):
			avviata[0] = true
			_nuova_partita("online", int(d.seme), posti_s, rete.posto)
			# senza turni, o con finestre di risposta di pochi secondi, vedere tardi una mossa la fa perdere: si resta a un secondo.
			# Senza il sorgente (build intera) non si sa: un secondo anche lì
			var src: String = (partita.regole.get_script() as GDScript).source_code if partita else ""
			rete.attesa_massima = 1.0 if _tempo_reale() or src == "" or src.contains("apri_finestra(") else 5.0)
	rete.mossa_ricevuta.connect(_mossa_remota)

func _mossa_remota(r: Dictionary) -> void:
	if partita == null or modo != "online":
		return
	if int(r.get("n", -1)) != partita.mosse_fatte.size():
		return   # già applicata (la mia) o fuori ordine
	var mossa: Dictionary = (r.mossa as Dictionary).duplicate()
	var da := int(mossa.get("__da", -1))
	mossa.erase("__da")
	tavolo.ultimo_attore = da if da >= 0 else partita.di_turno()
	partita.gioca(mossa, [], da)
	_aggiorna()

# ---------- pezzi della cornice (richiesta 22) ----------

## Il marchio: quadrato inchiostro con angoli 7/22 e i punti dispari di una griglia 3×3, come la faccia di un dado.
## M65.4: il simbolo Dado-menta (marchio/simbolo-chiaro.svg e -scuro.svg, copiati qui: il test li confronta)
class Marchio extends Control:
	const CHIARO := '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><g transform="rotate(-8 50 50)"><rect x="10" y="10" width="80" height="80" rx="18" fill="#FFFFFF" stroke="#0A7B63" stroke-width="5"/><g transform="translate(30 30) rotate(45)"><path d="M0 -11.5C6.5 -5.75 6.5 5.75 0 11.5C-6.5 5.75 -6.5 -5.75 0 -11.5Z" fill="#5EE0B4" stroke="#0A7B63" stroke-width="2.5" stroke-linejoin="round"/><path d="M0 -9.5V10.5" stroke="#0A7B63" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(70 30) rotate(45)"><path d="M0 -11.5C6.5 -5.75 6.5 5.75 0 11.5C-6.5 5.75 -6.5 -5.75 0 -11.5Z" fill="#5EE0B4" stroke="#0A7B63" stroke-width="2.5" stroke-linejoin="round"/><path d="M0 -9.5V10.5" stroke="#0A7B63" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(50 50) rotate(45)"><path d="M0 -11.5C6.5 -5.75 6.5 5.75 0 11.5C-6.5 5.75 -6.5 -5.75 0 -11.5Z" fill="#5EE0B4" stroke="#0A7B63" stroke-width="2.5" stroke-linejoin="round"/><path d="M0 -9.5V10.5" stroke="#0A7B63" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(30 70) rotate(45)"><path d="M0 -11.5C6.5 -5.75 6.5 5.75 0 11.5C-6.5 5.75 -6.5 -5.75 0 -11.5Z" fill="#5EE0B4" stroke="#0A7B63" stroke-width="2.5" stroke-linejoin="round"/><path d="M0 -9.5V10.5" stroke="#0A7B63" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(70 70) rotate(45)"><path d="M0 -11.5C6.5 -5.75 6.5 5.75 0 11.5C-6.5 5.75 -6.5 -5.75 0 -11.5Z" fill="#5EE0B4" stroke="#0A7B63" stroke-width="2.5" stroke-linejoin="round"/><path d="M0 -9.5V10.5" stroke="#0A7B63" stroke-width="1.8" stroke-linecap="round"/></g></g></svg>'
	const SCURO := '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><g transform="rotate(-8 50 50)"><rect x="10" y="10" width="80" height="80" rx="18" fill="#141416" stroke="#5EE0B4" stroke-width="5"/><g transform="translate(30 30) rotate(45)"><path d="M0 -11.5C6.5 -5.75 6.5 5.75 0 11.5C-6.5 5.75 -6.5 -5.75 0 -11.5Z" fill="#5EE0B4"/><path d="M0 -9.5V10.5" stroke="#0A7B63" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(70 30) rotate(45)"><path d="M0 -11.5C6.5 -5.75 6.5 5.75 0 11.5C-6.5 5.75 -6.5 -5.75 0 -11.5Z" fill="#5EE0B4"/><path d="M0 -9.5V10.5" stroke="#0A7B63" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(50 50) rotate(45)"><path d="M0 -11.5C6.5 -5.75 6.5 5.75 0 11.5C-6.5 5.75 -6.5 -5.75 0 -11.5Z" fill="#5EE0B4"/><path d="M0 -9.5V10.5" stroke="#0A7B63" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(30 70) rotate(45)"><path d="M0 -11.5C6.5 -5.75 6.5 5.75 0 11.5C-6.5 5.75 -6.5 -5.75 0 -11.5Z" fill="#5EE0B4"/><path d="M0 -9.5V10.5" stroke="#0A7B63" stroke-width="1.8" stroke-linecap="round"/></g><g transform="translate(70 70) rotate(45)"><path d="M0 -11.5C6.5 -5.75 6.5 5.75 0 11.5C-6.5 5.75 -6.5 -5.75 0 -11.5Z" fill="#5EE0B4"/><path d="M0 -9.5V10.5" stroke="#0A7B63" stroke-width="1.8" stroke-linecap="round"/></g></g></svg>'
	static var _cache := {}
	## Il simbolo disegnato a l px, reso dall'SVG al doppio per restare nitido.
	static func disegna(c: CanvasItem, r: Rect2) -> void:
		var px := int(ceilf(r.size.x * 2.0))
		var k := '%s%d' % [Stile.scuro, px]
		if not _cache.has(k):
			var img := Image.new()
			if img.load_svg_from_string(SCURO if Stile.scuro else CHIARO, px / 100.0) != OK:
				return
			_cache[k] = ImageTexture.create_from_image(img)
		c.draw_texture_rect(_cache[k], r, false)
	func _draw() -> void:
		var l := minf(size.x, size.y)
		disegna(self, Rect2((size - Vector2(l, l)) / 2, Vector2(l, l)))

class Pallino extends Control:
	var colore := Color.WHITE
	func _draw() -> void:
		draw_circle(size / 2, minf(size.x, size.y) / 2, colore, true, -1.0, true)

## L'immagine del gioco nel menu: copre il riquadro (angoli 16), con il chip del tema; senza immagine il marchio grande.
class Arte extends Control:
	var immagine: Texture2D
	var chip := ""
	var carte := false   # gioco di carte senza immagine: il dorso del mazzo e tre carte a ventaglio
	var nome := ""
	func _draw() -> void:
		var pol := Stile.arrotondato(Rect2(Vector2.ZERO, size), 16.0)
		if immagine == null and carte:
			draw_colored_polygon(pol, Stile.ui.sunk)
			var dc := Vector2(1, 1.56) * minf(size.x * 0.2, size.y * 0.26)
			var c := size / 2 + Vector2(0, dc.y * 0.12)
			for k in 3:
				draw_set_transform(c + Vector2(0, dc.y * 0.35), deg_to_rad(-14 + k * 14))
				Stile.carta(self, Rect2(Vector2(-dc.x / 2, -dc.y * 0.85), dc), {"coperta": true})
			draw_set_transform(Vector2.ZERO)
			return
		if immagine == null:
			draw_colored_polygon(pol, Stile.ui.sunk)
			var l := 96.0
			var f := Stile.font_ui(500)
			var dn := f.get_string_size(nome, HORIZONTAL_ALIGNMENT_LEFT, -1, 18)
			draw_string(f, Vector2(size.x / 2 - dn.x / 2, size.y / 2 + l / 2 + 36), nome, HORIZONTAL_ALIGNMENT_LEFT, -1, 18, Stile.ui.muted)
			Marchio.disegna(self, Rect2(size / 2 - Vector2(l, l) / 2, Vector2(l, l)))
			return
		# "cover": l'immagine riempie il riquadro, tagliata al centro
		var ti := immagine.get_size()
		var sc := maxf(size.x / ti.x, size.y / ti.y)
		var vis := size / sc
		var o := (ti - vis) / 2
		var uv := PackedVector2Array()
		for p in pol:
			uv.append((o + p / sc) / ti)
		draw_colored_polygon(pol, Color.WHITE, uv, immagine)
		if chip != "":
			var f := Stile.font_ui(400)
			var d := f.get_string_size(chip, HORIZONTAL_ALIGNMENT_LEFT, -1, 13)
			var cr := Rect2(Vector2(20, size.y - 20 - 30), Vector2(d.x + 24, 30))
			var sb := StyleBoxFlat.new()
			sb.bg_color = Color(Stile.ui.bg, 0.86)
			sb.set_corner_radius_all(15)
			draw_style_box(sb, cr)
			draw_string(f, cr.position + Vector2(12, 20), chip, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Stile.ui.muted)
	func _notification(what: int) -> void:
		if what == NOTIFICATION_RESIZED:
			queue_redraw()

## Attorno al piano: gli angoli di 14 px (riempiti col fondo incassato) e il bordo sottile.
class Cornice extends Control:
	func _draw() -> void:
		var c := [Vector2(14, 14), Vector2(size.x - 14, 14), size - Vector2(14, 14), Vector2(14, size.y - 14)]
		var ang := [Vector2.ZERO, Vector2(size.x, 0), size, Vector2(0, size.y)]
		for k in 4:
			var pts := PackedVector2Array([ang[k]])
			for a in 9:
				var th := PI + k * 0.5 * PI + a / 8.0 * 0.5 * PI
				pts.append(c[k] + Vector2(cos(th), sin(th)) * 14)
			draw_colored_polygon(pts, Stile._centro_di(Stile.fondo(), Stile.ui.sunk))
		var pol := Stile.arrotondato(Rect2(Vector2(0.5, 0.5), size - Vector2.ONE), 14.0)
		pol.append(pol[0])
		draw_polyline(pol, Stile.ui.border, 1.0, true)
	func _notification(what: int) -> void:
		if what == NOTIFICATION_RESIZED:
			queue_redraw()

## L'interruttore dello studio: 40×24, acceso inchiostro con il pallino che scorre di 16 px.
class Interruttore extends Control:
	signal cambiato(on: bool)
	var acceso := false
	func _init() -> void:
		custom_minimum_size = Vector2(40, 24)
		size_flags_vertical = Control.SIZE_SHRINK_CENTER
		mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		focus_mode = Control.FOCUS_ALL
	func _gui_input(e: InputEvent) -> void:
		if (e is InputEventMouseButton and e.pressed and e.button_index == MOUSE_BUTTON_LEFT) or e.is_action_pressed("ui_accept"):
			acceso = not acceso
			queue_redraw()
			cambiato.emit(acceso)
			accept_event()
	func _draw() -> void:
		var sb := StyleBoxFlat.new()
		sb.bg_color = Stile.ui.ink if acceso else Stile.ui.border_strong
		sb.set_corner_radius_all(12)
		sb.anti_aliasing = true
		draw_style_box(sb, Rect2(Vector2.ZERO, Vector2(40, 24)))
		draw_circle(Vector2(28 if acceso else 12, 12), 9, Stile.ui.on_ink if acceso else Stile.ui.surface, true, -1.0, true)
		if has_focus():
			var an := StyleBoxFlat.new()
			an.draw_center = false
			an.border_color = Stile.ui.accent
			an.set_border_width_all(2)
			an.set_corner_radius_all(14)
			an.set_expand_margin_all(2)
			draw_style_box(an, Rect2(Vector2.ZERO, Vector2(40, 24)))
