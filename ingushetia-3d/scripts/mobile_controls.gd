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
		match mode:
			"move":
				_update_joystick(event.position)
			"look":
				player.call("add_touch_look", event.relative)
	queue_redraw()

func _begin_touch(index: int, touch_position: Vector2) -> void:
	var size := get_viewport_rect().size
	if touch_position.x < size.x * 0.39 and touch_position.y > size.y * 0.42 and joystick_touch == -1:
		joystick_touch = index
		touch_modes[index] = "move"
		_update_joystick(touch_position)
		return

	var button_name := _button_at(touch_position)
	if not button_name.is_empty():
		touch_modes[index] = button_name
		_set_button_state(button_name, true)
	else:
		touch_modes[index] = "look"

func _end_touch(index: int) -> void:
	var mode := str(touch_modes.get(index, ""))
	if mode == "move":
		joystick_touch = -1
		joystick_value = Vector2.ZERO
		player.call("set_virtual_move", Vector2.ZERO)
	elif not mode.is_empty() and mode != "look":
		_set_button_state(mode, false)
	touch_modes.erase(index)
	queue_redraw()

func _update_joystick(touch_position: Vector2) -> void:
	var layout := _layout()
	var center: Vector2 = layout["joystick_center"]
	var radius: float = layout["joystick_radius"]
	joystick_value = ((touch_position - center) / radius).limit_length(1.0)
	player.call("set_virtual_move", joystick_value)

func _button_at(touch_position: Vector2) -> String:
	var layout := _layout()
	var buttons: Array = layout["buttons"]
	for item in buttons:
		if touch_position.distance_to(item["center"]) <= float(item["radius"]):
			return str(item["id"])
	return ""

func _set_button_state(button_name: String, pressed: bool) -> void:
	if player == null:
		return
	match button_name:
		"interact", "exit":
			if pressed:
				player.call("_interact")
		"jump":
			if pressed:
				player.set("jump_requested", true)
		"sprint":
			player.set("virtual_sprint", pressed)
		"gas":
			player.set("virtual_vehicle_throttle", 1.0 if pressed else 0.0)
		"brake":
			player.set("virtual_vehicle_throttle", -1.0 if pressed else 0.0)
	queue_redraw()

func _layout() -> Dictionary:
	var size := get_viewport_rect().size
	var radius := clampf(size.y * 0.095, 50.0, 76.0)
	var controls: Array = []
	var in_vehicle := bool(player.get("is_in_vehicle")) if player else false
	var joystick_center := Vector2(radius * 1.65, size.y - radius * 1.55)

	if in_vehicle:
		controls = [
			{"id": "gas", "center": Vector2(size.x - radius * 1.55, size.y - radius * 3.05), "radius": radius * 0.74, "label": "ГАЗ"},
			{"id": "brake", "center": Vector2(size.x - radius * 3.0, size.y - radius * 1.48), "radius": radius * 0.68, "label": "ТОРМОЗ"},
			{"id": "exit", "center": Vector2(size.x - radius * 1.55, size.y - radius * 1.42), "radius": radius * 0.58, "label": "ВЫЙТИ"}
		]
	else:
		controls = [
			{"id": "interact", "center": Vector2(size.x - radius * 1.55, size.y - radius * 1.48), "radius": radius * 0.68, "label": "E"},
			{"id": "jump", "center": Vector2(size.x - radius * 3.02, size.y - radius * 1.28), "radius": radius * 0.58, "label": "ПРЫЖОК"},
			{"id": "sprint", "center": Vector2(size.x - radius * 1.55, size.y - radius * 3.05), "radius": radius * 0.58, "label": "БЕГ"}
		]

	return {
		"joystick_center": joystick_center,
		"joystick_radius": radius,
		"buttons": controls
	}

func _draw() -> void:
	if not OS.has_feature("mobile"):
		return
	var layout := _layout()
	var center: Vector2 = layout["joystick_center"]
	var radius: float = layout["joystick_radius"]
	draw_circle(center, radius, Color(0.025, 0.06, 0.10, 0.24))
	draw_arc(center, radius, 0.0, TAU, 48, Color(0.88, 0.94, 1.0, 0.42), 2.5, true)
	draw_circle(center, radius * 0.63, Color(0.72, 0.82, 0.91, 0.10))
	draw_circle(center + joystick_value * radius * 0.58, radius * 0.31, Color(0.84, 0.92, 1.0, 0.62))

	var buttons: Array = layout["buttons"]
	for item in buttons:
		var button_id := str(item["id"])
		var button_center: Vector2 = item["center"]
		var button_radius: float = item["radius"]
		var active := false
		for mode in touch_modes.values():
			if str(mode) == button_id:
				active = true
				break
		var fill := Color(0.035, 0.19, 0.32, 0.56) if not active else Color(0.10, 0.42, 0.70, 0.78)
		draw_circle(button_center, button_radius, fill)
		draw_arc(button_center, button_radius, 0.0, TAU, 40, Color(0.90, 0.96, 1.0, 0.62), 2.5, true)
		var font_size := 17 if str(item["label"]).length() > 4 else 23
		draw_string(ThemeDB.fallback_font, button_center + Vector2(0, font_size * 0.35), str(item["label"]), HORIZONTAL_ALIGNMENT_CENTER, button_radius * 1.8, font_size, Color(1, 1, 1, 0.95))
