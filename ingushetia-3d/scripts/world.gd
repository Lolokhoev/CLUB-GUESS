extends Node3D

const PLAYER_SCENE: PackedScene = preload("res://scenes/player.tscn")
const OSM_DATA_PATH := "res://data/novy_redant_osm.json"
var map_data: Dictionary = {}

func _ready() -> void:
	_load_map_data()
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

func _load_map_data() -> void:
	if not FileAccess.file_exists(OSM_DATA_PATH):
		push_warning("OSM data missing. Run: python tools/fetch_osm_map.py")
		return
	var file := FileAccess.open(OSM_DATA_PATH, FileAccess.READ)
	if file == null:
		push_warning("Cannot open OSM map data.")
		return
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	if parsed is Dictionary:
		map_data = parsed
		print("Loaded OSM map: ", map_data.get("roads", []).size(), " roads, ", map_data.get("buildings", []).size(), " buildings.")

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
	environment.fog_density = 0.0007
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
	mesh.size = Vector2(2200, 2200)
	ground.mesh = mesh
	ground.position.y = -0.12
	ground.material_override = _material(Color(0.28, 0.39, 0.27))
	add_child(ground)
	var body := StaticBody3D.new()
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(2200, 0.3, 2200)
	shape.shape = box
	shape.position.y = -0.2
	body.add_child(shape)
	add_child(body)

func _create_road() -> void:
	var roads: Array = map_data.get("roads", [])
	if roads.is_empty():
		# Temporary visual fallback only; replace it with imported OSM data.
		_box("FallbackRoad", Vector3(0, 0.02, 0), Vector3(8, 0.08, 180), Color(0.12, 0.14, 0.15))
		return
	for way in roads:
		var points: Array = way.get("points", [])
		var road_type: String = str(way.get("type", "residential"))
		var width := _road_width(road_type)
		for i in range(points.size() - 1):
			var a: Array = points[i]
			var b: Array = points[i + 1]
			var start := Vector3(float(a[0]), 0.025, float(a[1]))
			var finish := Vector3(float(b[0]), 0.025, float(b[1]))
			var delta := finish - start
			if delta.length() < 0.5:
				continue
			var segment := MeshInstance3D.new()
			var mesh := BoxMesh.new()
			mesh.size = Vector3(width, 0.07, delta.length())
			segment.mesh = mesh
			segment.position = (start + finish) * 0.5
			segment.rotation.y = atan2(delta.x, delta.z)
			segment.material_override = _material(Color(0.14, 0.15, 0.16))
			add_child(segment)
			var body := StaticBody3D.new()
			body.position = segment.position
			body.rotation = segment.rotation
			var collision := CollisionShape3D.new()
			var shape := BoxShape3D.new()
			shape.size = mesh.size
			collision.shape = shape
			body.add_child(collision)
			add_child(body)

func _road_width(road_type: String) -> float:
	match road_type:
		"motorway", "trunk", "primary":
			return 8.0
		"secondary", "tertiary":
			return 6.0
		"residential", "unclassified", "living_street":
			return 4.8
		"service":
			return 3.2
		"footway", "path", "pedestrian":
			return 1.5
		_:
			return 3.5

func _create_mountains() -> void:
	# Distant low-poly backdrop for the first prototype.
	for i in range(9):
		var hill := MeshInstance3D.new()
		var sphere := SphereMesh.new()
		sphere.radial_segments = 12
		sphere.rings = 6
		hill.mesh = sphere
		var side := -1.0 if i % 2 == 0 else 1.0
		hill.position = Vector3(side * (780 + (i % 3) * 130), 130 + (i % 4) * 40, -780 + i * 190)
		hill.scale = Vector3(270 + (i % 3) * 70, 230 + (i % 4) * 50, 350)
		hill.material_override = _material(Color(0.31, 0.39, 0.35))
		add_child(hill)

func _create_town() -> void:
	var buildings: Array = map_data.get("buildings", [])
	if buildings.is_empty():
		push_warning("No OSM building footprints found. Village buildings will appear after map import.")
		return
	var palette := [Color(0.72, 0.68, 0.58), Color(0.78, 0.76, 0.68), Color(0.62, 0.61, 0.55), Color(0.68, 0.62, 0.52)]
	for i in range(buildings.size()):
		var points: Array = buildings[i].get("points", [])
		if points.size() < 3:
			continue
		var min_x := INF
		var max_x := -INF
		var min_z := INF
		var max_z := -INF
		for point in points:
			min_x = minf(min_x, float(point[0]))
			max_x = maxf(max_x, float(point[0]))
			min_z = minf(min_z, float(point[1]))
			max_z = maxf(max_z, float(point[1]))
		var width := maxf(2.5, max_x - min_x)
		var depth := maxf(2.5, max_z - min_z)
		if width > 65.0 or depth > 65.0:
			continue
		var building_type: String = str(buildings[i].get("type", "yes"))
		var height := 4.2
		if building_type in ["industrial", "warehouse", "commercial"]:
			height = 6.0
		var center := Vector3((min_x + max_x) * 0.5, height * 0.5, (min_z + max_z) * 0.5)
		_box("OSM_Building_%d" % i, center, Vector3(width, height, depth), palette[i % palette.size()])

func _create_mission_npc() -> void:
	var npc := StaticBody3D.new()
	npc.name = "MissionResident"
	npc.position = Vector3(0, 0, -8.0)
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

func _create_mobile_controls(_player: Node) -> void:
	var ui := Control.new()
	ui.set_script(load("res://scripts/mobile_controls.gd"))
	ui.set("player_path", NodePath("../Player"))
	ui.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	ui.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(ui)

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
