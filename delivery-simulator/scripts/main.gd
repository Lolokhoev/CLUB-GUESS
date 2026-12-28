extends Node3D

const PlayerScript = preload("res://scripts/player.gd")
const HudScript = preload("res://scripts/mobile_hud.gd")
const SAVE_PATH := "user://delivery_simulator_save.cfg"

var player: CharacterBody3D
var hud
var money := 120
var delivered := 0
var package_taken := false
var target_index := 0
var target_position := Vector3.ZERO
var delivery_positions: Array[Vector3] = [
	Vector3(12.0, 0.0, -26.0),
	Vector3(-12.0, 0.0, -46.0),
	Vector3(12.0, 0.0, -60.0),
	Vector3(-12.0, 0.0, 28.0)
]
var target_markers: Array[MeshInstance3D] = []
var bike_position := Vector3(1.8, 0.0, 11.0)
var bike_node: Node3D
var message_label: Label
var money_label: Label
var task_label: Label

func _ready() -> void:
	add_to_group("delivery_game")
	_load_progress()
	_build_environment()
	_build_town()
	_build_delivery_points()
	_build_bicycle()
	_build_player()
	_build_hud()
	_update_ui()

func _load_progress() -> void:
	var config := ConfigFile.new()
	if config.load(SAVE_PATH) == OK:
		money = maxi(120, int(config.get_value("profile", "money", 120)))
		delivered = maxi(0, int(config.get_value("profile", "delivered", 0)))
		target_index = posmod(int(config.get_value("profile", "target_index", 0)), delivery_positions.size())
	target_position = delivery_positions[target_index]

func _save_progress() -> void:
	var config := ConfigFile.new()
	config.set_value("profile", "money", money)
	config.set_value("profile", "delivered", delivered)
	config.set_value("profile", "target_index", target_index)
	config.save(SAVE_PATH)

func _build_environment() -> void:
	var world_env := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	env.sky = Sky.new()
	env.sky.sky_material = ProceduralSkyMaterial.new()
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.72, 0.82, 1.0)
	env.ambient_light_energy = 0.8
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	world_env.environment = env
	add_child(world_env)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, -32, 0)
	sun.light_energy = 1.35
	sun.shadow_enabled = true
	add_child(sun)
	_box("Ground", Vector3(0, -0.5, 0), Vector3(180, 1, 180), Color(0.34, 0.66, 0.36), true)
	_box("Main road", Vector3(0, 0.02, 0), Vector3(13, 0.12, 150), Color(0.20, 0.23, 0.27), false)
	for x in [-7.3, 7.3]:
		_box("Sidewalk", Vector3(x, 0.12, 0), Vector3(1.5, 0.22, 150), Color(0.72, 0.74, 0.72), false)
	for z in range(-70, 71, 8):
		_box("Road marking", Vector3(0, 0.095, z), Vector3(0.22, 0.025, 3.4), Color(0.98, 0.94, 0.72), false)

func _build_town() -> void:
	var colors := [Color(0.96,0.68,0.39), Color(0.88,0.84,0.69), Color(0.58,0.76,0.91), Color(0.91,0.57,0.54), Color(0.76,0.72,0.91)]
	var index := 0
	for z in range(-62, 63, 16):
		for side in [-1, 1]:
			var x: float = float(side) * randf_range(15.0, 23.0)
			var width := randf_range(9.0, 13.0)
			var depth := randf_range(9.0, 13.0)
			var height := randf_range(5.5, 8.5)
			_box("House_%d" % index, Vector3(x, height / 2.0, z), Vector3(width, height, depth), colors[index % colors.size()], true)
			_box("Roof_%d" % index, Vector3(x, height + 0.65, z), Vector3(width + 0.8, 1.3, depth + 0.8), Color(0.35,0.22,0.19), false)
			_box("Door_%d" % index, Vector3(x, 1.15, z - depth/2.0 - 0.08), Vector3(1.25, 2.3, 0.15), Color(0.28,0.17,0.11), false)
			for wx in [-2.4, 2.4]:
				_box("Window", Vector3(x + wx, 3.2, z - depth/2.0 - 0.1), Vector3(1.5,1.35,0.16), Color(0.35,0.78,0.95), false)
			_tree(Vector3(x + side * 8, 0, z + 4))
			index += 1
	for z in range(-65, 66, 12):
		_lamp(Vector3(-8.8, 0, z))
		_lamp(Vector3(8.8, 0, z + 5))

