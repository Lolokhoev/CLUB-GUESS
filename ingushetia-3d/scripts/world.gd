extends Node3D

const PLAYER_SCENE: PackedScene = preload("res://scenes/player.tscn")
const MOBILE_CONTROLS_SCRIPT: Script = preload("res://scripts/mobile_controls.gd")
const OSM_DATA_PATH := "res://data/novy_redant_osm.json"
const DEM_DATA_PATH := "res://data/novy_redant_dem.json"

var map_data: Dictionary = {}
var dem_data: Dictionary = {}
var terrain_loaded := false
var safe_spawn_position := Vector3.ZERO

func _ready() -> void:
	_load_map_data()
	_load_dem_data()
	_create_environment()

	terrain_loaded = _create_terrain()
	if not terrain_loaded:
		push_warning("SRTM data is missing. A flat fallback surface is used only to prevent falling.")

	_create_roads()
	_create_buildings()

	var player := PLAYER_SCENE.instantiate() as CharacterBody3D
	player.name = "Player"
	add_child(player)
	safe_spawn_position = _find_spawn_position()
	player.global_position = safe_spawn_position
	player.call("set_safe_spawn_position", safe_spawn_position)
	player.rotation.y = _find_spawn_rotation()
	_create_mobile_controls(player)
	_create_map_hud()

	print(
		"Novy Redant map ready: ",
		map_data.get("roads", []).size(),
		" clipped road sections, ",
		map_data.get("buildings", []).size(),
		" real OSM building footprints."
	)

func _process(_delta: float) -> void:
	var player := get_node_or_null("Player") as CharacterBody3D
	if player == null:
		return
	if player.global_position.y < _terrain_height_at(player.global_position.x, player.global_position.z) - 8.0:
		player.call("recover_to_safe_spawn")

func _load_map_data() -> void:
	if not FileAccess.file_exists(OSM_DATA_PATH):
		push_error("Novy Redant OSM data missing: res://data/novy_redant_osm.json")
		return
	var file := FileAccess.open(OSM_DATA_PATH, FileAccess.READ)
	if file == null:
		push_error("Could not open Novy Redant OSM data.")
		return
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	if parsed is Dictionary:
		map_data = parsed
		print("OSM data loaded.")

func _load_dem_data() -> void:
	if not FileAccess.file_exists(DEM_DATA_PATH):
		push_error("SRTM elevation data missing: res://data/novy_redant_dem.json")
		return
	var file := FileAccess.open(DEM_DATA_PATH, FileAccess.READ)
	if file == null:
		push_error("Could not open SRTM elevation data.")
		return
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	if parsed is Dictionary and parsed.has("heights_m") and parsed.has("x") and parsed.has("z"):
		dem_data = parsed
		print("SRTM elevation grid loaded.")

func _create_environment() -> void:
	var world_environment := WorldEnvironment.new()
	var environment := Environment.new()
	environment.background_mode = Environment.BG_SKY

	var sky := Sky.new()
	var sky_material := ProceduralSkyMaterial.new()
	sky_material.sky_top_color = Color(0.20, 0.36, 0.52)
	sky_material.sky_horizon_color = Color(0.69, 0.74, 0.75)
	sky_material.ground_bottom_color = Color(0.23, 0.25, 0.22)
	sky_material.ground_horizon_color = Color(0.48, 0.50, 0.43)
	sky.sky_material = sky_material
	environment.sky = sky
	environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment.ambient_light_color = Color(0.52, 0.56, 0.58)
	environment.ambient_light_energy = 0.72
	environment.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	environment.fog_enabled = true
	environment.fog_light_color = Color(0.64, 0.69, 0.69)
	environment.fog_density = 0.00022
	world_environment.environment = environment
	add_child(world_environment)

	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48.0, -32.0, 0.0)
	sun.light_energy = 1.25
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 450.0
	add_child(sun)

