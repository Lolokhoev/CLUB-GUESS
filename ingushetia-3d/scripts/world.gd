extends Node3D

const PLAYER_SCENE: PackedScene = preload("res://scenes/player.tscn")
const VEHICLE_SCENE: PackedScene = preload("res://scenes/vehicle.tscn")
const OSM_DATA_PATH := "res://data/novy_redant_osm.json"
const DEM_DATA_PATH := "res://data/novy_redant_dem.json"
const WORLD_SIZE := 2200.0
var map_data: Dictionary = {}
var dem_data: Dictionary = {}
var terrain_loaded := false
var sector_nodes: Dictionary = {}
var sector_update_timer := 0.0
var delivery_active := false
var delivery_target := Vector3.ZERO
var delivery_marker: Node3D

func _ready() -> void:
	_load_map_data()
	_load_dem_data()
	_create_environment()
	terrain_loaded = _create_terrain()
	if not terrain_loaded:
		_create_ground()
	_create_road()
	if not terrain_loaded:
		_create_mountains()
	_create_town()
	var spawn_position := _find_spawn_position()
	_create_mission_npc(spawn_position)
	_create_vehicle(spawn_position)
	var player := PLAYER_SCENE.instantiate()
	player.name = "Player"
	player.position = spawn_position
	player.call("set_safe_spawn_position", spawn_position)
	add_child(player)
	_create_mobile_controls(player)
	_create_map_attribution()

func _process(delta: float) -> void:
	_update_delivery_mission()
	var active_player := get_node_or_null("Player")
	if active_player and not bool(active_player.get("is_in_vehicle")):
		var active_player_position: Vector3 = active_player.global_position
		var ground_height := _terrain_height_at(active_player_position.x, active_player_position.z)
		if active_player_position.y < ground_height - 4.0:
			active_player.call("recover_to_safe_spawn")
	if delivery_marker:
		delivery_marker.rotation.y += delta * 0.75
		delivery_marker.position.y = delivery_target.y + 0.15 + sin(float(Time.get_ticks_msec()) * 0.002) * 0.18
	sector_update_timer += delta
	if sector_update_timer < 0.5:
		return
	sector_update_timer = 0.0
	var player := get_node_or_null("Player")
	if player == null:
		return
	var player_position: Vector3 = player.global_position
	var active_vehicle: Variant = player.get("current_vehicle")
	if active_vehicle is Node3D:
		player_position = active_vehicle.global_position
	for key in sector_nodes:
		var sector: Node3D = sector_nodes[key]
		var sector_center: Vector2 = sector.get_meta("center")
		var active := Vector2(player_position.x, player_position.z).distance_to(sector_center) < 850.0
		if sector.visible != active:
			sector.visible = active
			for child in sector.get_children():
				if child is StaticBody3D:
					child.collision_layer = 1 if active else 0
					child.collision_mask = 1 if active else 0

func _get_sector_node(x: float, z: float) -> Node3D:
	var sector_x := floori(x / 500.0)
	var sector_z := floori(z / 500.0)
	var key := "%d_%d" % [sector_x, sector_z]
	if not sector_nodes.has(key):
		var sector := Node3D.new()
		sector.name = "Sector_%s" % key
		sector.position = Vector3.ZERO
		sector.set_meta("center", Vector2((float(sector_x) + 0.5) * 500.0, (float(sector_z) + 0.5) * 500.0))
		sector_nodes[key] = sector
		add_child(sector)
	return sector_nodes[key]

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

func _load_dem_data() -> void:
	if not FileAccess.file_exists(DEM_DATA_PATH):
		push_warning("SRTM terrain data missing. Run: python tools/fetch_srtm_dem.py")
		return
	var file := FileAccess.open(DEM_DATA_PATH, FileAccess.READ)
	if file == null:
		push_warning("Cannot open SRTM terrain data.")
		return
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	if parsed is Dictionary and parsed.has("heights_m") and parsed.has("x") and parsed.has("z"):
		dem_data = parsed
		print("Loaded SRTM terrain grid: ", dem_data.get("rows", 0), " x ", dem_data.get("columns", 0))

