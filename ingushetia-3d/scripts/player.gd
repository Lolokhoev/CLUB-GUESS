extends CharacterBody3D

@export var walk_speed: float = 4.8
@export var sprint_speed: float = 7.0
@export var mouse_sensitivity: float = 0.0022
@export var touch_sensitivity: float = 0.003

@onready var head: Node3D = $Head

var virtual_move := Vector2.ZERO
var safe_spawn_position := Vector3.ZERO

func _ready() -> void:
	add_to_group("player")
	if not OS.has_feature("mobile"):
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func set_safe_spawn_position(spawn_location: Vector3) -> void:
	safe_spawn_position = spawn_location

func recover_to_safe_spawn() -> void:
	global_position = safe_spawn_position
	velocity = Vector3.ZERO
	virtual_move = Vector2.ZERO

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		_rotate_view(event.relative, mouse_sensitivity)
	elif event is InputEventKey and event.pressed and event.keycode == KEY_ESCAPE:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	elif event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		if not OS.has_feature("mobile"):
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED

func _physics_process(delta: float) -> void:
	if global_position.y < safe_spawn_position.y - 14.0:
		recover_to_safe_spawn()

	var input_vector := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
	if Input.is_key_pressed(KEY_A):
		input_vector.x -= 1.0
	if Input.is_key_pressed(KEY_D):
		input_vector.x += 1.0
	if Input.is_key_pressed(KEY_W):
		input_vector.y -= 1.0
	if Input.is_key_pressed(KEY_S):
		input_vector.y += 1.0
	input_vector = input_vector.limit_length(1.0)

	if virtual_move.length() > 0.06:
		input_vector = virtual_move

	var direction := (global_transform.basis * Vector3(input_vector.x, 0.0, input_vector.y)).normalized()
	var speed := sprint_speed if Input.is_key_pressed(KEY_SHIFT) else walk_speed
	if direction.length_squared() > 0.001:
		velocity.x = direction.x * speed
		velocity.z = direction.z * speed
	else:
		velocity.x = move_toward(velocity.x, 0.0, walk_speed * 6.0 * delta)
		velocity.z = move_toward(velocity.z, 0.0, walk_speed * 6.0 * delta)

	if not is_on_floor():
		velocity.y -= 9.8 * delta
	else:
		velocity.y = -0.15
		if Input.is_key_pressed(KEY_SPACE):
			velocity.y = 4.0

	move_and_slide()

func _rotate_view(relative: Vector2, sensitivity: float) -> void:
	rotate_y(-relative.x * sensitivity)
	head.rotate_x(-relative.y * sensitivity)
	head.rotation.x = clampf(head.rotation.x, deg_to_rad(-82.0), deg_to_rad(82.0))

func add_touch_look(delta_pixels: Vector2) -> void:
	_rotate_view(delta_pixels, touch_sensitivity)

func set_virtual_move(value: Vector2) -> void:
	virtual_move = value.limit_length(1.0)
