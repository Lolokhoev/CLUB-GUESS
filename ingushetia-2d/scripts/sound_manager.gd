extends Node

const SAMPLE_RATE := 22050
var enabled := true
var ambient_player: AudioStreamPlayer
var effects_player: AudioStreamPlayer
var sound_clock := 0.0
var ambience_stream: AudioStreamWAV

func _ready() -> void:
	ambient_player = AudioStreamPlayer.new()
	ambient_player.name = "VillageAmbience"
	ambient_player.volume_db = -25.0
	add_child(ambient_player)

	effects_player = AudioStreamPlayer.new()
	effects_player.name = "Sfx"
	effects_player.volume_db = -12.0
	add_child(effects_player)

	ambience_stream = _build_ambience(3.0)
	ambient_player.stream = ambience_stream
	ambient_player.play()

func set_enabled(value: bool) -> void:
	enabled = value
	ambient_player.volume_db = -25.0 if enabled else -80.0
	effects_player.volume_db = -12.0 if enabled else -80.0
	if enabled and not ambient_player.playing:
		ambient_player.play()

func play_ui() -> void:
	_play_effect(_build_tone(720.0, 0.065, 0.08, true))

func play_step() -> void:
	_play_effect(_build_footstep())

func play_interaction() -> void:
	_play_effect(_build_tone(540.0, 0.12, 0.13, false))

func play_bird() -> void:
	var first := randf_range(1850.0, 2450.0)
	_play_effect(_build_chirp(first, randf_range(0.07, 0.11)))

func play_engine() -> void:
	_play_effect(_build_engine())

func _play_effect(stream: AudioStreamWAV) -> void:
	if not enabled:
		return
	effects_player.stream = stream
	effects_player.play()

func _build_tone(frequency: float, duration: float, amplitude: float, sweep: bool) -> AudioStreamWAV:
	var total := maxi(1, int(SAMPLE_RATE * duration))
	var bytes := PackedByteArray()
	bytes.resize(total * 2)
	for index in range(total):
		var t := float(index) / float(SAMPLE_RATE)
		var progress := float(index) / float(total)
		var current_frequency := frequency * (1.0 - 0.18 * progress) if sweep else frequency
		var envelope := sin(PI * progress) * (1.0 - progress * 0.35)
		var sample := sin(TAU * current_frequency * t) * amplitude * envelope
		bytes.encode_s16(index * 2, int(clampf(sample, -1.0, 1.0) * 32767.0))
	return _make_wav(bytes, total, false)

func _build_chirp(frequency: float, duration: float) -> AudioStreamWAV:
	var total := maxi(1, int(SAMPLE_RATE * duration))
	var bytes := PackedByteArray()
	bytes.resize(total * 2)
	for index in range(total):
		var t := float(index) / float(SAMPLE_RATE)
		var progress := float(index) / float(total)
		var curve := frequency * (1.0 - 0.23 * progress)
		var envelope := pow(maxf(0.0, sin(PI * progress)), 1.4)
		var sample := sin(TAU * curve * t) * 0.11 * envelope
		sample += sin(TAU * curve * 2.02 * t) * 0.025 * envelope
		bytes.encode_s16(index * 2, int(clampf(sample, -1.0, 1.0) * 32767.0))
	return _make_wav(bytes, total, false)

func _build_footstep() -> AudioStreamWAV:
	var duration := 0.11
	var total := int(SAMPLE_RATE * duration)
	var bytes := PackedByteArray()
	bytes.resize(total * 2)
	var previous_noise := 0.0
	for index in range(total):
		var t := float(index) / float(SAMPLE_RATE)
		var progress := float(index) / float(total)
		var noise := randf_range(-1.0, 1.0)
		previous_noise = lerpf(previous_noise, noise, 0.22)
		var envelope := exp(-progress * 9.0) * (1.0 - progress)
		var thump := sin(TAU * 82.0 * t) * 0.20
		var sample := (thump + previous_noise * 0.18) * envelope
		bytes.encode_s16(index * 2, int(clampf(sample, -1.0, 1.0) * 32767.0))
	return _make_wav(bytes, total, false)

func _build_engine() -> AudioStreamWAV:
	var duration := 0.42
	var total := int(SAMPLE_RATE * duration)
	var bytes := PackedByteArray()
	bytes.resize(total * 2)
	for index in range(total):
		var t := float(index) / float(SAMPLE_RATE)
		var pulse := sin(TAU * 64.0 * t) * 0.10 + sin(TAU * 128.0 * t) * 0.035
		var envelope := 0.5 + 0.5 * sin(TAU * 2.0 * t)
		var sample := pulse * envelope
		bytes.encode_s16(index * 2, int(clampf(sample, -1.0, 1.0) * 32767.0))
	return _make_wav(bytes, total, false)

func _build_ambience(duration: float) -> AudioStreamWAV:
	var total := int(SAMPLE_RATE * duration)
	var bytes := PackedByteArray()
	bytes.resize(total * 2)
	var smooth_noise := 0.0
	for index in range(total):
		var t := float(index) / float(SAMPLE_RATE)
		var noise := randf_range(-1.0, 1.0) * 0.045
		smooth_noise = lerpf(smooth_noise, noise, 0.035)
		var wind := sin(TAU * 71.0 * t) * 0.018 + sin(TAU * 92.0 * t) * 0.012
		var distant_hum := sin(TAU * 48.0 * t) * 0.009
		var sample := smooth_noise + wind + distant_hum
		bytes.encode_s16(index * 2, int(clampf(sample, -1.0, 1.0) * 32767.0))
	return _make_wav(bytes, total, true)

func _make_wav(bytes: PackedByteArray, samples: int, looping: bool) -> AudioStreamWAV:
	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate = SAMPLE_RATE
	stream.stereo = false
	stream.data = bytes
	if looping:
		stream.loop_mode = AudioStreamWAV.LOOP_FORWARD
		stream.loop_begin = 0
		stream.loop_end = samples
	return stream