func _create_terrain() -> bool:
	if dem_data.is_empty():
		return false
	var heights: Array = dem_data.get("heights_m", [])
	var xs: Array = dem_data.get("x", [])
	var zs: Array = dem_data.get("z", [])
	if heights.size() < 2 or xs.size() < 2 or zs.size() < 2:
		return false

	var min_height := float(dem_data.get("min_elevation_m", 0.0))
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for row in range(zs.size() - 1):
		for col in range(xs.size() - 1):
			var p00 := _terrain_vertex(xs, zs, heights, row, col, min_height)
			var p10 := _terrain_vertex(xs, zs, heights, row, col + 1, min_height)
			var p01 := _terrain_vertex(xs, zs, heights, row + 1, col, min_height)
			var p11 := _terrain_vertex(xs, zs, heights, row + 1, col + 1, min_height)
			# Keep triangle winding consistent so the visible terrain normals point upward.
			_add_terrain_vertex(surface, p00)
			_add_terrain_vertex(surface, p01)
			_add_terrain_vertex(surface, p10)
			_add_terrain_vertex(surface, p10)
			_add_terrain_vertex(surface, p01)
			_add_terrain_vertex(surface, p11)
	surface.index()
	surface.generate_normals()
	var terrain_mesh := surface.commit()

	var terrain_instance := MeshInstance3D.new()
	terrain_instance.name = "SRTM_Terrain"
	terrain_instance.mesh = terrain_mesh
	var terrain_material := StandardMaterial3D.new()
	terrain_material.vertex_color_use_as_albedo = true
	terrain_material.roughness = 1.0
	terrain_material.cull_mode = BaseMaterial3D.CULL_DISABLED
	terrain_instance.material_override = terrain_material
	add_child(terrain_instance)

	# Use a heightmap collider for a stable, walkable surface on mobile.
	# HeightMapShape3D uses a uniform grid. Resample SRTM to the Z spacing
	# so the physics shape can use a uniform scale on X, Y and Z.
	var uniform_spacing := absf(float(zs[1]) - float(zs[0]))
	var map_center_x := (float(xs[0]) + float(xs[xs.size() - 1])) * 0.5
	var collision_width := int(ceil((float(xs[xs.size() - 1]) - float(xs[0])) / uniform_spacing)) + 1
	var height_shape := HeightMapShape3D.new()
	height_shape.map_width = collision_width
	height_shape.map_depth = zs.size()
	var height_samples := PackedFloat32Array()
	height_samples.resize(collision_width * zs.size())
	for row in range(zs.size()):
		var sample_z := float(zs[row])
		for col in range(collision_width):
			var sample_x := map_center_x + (float(col) - float(collision_width - 1) * 0.5) * uniform_spacing
			var terrain_height := _terrain_height_at(sample_x, sample_z)
			height_samples[row * collision_width + col] = terrain_height / uniform_spacing
	height_shape.map_data = height_samples

	var terrain_body := StaticBody3D.new()
	terrain_body.name = "SRTM_Heightmap_Collision"
	terrain_body.position = Vector3(
		map_center_x,
		0.0,
		(float(zs[0]) + float(zs[zs.size() - 1])) * 0.5
	)
	var height_collision := CollisionShape3D.new()
	height_collision.shape = height_shape
	# Uniform scale is required by GodotPhysics3D for HeightMapShape3D.
	height_collision.scale = Vector3.ONE * uniform_spacing
	terrain_body.add_child(height_collision)
	add_child(terrain_body)

	print("Terrain collision ready: heightmap ", xs.size(), " x ", zs.size())
	return true

func _terrain_vertex(xs: Array, zs: Array, heights: Array, row: int, col: int, min_height: float) -> Vector3:
	var elevation := float(heights[row][col]) - min_height
	return Vector3(float(xs[col]), elevation, float(zs[row]))