func _create_terrain() -> bool:
	if dem_data.is_empty():
		_create_fallback_ground()
		return false

	var heights: Array = dem_data.get("heights_m", [])
	var xs: Array = dem_data.get("x", [])
	var zs: Array = dem_data.get("z", [])
	if heights.size() < 2 or xs.size() < 2 or zs.size() < 2:
		_create_fallback_ground()
		return false

	var min_height := float(dem_data.get("min_elevation_m", 0.0))
	var max_height := float(dem_data.get("max_elevation_m", min_height + 1.0))
	var height_range := maxf(max_height - min_height, 1.0)
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)

	for row in range(zs.size() - 1):
		for col in range(xs.size() - 1):
			var p00 := _terrain_vertex(xs, zs, heights, row, col, min_height)
			var p10 := _terrain_vertex(xs, zs, heights, row, col + 1, min_height)
			var p01 := _terrain_vertex(xs, zs, heights, row + 1, col, min_height)
			var p11 := _terrain_vertex(xs, zs, heights, row + 1, col + 1, min_height)

			_add_terrain_vertex(surface, p00, height_range)
			_add_terrain_vertex(surface, p01, height_range)
			_add_terrain_vertex(surface, p10, height_range)
			_add_terrain_vertex(surface, p10, height_range)
			_add_terrain_vertex(surface, p01, height_range)
			_add_terrain_vertex(surface, p11, height_range)

	surface.index()
	surface.generate_normals()
	var terrain_mesh := surface.commit()

	var terrain_instance := MeshInstance3D.new()
	terrain_instance.name = "Real_SRTM_Terrain"
	terrain_instance.mesh = terrain_mesh
	var terrain_material := StandardMaterial3D.new()
	terrain_material.vertex_color_use_as_albedo = true
	terrain_material.roughness = 1.0
	terrain_material.cull_mode = BaseMaterial3D.CULL_DISABLED
	terrain_instance.material_override = terrain_material
	terrain_instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(terrain_instance)

	# HeightMapShape3D is resampled to square cells for stable Godot mobile physics.
	var uniform_spacing := absf(float(zs[1]) - float(zs[0]))
	if uniform_spacing < 0.1:
		push_error("Invalid SRTM grid spacing.")
		return false

	var map_center_x := (float(xs[0]) + float(xs[xs.size() - 1])) * 0.5
	var map_center_z := (float(zs[0]) + float(zs[zs.size() - 1])) * 0.5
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
			height_samples[row * collision_width + col] = _terrain_height_at(sample_x, sample_z) / uniform_spacing
	height_shape.map_data = height_samples

	var terrain_body := StaticBody3D.new()
	terrain_body.name = "SRTM_Heightmap_Collision"
	terrain_body.position = Vector3(map_center_x, 0.0, map_center_z)
	var collision := CollisionShape3D.new()
	collision.shape = height_shape
	collision.scale = Vector3.ONE * uniform_spacing
	terrain_body.add_child(collision)
	add_child(terrain_body)

	return true

func _terrain_vertex(xs: Array, zs: Array, heights: Array, row: int, col: int, min_height: float) -> Vector3:
	return Vector3(
		float(xs[col]),
		float(heights[row][col]) - min_height,
		float(zs[row])
	)

func _add_terrain_vertex(surface: SurfaceTool, point: Vector3, height_range: float) -> void:
	var blend := clampf(point.y / height_range, 0.0, 1.0)
	var lowland := Color(0.30, 0.32, 0.25)
	var highland := Color(0.43, 0.42, 0.34)
	surface.set_color(lowland.lerp(highland, blend))
	surface.add_vertex(point)

