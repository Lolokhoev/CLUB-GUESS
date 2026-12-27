extends CharacterBody3D

@export var max_forward_speed: float = 22.0
@export var max_reverse_speed: float = 7.0
@export var acceleration: float = 8.5
@export var braking: float = 13.0
@export var steering_rate: float = 1.45

var driver: Node3D
var current_speed := 0.0
var follow_camera: Camera3D
var speed_label: Label
var vehicle_hud: CanvasLayer
var wheels: Array[MeshInstance3D] = []

func _ready() -> void:
	add_to_group("driveable_vehicle")
	_build_vehicle_visuals()
	_build_follow_camera()
	_build_vehicle_hud()

func _physics_process(delta: float) -> void:
	if driver == null:
		return

	var throttle := Input.get_action_strength("ui_up") - Input.get_action_strength("ui_down")
	var steering := Input.get_action_strength("ui_right") - Input.get_action_strength("ui_left")
	if Input.is_key_pressed(KEY_W):
		throttle = 1.0
	elif Input.is_key_pressed(KEY_S):
		throttle = -1.0
	if Input.is_key_pressed(KEY_A):
		steering = -1.0
	elif Input.is_key_pressed(KEY_D):
		steering = 1.0

	var mobile_input: Vector2 = driver.get("virtual_move")
	var mobile_throttle := float(driver.get("virtual_vehicle_throttle"))
	if absf(mobile_throttle) > 0.05:
		throttle = mobile_throttle
	if absf(mobile_input.x) > 0.08:
		steering = mobile_input.x

	var target_speed := throttle * (max_forward_speed if throttle >= 0.0 else max_reverse_speed)
	var rate := braking if absf(throttle) < 0.05 else acceleration
	current_speed = move_toward(current_speed, target_speed, rate * delta)

	if absf(current_speed) > 0.2:
		var steering_factor := clampf(absf(current_speed) / 5.0, 0.12, 1.0)
		rotate_y(-steering * steering_rate * steering_factor * signf(current_speed) * delta)

	var forward := -global_transform.basis.z
	velocity.x = forward.x * current_speed
	velocity.z = forward.z * current_speed
	if not is_on_floor():
		velocity.y -= 9.8 * delta
	else:
		velocity.y = -0.15
	move_and_slide()
	if is_on_wall():
		current_speed *= 0.72

	for wheel in wheels:
		wheel.rotate_object_local(Vector3.RIGHT, -current_speed * delta / 0.42)
	if speed_label:
		speed_label.text = "АВТО  •  %d км/ч" % roundi(absf(current_speed) * 3.6)

func enter_vehicle(player: Node3D) -> void:
	if driver != null:
		return
	driver = player
	current_speed = 0.0
	if vehicle_hud:
		vehicle_hud.visible = true
	player.call("on_vehicle_enter", self)
	if follow_camera:
		follow_camera.make_current()

func exit_vehicle() -> void:
	if driver == null:
		return
	var old_driver := driver
	var exit_position := global_position + global_transform.basis.x * 2.6
	exit_position.y = global_position.y + 0.15
	driver = null
	current_speed = 0.0
	if vehicle_hud:
		vehicle_hud.visible = false
	old_driver.call("on_vehicle_exit", exit_position)
	if follow_camera:
		follow_camera.current = false

func add_camera_look(delta_pixels: Vector2) -> void:
	if follow_camera == null:
		return
	follow_camera.rotation.y = clampf(follow_camera.rotation.y - delta_pixels.x * 0.0025, deg_to_rad(-65), deg_to_rad(65))
	follow_camera.rotation.x = clampf(follow_camera.rotation.x - delta_pixels.y * 0.0022, deg_to_rad(-32), deg_to_rad(-5))