func _add_terrain_vertex(surface: SurfaceTool, point: Vector3) -> void:
	var normalized_height := clampf(point.y / 80.0, 0.0, 1.0)
	var terrain_color := Color(0.24, 0.31, 0.22).lerp(Color(0.48, 0.46, 0.39), normalized_height)
	surface.set_color(terrain_color)
	surface.add_vertex(point)

func _terrain_height_at(x: float, z: float) -> float:
	if dem_data.is_empty():
		return 0.0
	var xs: Array = dem_data.get("x", [])
	var zs: Array = dem_data.get("z", [])
	var heights: Array = dem_data.get("heights_m", [])
	if xs.is_empty() or zs.is_empty() or heights.is_empty():
		return 0.0
	var col0 := 0
	var row0 := 0
	for i in range(xs.size() - 1):
		if x >= float(xs[i]) and x <= float(xs[i + 1]):
			col0 = i
			break
		if x > float(xs[xs.size() - 1]):
			col0 = xs.size() - 2
	for i in range(zs.size() - 1):
		if z >= float(zs[i]) and z <= float(zs[i + 1]):
			row0 = i
			break
		if z > float(zs[zs.size() - 1]):
			row0 = zs.size() - 2
	var col1 := col0 + 1
	var row1 := row0 + 1
	var tx := inverse_lerp(float(xs[col0]), float(xs[col1]), clampf(x, float(xs[col0]), float(xs[col1])))
	var tz := inverse_lerp(float(zs[row0]), float(zs[row1]), clampf(z, float(zs[row0]), float(zs[row1])))
	var north_west := lerpf(float(heights[row0][col0]), float(heights[row0][col1]), tx)
	var south_west := lerpf(float(heights[row1][col0]), float(heights[row1][col1]), tx)
	return lerpf(north_west, south_west, tz) - float(dem_data.get("min_elevation_m", 0.0))

func _create_ground() -> void:
	var ground := MeshInstance3D.new()
	var mesh := PlaneMesh.new()
	mesh.size = Vector2(WORLD_SIZE, WORLD_SIZE)
	ground.mesh = mesh
	ground.position.y = -0.12
	ground.material_override = _material(Color(0.28, 0.39, 0.27))
	add_child(ground)
	var body := StaticBody3D.new()
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(WORLD_SIZE, 0.3, WORLD_SIZE)
	shape.shape = box
	shape.position.y = -0.2
	body.add_child(shape)
	add_child(body)

func _create_road() -> void:
	var roads: Array = map_data.get("roads", [])
	if roads.is_empty():
		push_warning("OSM roads are missing; showing a temporary test road.")
		_box("FallbackRoad", Vector3(0, 0.02, 0), Vector3(8, 0.08, 180), Color(0.12, 0.14, 0.15))
		return
	for way in roads:
		var points: Array = way.get("points", [])
		var road_type: String = str(way.get("type", "residential"))
		var width := _road_width(road_type)
		for i in range(points.size() - 1):
			var a: Array = points[i]
			var b: Array = points[i + 1]
			var start := Vector3(float(a[0]), _terrain_height_at(float(a[0]), float(a[1])) + 0.04, float(a[1]))
			var finish := Vector3(float(b[0]), _terrain_height_at(float(b[0]), float(b[1])) + 0.04, float(b[1]))
			var delta := finish - start
			if delta.length() < 0.5:
				continue
			var segment := MeshInstance3D.new()
			var mesh := BoxMesh.new()
			mesh.size = Vector3(width, 0.07, delta.length() + 0.35)
			segment.mesh = mesh
			segment.position = (start + finish) * 0.5
			segment.rotation.y = atan2(delta.x, delta.z)
			segment.material_override = _road_material(road_type)
			var sector := _get_sector_node(segment.position.x, segment.position.z)
			sector.add_child(segment)
			var body := StaticBody3D.new()
			body.position = segment.position
			body.rotation = segment.rotation
			var collision := CollisionShape3D.new()
			var shape := BoxShape3D.new()
			shape.size = mesh.size
			collision.shape = shape
			body.add_child(collision)
			sector.add_child(body)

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

