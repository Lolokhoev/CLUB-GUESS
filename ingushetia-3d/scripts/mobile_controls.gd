extends Control

@export var player_path: NodePath
var player: CharacterBody3D
var touch_modes: Dictionary = {}
var move_touch := -1
var look_touch := -1
var move_value := Vector2.ZERO
var look_value := Vector2.ZERO

func _ready() -> void:
	player = get_node_or_null(player_path) as CharacterBody3D
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	get_viewport().size_changed.connect(_on_viewport_size_changed)
	queue_redraw()

func _on_viewport_size_changed() -> void:
	queue_redraw()

func _input(event: InputEvent) -> void:
	if not OS.has_feature("mobile") or player == null:
		return

	if event is InputEventScreenTouch:
		if event.pressed:
			_begin_touch(event.index, event.position)
		else:
			_end_touch(event.index)
	elif event is InputEventScreenDrag:
		var mode := str(touch_modes.get(event.index, ""))
		if mode == "move":
			_update_move_stick(event.position)
		elif mode == "look":
			_update_look_stick(event.position)
			player.call("add_touch_look", event.relative)
	queue_redraw()

func _begin_touch(index: int, point: Vector2) -> void:
	var size := get_viewport_rect().size
	var layout := _layout()
	var move_area := Rect2(Vector2(0.0, size.y * 0.34), Vector2(size.x * 0.42, size.y * 0.66))
	var look_area := Rect2(Vector2(size.x * 0.56, size.y * 0.30), Vector2(size.x * 0.44, size.y * 0.70))

	# Ignore touches over the title and the top-right minimap.
	if point.x < size.x * 0.36 and point.y < size.y * 0.15:
		touch_modes[index] = "ui"
		return
	if point.x > size.x - 212.0 and point.y < 214.0:
		touch_modes[index] = "ui"
		return

	if move_area.has_point(point):
		if move_touch == -1:
			move_touch = index
			touch_modes[index] = "move"
			_update_move_stick(point)
		else:
			touch_modes[index] = "ignored"
		return

	if look_area.has_point(point):
		if look_touch == -1:
			look_touch = index
			touch_modes[index] = "look"
			_update_look_stick(point)
		else:
			touch_modes[index] = "ignored"
		return

	touch_modes[index] = "ignored"

func _end_touch(index: int) -> void:
	var mode := str(touch_modes.get(index, ""))
	if mode == "move":
		move_touch = -1
		move_value = Vector2.ZERO
		player.call("set_virtual_move", Vector2.ZERO)
	elif mode == "look":
		look_touch = -1
		look_value = Vector2.ZERO
	touch_modes.erase(index)
	queue_redraw()

func _update_move_stick(point: Vector2) -> void:
	var layout := _layout()
	var centre: Vector2 = layout["move_center"]
	var radius: float = layout["radius"]
	move_value = ((point - centre) / radius).limit_length(1.0)
	player.call("set_virtual_move", move_value)

func _update_look_stick(point: Vector2) -> void:
	var layout := _layout()
	var centre: Vector2 = layout["look_center"]
	var radius: float = layout["radius"]
	look_value = ((point - centre) / radius).limit_length(1.0)

func _layout() -> Dictionary:
	var size := get_viewport_rect().size
	var radius := clampf(minf(size.y * 0.115, size.x * 0.047), 52.0, 72.0)
	var safe_left := maxf(34.0, size.x * 0.035)
	var safe_right := maxf(34.0, size.x * 0.035)
	var safe_bottom := maxf(34.0, size.y * 0.075)
	return {
		"radius": radius,
		"move_center": Vector2(safe_left + radius, size.y - safe_bottom - radius),
		"look_center": Vector2(size.x - safe_right - radius, size.y - safe_bottom - radius)
	}

func _draw_stick(centre: Vector2, radius: float, value: Vector2, accent: Color, strength: float) -> void:
	draw_circle(centre + Vector2(0.0, 4.0), radius + 3.0, Color(0.01, 0.025, 0.03, 0.18))
	draw_circle(centre, radius, Color(0.035, 0.065, 0.064, 0.25))
	draw_arc(centre, radius, 0.0, TAU, 56, Color(0.88, 0.93, 0.88, 0.44), 2.0, true)
	draw_circle(centre, radius * 0.64, Color(0.82, 0.90, 0.86, 0.06))
	var knob := centre + value * radius * 0.53
	draw_circle(knob + Vector2(0.0, 2.0), radius * 0.31, Color(0.01, 0.035, 0.04, 0.30))
	draw_circle(knob, radius * 0.285, Color(accent.r, accent.g, accent.b, strength))
	draw_arc(knob, radius * 0.285, 0.0, TAU, 44, Color(0.94, 0.97, 0.92, 0.68), 1.6, true)

func _draw() -> void:
	if not OS.has_feature("mobile"):
		return
	var layout := _layout()
	var radius: float = layout["radius"]
	var move_center: Vector2 = layout["move_center"]
	var look_center: Vector2 = layout["look_center"]
	_draw_stick(move_center, radius, move_value, Color(0.20, 0.57, 0.72), 0.90)
	_draw_stick(look_center, radius, look_value, Color(0.68, 0.72, 0.54), 0.68)
