extends Node
## M77: i suoni facoltativi del gioco ("audio": true in aspetto.json; chiave assente = spenti). Un solo nodo, chiamato
## dagli eventi comuni del motore con suona(id), mai da regole.gd. Catalogo: componenti/suoni/suoni.json. Nessuna AI.

const Regole = preload("res://nucleo/regole.gd")
const CARTELLA := "res://componenti/suoni/"

static var nodo: Node            # il nodo in scena; null = nessun suono
static var muto := false         # la scelta di chi gioca (user://interfaccia.json)
static var acceso := false       # la scelta del designer per questo gioco
static var ultimo := ""          # l'ultimo suono partito, per i test

var _catalogo := {}
var _flussi := {}                # file → AudioStream (null se manca)
var _lettori: Array[AudioStreamPlayer] = []
var _quando := {}                # id → ms: due eventi nello stesso istante fanno un suono solo

func _ready() -> void:
	nodo = self
	var c = JSON.parse_string(FileAccess.get_file_as_string(CARTELLA + "suoni.json")) if FileAccess.file_exists(CARTELLA + "suoni.json") else null
	_catalogo = c.get("suoni", {}) if c is Dictionary else {}
	for i in 4:
		var l := AudioStreamPlayer.new()
		add_child(l)
		_lettori.append(l)

func _exit_tree() -> void:
	if nodo == self:
		nodo = null

static func suona(id: String) -> void:
	if acceso and not muto and nodo:
		nodo._suona(id)

func _suona(id: String) -> void:
	var voce: Dictionary = _catalogo.get(id, {})
	var file: Array = voce.get("file", [])
	var ora := Time.get_ticks_msec()
	if file.is_empty() or ora - int(_quando.get(id, -1000)) < 80:
		return
	var s := _flusso(str(file.pick_random()))
	if s == null:
		return
	_quando[id] = ora
	ultimo = id
	var l: AudioStreamPlayer = _lettori[0]   # tutti occupati: si riusa il primo
	for x in _lettori:
		if not x.playing:
			l = x
			break
	l.stream = s
	l.volume_db = linear_to_db(clampf(float(voce.get("volume", 1.0)), 0.0, 1.0))
	l.play()

## Dai byte del file (progetto, o pacchetto del link nel motore web); nella build completa c'è solo la risorsa importata.
func _flusso(nome: String) -> AudioStream:
	if not _flussi.has(nome):
		var p := Regole.risolvi(CARTELLA + nome)
		var s: AudioStream = null
		if FileAccess.file_exists(p):
			s = AudioStreamOggVorbis.load_from_file(p)
		elif ResourceLoader.exists(p):
			s = load(p)
		_flussi[nome] = s
	return _flussi[nome]
