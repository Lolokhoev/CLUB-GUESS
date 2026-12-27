extends CharacterBody2D

const WORLD_SCALE := 8.0
@export var walk_speed := 122.0
@export var run_speed := 190.0

var virtual_move := Vector2.ZERO
var sprint_pressed := false
var facing := Vector2.DOWN
var driving_vehicle: Node2D
var animation_clock := 0.0
var player_name := "Игрок"
var vehicle_gas_pressed := false
var vehicle_brake_pressed := false

func _ready() -> void:
	add_to_group("player")
	z_index = 30
	var camera := Camera2D.new()
	camera.name = "WorldCamera"
	camera.position_smoothing_enabled = true
	camera.position_smoothing_speed = 7.0
	camera.zoom = Vector2(0.56, 0.56)
	camera.limit_smoothed = true
	add_child(camera)
	camera.make_current()

func set_virtual_move(value: Vector2) -> void:
	virtual_move = value.limit_length(1.0)

func set_sprint(value: bool) -> void:
	sprint_pressed = value

func set_vehicle_gas(value: bool) -> void:
	vehicle_gas_pressed = value

func set_vehicle_brake(value: bool) -> void:
	vehicle_brake_pressed = value

func get_move_intent() -> Vector2:
	var move := virtual_move
	var keyboard := Vector2.ZERO
	if Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT):
		keyboard.x -= 1.0
	if Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT):
		keyboard.x += 1.0
	if Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP):
		keyboard.y -= 1.0
	if Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN):
		keyboard.y += 1.0
	if keyboard.length_squared() > 0.01:
		move = keyboard.normalized()
	return move.limit_length(1.0)

func enter_vehicle(vehicle: Node2D) -> void:
	if driving_vehicle != null or vehicle == null:
		return
	driving_vehicle = vehicle
	visible = false
	velocity = Vector2.ZERO
	vehicle.call("set_controlled", true)
	global_position = vehicle.global_position

func leave_vehicle() -> void:
	if driving_vehicle == null:
		return
	var vehicle := driving_vehicle
	vehicle.call("set_controlled", false)
	var exit_direction: Vector2 = Vector2.RIGHT.rotated(vehicle.rotation)
	global_position = vehicle.global_position + exit_direction * 48.0
	driving_vehicle = null
	visible = true
	velocity = Vector2.ZERO

func is_in_vehicle() -> bool:
	return driving_vehicle != null

func _physics_process(delta: float) -> void:
	animation_clock += delta
	var move := get_move_intent()

	if driving_vehicle != null:
		var gas := vehicle_gas_pressed or Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP)
		var brake := vehicle_brake_pressed or Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN)
		driving_vehicle.call("apply_driver_input", move, gas, brake, delta)
		global_position = driving_vehicle.global_position
		return

	var running := sprint_pressed or Input.is_key_pressed(KEY_SHIFT)
	var target_speed := run_speed if running else walk_speed
	if move.length_squared() > 0.001:
		facing = move.normalized()
		velocity = move * target_speed
	else:
		velocity = velocity.move_toward(Vector2.ZERO, walk_speed * 7.0 * delta)
	move_and_slide()
	queue_redraw()

func _draw() -> void:
	if not visible:
		return
	# Stylised top-down character: shadow, backpack, coat, head and facing marker.
	var step := sin(animation_clock * (13.0 if velocity.length() > 8.0 else 3.0)) * 2.0
	draw_ellipse(Vector2(1.5, 13.0), Vector2(12.0, 7.0), Color(0.06, 0.08, 0.05, 0.28))
	draw_rect(Rect2(Vector2(-9.0, -2.0), Vector2(18.0, 23.0)), Color(0.10, 0.21, 0.20), true)
	draw_rect(Rect2(Vector2(-10.0, -1.0), Vector2(20.0, 18.0)), Color(0.17, 0.37, 0.42), true)
	draw_rect(Rect2(Vector2(-5.0, 1.0 + step), Vector2(4.0, 13.0)), Color(0.19, 0.22, 0.21), true)
	draw_rect(Rect2(Vector2(1.0, 1.0 - step), Vector2(4.0, 13.0)), Color(0.19, 0.22, 0.21), true)
	draw_circle(Vector2(0.0, -8.0), 8.0, Color(0.70, 0.49, 0.34))
	draw_circle(Vector2(0.0, -11.0), 8.0, Color(0.13, 0.12, 0.11))
	draw_circle(Vector2(0.0, -8.5), 6.0, Color(0.73, 0.53, 0.38))
	draw_line(Vector2(-3.0, -8.0), Vector2(3.0, -8.0), Color(0.14, 0.13, 0.12), 1.2)
	var mark := facing * 17.0
	draw_line(Vector2.ZERO, mark, Color(0.92, 0.83, 0.62, 0.9), 2.0)
	draw_circle(mark, 2.2, Color(0.96, 0.86, 0.62))
	draw_arc(Vector2.ZERO, 13.0, 0.0, TAU, 28, Color(0.06, 0.10, 0.08, 0.65), 1.0, true)

func draw_ellipse(at: Vector2, radii: Vector2, colour: Color) -> void:
	var points := PackedVector2Array()
	for i in range(20):
		var angle := TAU * float(i) / 20.0
		points.append(at + Vector2(cos(angle) * radii.x, sin(angle) * radii.y))
	draw_colored_polygon(points, colour)
