extends CharacterBody3D

@export var walk_speed: float = 5.2
@export var sprint_speed: float = 7.6
@export var mouse_sensitivity: float = 0.0022
@export var touch_sensitivity: float = 0.003

@onready var head: Node3D = $Head
@onready var camera: Camera3D = $Head/Camera3D
@onready var interact_ray: RayCast3D = $Head/Camera3D/InteractRay

var virtual_move := Vector2.ZERO
var virtual_sprint := false
var virtual_vehicle_throttle := 0.0
var jump_requested := false
var mission_started := false
var is_in_vehicle := false
var current_vehicle: Node3D
var hud_label: Label

func _ready() -> void:
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	add_to_group("player")
	_build_hud()

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		if is_in_vehicle and current_vehicle:
			current_vehicle.call("add_camera_look", event.relative)
		elif not is_in_vehicle:
			_rotate_view(event.relative, mouse_sensitivity)
	if event is InputEventKey and event.pressed:
		if event.keycode == KEY_ESCAPE:
			Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
		elif event.keycode == KEY_E:
			_interact()
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		if not OS.has_feature("mobile"):
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	if event.is_action_pressed("ui_accept"):
		_interact()

func _physics_process(delta: float) -> void:
	if is_in_vehicle:
		return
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
	if virtual_move.length() > 0.08:
		input_vector = virtual_move
	var direction := (global_transform.basis * Vector3(input_vector.x, 0, input_vector.y)).normalized()
	var speed := sprint_speed if virtual_sprint or Input.is_key_pressed(KEY_SHIFT) else walk_speed
	if direction:
		velocity.x = direction.x * speed
		velocity.z = direction.z * speed
	else:
		velocity.x = move_toward(velocity.x, 0.0, walk_speed * 5.0 * delta)
		velocity.z = move_toward(velocity.z, 0.0, walk_speed * 5.0 * delta)
	if not is_on_floor():
		velocity.y -= 9.8 * delta
	elif jump_requested or Input.is_key_pressed(KEY_SPACE):
		velocity.y = 4.2
	jump_requested = false
	move_and_slide()

func _rotate_view(relative: Vector2, sensitivity: float) -> void:
	rotate_y(-relative.x * sensitivity)
	head.rotate_x(-relative.y * sensitivity)
	head.rotation.x = clamp(head.rotation.x, deg_to_rad(-82), deg_to_rad(82))

func add_touch_look(delta_pixels: Vector2) -> void:
	if is_in_vehicle and current_vehicle:
		current_vehicle.call("add_camera_look", delta_pixels)
	else:
		_rotate_view(delta_pixels, touch_sensitivity)

func set_virtual_move(value: Vector2) -> void:
	virtual_move = value.limit_length(1.0)

func _interact() -> void:
	if current_vehicle != null:
		current_vehicle.call("exit_vehicle")
		return
	interact_ray.force_raycast_update()
	if not interact_ray.is_colliding():
		return
	var target := interact_ray.get_collider()
	if target == null:
		return
	if target.is_in_group("mission_npc"):
		mission_started = true
		set_hud_text("ЗАДАНИЕ: ДОСТАВКА\nНайдите автомобиль и доберитесь до отмеченного места.")
		var world := get_parent()
		if world and world.has_method("start_delivery_mission"):
			world.call("start_delivery_mission")
		target.queue_free()
	elif target.is_in_group("driveable_vehicle"):
		current_vehicle = target as Node3D
		target.call("enter_vehicle", self)
		set_hud_text("Вы за рулём. Доберитесь до золотой отметки.\nНажмите E, чтобы выйти.")

func on_vehicle_enter(vehicle: Node3D) -> void:
	current_vehicle = vehicle
	is_in_vehicle = true
	virtual_move = Vector2.ZERO
	virtual_sprint = false
	virtual_vehicle_throttle = 0.0
	velocity = Vector3.ZERO
	camera.current = false
	visible = false
	collision_layer = 0
	collision_mask = 0
	set_physics_process(false)

func on_vehicle_exit(exit_position: Vector3) -> void:
	global_position = exit_position
	virtual_move = Vector2.ZERO
	virtual_vehicle_throttle = 0.0
	is_in_vehicle = false
	current_vehicle = null
	visible = true
	collision_layer = 1
	collision_mask = 1
	set_physics_process(true)
	camera.make_current()
	set_hud_text("Вы вышли из автомобиля.")

func set_hud_text(message: String) -> void:
	if hud_label:
		hud_label.text = "ИНГУШЕТИЯ • ПРОТОТИП\n" + message

func complete_delivery_mission() -> void:
	mission_started = false
	set_hud_text("ЗАДАНИЕ ВЫПОЛНЕНО\nВы доставили груз. Скоро появятся новые задания.")

func _build_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	var panel := PanelContainer.new()
	panel.position = Vector2(18, 18)
	panel.custom_minimum_size = Vector2(360, 82)
	layer.add_child(panel)
	hud_label = Label.new()
	hud_label.text = "ИНГУШЕТИЯ • ПРОТОТИП\nОсмотритесь и поговорите с жителем. Нажмите E."
	hud_label.add_theme_font_size_override("font_size", 16)
	panel.add_child(hud_label)