func _road_material(road_type: String) -> StandardMaterial3D:
	var color := Color(0.14, 0.15, 0.16)
	if road_type in ["footway", "path", "pedestrian"]:
		color = Color(0.42, 0.39, 0.32)
	elif road_type in ["primary", "secondary", "tertiary"]:
		color = Color(0.19, 0.2, 0.21)
	return _material(color)

func _create_mountains() -> void:
	# Placeholder skyline only. Replace with a measured elevation mesh in the terrain stage.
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
		push_warning("No OSM building footprints found. Run the map importer.")
		return
	var palette := [Color(0.72, 0.68, 0.58), Color(0.78, 0.76, 0.68), Color(0.62, 0.61, 0.55), Color(0.68, 0.62, 0.52)]
	for i in range(buildings.size()):
		var points: Array = buildings[i].get("points", [])
		if points.size() < 4:
			continue
		var polygon := PackedVector2Array()
		var min_x := INF
		var max_x := -INF
		var min_z := INF
		var max_z := -INF
		for point in points:
			var x := float(point[0])
			var z := float(point[1])
			polygon.append(Vector2(x, z))
			min_x = minf(min_x, x)
			max_x = maxf(max_x, x)
			min_z = minf(min_z, z)
			max_z = maxf(max_z, z)
		# OSM ways are commonly closed; remove the duplicate final point for triangulation.
		if polygon.size() > 3 and polygon[0].distance_to(polygon[polygon.size() - 1]) < 0.1:
			polygon.remove_at(polygon.size() - 1)
		var width := max_x - min_x
		var depth := max_z - min_z
		if polygon.size() < 3 or width < 1.2 or depth < 1.2 or width > 65.0 or depth > 65.0:
			continue
		var building_type: String = str(buildings[i].get("type", "yes"))
		var height := 4.0
		if building_type in ["industrial", "warehouse", "commercial"]:
			height = 5.5
		elif building_type in ["garage", "shed", "roof"]:
			height = 2.8
		var building_mesh := _extruded_footprint(polygon, height)
		if building_mesh == null:
			continue
		var instance := MeshInstance3D.new()
		instance.name = "OSM_Building_%d" % i
		instance.mesh = building_mesh
		var building_centre := Vector2((min_x + max_x) * 0.5, (min_z + max_z) * 0.5)
		var building_base_y := _terrain_height_at(building_centre.x, building_centre.y)
		instance.position.y = building_base_y
		var building_material := _material(palette[i % palette.size()])
		building_material.cull_mode = BaseMaterial3D.CULL_DISABLED
		instance.material_override = building_material
		var building_sector := _get_sector_node(building_centre.x, building_centre.y)
		building_sector.add_child(instance)
		# Lightweight approximate collider; the rendered footprint follows the real OSM polygon.
		var collider := StaticBody3D.new()
		var collision := CollisionShape3D.new()
		var box := BoxShape3D.new()
		box.size = Vector3(maxf(width, 1.0), height, maxf(depth, 1.0))
		collision.shape = box
		collision.position = Vector3(building_centre.x, building_base_y + height * 0.5, building_centre.y)
		collider.add_child(collision)
		building_sector.add_child(collider)
		if width >= 5.0 and depth >= 5.0 and width <= 30.0 and depth <= 30.0:
			_create_yard_details(building_sector, building_centre, width, depth, building_base_y, i)