func _terrain_height_at(x: float, z: float) -> float:
	if dem_data.is_empty():
		return 0.0

	var xs: Array = dem_data.get("x", [])
	var zs: Array = dem_data.get("z", [])
	var heights: Array = dem_data.get("heights_m", [])
	if xs.size() < 2 or zs.size() < 2 or heights.size() < 2:
		return 0.0

	var step_x := float(xs[1]) - float(xs[0])
	var step_z := float(zs[1]) - float(zs[0])
	if absf(step_x) < 0.001 or absf(step_z) < 0.001:
		return 0.0

	var col0 := clampi(int(floor((x - float(xs[0])) / step_x)), 0, xs.size() - 2)
	var row0 := clampi(int(floor((z - float(zs[0])) / step_z)), 0, zs.size() - 2)
	var col1 := col0 + 1
	var row1 := row0 + 1
	var tx := clampf((x - float(xs[col0])) / step_x, 0.0, 1.0)
	var tz := clampf((z - float(zs[row0])) / step_z, 0.0, 1.0)

	var north := lerpf(float(heights[row0][col0]), float(heights[row0][col1]), tx)
	var south := lerpf(float(heights[row1][col0]), float(heights[row1][col1]), tx)
	return lerpf(north, south, tz) - float(dem_data.get("min_elevation_m", 0.0))

func _create_fallback_ground() -> void:
	var ground := MeshInstance3D.new()
	var plane := PlaneMesh.new()
	plane.size = Vector2(1900.0, 1900.0)
	ground.mesh = plane
	ground.position.y = -0.15
	var material := StandardMaterial3D.new()
	material.albedo_color = Color(0.32, 0.34, 0.27)
	material.roughness = 1.0
	ground.material_override = material
	add_child(ground)

	var body := StaticBody3D.new()
	var collision := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(1900.0, 0.3, 1900.0)
	collision.shape = box
	collision.position.y = -0.3
	body.add_child(collision)
	add_child(body)

func _create_roads() -> void:
	var roads: Array = map_data.get("roads", [])
	for index in range(roads.size()):
		var road: Dictionary = roads[index]
		var raw_points: Array = road.get("points", [])
		if raw_points.size() < 2:
			continue

		var points := PackedVector2Array()
		for value in raw_points:
			var point := Vector2(float(value[0]), float(value[1]))
			if points.is_empty() or points[points.size() - 1].distance_to(point) > 0.15:
				points.append(point)
		if points.size() < 2:
			continue

		var tags: Dictionary = road.get("tags", {})
		var road_type := str(road.get("type", "residential"))
		var road_width := _road_width(road_type, str(road.get("width", tags.get("width", ""))))
		var road_mesh := _build_road_mesh(points, road_width)
		if road_mesh == null:
			continue

		var road_instance := MeshInstance3D.new()
		road_instance.name = "OSM_Road_%d" % index
		road_instance.mesh = road_mesh
		road_instance.material_override = _road_material(road_type, str(road.get("surface", tags.get("surface", ""))))
		road_instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(road_instance)

func _road_width(road_type: String, width_tag: String) -> float:
	var parsed_width := width_tag.strip_edges().to_lower().replace("meters", "").replace("meter", "").replace("m", "").strip_edges().to_float()
	if parsed_width >= 1.5 and parsed_width <= 18.0:
		return parsed_width

	match road_type:
		"motorway", "trunk", "primary":
			return 6.8
		"secondary", "tertiary":
			return 5.5
		"residential", "unclassified", "living_street":
			return 4.2
		"service":
			return 3.0
		"track":
			return 2.5
		"footway", "path", "pedestrian":
			return 1.4
		_:
			return 3.2

func _road_material(road_type: String, surface_type: String) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.roughness = 0.96
	var surface_name := surface_type.to_lower()
	if surface_name in ["gravel", "unpaved", "dirt", "earth", "ground", "compacted"]:
		material.albedo_color = Color(0.34, 0.31, 0.25)
	elif road_type in ["track", "footway", "path", "pedestrian"]:
		material.albedo_color = Color(0.43, 0.39, 0.31)
	else:
		material.albedo_color = Color(0.16, 0.17, 0.17)
	return material

