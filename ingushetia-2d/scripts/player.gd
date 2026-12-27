extends CharacterBody2D

@export var walk_speed := 2.35
@export var run_speed := 4.25
@export var mouse_sensitivity := 0.0026
@export var touch_sensitivity := 0.0034

var virtual_move := Vector2.ZERO
var sprint_pressed := false
var yaw := 0.0
var pitch := 0.0
var driving_vehicle: Node2D
var vehicle_gas_pressed := false
var vehicle_brake_pressed := false
var player_name := "Игрок"

func _touch_enabled() -> bool:
	return OS.has_feature("mobile") or DisplayServer.is_touchscreen_available()

func _ready() -> void:
	add_to_group("player")
	visible = false
	z_index = 30
	if not _touch_enabled():
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func set_start_yaw(value: float) -> void:
	yaw = value

func get_camera_yaw() -> float:
	if driving_vehicle != null:
		return driving_vehicle.rotation
	return yaw

func get_forward_vector() -> Vector2:
	return Vector2.UP.rotated(get_camera_yaw())

func add_look_delta(delta_pixels: Vector2) -> void:
	if driving_vehicle == null:
		yaw = wrapf(yaw - delta_pixels.x * touch_sensitivity, -TAU, TAU)
		pitch = clampf(pitch - delta_pixels.y * touch_sensitivity, -0.22, 0.22)

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		add_look_delta(event.relative * (mouse_sensitivity / touch_sensitivity))
	elif event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		if not _touch_enabled():
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	elif event is InputEventKey and event.pressed and event.keycode == KEY_ESCAPE:
		if not _touch_enabled():
			Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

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
	velocity = Vector2.ZERO
	vehicle_gas_pressed = false
	vehicle_brake_pressed = false
	vehicle.call("set_controlled", true)
	global_position = vehicle.global_position
	yaw = vehicle.rotation

func leave_vehicle() -> void:
	if driving_vehicle == null:
		return
	var vehicle := driving_vehicle
	vehicle.call("set_controlled", false)
	var exit_direction: Vector2 = Vector2.RIGHT.rotated(vehicle.rotation)
	global_position = vehicle.global_position + exit_direction * 1.4
	yaw = vehicle.rotation
	driving_vehicle = null
	velocity = Vector2.ZERO
	vehicle_gas_pressed = false
	vehicle_brake_pressed = false

func is_in_vehicle() -> bool:
	return driving_vehicle != null

func _physics_process(delta: float) -> void:
	if driving_vehicle != null:
		var move := get_move_intent()
		var gas := vehicle_gas_pressed or Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP)
		var brake := vehicle_brake_pressed or Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN)
		driving_vehicle.call("apply_driver_input", move, gas, brake, delta)
		global_position = driving_vehicle.global_position
		yaw = driving_vehicle.rotation
		return

	var move := get_move_intent()
	var forward := Vector2.UP.rotated(yaw)
	var right := Vector2.RIGHT.rotated(yaw)
	var direction := (forward * -move.y + right * move.x).normalized()
	var running := sprint_pressed or Input.is_key_pressed(KEY_SHIFT)
	var target_speed := run_speed if running else walk_speed
	if direction.length_squared() > 0.001:
		velocity = direction * target_speed
	else:
		velocity = velocity.move_toward(Vector2.ZERO, walk_speed * 5.5 * delta)
	move_and_slide()
