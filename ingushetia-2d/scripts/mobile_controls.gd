extends Control

var world: Node
var move_touch := -1
var move_value := Vector2.ZERO
var touch_modes: Dictionary = {}
var sprinting := false
var gas_pressed := false
var brake_pressed := false
var vehicle_mode := false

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
	var radius := clampf(minf(s.y * 0.105, s.x * 0.062), 48.0, 76.0)
	return {
		"radius": radius,
		"stick": Vector2(maxf(28.0, s.x * 0.04) + radius, s.y - maxf(32.0, s.y * 0.07) - radius),
		"run": Vector2(s.x - 248.0, s.y - 100.0),
		"action": Vector2(s.x - 105.0, s.y - 100.0),
		"gas": Vector2(s.x - 285.0, s.y - 100.0),
		"brake": Vector2(s.x - 175.0, s.y - 100.0),
		"exit": Vector2(s.x - 67.0, s.y - 100.0)
	}

func _input(event: InputEvent) -> void:
	if not OS.has_feature("mobile") or world == null:
		return
	if event is InputEventScreenTouch:
		if event.pressed:
			_begin_touch(event.index, event.position)
		else:
			_end_touch(event.index)
	elif event is InputEventScreenDrag:
		if event.index == move_touch:
			_update_move(event.position)

func _begin_touch(index: int, point: Vector2) -> void:
	var layout := _layout()
	var radius: float = layout["radius"]
	var stick: Vector2 = layout["stick"]
	if point.distance_to(stick) <= radius * 1.9 and point.x < get_viewport_rect().size.x * 0.42:
		if move_touch == -1:
			move_touch = index
			touch_modes[index] = "move"
			_update_move(point)
		return

	if vehicle_mode:
		if point.distance_to(layout["gas"]) <= 57.0:
			touch_modes[index] = "gas"
			gas_pressed = true
			world.call("set_vehicle_gas", true)
		elif point.distance_to(layout["brake"]) <= 57.0:
			touch_modes[index] = "brake"
			brake_pressed = true
			world.call("set_vehicle_brake", true)
		elif point.distance_to(layout["exit"]) <= 57.0:
			touch_modes[index] = "exit"
			world.call("exit_vehicle")
	else:
		if point.distance_to(layout["run"]) <= 62.0:
			touch_modes[index] = "run"
			sprinting = true
			world.call("set_sprint", true)
		elif point.distance_to(layout["action"]) <= 62.0:
			touch_modes[index] = "action"
			world.call("press_action")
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
	draw_circle(centre + Vector2(0.0, 4.0), radius + 2.0, Color(0.01, 0.02, 0.02, 0.28))
	draw_circle(centre, radius, Color(0.035, 0.075, 0.075, 0.72) if not active else Color(0.12, 0.31, 0.34, 0.88))
	draw_arc(centre, radius, 0.0, TAU, 48, Color(0.84, 0.90, 0.83, 0.60), 2.0, true)
	draw_string(ThemeDB.fallback_font, centre + Vector2(0.0, 5.0), label, HORIZONTAL_ALIGNMENT_CENTER, -1, 16, Color(0.96, 0.97, 0.90))

func _draw() -> void:
	if not OS.has_feature("mobile"):
		return
	var layout := _layout()
	var radius: float = layout["radius"]
	var centre: Vector2 = layout["stick"]
	draw_circle(centre + Vector2(0.0, 5.0), radius + 3.0, Color(0.02, 0.03, 0.03, 0.24))
	draw_circle(centre, radius, Color(0.04, 0.08, 0.08, 0.28))
	draw_arc(centre, radius, 0.0, TAU, 56, Color(0.89, 0.93, 0.86, 0.55), 2.0, true)
	draw_circle(centre, radius * 0.64, Color(0.85, 0.93, 0.89, 0.05))
	var knob := centre + move_value * radius * 0.54
	draw_circle(knob + Vector2(0.0, 2.0), radius * 0.31, Color(0.02, 0.04, 0.04, 0.35))
	draw_circle(knob, radius * 0.28, Color(0.20, 0.64, 0.77, 0.95))
	draw_arc(knob, radius * 0.28, 0.0, TAU, 40, Color(0.96, 0.98, 0.94, 0.70), 1.5, true)

	if vehicle_mode:
		_draw_button(layout["gas"], "ГАЗ", 43.0, gas_pressed)
		_draw_button(layout["brake"], "ТОРМ", 43.0, brake_pressed)
		_draw_button(layout["exit"], "ВЫЙТИ", 40.0, false)
	else:
		_draw_button(layout["run"], "БЕГ", 48.0, sprinting)
		_draw_button(layout["action"], "ДЕЙСТВИЕ", 48.0, false)