func _build_road_mesh(points: PackedVector2Array, width: float) -> ArrayMesh:
	if points.size() < 2:
		return null

	var left_edges := PackedVector2Array()
	var right_edges := PackedVector2Array()
	var half_width := width * 0.5

	for i in range(points.size()):
		var before := points[maxi(i - 1, 0)]
		var after := points[mini(i + 1, points.size() - 1)]
		var direction := (after - before).normalized()
		if direction.length_squared() < 0.0001:
			direction = Vector2(0.0, 1.0)
		var side := Vector2(-direction.y, direction.x)
		if i > 0 and i < points.size() - 1:
			var prev_dir := (points[i] - points[i - 1]).normalized()
			var next_dir := (points[i + 1] - points[i]).normalized()
			var prev_side := Vector2(-prev_dir.y, prev_dir.x)
			var next_side := Vector2(-next_dir.y, next_dir.x)
			var miter := (prev_side + next_side).normalized()
			var denominator := maxf(absf(miter.dot(next_side)), 0.35)
			side = miter * minf(half_width / denominator, half_width * 2.0)
		else:
			side *= half_width
		left_edges.append(points[i] + side)
		right_edges.append(points[i] - side)

	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in range(points.size() - 1):
		var left_start := left_edges[i]
		var right_start := right_edges[i]
		var left_end := left_edges[i + 1]
		var right_end := right_edges[i + 1]

		var a := Vector3(left_start.x, _terrain_height_at(left_start.x, left_start.y) + 0.075, left_start.y)
		var b := Vector3(right_start.x, _terrain_height_at(right_start.x, right_start.y) + 0.075, right_start.y)
		var c := Vector3(left_end.x, _terrain_height_at(left_end.x, left_end.y) + 0.075, left_end.y)
		var d := Vector3(right_end.x, _terrain_height_at(right_end.x, right_end.y) + 0.075, right_end.y)

		# Two upward-facing triangles form one continuous strip along the mapped road.
		surface.add_vertex(a)
		surface.add_vertex(c)
		surface.add_vertex(b)
		surface.add_vertex(b)
		surface.add_vertex(c)
		surface.add_vertex(d)

	surface.generate_normals()
	return surface.commit()

func _create_buildings() -> void:
	var buildings: Array = map_data.get("buildings", [])
	for index in range(buildings.size()):
		var building: Dictionary = buildings[index]
		var raw_points: Array = building.get("points", [])
		if raw_points.size() < 3:
			continue

		var polygon := PackedVector2Array()
		for value in raw_points:
			var point := Vector2(float(value[0]), float(value[1]))
			if polygon.is_empty() or polygon[polygon.size() - 1].distance_to(point) > 0.12:
				polygon.append(point)
		if polygon.size() > 2 and polygon[0].distance_to(polygon[polygon.size() - 1]) < 0.12:
			polygon.remove_at(polygon.size() - 1)
		if polygon.size() < 3:
			continue

		var tags: Dictionary = building.get("tags", {})
		var building_type := str(building.get("type", "yes"))
		var building_height := _building_height(building_type, tags)
		var building_mesh := _build_building_mesh(polygon, building_height, tags)
		if building_mesh == null:
			continue

		var centre := _polygon_centre(polygon)
		var base_height := _terrain_height_at(centre.x, centre.y)
		var building_instance := MeshInstance3D.new()
		building_instance.name = "OSM_Building_%d" % index
		building_instance.mesh = building_mesh
		building_instance.position.y = base_height
		var building_material := StandardMaterial3D.new()
		building_material.vertex_color_use_as_albedo = true
		building_material.roughness = 0.88
		building_material.cull_mode = BaseMaterial3D.CULL_DISABLED
		building_instance.material_override = building_material
		building_instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		add_child(building_instance)

		# Collision follows the same triangulated OSM footprint; no oversized AABB boxes.
		var faces := building_mesh.get_faces()
		if not faces.is_empty():
			var body := StaticBody3D.new()
			body.name = "OSM_Building_Collision_%d" % index
			body.position.y = base_height
			var shape := ConcavePolygonShape3D.new()
			shape.set_faces(faces)
			var collision := CollisionShape3D.new()
			collision.shape = shape
			body.add_child(collision)
			add_child(body)

