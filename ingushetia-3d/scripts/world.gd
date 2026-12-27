extends Node3D

const PLAYER_SCENE: PackedScene = preload("res://scenes/player.tscn")

func _ready() -> void:
	_create_environment()
	_create_ground()
	_create_road()
	_create_mountains()
	_create_town()
	_create_mission_npc()
	var player := PLAYER_SCENE.instantiate()
	player.name = "Player"
	player.position = Vector3(0, 0.2, 12)
	add_child(player)
	_create_mobile_controls(player)

func _create_environment() -> void:
	var world_env := WorldEnvironment.new()
	var environment := Environment.new()
	environment.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var sky_material := ProceduralSkyMaterial.new()
	sky_material.sky_top_color = Color(0.18, 0.38, 0.62)
	sky_material.sky_horizon_color = Color(0.72, 0.79, 0.82)
	sky_material.ground_bottom_color = Color(0.12, 0.16, 0.14)
	sky_material.ground_horizon_color = Color(0.48, 0.54, 0.48)
	sky.sky_material = sky_material
	environment.sky = sky
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = Color(0.68, 0.73, 0.8)
	environment.ambient_light_energy = 0.65
	environment.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	environment.fog_enabled = true
	environment.fog_light_color = Color(0.67, 0.74, 0.77)
	environment.fog_density = 0.0018
	world_env.environment = environment
	add_child(world_env)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, -32, 0)
	sun.light_energy = 1.25
	sun.shadow_enabled = true
	add_child(sun)

func _create_ground() -> void:
	var ground := MeshInstance3D.new()
	var mesh := PlaneMesh.new()
	mesh.size = Vector2(260, 260)
	ground.mesh = mesh
	ground.position.y = -0.12
	ground.material_override = _material(Color(0.28, 0.39, 0.27))
	add_child(ground)
	var body := StaticBody3D.new()
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(260, 0.3, 260)
	shape.shape = box
	shape.position.y = -0.2
	body.add_child(shape)
	add_child(body)

func _create_road() -> void:
	_box("MainRoad", Vector3(0, 0.02, 0), Vector3(11, 0.08, 180), Color(0.12, 0.14, 0.15))
	for z in range(-84, 90, 12):
		_box("RoadMark", Vector3(0, 0.075, z), Vector3(0.18, 0.02, 5), Color(0.88, 0.83, 0.62))
	for side in [-1, 1]:
		_box("Sidewalk", Vector3(side * 6.4, 0.12, 0), Vector3(1.5, 0.22, 180), Color(0.48, 0.49, 0.45))

func _create_mountains() -> void:
	for i in range(9):
		var hill := MeshInstance3D.new()
		var sphere := SphereMesh.new()
		sphere.radial_segments = 12
		sphere.rings = 6
		hill.mesh = sphere
		var side := -1.0 if i % 2 == 0 else 1.0
		hill.position = Vector3(side * (78 + (i % 3) * 13), 13 + (i % 4) * 4, -78 + i * 19)
		hill.scale = Vector3(27 + (i % 3) * 7, 23 + (i % 4) * 5, 35)
		hill.material_override = _material(Color(0.31, 0.39, 0.35))
		add_child(hill)

func _create_town() -> void:
	var colors := [Color(0.72, 0.68, 0.58), Color(0.78, 0.76, 0.68), Color(0.55, 0.59, 0.56), Color(0.68, 0.62, 0.52)]
	for i in range(18):
		var side := -1.0 if i % 2 == 0 else 1.0
		var z := -72.0 + float(i) * 8.0
		var width := 7.0 + float(i % 3) * 2.0
		var height := 4.5 + float(i % 4) * 1.1
		_box("House_%02d" % i, Vector3(side * (15.0 + float(i % 3) * 4.0), height * 0.5, z), Vector3(width, height, 7.0), colors[i % colors.size()])
		_box("Roof_%02d" % i, Vector3(side * (15.0 + float(i % 3) * 4.0), height + 0.35, z), Vector3(width + 0.5, 0.6, 7.5), Color(0.31, 0.25, 0.21))
	for i in range(12):
		var tree := Node3D.new()
		tree.position = Vector3(-24 + float(i % 4) * 16, 0, -55 + float(i) * 9)
		add_child(tree)
		var trunk := MeshInstance3D.new()
		var trunk_mesh := CylinderMesh.new()
		trunk_mesh.top_radius = 0.18
		trunk_mesh.bottom_radius = 0.28
		trunk_mesh.height = 2.0
		trunk.mesh = trunk_mesh
		trunk.position.y = 1.0
		trunk.material_override = _material(Color(0.28, 0.2, 0.13))
		tree.add_child(trunk)
		var crown := MeshInstance3D.new()
		var crown_mesh := SphereMesh.new()
		crown_mesh.radius = 1.25
		crown_mesh.height = 2.4
		crown.mesh = crown_mesh
		crown.position.y = 2.5
		crown.material_override = _material(Color(0.17, 0.32, 0.19))
		tree.add_child(crown)

func _create_mission_npc() -> void:
	var npc := StaticBody3D.new()
	npc.name = "MissionResident"
	npc.position = Vector3(3.0, 0, -8.0)
	npc.add_to_group("mission_npc")
	var capsule := MeshInstance3D.new()
	var mesh := CapsuleMesh.new()
	mesh.radius = 0.38
	mesh.height = 1.8
	capsule.mesh = mesh
	capsule.position.y = 0.9
	capsule.material_override = _material(Color(0.18, 0.28, 0.42))
	npc.add_child(capsule)
	var collision := CollisionShape3D.new()
	var shape := CapsuleShape3D.new()
	shape.radius = 0.4
	shape.height = 1.8
	collision.shape = shape
	collision.position.y = 0.9
	npc.add_child(collision)
	_box_child(npc, "Marker", Vector3(0, 2.25, 0), Vector3(0.28, 0.28, 0.28), Color(0.95, 0.72, 0.16))
	add_child(npc)

func _create_mobile_controls(player: Node) -> void:
	var ui := Control.new()
	ui.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	ui.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(ui)
	ui.set_script(load("res://scripts/mobile_controls.gd"))
	ui.set("player_path", NodePath("../Player"))

func _box(node_name: String, pos: Vector3, size: Vector3, color: Color) -> void:
	var body := StaticBody3D.new()
	body.name = node_name
	body.position = pos
	var mesh_instance := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	mesh_instance.mesh = mesh
	mesh_instance.material_override = _material(color)
	body.add_child(mesh_instance)
	var collision := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = size
	collision.shape = shape
	body.add_child(collision)
	add_child(body)

func _box_child(parent: Node3D, node_name: String, pos: Vector3, size: Vector3, color: Color) -> void:
	var mesh_instance := MeshInstance3D.new()
	mesh_instance.name = node_name
	var mesh := BoxMesh.new()
	mesh.size = size
	mesh_instance.mesh = mesh
	mesh_instance.position = pos
	mesh_instance.material_override = _material(color)
	parent.add_child(mesh_instance)

func _material(color: Color) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.albedo_color = color
	material.roughness = 0.88
	return material
