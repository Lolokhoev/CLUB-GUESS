extends Control

@export var player_path: NodePath
var player: CharacterBody3D
var touch_modes: Dictionary = {}
var held_buttons: Dictionary = {}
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
	var joystick_area := Rect2(Vector2(0, size.y * 0.38), Vector2(size.x * 0.36, size.y * 0.62))
	if joystick_area.has_point(touch_position) and joystick_touch == -1:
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
	var buttons: Array = _layout()["buttons"]
	for item in buttons:
		if touch_position.distance_to(item["center"]) <= float(item["radius"]):
			return str(item["id"])
	return ""

func _set_button_state(button_name: String, pressed: bool) -> void:
	if player == null:
		return
	held_buttons[button_name] = pressed
	match button_name:
		"interact", "exit":
			if pressed:
				player.call("_interact")
		"jump":
			if pressed:
				player.set("jump_requested", true)
		"sprint":
			player.set("virtual_sprint", pressed)
		"gas", "brake":
			var throttle := 0.0
			if bool(held_buttons.get("gas", false)):
				throttle = 1.0
			elif bool(held_buttons.get("brake", false)):
				throttle = -1.0
			player.set("virtual_vehicle_throttle", throttle)
	queue_redraw()

func _layout() -> Dictionary:
	var size := get_viewport_rect().size
	var radius := clampf(minf(size.y * 0.105, size.x * 0.045), 52.0, 68.0)
	var safe_x := maxf(24.0, size.x * 0.025)
	var safe_y := maxf(24.0, size.y * 0.055)
	var joystick_center := Vector2(safe_x + radius, size.y - safe_y - radius)
	var right_center := size.x - safe_x - radius
	var bottom_center := size.y - safe_y - radius
	var in_vehicle := bool(player.get("is_in_vehicle")) if player else false
	var buttons: Array = []

	if in_vehicle:
		buttons = [
			{"id": "gas", "center": Vector2(right_center, bottom_center), "radius": radius * 0.70, "label": "ГАЗ"},
			{"id": "brake", "center": Vector2(right_center - radius * 1.78, bottom_center), "radius": radius * 0.66, "label": "ТОРМОЗ"},
			{"id": "exit", "center": Vector2(right_center, bottom_center - radius * 2.15), "radius": radius * 0.54, "label": "ВЫЙТИ"}
		]
	else:
		buttons = [
			{"id": "interact", "center": Vector2(right_center, bottom_center), "radius": radius * 0.68, "label": "E"},
			{"id": "jump", "center": Vector2(right_center - radius * 1.78, bottom_center), "radius": radius * 0.62, "label": "ПРЫЖОК"},
			{"id": "sprint", "center": Vector2(right_center, bottom_center - radius * 2.15), "radius": radius * 0.58, "label": "БЕГ"}
		]

	return {
		"joystick_center": joystick_center,
		"joystick_radius": radius,
		"buttons": buttons
	}

func _draw() -> void:
	if not OS.has_feature("mobile"):
		return
	var layout := _layout()
	var center: Vector2 = layout["joystick_center"]
	var radius: float = layout["joystick_radius"]

	# Left virtual stick: subdued glass base with a clear moving thumb.
	draw_circle(center + Vector2(0, 4), radius + 3.0, Color(0.01, 0.025, 0.04, 0.20))
	draw_circle(center, radius, Color(0.04, 0.10, 0.15, 0.34))
	draw_arc(center, radius, 0.0, TAU, 56, Color(0.76, 0.88, 0.96, 0.46), 2.0, true)
	draw_circle(center, radius * 0.64, Color(0.72, 0.84, 0.94, 0.12))
	draw_circle(center + joystick_value * radius * 0.56, radius * 0.32, Color(0.24, 0.58, 0.83, 0.88))
	draw_arc(center + joystick_value * radius * 0.56, radius * 0.32, 0.0, TAU, 40, Color(0.88, 0.95, 1.0, 0.68), 1.8, true)

	for item in layout["buttons"]:
		var button_id := str(item["id"])
		var button_center: Vector2 = item["center"]
		var button_radius: float = item["radius"]
		var active := bool(held_buttons.get(button_id, false))
		var fill := Color(0.025, 0.075, 0.12, 0.58)
		if active:
			fill = Color(0.07, 0.28, 0.47, 0.84)
		draw_circle(button_center + Vector2(0, 3), button_radius + 2.0, Color(0.01, 0.025, 0.04, 0.22))
		draw_circle(button_center, button_radius, fill)
		draw_arc(button_center, button_radius, 0.0, TAU, 48, Color(0.68, 0.84, 0.96, 0.72), 2.0, true)
		draw_arc(button_center, button_radius * 0.78, 0.0, TAU, 48, Color(0.65, 0.81, 0.94, 0.14), 1.0, true)
		var label_text := str(item["label"])
		var font_size := 12 if label_text.length() > 4 else 19
		var baseline := button_center.y + font_size * 0.36
		draw_string(ThemeDB.fallback_font, Vector2(button_center.x - button_radius, baseline), label_text, HORIZONTAL_ALIGNMENT_CENTER, button_radius * 2.0, font_size, Color(0.96, 0.98, 1.0, 0.98))
