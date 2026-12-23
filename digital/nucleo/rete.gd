extends Node
## Online a turni, senza server di gioco dedicato: le "stanze" vivono nel server della dashboard (o dove lo si ospita).
## Tutti i client partono dallo stesso seme e applicano le stesse mosse nello stesso ordine: la partita è identica ovunque.
## Si manda solo la mossa; ogni secondo si chiedono le mosse nuove degli altri.
## shortcut: le carte nascoste sono comunque nella memoria del client (un esperto potrebbe sbirciare): per i prototipi va bene,
## per la versione pubblica serve un server che conosca lo stato e mandi a ognuno solo la sua vista.

signal stanza_pronta(dati: Dictionary)
signal mossa_ricevuta(mossa: Dictionary)
signal errore(testo: String)

# 127.0.0.1 e non "localhost": su Windows Godot a volte prova prima l'indirizzo IPv6 e la richiesta resta appesa
var base := "http://127.0.0.1:4747"
var stanza := ""
var posto := -1
var _gettone := ""   # la prova che il posto è nostro (stanze.mjs)
var ricevute := 0
var _http: HTTPRequest
var _timer: Timer
var _occupato := false

func _ready() -> void:
	if OS.has_feature("web"):
		base = str(JavaScriptBridge.eval("window.location.origin"))   # sul web: lo stesso server che serve la pagina
		# M59.6: ?stanze=<origine> se il server delle stanze vive altrove (dashboard/stanze.mjs avviato da solo)
		var altrove := str(JavaScriptBridge.eval("(s => s && /^https?:\\/\\/[^/?#]+$/.test(s) ? s : '')(new URLSearchParams(location.search).get('stanze'))", true))
		if altrove != "":
			base = altrove
	_http = HTTPRequest.new()
	add_child(_http)
	_timer = Timer.new()
	_timer.wait_time = 1.0
	_timer.timeout.connect(_chiedi_mosse)
	add_child(_timer)

func _richiesta(metodo: int, percorso: String, corpo = null) -> Dictionary:
	while _occupato:
		await get_tree().process_frame
	_occupato = true
	var err := _http.request(base + percorso, ["Content-Type: application/json"], metodo, JSON.stringify(corpo) if corpo != null else "")
	if err != OK:
		_occupato = false
		errore.emit("Server non raggiungibile (%s)" % base)
		return {}
	var r: Array = await _http.request_completed
	_occupato = false
	var d = JSON.parse_string((r[3] as PackedByteArray).get_string_from_utf8())
	if int(r[1]) >= 400 or not d is Dictionary:
		errore.emit(str(d.get("errore", "Errore %d" % r[1])) if d is Dictionary else "Errore %d" % r[1])
		return {}
	return d

## Crea una stanza: restituisce il codice da dare agli altri.
func crea(gioco: String, posti: int, nome: String, seme: int) -> String:
	var d := await _richiesta(HTTPClient.METHOD_POST, "/api/stanze", {"gioco": gioco, "posti": posti, "seme": seme})
	if d.is_empty():
		return ""
	stanza = str(d.id)
	return stanza if await entra(stanza, nome) else ""

func entra(codice: String, nome: String) -> bool:
	var d := await _richiesta(HTTPClient.METHOD_POST, "/api/stanze/entra", {"id": codice, "nome": nome})
	if d.is_empty():
		return false
	stanza = codice
	posto = int(d.posto)
	_gettone = str(d.get("gettone", ""))
	ricevute = 0
	_timer.start()
	stanza_pronta.emit(d)
	return true

func invia(mossa: Dictionary, n: int) -> void:
	await _richiesta(HTTPClient.METHOD_POST, "/api/stanze/mossa", {"id": stanza, "posto": posto, "gettone": _gettone, "n": n, "mossa": mossa})

func _chiedi_mosse() -> void:
	if stanza == "" or _occupato:
		return
	var d := await _richiesta(HTTPClient.METHOD_GET, "/api/stanze/stato?id=%s&da=%d" % [stanza.uri_encode(), ricevute])
	if d.is_empty():
		return
	if d.has("posti"):
		stanza_pronta.emit(d)
	for m in d.get("mosse", []):
		ricevute += 1
		mossa_ricevuta.emit(m)