func _create_yard_details(parent: Node3D, centre: Vector2, width: float, depth: float, ground_y: float, building_index: int) -> void:
	# Decorative yards are procedural dressing, not surveyed property boundaries.
	if building_index % 5 == 0:
		_create_tree(parent, Vector3(centre.x - width * 0.5 - 3.0, _terrain_height_at(centre.x - width * 0.5 - 3.0, centre.y + depth * 0.5 + 2.5), centre.y + depth * 0.5 + 2.5), 0.85 + float(building_index % 3) * 0.12)
	if building_index % 9 == 0:
		_create_yard_fence(parent, centre, width, depth, ground_y)

func _create_tree(parent: Node3D, tree_position: Vector3, scale_factor: float) -> void:
	var tree := Node3D.new()
	tree.position = tree_position
	tree.scale = Vector3.ONE * scale_factor
	var trunk := MeshInstance3D.new()
	var trunk_mesh := CylinderMesh.new()
	trunk_mesh.top_radius = 0.16
	trunk_mesh.bottom_radius = 0.24
	trunk_mesh.height = 2.3
	trunk.mesh = trunk_mesh
	trunk.position.y = 1.15
	trunk.material_override = _material(Color(0.30, 0.20, 0.12))
	tree.add_child(trunk)
	var crown := MeshInstance3D.new()
	var crown_mesh := SphereMesh.new()
	crown_mesh.radial_segments = 8
	crown_mesh.rings = 5
	crown_mesh.radius = 1.25
	crown.mesh = crown_mesh
	crown.position.y = 2.65
	crown.scale = Vector3(1.0, 1.15, 0.95)
	crown.material_override = _material(Color(0.20, 0.36, 0.19))
	tree.add_child(crown)
	var crown_top := MeshInstance3D.new()
	var top_mesh := SphereMesh.new()
	top_mesh.radial_segments = 8
	top_mesh.rings = 5
	top_mesh.radius = 0.82
	crown_top.mesh = top_mesh
	crown_top.position = Vector3(0.18, 3.35, 0.12)
	crown_top.material_override = _material(Color(0.27, 0.43, 0.22))
	tree.add_child(crown_top)
	parent.add_child(tree)

func _create_yard_fence(parent: Node3D, centre: Vector2, width: float, depth: float, ground_y: float) -> void:
	var half_w := clampf(width * 0.5 + 4.0, 6.0, 16.0)
	var half_d := clampf(depth * 0.5 + 4.0, 6.0, 16.0)
	var fence_color := _material(Color(0.43, 0.39, 0.31))
	# Rear and side rails; a gap on the road-facing side acts as a simple gate.
	_add_fence_piece(parent, Vector3(centre.x, ground_y + 0.5, centre.y - half_d), Vector3(half_w * 2.0, 0.12, 0.12), fence_color)
	_add_fence_piece(parent, Vector3(centre.x - half_w, ground_y + 0.5, centre.y), Vector3(0.12, 1.0, half_d * 2.0), fence_color)
	_add_fence_piece(parent, Vector3(centre.x + half_w, ground_y + 0.5, centre.y), Vector3(0.12, 1.0, half_d * 2.0), fence_color)
	_add_fence_piece(parent, Vector3(centre.x - half_w * 0.58, ground_y + 0.5, centre.y + half_d), Vector3(half_w * 0.84, 0.12, 0.12), fence_color)
	_add_fence_piece(parent, Vector3(centre.x + half_w * 0.58, ground_y + 0.5, centre.y + half_d), Vector3(half_w * 0.84, 0.12, 0.12), fence_color)
	for x_sign in [-1.0, 1.0]:
		for z_sign in [-1.0, 1.0]:
			_add_fence_piece(parent, Vector3(centre.x + x_sign * half_w, ground_y + 0.5, centre.y + z_sign * half_d), Vector3(0.18, 1.0, 0.18), fence_color)

func _add_fence_piece(parent: Node3D, piece_position: Vector3, size: Vector3, material: StandardMaterial3D) -> void:
	var piece := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = size
	piece.mesh = mesh
	piece.position = piece_position
	piece.material_override = material
	parent.add_child(piece)