func _build_delivery_points() -> void:
	_box("Parcel pickup kiosk", Vector3(-4.5, 1.2, 8), Vector3(3.2, 2.4, 2.2), Color(0.15,0.47,0.86), true)
	_box("Kiosk sign", Vector3(-4.5, 2.8, 6.85), Vector3(2.2,0.65,0.12), Color(1.0,0.77,0.22), false)
	_marker(Vector3(-4.5, 0.2, 5.2), Color(0.2,0.9,0.6))
	for i in range(delivery_positions.size()):
		var destination := delivery_positions[i]
		var marker_color := Color(1.0,0.72,0.16) if i == target_index else Color(0.38,0.48,0.60,0.48)
		target_markers.append(_marker(destination, marker_color))
		var customer := _box("Customer_%d" % i, destination + Vector3(0,0.95,1.0), Vector3(0.8,1.9,0.65), Color(0.98,0.72,0.48), false)
		customer.rotation.y = PI if destination.x > 0 else 0.0

func _build_bicycle() -> void:
	bike_node = Node3D.new()
	bike_node.name = "CourierBicycle"
	bike_node.position = bike_position
	add_child(bike_node)
	var tire_material := _material(Color(0.07,0.08,0.10))
	var frame_material := _material(Color(0.12,0.39,0.82))
	var metal_material := _material(Color(0.72,0.78,0.84))
	for z in [-0.78, 0.78]:
		var wheel := MeshInstance3D.new()
		var torus := TorusMesh.new()
		torus.inner_radius = 0.39
		torus.outer_radius = 0.48
		torus.rings = 12
		torus.ring_segments = 8
		wheel.mesh = torus
		wheel.rotation.y = PI / 2.0
		wheel.position = Vector3(0, 0.52, z)
		wheel.material_override = tire_material
		bike_node.add_child(wheel)
	var rear := Vector3(0, 0.52, 0.78)
	var front := Vector3(0, 0.52, -0.78)
	var crank := Vector3(0, 0.52, 0.0)
	var seat_post := Vector3(0, 1.08, 0.28)
	var head := Vector3(0, 0.98, -0.48)
	_add_rod(bike_node, rear, crank, 0.075, frame_material)
	_add_rod(bike_node, crank, seat_post, 0.075, frame_material)
	_add_rod(bike_node, seat_post, rear, 0.075, frame_material)
	_add_rod(bike_node, seat_post, head, 0.075, frame_material)
	_add_rod(bike_node, head, crank, 0.075, frame_material)
	_add_rod(bike_node, head, front, 0.075, frame_material)
	_add_bike_box(Vector3(0,1.15,0.34), Vector3(0.46,0.10,0.22), Color(0.08,0.09,0.11))
	_add_bike_box(Vector3(0,1.28,-0.56), Vector3(0.58,0.07,0.10), metal_material.albedo_color)
	_add_bike_box(Vector3(0,0.52,0), Vector3(0.52,0.09,0.09), Color(0.12,0.12,0.13))

func _add_rod(parent: Node3D, start: Vector3, finish: Vector3, thickness: float, material: StandardMaterial3D) -> void:
	if start.distance_to(finish) < 0.001:
		return
	var visual := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = Vector3(thickness, thickness, start.distance_to(finish))
	visual.mesh = mesh
	visual.position = (start + finish) * 0.5
	visual.look_at(finish, Vector3.UP)
	visual.material_override = material
	parent.add_child(visual)

func _add_bike_box(pos: Vector3, size: Vector3, color: Color) -> void:
	var visual := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	visual.mesh = mesh
	visual.position = pos
	visual.material_override = _material(color)
	bike_node.add_child(visual)

func _build_player() -> void:
	player = PlayerScript.new()
	player.position = Vector3(0, 0.15, 17)
	add_child(player)
	player.set_bicycle(bike_node)

