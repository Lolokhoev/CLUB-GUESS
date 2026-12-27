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
var safe_spawn_position := Vector3(0, 3, 0)

func _ready() -> void:
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	add_to_group("player")
	_build_hud()

func set_safe_spawn_position(spawn_location: Vector3) -> void:
	safe_spawn_position = spawn_location

func recover_to_safe_spawn() -> void:
	global_position = safe_spawn_position
	velocity = Vector3.ZERO
	virtual_move = Vector2.ZERO
	set_hud_text("Позиция восстановлена. Продолжайте исследование.")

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
	# Never let a missed collision leave the player falling outside the playable world.
	if global_position.y < safe_spawn_position.y - 14.0 or global_position.y < -12.0:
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
		set_hud_text("ЗАДАНИЕ • ДОСТАВКА\nСядьте в автомобиль и следуйте к золотой отметке.")
		var world := get_parent()
		if world and world.has_method("start_delivery_mission"):
			world.call("start_delivery_mission")
		target.queue_free()
	elif target.is_in_group("driveable_vehicle"):
		current_vehicle = target as Node3D
		target.call("enter_vehicle", self)
		set_hud_text("Вы за рулём. Следуйте к золотой отметке. Нажмите E, чтобы выйти.")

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

func on_vehicle_exit(exit_position: Vector3) -> void:
	global_position = exit_position
	virtual_move = Vector2.ZERO
	virtual_vehicle_throttle = 0.0
	is_in_vehicle = false
	current_vehicle = null
	visible = true
	collision_layer = 1
	collision_mask = 1
	camera.make_current()
	set_hud_text("Вы вышли из автомобиля.")

func set_hud_text(message: String) -> void:
	if hud_label:
		hud_label.text = "ИНГУШЕТИЯ • ПУТЬ ГОР\n" + message

func complete_delivery_mission() -> void:
	mission_started = false
	set_hud_text("ЗАДАНИЕ ВЫПОЛНЕНО
Доставка завершена.")

func _build_hud() -> void:
	var layer := CanvasLayer.new()
	layer.name = "GameHUD"
	add_child(layer)
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(root)

	var panel := PanelContainer.new()
	panel.name = "ObjectivePanel"
	panel.anchor_left = 0.015
	panel.anchor_top = 0.025
	panel.anchor_right = 0.34
	panel.anchor_bottom = 0.18
	panel.offset_right = 0
	panel.offset_bottom = 0
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.025, 0.055, 0.085, 0.84)
	style.border_color = Color(0.35, 0.62, 0.78, 0.52)
	style.border_width_left = 1
	style.border_width_top = 1
	style.border_width_right = 1
	style.border_width_bottom = 1
	style.corner_radius_top_left = 14
	style.corner_radius_top_right = 14
	style.corner_radius_bottom_left = 14
	style.corner_radius_bottom_right = 14
	style.content_margin_left = 14
	style.content_margin_right = 14
	style.content_margin_top = 8
	style.content_margin_bottom = 8
	panel.add_theme_stylebox_override("panel", style)
	root.add_child(panel)

	hud_label = Label.new()
	hud_label.name = "ObjectiveText"
	hud_label.text = "ИНГУШЕТИЯ • ПУТЬ ГОР\nНайдите жителя рядом. Нажмите E."
	hud_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	hud_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	hud_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_LEFT
	hud_label.add_theme_font_size_override("font_size", 15)
	hud_label.add_theme_color_override("font_color", Color(0.94, 0.97, 1.0))
	hud_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	panel.add_child(hud_label)