func _extruded_footprint(polygon: PackedVector2Array, height: float) -> ArrayMesh:
	var triangles := Geometry2D.triangulate_polygon(polygon)
	if triangles.is_empty():
		return null
	var vertices := PackedVector3Array()
	var indices := PackedInt32Array()
	# Roof cap, triangulated from the actual footprint.
	for index in triangles:
		var p: Vector2 = polygon[index]
		vertices.append(Vector3(p.x, height, p.y))
		indices.append(vertices.size() - 1)
	# Vertical perimeter walls, preserving the OSM footprint rather than using a rectangle.
	for i in range(polygon.size()):
		var a := polygon[i]
		var b := polygon[(i + 1) % polygon.size()]
		var base := vertices.size()
		vertices.append(Vector3(a.x, 0.0, a.y))
		vertices.append(Vector3(b.x, 0.0, b.y))
		vertices.append(Vector3(b.x, height, b.y))
		vertices.append(Vector3(a.x, height, a.y))
		indices.append_array(PackedInt32Array([base, base + 1, base + 2, base, base + 2, base + 3]))
	var normals := PackedVector3Array()
	normals.resize(vertices.size())
	for i in range(0, indices.size(), 3):
		var i0: int = indices[i]
		var i1: int = indices[i + 1]
		var i2: int = indices[i + 2]
		var normal := (vertices[i1] - vertices[i0]).cross(vertices[i2] - vertices[i0])
		if normal.length_squared() < 0.000001:
			normal = Vector3.UP
		else:
			normal = normal.normalized()
		if i0 < triangles.size() and i1 < triangles.size() and i2 < triangles.size() and normal.y < 0.0:
			normal = -normal
		normals[i0] = normal
		normals[i1] = normal
		normals[i2] = normal
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = vertices
	arrays[Mesh.ARRAY_NORMAL] = normals
	arrays[Mesh.ARRAY_INDEX] = indices
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	return mesh

func _find_spawn_position() -> Vector3:
	var roads: Array = map_data.get("roads", [])
	var best_x := 0.0
	var best_z := 0.0
	var best_distance := INF
	for way in roads:
		for point in way.get("points", []):
			var x := float(point[0])
			var z := float(point[1])
			var distance := Vector2(x, z).length_squared()
			if distance < best_distance:
				best_distance = distance
				best_x = x
				best_z = z
	# Move a little off the road centreline, then sample the height at the final position.
	var spawn_x := best_x
	var spawn_z := best_z + 3.0
	var ground_y := _terrain_height_at(spawn_x, spawn_z)
	# Start above ground so the first physics tick settles the player onto the heightmap.
	return Vector3(spawn_x, ground_y + 2.5, spawn_z)

func _create_vehicle(spawn_position: Vector3) -> void:
	var vehicle := VEHICLE_SCENE.instantiate()
	vehicle.name = "Vehicle"
	vehicle.position = spawn_position + Vector3(6.0, 0.0, 1.5)
	vehicle.position.y = _terrain_height_at(vehicle.position.x, vehicle.position.z)
	add_child(vehicle)


func start_delivery_mission() -> void:
	if delivery_active:
		return
	delivery_target = _find_delivery_target()
	delivery_active = true
	_create_delivery_marker()
	var player := get_node_or_null("Player")
	if player:
		player.call("set_hud_text", "ЗАДАНИЕ: ДОСТАВКА\\nСадитесь в автомобиль и следуйте к золотой отметке.")

func _find_delivery_target() -> Vector3:
	var roads: Array = map_data.get("roads", [])
	var best_position := Vector3(150.0, 0.0, -100.0)
	var best_score := INF
	for way in roads:
		for point in way.get("points", []):
			var x := float(point[0])
			var z := float(point[1])
			var distance := Vector2(x, z).length()
			if distance < 100.0 or distance > 300.0:
				continue
			var score := absf(distance - 175.0)
			if score < best_score:
				best_score = score
				best_position = Vector3(x, _terrain_height_at(x, z), z)
		if best_score < 2.0:
			break
	if best_score == INF:
		best_position.y = _terrain_height_at(best_position.x, best_position.z)
	return best_position