func _build_hud() -> void:
	hud = HudScript.new()
	add_child(hud)
	hud.move_changed.connect(player.set_move_vector)
	hud.look_changed.connect(player.add_touch_look)
	hud.interact_pressed.connect(_interact)
	hud.sprint_changed.connect(player.set_sprinting)
	hud.jump_pressed.connect(player.request_jump)
	var layer := CanvasLayer.new()
	add_child(layer)
	var panel := PanelContainer.new()
	panel.position = Vector2(22, 18)
	panel.custom_minimum_size = Vector2(300, 112)
	layer.add_child(panel)
	var col := VBoxContainer.new()
	panel.add_child(col)
	money_label = Label.new()
	money_label.add_theme_font_size_override("font_size", 22)
	col.add_child(money_label)
	task_label = Label.new()
	task_label.add_theme_font_size_override("font_size", 16)
	col.add_child(task_label)
	message_label = Label.new()
	message_label.add_theme_font_size_override("font_size", 20)
	message_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	message_label.set_anchors_and_offsets_preset(Control.PRESET_CENTER_TOP)
	message_label.offset_top = 30
	message_label.offset_left = -300
	message_label.offset_right = 300
	layer.add_child(message_label)

func try_interact() -> void:
	_interact()

func _interact() -> void:
	if player.riding_bike:
		player.set_riding_bike(false)
		message_label.text = "Слез с велосипеда"
		return
	if bike_node and player.global_position.distance_to(bike_node.global_position) < 3.2:
		player.set_riding_bike(true)
		message_label.text = "Сел на велосипед"
		return
	if not package_taken and player.global_position.distance_to(Vector3(-4.5,0,5.2)) < 4.0:
		package_taken = true
		message_label.text = "Посылка получена! Доставь её клиенту."
		_update_ui()
	elif package_taken and player.global_position.distance_to(target_position) < 5.0:
		package_taken = false
		delivered += 1
		money += 75
		target_index = (target_index + 1) % delivery_positions.size()
		target_position = delivery_positions[target_index]
		_update_target_markers()
		_save_progress()
		message_label.text = "Заказ доставлен! +75 монет"
		_update_ui()
	else:
		message_label.text = "Подойди к отмеченному месту"

func _update_target_markers() -> void:
	for i in range(target_markers.size()):
		var marker_material := target_markers[i].material_override as StandardMaterial3D
		if marker_material:
			marker_material.albedo_color = Color(1.0,0.72,0.16) if i == target_index else Color(0.38,0.48,0.60,0.48)
			marker_material.emission = marker_material.albedo_color

func _update_ui() -> void:
	if money_label:
		money_label.text = "●  %d монет" % money
	if task_label:
		task_label.text = "ЗАКАЗЫ: %d   |   %s" % [delivered, "ЗАБЕРИ ПОСЫЛКУ" if not package_taken else "ДОСТАВЬ КЛИЕНТУ"]

func _material(color: Color) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.roughness = 0.86
	return material

func _box(label: String, pos: Vector3, size: Vector3, color: Color, collision: bool) -> StaticBody3D:
	var body := StaticBody3D.new()
	body.name = label
	body.position = pos
	var mesh := BoxMesh.new()
	mesh.size = size
	var visual := MeshInstance3D.new()
	visual.mesh = mesh
	visual.material_override = _material(color)
	body.add_child(visual)
	if collision:
		var shape := CollisionShape3D.new()
		var box := BoxShape3D.new()
		box.size = size
		shape.shape = box
		body.add_child(shape)
	add_child(body)
	return body

func _tree(pos: Vector3) -> void:
	_box("Tree trunk", pos + Vector3(0,1.3,0), Vector3(0.55,2.6,0.55), Color(0.38,0.23,0.13), true)
	var crown := _box("Tree crown", pos + Vector3(0,3.2,0), Vector3(2.8,2.8,2.8), Color(0.19,0.55,0.28), false)
	crown.rotation.y = randf()

func _lamp(pos: Vector3) -> void:
	_box("Street lamp", pos + Vector3(0,3.4,0), Vector3(0.18,6.8,0.18), Color(0.18,0.2,0.23), false)
	_box("Lamp head", pos + Vector3(0,6.8,0), Vector3(1.0,0.2,0.45), Color(1.0,0.9,0.62), false)

func _marker(pos: Vector3, color: Color) -> MeshInstance3D:
	var marker := MeshInstance3D.new()
	var cylinder := CylinderMesh.new()
	cylinder.top_radius = 0.1
	cylinder.bottom_radius = 0.85
	cylinder.height = 0.22
	marker.mesh = cylinder
	marker.position = pos + Vector3(0,0.18,0)
	var mat := _material(color)
	mat.emission_enabled = true
	mat.emission = color
	marker.material_override = mat
	add_child(marker)
	return marker
