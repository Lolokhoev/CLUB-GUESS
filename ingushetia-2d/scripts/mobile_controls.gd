extends Control

var world: Node
var move_touch := -1
var move_value := Vector2.ZERO
var touch_modes: Dictionary = {}
var sprinting := false
var gas_pressed := false
var brake_pressed := false
var vehicle_mode := false

func _touch_enabled() -> bool:
	return OS.has_feature("mobile") or DisplayServer.is_touchscreen_available()

func configure(world_node: Node) -> void:
	world = world_node

func set_vehicle_mode(value: bool) -> void:
	vehicle_mode = value
	queue_redraw()

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	queue_redraw()

func _layout() -> Dictionary:
	var s := get_viewport_rect().size
	var radius := clampf(minf(s.y * 0.15, s.x * 0.105), 42.0, 62.0)
	var base_y := s.y - radius - 30.0
	return {
		"radius": radius,
		"stick": Vector2(radius + 28.0, base_y),
		"run": Vector2(s.x - 206.0, base_y),
		"action": Vector2(s.x - 86.0, base_y),
		"gas": Vector2(s.x - 250.0, base_y),
		"brake": Vector2(s.x - 145.0, base_y),
		"exit": Vector2(s.x - 52.0, base_y)
	}

func _input(event: InputEvent) -> void:
	if not _touch_enabled() or world == null:
		return
	if event is InputEventScreenTouch:
		if event.pressed:
			_begin_touch(event.index, event.position)
		else:
			_end_touch(event.index)
	elif event is InputEventScreenDrag:
		var mode := str(touch_modes.get(event.index, ""))
		if mode == "move":
			_update_move(event.position)
		elif mode == "look":
			world.call("add_look_delta", event.relative)

func _begin_touch(index: int, point: Vector2) -> void:
	var layout := _layout()
	var radius: float = layout["radius"]
	var stick: Vector2 = layout["stick"]
	var viewport_size := get_viewport_rect().size
	if point.distance_to(stick) <= radius * 1.85 and point.x < viewport_size.x * 0.40:
		if move_touch == -1:
			move_touch = index
			touch_modes[index] = "move"
			_update_move(point)
		return

	if vehicle_mode:
		if point.distance_to(layout["gas"]) <= 48.0:
			touch_modes[index] = "gas"
			gas_pressed = true
			world.call("set_vehicle_gas", true)
		elif point.distance_to(layout["brake"]) <= 48.0:
			touch_modes[index] = "brake"
			brake_pressed = true
			world.call("set_vehicle_brake", true)
		elif point.distance_to(layout["exit"]) <= 46.0:
			touch_modes[index] = "exit"
			world.call("exit_vehicle")
		elif point.x > viewport_size.x * 0.43 and point.y > 112.0 and point.y < viewport_size.y - 112.0:
			touch_modes[index] = "look"
	else:
		if point.distance_to(layout["run"]) <= 49.0:
			touch_modes[index] = "run"
			sprinting = true
			world.call("set_sprint", true)
		elif point.distance_to(layout["action"]) <= 49.0:
			touch_modes[index] = "action"
			world.call("press_action")
		elif point.x > viewport_size.x * 0.43 and point.y > 112.0 and point.y < viewport_size.y - 112.0:
			touch_modes[index] = "look"
	queue_redraw()

func _update_move(point: Vector2) -> void:
	var layout := _layout()
	var centre: Vector2 = layout["stick"]
	var radius: float = layout["radius"]
	move_value = ((point - centre) / radius).limit_length(1.0)
	world.call("set_virtual_move", move_value)
	queue_redraw()

func _end_touch(index: int) -> void:
	var mode := str(touch_modes.get(index, ""))
	if mode == "move":
		move_touch = -1
		move_value = Vector2.ZERO
		world.call("set_virtual_move", Vector2.ZERO)
	elif mode == "run":
		sprinting = false
		world.call("set_sprint", false)
	elif mode == "gas":
		gas_pressed = false
		world.call("set_vehicle_gas", false)
	elif mode == "brake":
		brake_pressed = false
		world.call("set_vehicle_brake", false)
	touch_modes.erase(index)
	queue_redraw()

func _draw_button(centre: Vector2, label: String, radius: float, active: bool) -> void:
	draw_circle(centre + Vector2(0.0, 3.0), radius + 2.0, Color(0.01, 0.02, 0.02, 0.30))
	var fill := Color(0.035, 0.075, 0.075, 0.78)
	if active:
		fill = Color(0.12, 0.34, 0.39, 0.96)
	draw_circle(centre, radius, fill)
	draw_arc(centre, radius, 0.0, TAU, 48, Color(0.88, 0.93, 0.86, 0.66), 2.0, true)
	draw_string(ThemeDB.fallback_font, centre + Vector2(0.0, 5.0), label, HORIZONTAL_ALIGNMENT_CENTER, -1, 13, Color(0.97, 0.98, 0.92))

func _draw() -> void:
	if not _touch_enabled():
		return
	var layout := _layout()
	var radius: float = layout["radius"]
	var centre: Vector2 = layout["stick"]
	draw_circle(centre + Vector2(0.0, 4.0), radius + 3.0, Color(0.02, 0.03, 0.03, 0.28))
	draw_circle(centre, radius, Color(0.04, 0.08, 0.08, 0.30))
	draw_arc(centre, radius, 0.0, TAU, 56, Color(0.89, 0.93, 0.86, 0.62), 2.0, true)
	draw_circle(centre, radius * 0.64, Color(0.85, 0.93, 0.89, 0.06))
	var knob := centre + move_value * radius * 0.53
	draw_circle(knob + Vector2(0.0, 2.0), radius * 0.31, Color(0.02, 0.04, 0.04, 0.42))
	draw_circle(knob, radius * 0.28, Color(0.20, 0.64, 0.77, 0.98))
	draw_arc(knob, radius * 0.28, 0.0, TAU, 40, Color(0.96, 0.98, 0.94, 0.78), 1.5, true)

	if vehicle_mode:
		_draw_button(layout["gas"], "ГАЗ", 39.0, gas_pressed)
		_draw_button(layout["brake"], "ТОРМ", 39.0, brake_pressed)
		_draw_button(layout["exit"], "ВЫЙТИ", 36.0, false)
	else:
		_draw_button(layout["run"], "БЕГ", 40.0, sprinting)
		_draw_button(layout["action"], "ДЕЙСТВИЕ", 42.0, false)

	draw_string(ThemeDB.fallback_font, Vector2(get_viewport_rect().size.x * 0.48, get_viewport_rect().size.y - 12.0), "СВАЙП СПРАВА — ОБЗОР", HORIZONTAL_ALIGNMENT_CENTER, -1, 9, Color(0.94, 0.96, 0.90, 0.45))
