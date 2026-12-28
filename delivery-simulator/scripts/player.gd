extends CharacterBody3D

const WALK_SPEED := 6.0
const SPRINT_SPEED := 9.0
const BIKE_SPEED := 12.0
const BIKE_SPRINT_SPEED := 15.0
const JUMP_VELOCITY := 4.5
const LOOK_SENSITIVITY := 0.0025

var move_vector := Vector2.ZERO
var touch_look := Vector2.ZERO
var sprinting := false
var jump_requested := false
var riding_bike := false
var gravity := 18.0
var camera_pivot: Node3D
var camera: Camera3D
var bicycle: Node3D

func _ready() -> void:
	floor_snap_length = 0.3
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.38
	capsule.height = 1.8
	var collision := CollisionShape3D.new()
	collision.shape = capsule
	collision.position.y = 0.9
	add_child(collision)
	camera_pivot = Node3D.new()
	camera_pivot.position.y = 1.58
	add_child(camera_pivot)
	camera = Camera3D.new()
	camera.current = true
	camera.fov = 78.0
	camera_pivot.add_child(camera)

func set_move_vector(value: Vector2) -> void:
	move_vector = value.limit_length()

func add_touch_look(delta: Vector2) -> void:
	touch_look += delta

func set_sprinting(value: bool) -> void:
	sprinting = value

func request_jump() -> void:
	if not riding_bike:
		jump_requested = true

func set_bicycle(value: Node3D) -> void:
	bicycle = value

func set_riding_bike(value: bool) -> void:
	if value == riding_bike or bicycle == null:
		return
	riding_bike = value
	if riding_bike:
		bicycle.reparent(self, false)
		bicycle.transform = Transform3D(Basis.IDENTITY, Vector3(0.0, -0.15, 0.0))
	else:
		bicycle.reparent(get_parent(), true)
		bicycle.global_transform = global_transform * Transform3D(Basis.IDENTITY, Vector3(1.3, -0.15, 0.0))
	if camera_pivot:
		camera_pivot.position.y = 1.34 if riding_bike else 1.58
	if camera:
		camera.fov = 88.0 if riding_bike else 78.0
	velocity = Vector3.ZERO

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		_rotate_view(event.relative)
	if event is InputEventMouseButton and event.pressed:
		Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	if event is InputEventKey and event.pressed and event.keycode == KEY_E:
		get_tree().call_group("delivery_game", "try_interact")
	if event is InputEventKey and event.keycode == KEY_ESCAPE:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

func _rotate_view(delta: Vector2) -> void:
	rotate_y(-delta.x * LOOK_SENSITIVITY)
	camera_pivot.rotation.x = clamp(camera_pivot.rotation.x - delta.y * LOOK_SENSITIVITY, -1.35, 1.35)

func _physics_process(delta: float) -> void:
	if not is_on_floor():
		velocity.y -= gravity * delta
	else:
		velocity.y = -0.2
	var keyboard := Input.get_vector("move_left","move_right","move_forward","move_back")
	var input_dir := move_vector if move_vector.length() > 0.08 else keyboard
	var direction := (transform.basis * Vector3(input_dir.x,0,input_dir.y)).normalized()
	var speed := WALK_SPEED
	if riding_bike:
		speed = BIKE_SPRINT_SPEED if sprinting or Input.is_action_pressed("sprint") else BIKE_SPEED
	else:
		speed = SPRINT_SPEED if sprinting or Input.is_action_pressed("sprint") else WALK_SPEED
	if direction:
		velocity.x = direction.x * speed
		velocity.z = direction.z * speed
	else:
		velocity.x = move_toward(velocity.x,0,22.0*delta)
		velocity.z = move_toward(velocity.z,0,22.0*delta)
	if not riding_bike and (Input.is_action_just_pressed("ui_accept") or jump_requested) and is_on_floor():
		velocity.y = JUMP_VELOCITY
	jump_requested = false
	move_and_slide()
	if touch_look.length() > 0.01:
		_rotate_view(touch_look)
		touch_look = Vector2.ZERO
