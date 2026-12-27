extends CharacterBody3D

@export var walk_speed: float = 5.2
@export var sprint_speed: float = 7.6
@export var mouse_sensitivity: float = 0.0022
@export var touch_sensitivity: float = 0.003

@onready var head: Node3D = $Head
@onready var interact_ray: RayCast3D = $Head/Camera3D/InteractRay

var virtual_move := Vector2.ZERO
var mission_started := false
var hud_label: Label

func _ready() -> void:
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	add_to_group("player")
	_build_hud()

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		_rotate_view(event.relative, mouse_sensitivity)
	if event is InputEventKey and event.pressed and event.keycode == KEY_ESCAPE:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		if not OS.has_feature("mobile"):
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
	if event.is_action_pressed("ui_accept"):
		_interact()

func _physics_process(delta: float) -> void:
	var input_vector := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
	if virtual_move.length() > 0.08:
		input_vector = virtual_move
	var direction := (global_transform.basis * Vector3(input_vector.x, 0, input_vector.y)).normalized()
	var speed := sprint_speed if Input.is_key_pressed(KEY_SHIFT) else walk_speed
	if direction:
		velocity.x = direction.x * speed
		velocity.z = direction.z * speed
	else:
		velocity.x = move_toward(velocity.x, 0.0, walk_speed * 5.0 * delta)
		velocity.z = move_toward(velocity.z, 0.0, walk_speed * 5.0 * delta)
	if not is_on_floor():
		velocity.y -= 9.8 * delta
	elif Input.is_key_pressed(KEY_SPACE):
		velocity.y = 4.2
	move_and_slide()

func _rotate_view(relative: Vector2, sensitivity: float) -> void:
	rotate_y(-relative.x * sensitivity)
	head.rotate_x(-relative.y * sensitivity)
	head.rotation.x = clamp(head.rotation.x, deg_to_rad(-82), deg_to_rad(82))

func add_touch_look(delta_pixels: Vector2) -> void:
	_rotate_view(delta_pixels, touch_sensitivity)

func set_virtual_move(value: Vector2) -> void:
	virtual_move = value.limit_length(1.0)

func _interact() -> void:
	interact_ray.force_raycast_update()
	if interact_ray.is_colliding():
		var target := interact_ray.get_collider()
		if target != null and target.is_in_group("mission_npc"):
			mission_started = true
			if hud_label:
				hud_label.text = "ЗАДАНИЕ ПОЛУЧЕНО\nПоговорите с местным жителем и осмотрите окрестности."
			target.queue_free()

func _build_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	var panel := PanelContainer.new()
	panel.position = Vector2(22, 18)
	panel.custom_minimum_size = Vector2(340, 76)
	layer.add_child(panel)
	hud_label = Label.new()
	hud_label.text = "ИНГУШЕТИЯ • ПРОТОТИП\nНайдите жителя с маркером и нажмите E."
	hud_label.add_theme_font_size_override("font_size", 17)
	panel.add_child(hud_label)