func _building_height(building_type: String, tags: Dictionary) -> float:
	var explicit_height := str(tags.get("height", "")).strip_edges().to_lower()
	explicit_height = explicit_height.replace("meters", "").replace("meter", "").replace("m", "").strip_edges()
	var height_value := explicit_height.to_float()
	if height_value >= 2.0 and height_value <= 20.0:
		return height_value

	var levels_text := str(tags.get("building:levels", "")).strip_edges()
	var levels := levels_text.to_float()
	if levels >= 1.0 and levels <= 6.0:
		return clampf(levels * 2.9, 2.8, 17.0)

	match building_type:
		"garage", "shed", "roof", "hut":
			return 2.7
		"industrial", "warehouse", "commercial":
			return 4.8
		"apartments", "residential":
			return 6.0
		"mosque", "public", "school":
			return 5.2
		_:
			return 3.4

func _build_building_mesh(polygon: PackedVector2Array, height: float, tags: Dictionary) -> ArrayMesh:
	var triangles := Geometry2D.triangulate_polygon(polygon)
	if triangles.size() < 3:
		return null

	var wall_fallback := Color(0.72, 0.69, 0.61)
	var roof_fallback := Color(0.31, 0.30, 0.28)
	var wall_color := _read_osm_color(str(tags.get("building:colour", "")), wall_fallback)
	var roof_color := _read_osm_color(str(tags.get("roof:colour", "")), roof_fallback)

	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)

	# Roof cap follows the real mapped footprint polygon.
	for i in range(0, triangles.size(), 3):
		var p0: Vector2 = polygon[triangles[i]]
		var p1: Vector2 = polygon[triangles[i + 1]]
		var p2: Vector2 = polygon[triangles[i + 2]]
		var normal := Vector3(p1.x - p0.x, 0.0, p1.y - p0.y).cross(Vector3(p2.x - p0.x, 0.0, p2.y - p0.y))
		if normal.y < 0.0:
			var swap := p1
			p1 = p2
			p2 = swap
		surface.set_color(roof_color)
		surface.add_vertex(Vector3(p0.x, height, p0.y))
		surface.add_vertex(Vector3(p1.x, height, p1.y))
		surface.add_vertex(Vector3(p2.x, height, p2.y))

	# Facade walls extrude the actual OSM polygon, including non-rectangular corners.
	for i in range(polygon.size()):
		var a := polygon[i]
		var b := polygon[(i + 1) % polygon.size()]
		var a_bottom := Vector3(a.x, 0.0, a.y)
		var b_bottom := Vector3(b.x, 0.0, b.y)
		var a_top := Vector3(a.x, height, a.y)
		var b_top := Vector3(b.x, height, b.y)
		surface.set_color(wall_color)
		surface.add_vertex(a_bottom)
		surface.add_vertex(b_bottom)
		surface.add_vertex(b_top)
		surface.set_color(wall_color)
		surface.add_vertex(a_bottom)
		surface.add_vertex(b_top)
		surface.add_vertex(a_top)

	surface.generate_normals()
	return surface.commit()

func _read_osm_color(value: String, fallback: Color) -> Color:
	var normalized := value.strip_edges()
	if normalized.is_empty():
		return fallback
	return Color.from_string(normalized, fallback)

func _polygon_centre(polygon: PackedVector2Array) -> Vector2:
	var sum := Vector2.ZERO
	for point in polygon:
		sum += point
	return sum / float(maxi(polygon.size(), 1))