func _create_delivery_marker() -> void:
	if delivery_marker:
		delivery_marker.queue_free()
	delivery_marker = Node3D.new()
	delivery_marker.name = "DeliveryTargetMarker"
	delivery_marker.position = delivery_target + Vector3(0.0, 0.15, 0.0)
	var beacon := MeshInstance3D.new()
	var beacon_mesh := CylinderMesh.new()
	beacon_mesh.top_radius = 0.10
	beacon_mesh.bottom_radius = 0.28
	beacon_mesh.height = 4.2
	beacon.mesh = beacon_mesh
	beacon.position.y = 2.1
	var beacon_material := _material(Color(1.0, 0.68, 0.12))
	beacon_material.emission_enabled = true
	beacon_material.emission = Color(0.8, 0.36, 0.04)
	beacon.material_override = beacon_material
	delivery_marker.add_child(beacon)
	var orb := MeshInstance3D.new()
	var orb_mesh := SphereMesh.new()
	orb_mesh.radius = 0.48
	orb_mesh.height = 0.96
	orb.mesh = orb_mesh
	orb.position.y = 4.45
	orb.material_override = beacon_material
	delivery_marker.add_child(orb)
	var ring := MeshInstance3D.new()
	var ring_mesh := TorusMesh.new()
	ring_mesh.inner_radius = 0.9
	ring_mesh.outer_radius = 1.12
	ring.mesh = ring_mesh
	ring.position.y = 0.12
	ring.material_override = beacon_material
	delivery_marker.add_child(ring)
	var title := Label3D.new()
	title.text = "ЦЕЛЬ"
	title.position.y = 5.2
	title.font_size = 48
	title.pixel_size = 0.012
	title.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	title.modulate = Color(1.0, 0.84, 0.42)
	delivery_marker.add_child(title)
	add_child(delivery_marker)

func _update_delivery_mission() -> void:
	if not delivery_active:
		return
	var player := get_node_or_null("Player")
	if player == null:
		return
	var actor_position: Vector3 = player.global_position
	var active_vehicle: Variant = player.get("current_vehicle")
	if active_vehicle is Node3D:
		actor_position = active_vehicle.global_position
	if Vector2(actor_position.x, actor_position.z).distance_to(Vector2(delivery_target.x, delivery_target.z)) <= 9.0:
		delivery_active = false
		if delivery_marker:
			delivery_marker.queue_free()
			delivery_marker = null
		player.call("complete_delivery_mission")

func _create_mission_npc(spawn_position: Vector3) -> void:
	var npc := StaticBody3D.new()
	npc.name = "MissionResident"
	npc.position = spawn_position + Vector3(0.0, 0.0, -3.0)
	npc.position.y = _terrain_height_at(npc.position.x, npc.position.z)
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
	var layer := CanvasLayer.new()
	layer.name = "MobileControlsLayer"
	add_child(layer)
	var ui := Control.new()
	ui.name = "MobileControls"
	ui.set_script(load("res://scripts/mobile_controls.gd"))
	ui.set("player_path", NodePath("../../Player"))
	ui.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	ui.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(ui)

func _create_map_attribution() -> void:
	var layer := CanvasLayer.new()
	layer.name = "MapAttribution"
	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(root)
	var label := Label.new()
	label.text = "© OpenStreetMap contributors  ·  NASA SRTM"
	label.anchor_left = 1.0
	label.anchor_right = 1.0
	label.anchor_top = 0.0
	label.anchor_bottom = 0.0
	label.offset_left = -360.0
	label.offset_right = -16.0
	label.offset_top = 14.0
	label.offset_bottom = 34.0
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	label.add_theme_font_size_override("font_size", 10)
	label.add_theme_color_override("font_color", Color(0.90, 0.94, 0.97, 0.72))
	root.add_child(label)
	add_child(layer)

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