func _build_vehicle_visuals() -> void:
	_add_box("Chassis", Vector3(2.0, 0.62, 4.0), Vector3(0, 0.82, 0), Color(0.16, 0.31, 0.38))
	_add_box("Bonnet", Vector3(1.86, 0.32, 1.12), Vector3(0, 1.12, -1.25), Color(0.19, 0.37, 0.44))
	_add_box("Cabin", Vector3(1.62, 0.82, 1.86), Vector3(0, 1.48, 0.22), Color(0.13, 0.23, 0.28))
	_add_box("Roof", Vector3(1.55, 0.12, 1.68), Vector3(0, 1.95, 0.2), Color(0.17, 0.32, 0.38))
	_add_box("FrontGlass", Vector3(1.42, 0.55, 0.045), Vector3(0, 1.55, -0.72), Color(0.16, 0.26, 0.30))
	_add_box("RearGlass", Vector3(1.42, 0.52, 0.045), Vector3(0, 1.55, 1.13), Color(0.16, 0.26, 0.30))
	_add_box("FrontBumper", Vector3(2.04, 0.18, 0.16), Vector3(0, 0.52, -2.02), Color(0.10, 0.12, 0.13))
	_add_box("RearBumper", Vector3(2.04, 0.18, 0.16), Vector3(0, 0.52, 2.02), Color(0.10, 0.12, 0.13))
	for side in [-1.0, 1.0]:
		_add_box("SideWindow", Vector3(0.045, 0.48, 1.45), Vector3(side * 0.83, 1.56, 0.2), Color(0.12, 0.21, 0.25))
		_add_box("Headlight", Vector3(0.48, 0.2, 0.06), Vector3(side * 0.64, 0.94, -2.04), Color(0.92, 0.86, 0.62))
		_add_box("TailLight", Vector3(0.34, 0.25, 0.06), Vector3(side * 0.72, 0.91, 2.04), Color(0.55, 0.08, 0.06))
		var wheel := MeshInstance3D.new()
		wheel.name = "Wheel"
		var wheel_mesh := CylinderMesh.new()
		wheel_mesh.top_radius = 0.43
		wheel_mesh.bottom_radius = 0.43
		wheel_mesh.height = 0.28
		wheel_mesh.radial_segments = 12
		wheel.mesh = wheel_mesh
		wheel.rotation.z = PI * 0.5
		wheel.position = Vector3(side * 1.02, 0.47, -1.28)
		wheel.material_override = _material(Color(0.055, 0.06, 0.065))
		add_child(wheel)
		wheels.append(wheel)
		var rear_wheel := wheel.duplicate() as MeshInstance3D
		rear_wheel.position.z = 1.28
		add_child(rear_wheel)
		wheels.append(rear_wheel)

func _add_box(node_name: String, size: Vector3, local_position: Vector3, color: Color) -> void:
	var instance := MeshInstance3D.new()
	instance.name = node_name
	var mesh := BoxMesh.new()
	mesh.size = size
	instance.mesh = mesh
	instance.position = local_position
	instance.material_override = _material(color)
	add_child(instance)

func _build_follow_camera() -> void:
	follow_camera = Camera3D.new()
	follow_camera.name = "FollowCamera"
	follow_camera.position = Vector3(0, 4.4, 8.8)
	follow_camera.rotation_degrees = Vector3(-17, 0, 0)
	follow_camera.fov = 74.0
	follow_camera.current = false
	add_child(follow_camera)

func _build_vehicle_hud() -> void:
	vehicle_hud = CanvasLayer.new()
	vehicle_hud.name = "VehicleHUD"
	vehicle_hud.visible = false
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	vehicle_hud.add_child(root)
	var panel := PanelContainer.new()
	panel.anchor_left = 1.0
	panel.anchor_right = 1.0
	panel.anchor_top = 0.025
	panel.anchor_bottom = 0.12
	panel.offset_left = -228.0
	panel.offset_right = -18.0
	panel.offset_top = 0.0
	panel.offset_bottom = 0.0
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.025, 0.055, 0.085, 0.84)
	style.border_color = Color(0.35, 0.62, 0.78, 0.52)
	style.set_border_width_all(1)
	style.set_corner_radius_all(13)
	style.content_margin_left = 12
	style.content_margin_right = 12
	style.content_margin_top = 6
	style.content_margin_bottom = 6
	panel.add_theme_stylebox_override("panel", style)
	root.add_child(panel)
	speed_label = Label.new()
	speed_label.text = "АВТО  •  0 км/ч"
	speed_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	speed_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	speed_label.add_theme_font_size_override("font_size", 17)
	panel.add_child(speed_label)
	add_child(vehicle_hud)

func _material(color: Color) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.roughness = 0.78
	return material
