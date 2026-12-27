extends Control

@export var player_path: NodePath
var player: CharacterBody3D
var touch_modes: Dictionary = {}
var joystick_touch := -1
var joystick_value := Vector2.ZERO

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
			_update_joystick(event.position)
		elif mode == "look":
			player.call("add_touch_look", event.relative)
	queue_redraw()

func _begin_touch(index: int, touch_position: Vector2) -> void:
	var size := get_viewport_rect().size
	var layout := _layout()
	var joystick_center: Vector2 = layout["joystick_center"]
	var radius: float = layout["joystick_radius"]
	var joystick_area := Rect2(
		Vector2(0.0, size.y * 0.38),
		Vector2(size.x * 0.39, size.y * 0.62)
	)

	# Keep the small map title panel from turning into camera movement.
	if touch_position.x < size.x * 0.34 and touch_position.y < size.y * 0.16:
		touch_modes[index] = "ui"
		return

	if joystick_area.has_point(touch_position) and joystick_touch == -1:
		joystick_touch = index
		touch_modes[index] = "move"
		_update_joystick(touch_position)
		return

	touch_modes[index] = "look"

func _end_touch(index: int) -> void:
	var mode := str(touch_modes.get(index, ""))
	if mode == "move":
		joystick_touch = -1
		joystick_value = Vector2.ZERO
		if player:
			player.call("set_virtual_move", Vector2.ZERO)
	touch_modes.erase(index)
	queue_redraw()

func _update_joystick(touch_position: Vector2) -> void:
	var layout := _layout()
	var center: Vector2 = layout["joystick_center"]
	var radius: float = layout["joystick_radius"]
	joystick_value = ((touch_position - center) / radius).limit_length(1.0)
	player.call("set_virtual_move", joystick_value)

func _layout() -> Dictionary:
	var size := get_viewport_rect().size
	var radius := clampf(minf(size.y * 0.115, size.x * 0.048), 44.0, 66.0)
	var safe_left := maxf(24.0, size.x * 0.035)
	var safe_bottom := maxf(26.0, size.y * 0.09)
	var center := Vector2(safe_left + radius, size.y - safe_bottom - radius)
	return {
		"joystick_center": center,
		"joystick_radius": radius
	}

func _draw() -> void:
	if not OS.has_feature("mobile"):
		return

	var layout := _layout()
	var center: Vector2 = layout["joystick_center"]
	var radius: float = layout["joystick_radius"]
	var knob := center + joystick_value * radius * 0.55

	# Minimal analog stick; right-side touches are reserved for camera look.
	draw_circle(center + Vector2(0.0, 4.0), radius + 2.0, Color(0.01, 0.025, 0.04, 0.18))
	draw_circle(center, radius, Color(0.035, 0.075, 0.095, 0.30))
	draw_arc(center, radius, 0.0, TAU, 56, Color(0.80, 0.88, 0.88, 0.52), 2.0, true)
	draw_circle(center, radius * 0.62, Color(0.80, 0.88, 0.92, 0.08))
	draw_circle(knob + Vector2(0.0, 2.0), radius * 0.31, Color(0.02, 0.08, 0.12, 0.34))
	draw_circle(knob, radius * 0.29, Color(0.30, 0.61, 0.78, 0.86))
	draw_arc(knob, radius * 0.29, 0.0, TAU, 40, Color(0.90, 0.96, 0.98, 0.78), 1.5, true)