func _find_spawn_position() -> Vector3:
	var roads: Array = map_data.get("roads", [])
	var best_point := Vector2.ZERO
	var best_direction := Vector2(0.0, 1.0)
	var best_score := INF
	var found := false

	for road in roads:
		var road_type := str(road.get("type", "residential"))
		var preference := 0.0
		if road_type == "service":
			preference = 20.0
		elif road_type in ["tertiary", "secondary"]:
			preference = 35.0
		elif road_type in ["primary", "trunk", "motorway"]:
			preference = 100.0
		elif road_type == "track":
			preference = 60.0

		var points: Array = road.get("points", [])
		for i in range(points.size() - 1):
			var a := Vector2(float(points[i][0]), float(points[i][1]))
			var b := Vector2(float(points[i + 1][0]), float(points[i + 1][1]))
			var segment := b - a
			if segment.length_squared() < 0.1:
				continue
			var t := clampf((-a).dot(segment) / segment.length_squared(), 0.0, 1.0)
			var candidate := a + segment * t
			var score := candidate.length_squared() + preference * preference
			if score < best_score:
				best_score = score
				best_point = candidate
				best_direction = segment.normalized()
				found = true

	if not found:
		best_point = Vector2.ZERO

	return Vector3(
		best_point.x,
		_terrain_height_at(best_point.x, best_point.y) + 0.12,
		best_point.y
	)

func _find_spawn_rotation() -> float:
	var roads: Array = map_data.get("roads", [])
	var nearest_distance := INF
	var nearest_direction := Vector2(0.0, 1.0)
	for road in roads:
		var points: Array = road.get("points", [])
		for i in range(points.size() - 1):
			var a := Vector2(float(points[i][0]), float(points[i][1]))
			var b := Vector2(float(points[i + 1][0]), float(points[i + 1][1]))
			var segment := b - a
			if segment.length_squared() < 0.1:
				continue
			var t := clampf((-a).dot(segment) / segment.length_squared(), 0.0, 1.0)
			var point := a + segment * t
			if point.length_squared() < nearest_distance:
				nearest_distance = point.length_squared()
				nearest_direction = segment.normalized()
	return atan2(-nearest_direction.x, -nearest_direction.y)

func _create_mobile_controls(player: CharacterBody3D) -> void:
	var layer := CanvasLayer.new()
	layer.name = "MobileControlsLayer"
	add_child(layer)

	var controls := Control.new()
	controls.name = "MobileControls"
	controls.set_script(MOBILE_CONTROLS_SCRIPT)
	controls.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	controls.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(controls)
	controls.set("player_path", controls.get_path_to(player))

func _create_map_hud() -> void:
	var layer := CanvasLayer.new()
	layer.name = "MapHUD"
	add_child(layer)

	var root := Control.new()
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	layer.add_child(root)

	var panel := PanelContainer.new()
	panel.anchor_left = 0.018
	panel.anchor_top = 0.025
	panel.anchor_right = 0.018
	panel.anchor_bottom = 0.025
	panel.offset_right = 272.0
	panel.offset_bottom = 62.0
	var panel_style := StyleBoxFlat.new()
	panel_style.bg_color = Color(0.035, 0.055, 0.065, 0.78)
	panel_style.border_color = Color(0.72, 0.78, 0.75, 0.24)
	panel_style.set_border_width_all(1)
	panel_style.set_corner_radius_all(10)
	panel_style.content_margin_left = 12.0
	panel_style.content_margin_right = 12.0
	panel_style.content_margin_top = 7.0
	panel_style.content_margin_bottom = 7.0
	panel.add_theme_stylebox_override("panel", panel_style)
	root.add_child(panel)

	var label := Label.new()
	label.text = "НОВЫЙ РЕДАНТ\nРеальные дороги и контуры зданий"
	label.add_theme_font_size_override("font_size", 13)
	label.add_theme_color_override("font_color", Color(0.94, 0.96, 0.94))
	label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	label.autowrap_mode = TextServer.AUTOWRAP_OFF
	panel.add_child(label)

	var attribution := Label.new()
	attribution.anchor_left = 1.0
	attribution.anchor_right = 1.0
	attribution.anchor_top = 1.0
	attribution.anchor_bottom = 1.0
	attribution.offset_left = -255.0
	attribution.offset_top = -23.0
	attribution.offset_right = -12.0
	attribution.offset_bottom = -7.0
	attribution.text = "© OpenStreetMap contributors · ODbL 1.0"
	attribution.add_theme_font_size_override("font_size", 9)
	attribution.add_theme_color_override("font_color", Color(0.95, 0.97, 0.94, 0.78))
	attribution.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	root.add_child(attribution)
