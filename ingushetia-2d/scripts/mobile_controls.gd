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
	return OS.has_feature("mobile") or OS.has_feature("web_android") or OS.has_feature("web_ios") or DisplayServer.is_touchscreen_available()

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
	var short_side := minf(s.x, s.y)
	var radius := clampf(short_side * 0.105, 48.0, 70.0)
	var margin := clampf(short_side * 0.045, 18.0, 30.0)
	var button_radius := radius * 0.70
	var gap := button_radius * 0.52
	var base_y := s.y - margin - radius
	var action_x := s.x - margin - button_radius
	var spacing := button_radius * 2.0 + gap
	return {
		"radius": radius,
		"button_radius": button_radius,
		"button_hit": button_radius * 1.35,
		"stick": Vector2(margin + radius, base_y),
		"run": Vector2(action_x - spacing, base_y),
		"action": Vector2(action_x, base_y),
		"gas": Vector2(action_x - spacing * 2.0, base_y),
		"brake": Vector2(action_x - spacing, base_y),
		"exit": Vector2(action_x, base_y),
		"look_top": 82.0,
		"look_bottom": base_y - button_radius * 1.45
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
	var button_hit: float = layout["button_hit"]
	var stick: Vector2 = layout["stick"]
	var viewport_size := get_viewport_rect().size

	if point.distance_to(stick) <= radius * 1.85 and point.x < viewport_size.x * 0.40:
		if move_touch == -1:
			move_touch = index
			touch_modes[index] = "move"
			_update_move(point)
		return

	if vehicle_mode:
		if point.distance_to(layout["gas"]) <= button_hit:
			touch_modes[index] = "gas"
			gas_pressed = true
			world.call("set_vehicle_gas", true)
		elif point.distance_to(layout["brake"]) <= button_hit:
			touch_modes[index] = "brake"
			brake_pressed = true
			world.call("set_vehicle_brake", true)
		elif point.distance_to(layout["exit"]) <= button_hit:
			touch_modes[index] = "exit"
			world.call("exit_vehicle")
		elif point.x > viewport_size.x * 0.43 and point.y > float(layout["look_top"]) and point.y < float(layout["look_bottom"]):
			touch_modes[index] = "look"
	else:
		if point.distance_to(layout["run"]) <= button_hit:
			touch_modes[index] = "run"
			sprinting = true
			world.call("set_sprint", true)
		elif point.distance_to(layout["action"]) <= button_hit:
			touch_modes[index] = "action"
			world.call("press_action")
		elif point.x > viewport_size.x * 0.43 and point.y > float(layout["look_top"]) and point.y < float(layout["look_bottom"]):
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

func _draw_button(centre: Vector2, icon_name: String, radius: float, active: bool) -> void:
	var shadow := Color(0.005, 0.015, 0.025, 0.42)
	var shell := Color(0.05, 0.10, 0.16, 0.76)
	var rim := Color(0.77, 0.89, 0.97, 0.50)
	var accent := Color(0.30, 0.77, 0.98, 0.96)
	if active:
		shell = Color(0.08, 0.30, 0.43, 0.93)
		rim = Color(0.52, 0.87, 1.0, 0.92)
	draw_circle(centre + Vector2(0.0, 4.0), radius + 4.0, shadow)
	draw_circle(centre, radius + 2.0, Color(0.78, 0.91, 0.98, 0.08))
	draw_circle(centre, radius, shell)
	draw_arc(centre, radius - 1.0, deg_to_rad(198.0), deg_to_rad(342.0), 28, Color(1.0, 1.0, 1.0, 0.18), 1.5, true)
	draw_arc(centre, radius, 0.0, TAU, 56, rim, 1.8, true)
	draw_arc(centre, radius * 0.80, 0.0, TAU, 48, Color(0.84, 0.94, 1.0, 0.10), 1.0, true)
	match icon_name:
		"run":
			_draw_run_icon(centre, radius, accent if active else Color(0.95, 0.98, 1.0))
		"action":
			_draw_action_icon(centre, radius, Color(0.95, 0.98, 1.0))
		"gas":
			_draw_arrow_icon(centre, radius, true, Color(0.95, 0.98, 1.0))
		"brake":
			_draw_brake_icon(centre, radius, Color(0.95, 0.98, 1.0))
		"exit":
			_draw_exit_icon(centre, radius, Color(0.95, 0.98, 1.0))

func _draw_run_icon(c: Vector2, r: float, colour: Color) -> void:
	var w := maxf(2.4, r * 0.065)
	draw_circle(c + Vector2(r * 0.10, -r * 0.34), r * 0.105, colour)
	draw_line(c + Vector2(r * 0.02, -r * 0.19), c + Vector2(-r * 0.12, r * 0.08), colour, w, true)
	draw_line(c + Vector2(-r * 0.02, -r * 0.10), c + Vector2(r * 0.30, -r * 0.02), colour, w, true)
	draw_line(c + Vector2(-r * 0.08, -r * 0.02), c + Vector2(-r * 0.34, -r * 0.10), colour, w, true)
	draw_line(c + Vector2(-r * 0.12, r * 0.08), c + Vector2(r * 0.18, r * 0.27), colour, w, true)
	draw_line(c + Vector2(-r * 0.12, r * 0.08), c + Vector2(-r * 0.32, r * 0.34), colour, w, true)

func _draw_action_icon(c: Vector2, r: float, colour: Color) -> void:
	var w := maxf(2.2, r * 0.06)
	var hand := PackedVector2Array([
		c + Vector2(-r * 0.24, r * 0.30),
		c + Vector2(-r * 0.24, -r * 0.04),
		c + Vector2(-r * 0.19, -r * 0.12),
		c + Vector2(-r * 0.12, -r * 0.08),
		c + Vector2(-r * 0.10, r * 0.06),
		c + Vector2(-r * 0.10, -r * 0.31),
		c + Vector2(-r * 0.03, -r * 0.38),
		c + Vector2(r * 0.04, -r * 0.31),
		c + Vector2(r * 0.04, r * 0.02),
		c + Vector2(r * 0.12, -r * 0.07),
		c + Vector2(r * 0.20, -r * 0.01),
		c + Vector2(r * 0.20, r * 0.27),
		c + Vector2(r * 0.11, r * 0.37),
		c + Vector2(-r * 0.12, r * 0.37)
	])
	draw_colored_polygon(hand, colour)
	draw_arc(c + Vector2(r * 0.25, -r * 0.25), r * 0.17, deg_to_rad(200.0), deg_to_rad(305.0), 14, Color(0.48, 0.84, 1.0), w, true)
	draw_line(c + Vector2(r * 0.27, -r * 0.48), c + Vector2(r * 0.37, -r * 0.57), Color(0.48, 0.84, 1.0), w, true)

func _draw_arrow_icon(c: Vector2, r: float, up: bool, colour: Color) -> void:
	var w := maxf(2.6, r * 0.075)
	var direction := -1.0 if up else 1.0
	var tip := c + Vector2(0.0, direction * r * 0.30)
	var left := c + Vector2(-r * 0.22, -direction * r * 0.02)
	var right := c + Vector2(r * 0.22, -direction * r * 0.02)
	draw_line(left, tip, colour, w, true)
	draw_line(tip, right, colour, w, true)
	draw_line(tip, c + Vector2(0.0, -direction * r * 0.28), colour, w, true)
	draw_line(c + Vector2(-r * 0.23, -direction * r * 0.34), c + Vector2(r * 0.23, -direction * r * 0.34), Color(colour.r, colour.g, colour.b, 0.72), w, true)

func _draw_brake_icon(c: Vector2, r: float, colour: Color) -> void:
	var points := PackedVector2Array()
	for i in range(8):
		var angle := -PI * 0.5 + float(i) * PI / 4.0
		points.append(c + Vector2(cos(angle), sin(angle)) * r * 0.28)
	draw_arc(c, r * 0.28, 0.0, TAU, 32, colour, maxf(2.4, r * 0.07), true)
	draw_line(c + Vector2(-r * 0.12, 0.0), c + Vector2(r * 0.12, 0.0), colour, maxf(2.4, r * 0.07), true)

func _draw_exit_icon(c: Vector2, r: float, colour: Color) -> void:
	var w := maxf(2.2, r * 0.065)
	var door := Rect2(c.x - r * 0.27, c.y - r * 0.33, r * 0.35, r * 0.66)
	draw_line(door.position, Vector2(door.position.x + door.size.x, door.position.y), colour, w, true)
	draw_line(door.position, Vector2(door.position.x, door.position.y + door.size.y), colour, w, true)
	draw_line(Vector2(door.position.x, door.position.y + door.size.y), Vector2(door.position.x + door.size.x, door.position.y + door.size.y), colour, w, true)
	draw_line(c + Vector2(-r * 0.02, 0.0), c + Vector2(r * 0.34, 0.0), colour, w, true)
	draw_line(c + Vector2(r * 0.22, -r * 0.13), c + Vector2(r * 0.36, 0.0), colour, w, true)
	draw_line(c + Vector2(r * 0.22, r * 0.13), c + Vector2(r * 0.36, 0.0), colour, w, true)

func _draw() -> void:
	if not _touch_enabled():
		return
	var layout := _layout()
	var radius: float = layout["radius"]
	var centre: Vector2 = layout["stick"]
	var shadow := Color(0.005, 0.015, 0.025, 0.42)
	draw_circle(centre + Vector2(0.0, 5.0), radius + 5.0, shadow)
	draw_circle(centre, radius + 3.0, Color(0.82, 0.94, 0.98, 0.08))
	draw_circle(centre, radius, Color(0.025, 0.075, 0.12, 0.52))
	draw_arc(centre, radius - 1.0, 0.0, TAU, 64, Color(0.80, 0.91, 0.97, 0.58), 2.2, true)
	draw_circle(centre, radius * 0.70, Color(0.87, 0.94, 1.0, 0.055))
	draw_arc(centre, radius * 0.70, 0.0, TAU, 48, Color(0.80, 0.91, 0.97, 0.16), 1.2, true)
	var knob := centre + move_value * radius * 0.53
	draw_circle(knob + Vector2(0.0, 3.0), radius * 0.32, Color(0.005, 0.015, 0.025, 0.48))
	draw_circle(knob, radius * 0.30, Color(0.12, 0.49, 0.70, 0.98))
	draw_circle(knob + Vector2(-radius * 0.06, -radius * 0.07), radius * 0.22, Color(0.28, 0.72, 0.91, 0.92))
	draw_arc(knob, radius * 0.30, 0.0, TAU, 48, Color(0.93, 0.98, 1.0, 0.86), 1.8, true)

	var button_radius: float = layout["button_radius"]
	if vehicle_mode:
		_draw_button(layout["gas"], "gas", button_radius, gas_pressed)
		_draw_button(layout["brake"], "brake", button_radius, brake_pressed)
		_draw_button(layout["exit"], "exit", button_radius, false)
	else:
		_draw_button(layout["run"], "run", button_radius, sprinting)
		_draw_button(layout["action"], "action", button_radius, false)
