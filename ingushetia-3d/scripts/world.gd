extends Node3D

const PLAYER_SCENE: PackedScene = preload("res://scenes/player.tscn")
const MOBILE_CONTROLS_SCRIPT: Script = preload("res://scripts/mobile_controls.gd")
const MINIMAP_SCRIPT: Script = preload("res://scripts/minimap.gd")
const TERRAIN_SHADER: Shader = preload("res://shaders/terrain_surface.gdshader")
const ROAD_SHADER: Shader = preload("res://shaders/road_surface.gdshader")
const OSM_DATA_PATH := "res://data/novy_redant_osm.json"
const DEM_DATA_PATH := "res://data/novy_redant_dem.json"

var map_data: Dictionary = {}
var dem_data: Dictionary = {}
var safe_spawn_position := Vector3.ZERO
var landcover_regions: Array[Dictionary] = []
var sun_light: DirectionalLight3D
var environment_resource: Environment
var sky_material: ProceduralSkyMaterial
var active_street_lights: Array[OmniLight3D] = []
var location_detail_label: Label
var hud_refresh_timer := 0.0
var game_hour := 10.0

func _ready() -> void:
	_load_map_data()
	_load_dem_data()
	_create_environment()

	if not _create_terrain():
		push_warning("SRTM terrain unavailable; using a flat emergency surface.")

	_create_roads()
	_create_buildings()
	_create_mosque_landmark()
	_create_secondary_mosque_landmark()
	_create_poi_signs()
	_create_barriers()
	_create_trees()
	_create_utility_poles()
	_create_street_lights()
	_create_waterways()

	var player := PLAYER_SCENE.instantiate() as CharacterBody3D
	player.name = "Player"
	add_child(player)
	safe_spawn_position = _find_spawn_position()
	player.global_position = safe_spawn_position
	player.call("set_safe_spawn_position", safe_spawn_position)
	player.rotation.y = _find_spawn_rotation()
	var head := player.get_node_or_null("Head") as Node3D
	if head:
		head.rotation.x = deg_to_rad(-15.0)

	_create_mobile_controls(player)
	_create_map_hud()
	_update_day_night(0.0)

	print(
		"Novy Redant world ready: roads=", map_data.get("roads", []).size(),
		", buildings=", map_data.get("buildings", []).size(),
		", lights=", map_data.get("street_lights", []).size(),
		", trees=", map_data.get("trees", []).size()
	)

func _process(delta: float) -> void:
	_update_day_night(delta)
	hud_refresh_timer += delta
	if hud_refresh_timer >= 0.5:
		hud_refresh_timer = 0.0
		_update_location_detail()
	# Keep the player on the mapped terrain if a collision edge is missed.
	var player := get_node_or_null("Player") as CharacterBody3D
	if player and player.global_position.y < _terrain_height_at(player.global_position.x, player.global_position.z) - 7.0:
		player.call("recover_to_safe_spawn")

func _update_day_night(delta: float) -> void:
	# One in-game day lasts 24 real minutes.
	game_hour = fposmod(game_hour + delta * (24.0 / 1440.0), 24.0)
	var solar_height := sin((game_hour - 6.0) / 12.0 * PI)
	var daylight := clampf((solar_height + 0.06) / 0.48, 0.0, 1.0)
	var night := 1.0 - daylight
	if sun_light:
		sun_light.rotation_degrees = Vector3(-solar_height * 68.0, game_hour * 15.0 - 90.0, 0.0)
		sun_light.light_energy = lerpf(0.015, 1.18, daylight)
		sun_light.light_color = Color(1.0, 0.73, 0.52).lerp(Color(1.0, 0.95, 0.82), clampf(daylight * 1.6, 0.0, 1.0))
	if environment_resource:
		environment_resource.ambient_light_energy = lerpf(0.13, 0.62, daylight)
		environment_resource.ambient_light_color = Color(0.16, 0.21, 0.32).lerp(Color(0.47, 0.53, 0.44), daylight)
	if sky_material:
		sky_material.sky_top_color = Color(0.018, 0.035, 0.09).lerp(Color(0.24, 0.43, 0.62), daylight)
		sky_material.sky_horizon_color = Color(0.12, 0.15, 0.25).lerp(Color(0.69, 0.77, 0.79), daylight)
		sky_material.ground_bottom_color = Color(0.035, 0.045, 0.07).lerp(Color(0.22, 0.25, 0.20), daylight)
		sky_material.ground_horizon_color = Color(0.11, 0.15, 0.20).lerp(Color(0.40, 0.46, 0.37), daylight)
	for lamp in active_street_lights:
		if is_instance_valid(lamp):
			lamp.light_energy = night * 0.58

func _load_map_data() -> void:
	if not FileAccess.file_exists(OSM_DATA_PATH):
		push_error("Missing OSM map data: res://data/novy_redant_osm.json")
		return
	var file := FileAccess.open(OSM_DATA_PATH, FileAccess.READ)
	if file == null:
		push_error("Could not open OSM map data.")
		return
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	if parsed is Dictionary:
		map_data = parsed
		_cache_landcover_regions()
		print("OSM real-world features loaded.")

func _load_dem_data() -> void:
	if not FileAccess.file_exists(DEM_DATA_PATH):
		push_error("Missing SRTM terrain: res://data/novy_redant_dem.json")
		return
	var file := FileAccess.open(DEM_DATA_PATH, FileAccess.READ)
	if file == null:
		push_error("Could not open SRTM elevation data.")
		return
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	if parsed is Dictionary and parsed.has("heights_m") and parsed.has("x") and parsed.has("z"):
		dem_data = parsed
		print("SRTM terrain loaded.")

func _create_environment() -> void:
	var world_environment := WorldEnvironment.new()
	environment_resource = Environment.new()
	environment_resource.background_mode = Environment.BG_SKY

	var sky := Sky.new()
	sky_material = ProceduralSkyMaterial.new()
	sky_material.sky_top_color = Color(0.24, 0.43, 0.62)
	sky_material.sky_horizon_color = Color(0.69, 0.77, 0.79)
	sky_material.ground_bottom_color = Color(0.22, 0.25, 0.20)
	sky_material.ground_horizon_color = Color(0.40, 0.46, 0.37)
	sky.sky_material = sky_material
	environment_resource.sky = sky
	environment_resource.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	environment_resource.ambient_light_color = Color(0.46, 0.51, 0.43)
	environment_resource.ambient_light_energy = 0.48
	environment_resource.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	environment_resource.fog_enabled = true
	environment_resource.fog_light_color = Color(0.63, 0.70, 0.69)
	environment_resource.fog_density = 0.00012
	world_environment.environment = environment_resource
	add_child(world_environment)

	sun_light = DirectionalLight3D.new()
	sun_light.name = "Daylight_Sun"
	sun_light.rotation_degrees = Vector3(-48.0, -32.0, 0.0)
	sun_light.light_color = Color(1.0, 0.94, 0.82)
	sun_light.light_energy = 1.05
	sun_light.shadow_enabled = true
	sun_light.directional_shadow_max_distance = 320.0
	sun_light.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	sun_light.shadow_bias = 0.035
	add_child(sun_light)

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
	var terrain_surface := SurfaceTool.new()
	terrain_surface.begin(Mesh.PRIMITIVE_TRIANGLES)

	for row in range(zs.size() - 1):
		for col in range(xs.size() - 1):
			var p00 := _terrain_vertex(xs, zs, heights, row, col, min_height)
			var p10 := _terrain_vertex(xs, zs, heights, row, col + 1, min_height)
			var p01 := _terrain_vertex(xs, zs, heights, row + 1, col, min_height)
			var p11 := _terrain_vertex(xs, zs, heights, row + 1, col + 1, min_height)
			_add_terrain_vertex(terrain_surface, p00, height_range)
			_add_terrain_vertex(terrain_surface, p01, height_range)
			_add_terrain_vertex(terrain_surface, p10, height_range)
			_add_terrain_vertex(terrain_surface, p10, height_range)
			_add_terrain_vertex(terrain_surface, p01, height_range)
			_add_terrain_vertex(terrain_surface, p11, height_range)

	terrain_surface.generate_normals()
	var terrain_mesh := terrain_surface.commit()
	var terrain_instance := MeshInstance3D.new()
	terrain_instance.name = "SRTM_Terrain_Surface"
	terrain_instance.mesh = terrain_mesh
	var terrain_material := ShaderMaterial.new()
	terrain_material.shader = TERRAIN_SHADER
	terrain_instance.material_override = terrain_material
	terrain_instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(terrain_instance)

	# Square-cell HeightMapShape3D for stable player collision on Android.
	var spacing := absf(float(zs[1]) - float(zs[0]))
	if spacing < 0.1:
		_create_fallback_ground()
		return false
	var centre_x := (float(xs[0]) + float(xs[xs.size() - 1])) * 0.5
	var centre_z := (float(zs[0]) + float(zs[zs.size() - 1])) * 0.5
	var map_width := int(ceil((float(xs[xs.size() - 1]) - float(xs[0])) / spacing)) + 1
	var height_shape := HeightMapShape3D.new()
	height_shape.map_width = map_width
	height_shape.map_depth = zs.size()
	var samples := PackedFloat32Array()
	samples.resize(map_width * zs.size())
	for row in range(zs.size()):
		for col in range(map_width):
			var sample_x := centre_x + (float(col) - float(map_width - 1) * 0.5) * spacing
			samples[row * map_width + col] = _terrain_height_at(sample_x, float(zs[row])) / spacing
	height_shape.map_data = samples

	var terrain_body := StaticBody3D.new()
	terrain_body.name = "SRTM_Terrain_Collision"
	terrain_body.position = Vector3(centre_x, 0.0, centre_z)
	var height_collision := CollisionShape3D.new()
	height_collision.shape = height_shape
	height_collision.scale = Vector3.ONE * spacing
	terrain_body.add_child(height_collision)
	add_child(terrain_body)
	return true

func _terrain_vertex(xs: Array, zs: Array, heights: Array, row: int, col: int, min_height: float) -> Vector3:
	return Vector3(float(xs[col]), float(heights[row][col]) - min_height, float(zs[row]))

func _add_terrain_vertex(surface: SurfaceTool, point: Vector3, height_range: float) -> void:
	var elevation_blend := clampf(point.y / height_range, 0.0, 1.0)
	var variation := (sin(point.x * 0.021) * cos(point.z * 0.018) + sin((point.x + point.z) * 0.047) * 0.35) * 0.035
	var lowland := Color(0.24, 0.29, 0.19)
	var highland := Color(0.39, 0.39, 0.29)
	var colour := lowland.lerp(highland, elevation_blend)
	var sample_point := Vector2(point.x, point.z)
	for region in landcover_regions:
		var region_polygon: PackedVector2Array = region["polygon"]
		if Geometry2D.is_point_in_polygon(sample_point, region_polygon):
			colour = region["colour"]
			break
	colour = Color(
		clampf(colour.r + variation, 0.0, 1.0),
		clampf(colour.g + variation, 0.0, 1.0),
		clampf(colour.b + variation * 0.4, 0.0, 1.0)
	)
	surface.set_color(colour)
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
	var tx := clampf((x - float(xs[col0])) / step_x, 0.0, 1.0)
	var tz := clampf((z - float(zs[row0])) / step_z, 0.0, 1.0)
	var h0 := lerpf(float(heights[row0][col0]), float(heights[row0][col0 + 1]), tx)
	var h1 := lerpf(float(heights[row0 + 1][col0]), float(heights[row0 + 1][col0 + 1]), tx)
	return lerpf(h0, h1, tz) - float(dem_data.get("min_elevation_m", 0.0))

func _create_fallback_ground() -> void:
	var plane := PlaneMesh.new()
	plane.size = Vector2(1900.0, 1900.0)
	var ground := MeshInstance3D.new()
	ground.name = "Emergency_Flat_Ground"
	ground.mesh = plane
	var material := StandardMaterial3D.new()
	material.albedo_color = Color(0.24, 0.29, 0.19)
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

func _cache_landcover_regions() -> void:
	landcover_regions.clear()
	for area in map_data.get("landcover", []):
		var raw_points: Array = area.get("points", [])
		if raw_points.size() < 3:
			continue
		var polygon := PackedVector2Array()
		for value in raw_points:
			var point := Vector2(float(value[0]), float(value[1]))
			if polygon.is_empty() or polygon[polygon.size() - 1].distance_to(point) > 0.15:
				polygon.append(point)
		if polygon.size() > 2 and polygon[0].distance_to(polygon[polygon.size() - 1]) < 0.15:
			polygon.remove_at(polygon.size() - 1)
		if polygon.size() < 3:
			continue
		var tags: Dictionary = area.get("tags", {})
		var land_type := str(area.get("type", ""))
		landcover_regions.append({
			"polygon": polygon,
			"colour": _landcover_colour(land_type, tags),
			"type": land_type,
			"id": area.get("id", 0)
		})
	print("Mapped land-cover regions cached: ", landcover_regions.size())

func _landcover_colour(land_type: String, _tags: Dictionary) -> Color:
	match land_type:
		"residential":
			return Color(0.35, 0.35, 0.27)
		"farmland", "farmyard", "allotments":
			return Color(0.37, 0.39, 0.25)
		"garages":
			return Color(0.34, 0.34, 0.29)
		"garden":
			return Color(0.25, 0.35, 0.20)
		"park", "recreation_ground", "village_green":
			return Color(0.27, 0.37, 0.22)
		"playground", "pitch":
			return Color(0.35, 0.40, 0.27)
		"forest", "wood":
			return Color(0.16, 0.27, 0.15)
		"orchard":
			return Color(0.23, 0.32, 0.18)
		"meadow", "grass", "grassland":
			return Color(0.31, 0.39, 0.23)
		"industrial", "commercial":
			return Color(0.33, 0.33, 0.30)
		"water", "wetland":
			return Color(0.17, 0.32, 0.36)
		"cemetery":
			return Color(0.25, 0.35, 0.22)
		_:
			return Color(0.29, 0.35, 0.24)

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
		var shoulder_mesh := _build_road_mesh(points, road_width + 1.1, 0.12)
		var surface_mesh := _build_road_mesh(points, road_width, 0.18)
		if shoulder_mesh:
			var shoulder := MeshInstance3D.new()
			shoulder.name = "Mapped_Road_Shoulder_%d" % index
			shoulder.mesh = shoulder_mesh
			shoulder.material_override = _road_material(road_type, str(road.get("surface", tags.get("surface", ""))), true)
			shoulder.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			add_child(shoulder)
		if surface_mesh:
			var surface_instance := MeshInstance3D.new()
			surface_instance.name = "Mapped_Road_%d" % index
			surface_instance.mesh = surface_mesh
			surface_instance.material_override = _road_material(road_type, str(road.get("surface", tags.get("surface", ""))), false)
			surface_instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			add_child(surface_instance)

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
			return 2.7
		"footway", "path", "pedestrian":
			return 1.4
		_:
			return 3.2

func _road_material(road_type: String, surface_type: String, shoulder: bool) -> ShaderMaterial:
	var material := ShaderMaterial.new()
	material.shader = ROAD_SHADER
	var surface_name := surface_type.to_lower()
	var tint := Color(0.115, 0.125, 0.13)
	var grain := 0.075
	if shoulder:
		tint = Color(0.28, 0.25, 0.19)
		grain = 0.12
	elif surface_name in ["gravel", "unpaved", "dirt", "earth", "ground", "compacted"] or (road_type == "service" and surface_name.is_empty()):
		tint = Color(0.43, 0.36, 0.26)
		grain = 0.16
	elif road_type in ["track", "footway", "path", "pedestrian"]:
		tint = Color(0.48, 0.41, 0.30)
		grain = 0.15
	material.set_shader_parameter("road_tint", tint)
	material.set_shader_parameter("grain_amount", grain)
	return material

func _build_road_mesh(points: PackedVector2Array, width: float, vertical_offset: float) -> ArrayMesh:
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
			var previous_direction := (points[i] - points[i - 1]).normalized()
			var next_direction := (points[i + 1] - points[i]).normalized()
			var previous_side := Vector2(-previous_direction.y, previous_direction.x)
			var next_side := Vector2(-next_direction.y, next_direction.x)
			var miter := (previous_side + next_side).normalized()
			if miter.length_squared() > 0.01:
				side = miter * minf(half_width / maxf(absf(miter.dot(next_side)), 0.35), half_width * 2.0)
			else:
				side *= half_width
		else:
			side *= half_width
		left_edges.append(points[i] + side)
		right_edges.append(points[i] - side)

	var mesh_surface := SurfaceTool.new()
	mesh_surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in range(points.size() - 1):
		var left_start := left_edges[i]
		var right_start := right_edges[i]
		var left_end := left_edges[i + 1]
		var right_end := right_edges[i + 1]
		var a := _ground_point(left_start, vertical_offset)
		var b := _ground_point(right_start, vertical_offset)
		var c := _ground_point(left_end, vertical_offset)
		var d := _ground_point(right_end, vertical_offset)
		_add_triangle(mesh_surface, a, c, b, Color.WHITE)
		_add_triangle(mesh_surface, b, c, d, Color.WHITE)

	# Round join caps prevent tiny cracks where two OSM segments meet.
	for point in points:
		_add_ground_disc(mesh_surface, point, half_width, vertical_offset, 10)
	mesh_surface.generate_normals()
	return mesh_surface.commit()

func _ground_point(point: Vector2, offset: float) -> Vector3:
	return Vector3(point.x, _terrain_height_at(point.x, point.y) + offset, point.y)

func _add_ground_disc(surface: SurfaceTool, centre: Vector2, radius: float, offset: float, sides: int) -> void:
	var middle := _ground_point(centre, offset)
	for i in range(sides):
		var angle0 := TAU * float(i) / float(sides)
		var angle1 := TAU * float(i + 1) / float(sides)
		var p0 := centre + Vector2(cos(angle0), sin(angle0)) * radius
		var p1 := centre + Vector2(cos(angle1), sin(angle1)) * radius
		_add_triangle(surface, middle, _ground_point(p1, offset), _ground_point(p0, offset), Color.WHITE)

func _add_triangle(surface: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, colour: Color) -> void:
	surface.set_color(colour)
	surface.add_vertex(a)
	surface.add_vertex(b)
	surface.add_vertex(c)

func _create_buildings() -> void:
	var buildings: Array = map_data.get("buildings", [])
	var combined := SurfaceTool.new()
	combined.begin(Mesh.PRIMITIVE_TRIANGLES)
	var building_count := 0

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
		if building_type in ["construction", "ruins", "collapsed"]:
			continue
		if _append_building_geometry(combined, polygon, building_type, tags, index):
			building_count += 1
			_create_house_number_plate(polygon, tags)

	if building_count == 0:
		return
	combined.generate_normals()
	var mesh := combined.commit()
	var instance := MeshInstance3D.new()
	instance.name = "OSM_Buildings_Combined"
	instance.mesh = mesh
	var material := StandardMaterial3D.new()
	material.vertex_color_use_as_albedo = true
	material.roughness = 0.91
	material.cull_mode = BaseMaterial3D.CULL_DISABLED
	instance.material_override = material
	instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	add_child(instance)

	# One combined static concave collider instead of hundreds of separate bodies.
	var faces := mesh.get_faces()
	if not faces.is_empty():
		var body := StaticBody3D.new()
		body.name = "OSM_Buildings_Collision_Combined"
		var shape := ConcavePolygonShape3D.new()
		shape.set_faces(faces)
		var collision := CollisionShape3D.new()
		collision.shape = shape
		body.add_child(collision)
		add_child(body)

	print("Combined real OSM building models: ", building_count)


func _append_bus_shelter_geometry(surface: SurfaceTool, polygon: PackedVector2Array) -> bool:
	if polygon.size() < 3:
		return false
	var min_x := INF
	var max_x := -INF
	var min_z := INF
	var max_z := -INF
	for point in polygon:
		min_x = minf(min_x, point.x)
		max_x = maxf(max_x, point.x)
		min_z = minf(min_z, point.y)
		max_z = maxf(max_z, point.y)
	var corners := [
		Vector2(min_x, min_z),
		Vector2(max_x, min_z),
		Vector2(max_x, max_z),
		Vector2(min_x, max_z)
	]
	var height := 2.35
	var roof_colour := Color(0.22, 0.28, 0.28)
	var post_colour := Color(0.22, 0.24, 0.23)
	for corner in corners:
		var ground := _terrain_height_at(corner.x, corner.y)
		var offset := 0.10
		var bottom := Vector3(corner.x, ground + offset, corner.y)
		var top := Vector3(corner.x, ground + height, corner.y)
		var side := 0.10
		var a := Vector3(corner.x - side, bottom.y, corner.y - side)
		var b := Vector3(corner.x + side, bottom.y, corner.y - side)
		var c := Vector3(corner.x + side, top.y, corner.y - side)
		var d := Vector3(corner.x - side, top.y, corner.y - side)
		_add_triangle(surface, a, b, c, post_colour)
		_add_triangle(surface, a, c, d, post_colour)
		# Two perpendicular faces give the post a square section.
		_add_triangle(surface, b, Vector3(corner.x + side, bottom.y, corner.y + side), Vector3(corner.x + side, top.y, corner.y + side), post_colour)
		_add_triangle(surface, b, Vector3(corner.x + side, top.y, corner.y + side), c, post_colour)

	var roof_a := Vector3(min_x - 0.22, _terrain_height_at(min_x, min_z) + height, min_z - 0.22)
	var roof_b := Vector3(max_x + 0.22, _terrain_height_at(max_x, min_z) + height, min_z - 0.22)
	var roof_c := Vector3(max_x + 0.22, _terrain_height_at(max_x, max_z) + height, max_z + 0.22)
	var roof_d := Vector3(min_x - 0.22, _terrain_height_at(min_x, max_z) + height, max_z + 0.22)
	_add_triangle(surface, roof_a, roof_b, roof_c, roof_colour)
	_add_triangle(surface, roof_a, roof_c, roof_d, roof_colour)
	return true

func _append_building_geometry(surface: SurfaceTool, polygon: PackedVector2Array, building_type: String, tags: Dictionary, building_index: int) -> bool:
	var triangles := Geometry2D.triangulate_polygon(polygon)
	if triangles.size() < 3:
		return false

	var amenity := str(tags.get("amenity", ""))
	if amenity == "shelter" and str(tags.get("shelter_type", "")) == "public_transport":
		return _append_bus_shelter_geometry(surface, polygon)
	var centre := _polygon_centre(polygon)
	var base_height := _terrain_height_at(centre.x, centre.y)
	var total_height := _building_height(building_type, tags)
	var roof_shape := str(tags.get("roof:shape", "gabled")).to_lower()
	var roof_height := 0.0
	if roof_shape not in ["flat", "none"]:
		roof_height = clampf(float(str(tags.get("roof:height", "1.1")).to_float()), 0.65, minf(2.0, total_height * 0.42))
	var wall_height := maxf(total_height - roof_height, 2.2)

	var wall_palette := [
		Color(0.72, 0.68, 0.58), Color(0.78, 0.75, 0.66),
		Color(0.66, 0.63, 0.55), Color(0.73, 0.70, 0.62),
		Color(0.63, 0.61, 0.54)
	]
	var roof_palette := [
		Color(0.34, 0.22, 0.18), Color(0.25, 0.27, 0.27),
		Color(0.39, 0.29, 0.23), Color(0.31, 0.24, 0.22),
		Color(0.40, 0.34, 0.28)
	]
	var wall_colour := _read_osm_color(str(tags.get("building:colour", "")), wall_palette[building_index % wall_palette.size()])
	var roof_colour := _read_osm_color(str(tags.get("roof:colour", "")), roof_palette[building_index % roof_palette.size()])
	var is_place_of_worship := amenity == "place_of_worship"
	if is_place_of_worship:
		wall_colour = _read_osm_color(str(tags.get("building:colour", "")), Color(0.83, 0.82, 0.74))
		roof_colour = _read_osm_color(str(tags.get("roof:colour", "")), Color(0.13, 0.31, 0.19))
		roof_height = maxf(roof_height, 1.35)
	elif amenity == "community_centre":
		wall_colour = Color(0.77, 0.72, 0.61)
		roof_colour = Color(0.31, 0.25, 0.21)
	elif amenity == "fuel":
		wall_colour = Color(0.76, 0.78, 0.73)
		roof_colour = Color(0.16, 0.29, 0.34)
		roof_shape = "flat"
		roof_height = 0.0
	elif building_type == "school" or amenity == "school":
		wall_colour = Color(0.78, 0.74, 0.63)
		roof_colour = Color(0.32, 0.25, 0.20)
	var is_small_outbuilding := building_type in ["garage", "shed", "roof", "hut", "storage_tank"]
	if is_small_outbuilding:
		roof_shape = "flat"
		roof_height = 0.0
		wall_height = minf(total_height, 3.0)

	# Facades follow the surveyed OSM footprint. Ground heights are sampled per corner.
	for edge_index in range(polygon.size()):
		var a2 := polygon[edge_index]
		var b2 := polygon[(edge_index + 1) % polygon.size()]
		var edge_length := a2.distance_to(b2)
		if edge_length < 0.8:
			continue
		var a_ground := _terrain_height_at(a2.x, a2.y)
		var b_ground := _terrain_height_at(b2.x, b2.y)
		var a_bottom := Vector3(a2.x, a_ground + 0.035, a2.y)
		var b_bottom := Vector3(b2.x, b_ground + 0.035, b2.y)
		var a_top := Vector3(a2.x, a_ground + wall_height, a2.y)
		var b_top := Vector3(b2.x, b_ground + wall_height, b2.y)
		_add_triangle(surface, a_bottom, b_bottom, b_top, wall_colour)
		_add_triangle(surface, a_bottom, b_top, a_top, wall_colour)

		if not is_small_outbuilding and edge_length >= 6.2:
			var direction := (b2 - a2).normalized()
			var outward := Vector2(direction.y, -direction.x)
			var window_count := mini(2, maxi(1, int(edge_length / 9.0)))
			for window_index in range(window_count):
				var t := (float(window_index) + 1.0) / (float(window_count) + 1.0)
				var mid := a2.lerp(b2, t) + outward * 0.065
				var ground_y := lerpf(a_ground, b_ground, t)
				_add_facade_window(surface, mid, direction, ground_y + minf(1.45, wall_height * 0.48), wall_colour)

	# One simple entrance on the longest facade. Exact door placement is not mapped in OSM.
	if not is_small_outbuilding:
		var longest_index := 0
		var longest_length := 0.0
		for edge_index in range(polygon.size()):
			var edge_length := polygon[edge_index].distance_to(polygon[(edge_index + 1) % polygon.size()])
			if edge_length > longest_length:
				longest_length = edge_length
				longest_index = edge_index
		if longest_length > 3.8 and wall_height > 2.2:
			var door_a := polygon[longest_index]
			var door_b := polygon[(longest_index + 1) % polygon.size()]
			var door_dir := (door_b - door_a).normalized()
			var door_mid := door_a.lerp(door_b, 0.52) + Vector2(door_dir.y, -door_dir.x) * 0.075
			var door_ground := _terrain_height_at(door_mid.x, door_mid.y)
			_add_facade_door(surface, door_mid, door_dir, door_ground + 0.045)

	# Use a mapped roof tag when it exists; otherwise a modest gable is an inferred visual roof.
	if roof_shape in ["flat", "none"] or roof_height <= 0.05:
		for i in range(0, triangles.size(), 3):
			var p0: Vector2 = polygon[triangles[i]]
			var p1: Vector2 = polygon[triangles[i + 1]]
			var p2: Vector2 = polygon[triangles[i + 2]]
			_add_triangle(
				surface,
				Vector3(p0.x, _terrain_height_at(p0.x, p0.y) + wall_height, p0.y),
				Vector3(p2.x, _terrain_height_at(p2.x, p2.y) + wall_height, p2.y),
				Vector3(p1.x, _terrain_height_at(p1.x, p1.y) + wall_height, p1.y),
				roof_colour
			)
	else:
		_add_gabled_roof(surface, polygon, centre, base_height, wall_height, roof_height, roof_colour)

	return true

func _add_gabled_roof(surface: SurfaceTool, polygon: PackedVector2Array, centre: Vector2, _base_height: float, eaves_height: float, roof_height: float, roof_colour: Color) -> void:
	# Fit the ridge direction to the real building footprint, then clip both
	# roof planes to the footprint. No rectangular roof can extend beyond the house.
	var covariance_xx := 0.0
	var covariance_zz := 0.0
	var covariance_xz := 0.0
	for point in polygon:
		var offset := point - centre
		covariance_xx += offset.x * offset.x
		covariance_zz += offset.y * offset.y
		covariance_xz += offset.x * offset.y

	var angle := 0.5 * atan2(2.0 * covariance_xz, covariance_xx - covariance_zz)
	var long_axis := Vector2(cos(angle), sin(angle))
	var short_axis := Vector2(-long_axis.y, long_axis.x)
	var min_short := INF
	var max_short := -INF
	for point in polygon:
		var across := (point - centre).dot(short_axis)
		min_short = minf(min_short, across)
		max_short = maxf(max_short, across)

	var ridge_position := (min_short + max_short) * 0.5
	var half_span := maxf((max_short - min_short) * 0.5, 0.5)
	var low_roof := _clip_polygon_axis(polygon, centre, short_axis, ridge_position, true)
	var high_roof := _clip_polygon_axis(polygon, centre, short_axis, ridge_position, false)
	_add_roof_plane(surface, low_roof, centre, short_axis, ridge_position, half_span, eaves_height, roof_height, roof_colour)
	_add_roof_plane(surface, high_roof, centre, short_axis, ridge_position, half_span, eaves_height, roof_height, roof_colour)

func _clip_polygon_axis(polygon: PackedVector2Array, centre: Vector2, axis: Vector2, threshold: float, keep_less: bool) -> PackedVector2Array:
	var output := PackedVector2Array()
	if polygon.size() < 3:
		return output
	var previous := polygon[polygon.size() - 1]
	var previous_value := (previous - centre).dot(axis)
	var previous_inside := previous_value <= threshold if keep_less else previous_value >= threshold
	for current in polygon:
		var current_value := (current - centre).dot(axis)
		var current_inside := current_value <= threshold if keep_less else current_value >= threshold
		if current_inside != previous_inside:
			var denominator := current_value - previous_value
			if absf(denominator) > 0.0001:
				var t := clampf((threshold - previous_value) / denominator, 0.0, 1.0)
				output.append(previous.lerp(current, t))
		if current_inside:
			output.append(current)
		previous = current
		previous_value = current_value
		previous_inside = current_inside

	var cleaned := PackedVector2Array()
	for point in output:
		if cleaned.is_empty() or cleaned[cleaned.size() - 1].distance_to(point) > 0.04:
			cleaned.append(point)
	if cleaned.size() > 2 and cleaned[0].distance_to(cleaned[cleaned.size() - 1]) < 0.04:
		cleaned.remove_at(cleaned.size() - 1)
	return cleaned

func _add_roof_plane(surface: SurfaceTool, roof_polygon: PackedVector2Array, centre: Vector2, short_axis: Vector2, ridge_position: float, half_span: float, eaves_height: float, roof_height: float, roof_colour: Color) -> void:
	if roof_polygon.size() < 3:
		return
	var triangles := Geometry2D.triangulate_polygon(roof_polygon)
	if triangles.size() < 3:
		return
	for index in range(0, triangles.size(), 3):
		var a: Vector2 = roof_polygon[triangles[index]]
		var b: Vector2 = roof_polygon[triangles[index + 1]]
		var c: Vector2 = roof_polygon[triangles[index + 2]]
		var a_height := _roof_vertex_height(a, centre, short_axis, ridge_position, half_span, eaves_height, roof_height)
		var b_height := _roof_vertex_height(b, centre, short_axis, ridge_position, half_span, eaves_height, roof_height)
		var c_height := _roof_vertex_height(c, centre, short_axis, ridge_position, half_span, eaves_height, roof_height)
		_add_triangle(
			surface,
			Vector3(a.x, a_height, a.y),
			Vector3(b.x, b_height, b.y),
			Vector3(c.x, c_height, c.y),
			roof_colour
		)

func _roof_vertex_height(point: Vector2, centre: Vector2, short_axis: Vector2, ridge_position: float, half_span: float, eaves_height: float, roof_height: float) -> float:
	var across := absf((point - centre).dot(short_axis) - ridge_position)
	var ridge_factor := 1.0 - clampf(across / half_span, 0.0, 1.0)
	return _terrain_height_at(point.x, point.y) + eaves_height + roof_height * ridge_factor

func _add_facade_window(surface: SurfaceTool, centre: Vector2, direction: Vector2, bottom_y: float, wall_colour: Color) -> void:
	var half_width := 0.46
	var half_height := 0.42
	var outward := Vector2(direction.y, -direction.x)
	var left := centre - direction * half_width
	var right := centre + direction * half_width
	var front_offset := outward * 0.018
	var p0 := Vector3(left.x + front_offset.x, bottom_y, left.y + front_offset.y)
	var p1 := Vector3(right.x + front_offset.x, bottom_y, right.y + front_offset.y)
	var p2 := Vector3(right.x + front_offset.x, bottom_y + half_height * 2.0, right.y + front_offset.y)
	var p3 := Vector3(left.x + front_offset.x, bottom_y + half_height * 2.0, left.y + front_offset.y)
	_add_triangle(surface, p0, p1, p2, Color(0.22, 0.25, 0.25))
	_add_triangle(surface, p0, p2, p3, Color(0.22, 0.25, 0.25))
	var inset := direction * 0.07
	var glass_a := p0 + Vector3(inset.x, 0.07, inset.y)
	var glass_b := p1 - Vector3(inset.x, -0.07, inset.y)
	var glass_c := p2 - Vector3(inset.x, 0.07, inset.y)
	var glass_d := p3 + Vector3(inset.x, -0.07, inset.y)
	_add_triangle(surface, glass_a, glass_b, glass_c, Color(0.35, 0.52, 0.58))
	_add_triangle(surface, glass_a, glass_c, glass_d, Color(0.35, 0.52, 0.58))
	# Slim central mullion.
	var mullion_a := glass_a.lerp(glass_b, 0.5)
	var mullion_b := glass_d.lerp(glass_c, 0.5)
	_add_triangle(surface, mullion_a, mullion_a + Vector3(0.055, 0.0, 0.0), mullion_b, wall_colour)

func _add_facade_door(surface: SurfaceTool, centre: Vector2, direction: Vector2, bottom_y: float) -> void:
	var width := 0.92
	var outward := Vector2(direction.y, -direction.x) * 0.03
	var left := centre - direction * width * 0.5 + outward
	var right := centre + direction * width * 0.5 + outward
	var p0 := Vector3(left.x, bottom_y, left.y)
	var p1 := Vector3(right.x, bottom_y, right.y)
	var p2 := Vector3(right.x, bottom_y + 2.05, right.y)
	var p3 := Vector3(left.x, bottom_y + 2.05, left.y)
	_add_triangle(surface, p0, p1, p2, Color(0.27, 0.17, 0.11))
	_add_triangle(surface, p0, p2, p3, Color(0.27, 0.17, 0.11))


func _create_house_number_plate(polygon: PackedVector2Array, tags: Dictionary) -> void:
	var house_number := str(tags.get("addr:housenumber", "")).strip_edges()
	if house_number.is_empty() or polygon.size() < 3:
		return

	var longest_index := -1
	var longest_length := 0.0
	for index in range(polygon.size()):
		var length := polygon[index].distance_to(polygon[(index + 1) % polygon.size()])
		if length > longest_length:
			longest_length = length
			longest_index = index
	if longest_index < 0 or longest_length < 4.5:
		return

	var a := polygon[longest_index]
	var b := polygon[(longest_index + 1) % polygon.size()]
	var direction := (b - a).normalized()
	var outward := Vector2(direction.y, -direction.x)
	# Position is a visual approximation: OSM provides the house number and
	# footprint, but it usually does not provide the exact entrance location.
	var sign_point := a.lerp(b, 0.24) + outward * 0.075
	var ground_y := _terrain_height_at(sign_point.x, sign_point.y)
	var sign_root := Node3D.new()
	sign_root.name = "Address_Plate_%s" % house_number.replace("/", "_")
	sign_root.position = Vector3(sign_point.x, ground_y + 1.78, sign_point.y)
	sign_root.rotation.y = atan2(-outward.x, -outward.y)
	add_child(sign_root)

	var plate_mesh := BoxMesh.new()
	plate_mesh.size = Vector3(0.72, 0.34, 0.055)
	var plate := MeshInstance3D.new()
	plate.mesh = plate_mesh
	var plate_material := _simple_material(Color(0.12, 0.18, 0.17))
	plate_material.roughness = 0.78
	plate.material_override = plate_material
	sign_root.add_child(plate)

	var number_label := Label3D.new()
	number_label.text = house_number
	number_label.position = Vector3(0.0, 0.0, -0.035)
	number_label.billboard = BaseMaterial3D.BILLBOARD_DISABLED
	number_label.font_size = 30
	number_label.pixel_size = 0.0065
	number_label.modulate = Color(0.96, 0.94, 0.82)
	number_label.outline_size = 3
	number_label.outline_modulate = Color(0.03, 0.05, 0.045)
	number_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	number_label.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	sign_root.add_child(number_label)

func _building_height(building_type: String, tags: Dictionary) -> float:
	var height_text := str(tags.get("height", "")).to_lower().replace("meters", "").replace("meter", "").replace("m", "").strip_edges()
	var height_value := height_text.to_float()
	if height_value >= 2.0 and height_value <= 20.0:
		return height_value
	var levels := str(tags.get("building:levels", "")).to_float()
	if levels >= 1.0 and levels <= 6.0:
		return clampf(levels * 2.9, 2.8, 17.0)
	match building_type:
		"garage", "shed", "roof", "hut":
			return 2.8
		"industrial", "warehouse", "commercial":
			return 4.8
		"apartments", "residential":
			return 6.0
		"mosque", "public", "school":
			return 5.2
		_:
			return 4.3

func _read_osm_color(value: String, fallback: Color) -> Color:
	var normalized := value.strip_edges()
	return fallback if normalized.is_empty() else Color.from_string(normalized, fallback)

func _polygon_centre(polygon: PackedVector2Array) -> Vector2:
	var sum := Vector2.ZERO
	for point in polygon:
		sum += point
	return sum / float(maxi(polygon.size(), 1))

func _create_mosque_landmark() -> void:
	# The main mosque is mapped in OSM as way 482541761. Its footprint and
	# position are real; dome/minaret proportions are reconstructed from a
	# published local description because OSM does not map these roof details.
	var mosque_data: Dictionary = {}
	for building in map_data.get("buildings", []):
		var tags: Dictionary = building.get("tags", {})
		if int(building.get("id", 0)) == 482541761 or str(tags.get("name", "")) == "Мечеть":
			mosque_data = building
			break
	if mosque_data.is_empty():
		return

	var points: Array = mosque_data.get("points", [])
	if points.size() < 3:
		return
	var polygon := PackedVector2Array()
	for value in points:
		polygon.append(Vector2(float(value[0]), float(value[1])))
	var centre := _polygon_centre(polygon)
	var min_x := INF
	var max_x := -INF
	var min_z := INF
	var max_z := -INF
	for point in polygon:
		min_x = minf(min_x, point.x)
		max_x = maxf(max_x, point.x)
		min_z = minf(min_z, point.y)
		max_z = maxf(max_z, point.y)

	var ground_y := _terrain_height_at(centre.x, centre.y)
	var main_roof_y := ground_y + 4.3
	var white_material := _simple_material(Color(0.88, 0.87, 0.80))
	var green_material := _simple_material(Color(0.12, 0.29, 0.18))
	var dark_material := _simple_material(Color(0.12, 0.15, 0.14))

	# Central white dome, placed over the real mapped worship building.
	var dome_base := CylinderMesh.new()
	dome_base.top_radius = 1.75
	dome_base.bottom_radius = 1.82
	dome_base.height = 0.20
	dome_base.radial_segments = 16
	var dome_base_instance := MeshInstance3D.new()
	dome_base_instance.mesh = dome_base
	dome_base_instance.position = Vector3(centre.x, main_roof_y + 0.08, centre.y)
	dome_base_instance.material_override = green_material
	add_child(dome_base_instance)

	var dome_mesh := SphereMesh.new()
	dome_mesh.radius = 1.65
	dome_mesh.height = 2.55
	dome_mesh.radial_segments = 16
	dome_mesh.rings = 8
	var dome := MeshInstance3D.new()
	dome.mesh = dome_mesh
	dome.position = Vector3(centre.x, main_roof_y + 1.28, centre.y)
	dome.material_override = white_material
	add_child(dome)

	# Tall minaret on the western side of the mapped footprint.
	var minaret_x := min_x + 4.0
	var minaret_z := clampf(centre.y + 1.0, min_z + 4.0, max_z - 4.0)
	var minaret_ground := _terrain_height_at(minaret_x, minaret_z)
	var minaret_mesh := CylinderMesh.new()
	minaret_mesh.top_radius = 0.34
	minaret_mesh.bottom_radius = 0.57
	minaret_mesh.height = 9.2
	minaret_mesh.radial_segments = 10
	var minaret := MeshInstance3D.new()
	minaret.mesh = minaret_mesh
	minaret.position = Vector3(minaret_x, minaret_ground + 4.6, minaret_z)
	minaret.material_override = white_material
	minaret.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	add_child(minaret)

	var balcony_mesh := CylinderMesh.new()
	balcony_mesh.top_radius = 0.69
	balcony_mesh.bottom_radius = 0.62
	balcony_mesh.height = 0.22
	balcony_mesh.radial_segments = 10
	var balcony := MeshInstance3D.new()
	balcony.mesh = balcony_mesh
	balcony.position = Vector3(minaret_x, minaret_ground + 7.25, minaret_z)
	balcony.material_override = green_material
	add_child(balcony)

	var minaret_cap := PrismMesh.new()
	minaret_cap.size = Vector3(0.78, 0.95, 0.78)
	var cap := MeshInstance3D.new()
	cap.mesh = minaret_cap
	cap.position = Vector3(minaret_x, minaret_ground + 9.55, minaret_z)
	cap.material_override = green_material
	add_child(cap)

	# A pair of small roof turrets to reflect the published building description.
	for offset in [Vector2(-3.2, -2.0), Vector2(3.2, -2.0)]:
		var turret_position := Vector2(centre.x + offset.x, centre.y + offset.y)
		var turret_ground := _terrain_height_at(turret_position.x, turret_position.y)
		var turret_base := CylinderMesh.new()
		turret_base.top_radius = 0.25
		turret_base.bottom_radius = 0.31
		turret_base.height = 0.55
		turret_base.radial_segments = 8
		var turret := MeshInstance3D.new()
		turret.mesh = turret_base
		turret.position = Vector3(turret_position.x, turret_ground + 4.3, turret_position.y)
		turret.material_override = white_material
		add_child(turret)

		var cap_mesh := SphereMesh.new()
		cap_mesh.radius = 0.29
		cap_mesh.height = 0.52
		cap_mesh.radial_segments = 8
		cap_mesh.rings = 4
		var turret_cap := MeshInstance3D.new()
		turret_cap.mesh = cap_mesh
		turret_cap.position = Vector3(turret_position.x, turret_ground + 4.78, turret_position.y)
		turret_cap.material_override = green_material
		add_child(turret_cap)

	print("Added a reconstructed mosque landmark on OSM footprint 482541761.")


func _create_secondary_mosque_landmark() -> void:
	for building in map_data.get("buildings", []):
		var tags: Dictionary = building.get("tags", {})
		if int(building.get("id", 0)) != 1338309504:
			continue
		var points: Array = building.get("points", [])
		if points.size() < 3:
			continue
		var polygon := PackedVector2Array()
		for value in points:
			polygon.append(Vector2(float(value[0]), float(value[1])))
		var centre := _polygon_centre(polygon)
		var min_x := INF
		var max_x := -INF
		for point in polygon:
			min_x = minf(min_x, point.x)
			max_x = maxf(max_x, point.x)
		var ground := _terrain_height_at(centre.x, centre.y)
		var white := _simple_material(Color(0.88, 0.87, 0.80))
		var green := _simple_material(Color(0.13, 0.30, 0.19))
		var dome_mesh := SphereMesh.new()
		dome_mesh.radius = 0.82
		dome_mesh.height = 1.28
		dome_mesh.radial_segments = 12
		dome_mesh.rings = 6
		var dome := MeshInstance3D.new()
		dome.mesh = dome_mesh
		dome.position = Vector3(centre.x, ground + 4.65, centre.y)
		dome.material_override = white
		add_child(dome)
		var minaret := CylinderMesh.new()
		minaret.top_radius = 0.16
		minaret.bottom_radius = 0.25
		minaret.height = 5.2
		minaret.radial_segments = 8
		var tower := MeshInstance3D.new()
		tower.mesh = minaret
		tower.position = Vector3(min_x + 1.2, ground + 2.6, centre.y)
		tower.material_override = white
		add_child(tower)
		var cap := CylinderMesh.new()
		cap.top_radius = 0.0
		cap.bottom_radius = 0.25
		cap.height = 0.55
		cap.radial_segments = 8
		var minaret_cap := MeshInstance3D.new()
		minaret_cap.mesh = cap
		minaret_cap.position = Vector3(min_x + 1.2, ground + 5.45, centre.y)
		minaret_cap.material_override = green
		add_child(minaret_cap)
		print("Added a small reconstruction for mosque named M. A. Guliev.")
		break

func _create_poi_signs() -> void:
	var pois: Array = map_data.get("pois", [])
	for poi in pois:
		var tags: Dictionary = poi.get("tags", {})
		var poi_type := str(poi.get("type", ""))
		if poi_type not in ["place_of_worship", "community_centre", "school", "fuel", "shelter", "outpost"]:
			continue
		var point: Array = poi.get("point", [])
		if point.size() < 2:
			continue
		var display_name := str(poi.get("name", ""))
		if display_name.is_empty():
			match poi_type:
				"community_centre":
					display_name = "ДОМ КУЛЬТУРЫ"
				"school":
					display_name = "ШКОЛА"
				"fuel":
					display_name = "АЗС"
				"shelter":
					display_name = "ОСТАНОВКА"
				"outpost":
					display_name = "ПУНКТ ВЫДАЧИ"
				_:
					continue
		var x := float(point[0])
		var z := float(point[1])
		var y := _terrain_height_at(x, z)
		_create_world_sign(Vector3(x, y, z), display_name, poi_type)

func _create_world_sign(location: Vector3, display_name: String, sign_type: String) -> void:
	var post_mesh := CylinderMesh.new()
	post_mesh.top_radius = 0.045
	post_mesh.bottom_radius = 0.065
	post_mesh.height = 1.8
	post_mesh.radial_segments = 6
	var post := MeshInstance3D.new()
	post.mesh = post_mesh
	post.position = location + Vector3(0.0, 0.9, 0.0)
	post.material_override = _simple_material(Color(0.25, 0.28, 0.26))
	add_child(post)

	var plate_mesh := BoxMesh.new()
	plate_mesh.size = Vector3(0.95, 0.43, 0.09)
	var plate := MeshInstance3D.new()
	plate.mesh = plate_mesh
	plate.position = location + Vector3(0.0, 1.83, 0.0)
	var plate_material := _simple_material(Color(0.12, 0.20, 0.18))
	if sign_type == "place_of_worship":
		plate_material = _simple_material(Color(0.12, 0.28, 0.17))
	plate.material_override = plate_material
	add_child(plate)

	var label := Label3D.new()
	label.text = display_name
	label.position = location + Vector3(0.0, 2.35, 0.0)
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.font_size = 24
	label.pixel_size = 0.006
	label.modulate = Color(0.95, 0.97, 0.90)
	label.outline_size = 5
	label.outline_modulate = Color(0.04, 0.06, 0.05, 0.92)
	label.no_depth_test = false
	add_child(label)

func _nearest_road_info(position: Vector2) -> Dictionary:
	var best_distance := INF
	var best_name := ""
	var best_type := ""
	for road in map_data.get("roads", []):
		var points: Array = road.get("points", [])
		for index in range(points.size() - 1):
			var a := Vector2(float(points[index][0]), float(points[index][1]))
			var b := Vector2(float(points[index + 1][0]), float(points[index + 1][1]))
			var segment := b - a
			if segment.length_squared() < 0.1:
				continue
			var t := clampf((position - a).dot(segment) / segment.length_squared(), 0.0, 1.0)
			var nearest := a + segment * t
			var distance := position.distance_to(nearest)
			if distance < best_distance:
				best_distance = distance
				best_name = str(road.get("name", ""))
				best_type = str(road.get("type", ""))
	return {"name": best_name, "distance": best_distance, "type": best_type}

func _nearest_poi_info(position: Vector2) -> Dictionary:
	var best_distance := INF
	var best_name := ""
	for poi in map_data.get("pois", []):
		var point: Array = poi.get("point", [])
		if point.size() < 2:
			continue
		var poi_position := Vector2(float(point[0]), float(point[1]))
		var distance := position.distance_to(poi_position)
		if distance < best_distance:
			best_distance = distance
			best_name = str(poi.get("name", ""))
			if best_name.is_empty():
				match str(poi.get("type", "")):
					"community_centre":
						best_name = "Дом культуры"
					"school":
						best_name = "Школа"
					"fuel":
						best_name = "АЗС"
					"shelter":
						best_name = "Остановка"
					"outpost":
						best_name = "Пункт выдачи"
	return {"name": best_name, "distance": best_distance}

func _update_location_detail() -> void:
	if location_detail_label == null:
		return
	var player := get_node_or_null("Player") as CharacterBody3D
	if player == null:
		return
	var position := Vector2(player.global_position.x, player.global_position.z)
	var road := _nearest_road_info(position)
	var poi := _nearest_poi_info(position)
	var road_name := str(road.get("name", ""))
	if road_name.is_empty():
		road_name = "Без названия"
	var detail := road_name
	var poi_name := str(poi.get("name", ""))
	if not poi_name.is_empty() and float(poi.get("distance", INF)) < 220.0:
		detail += "  •  " + poi_name
	location_detail_label.text = detail

func _create_barriers() -> void:
	var barriers: Array = map_data.get("barriers", [])
	var service_roads: Array = []
	for road in map_data.get("roads", []):
		if str(road.get("type", "")) == "service":
			service_roads.append(road)

	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var count := 0
	var gate_count := 0

	for barrier in barriers:
		var raw_points: Array = barrier.get("points", [])
		if raw_points.size() < 2:
			continue
		var barrier_type := str(barrier.get("type", "yes"))
		var tags: Dictionary = barrier.get("tags", {})
		var points := PackedVector2Array()
		for value in raw_points:
			points.append(Vector2(float(value[0]), float(value[1])))
		if points.size() < 2:
			continue

		var height_text := str(tags.get("height", "")).to_lower().replace("m", "").strip_edges()
		var height := clampf(height_text.to_float(), 1.2, 3.2) if height_text.is_valid_float() else 1.8
		var material_type := str(tags.get("material", ""))
		var colour := Color(0.35, 0.38, 0.36)
		if material_type in ["wood", "timber"]:
			colour = Color(0.38, 0.27, 0.17)
		elif material_type in ["concrete", "brick", "stone"]:
			colour = Color(0.49, 0.47, 0.42)

		# Find service-road endpoints that meet this mapped fence.
		# Only endpoints within 8m are accepted; no gate is invented elsewhere.
		var cumulative := PackedFloat32Array()
		cumulative.append(0.0)
		for index in range(points.size() - 1):
			cumulative.append(cumulative[index] + points[index].distance_to(points[index + 1]))

		var gate_entries: Array[Dictionary] = []
		if barrier_type == "fence":
			for road in service_roads:
				var road_points: Array = road.get("points", [])
				if road_points.size() < 2:
					continue
				for endpoint_index in [0, road_points.size() - 1]:
					var road_endpoint := Vector2(
						float(road_points[endpoint_index][0]),
						float(road_points[endpoint_index][1])
					)
					var projection := _nearest_fence_projection(road_endpoint, points, cumulative)
					if float(projection.get("distance", INF)) > 8.0:
						continue
					var gate_s := float(projection.get("distance_along", 0.0))
					var duplicate := false
					for entry in gate_entries:
						if absf(float(entry["distance_along"]) - gate_s) < 4.0:
							duplicate = true
							break
					if duplicate:
						continue
					var approach_index := 0 if endpoint_index == 0 else road_points.size() - 2
					var approach_a := Vector2(
						float(road_points[approach_index][0]),
						float(road_points[approach_index][1])
					)
					var approach_b := Vector2(
						float(road_points[approach_index + 1][0]),
						float(road_points[approach_index + 1][1])
					)
					var approach_direction := (approach_b - approach_a).normalized()
					gate_entries.append({
						"distance_along": gate_s,
						"point": projection["point"],
						"fence_direction": projection["direction"],
						"approach_direction": approach_direction
					})

		if barrier_type == "fence":
			for index in range(points.size() - 1):
				var a2 := points[index]
				var b2 := points[index + 1]
				var segment := b2 - a2
				var segment_length := segment.length()
				if segment_length < 0.2:
					continue
				var global_start := float(cumulative[index])
				var global_end := float(cumulative[index + 1])
				var cuts: Array[float] = [0.0, segment_length]

				for entry in gate_entries:
					var centre_s := float(entry["distance_along"])
					var opening_start := centre_s - 2.0
					var opening_end := centre_s + 2.0
					if opening_start > global_start and opening_start < global_end:
						cuts.append(opening_start - global_start)
					if opening_end > global_start and opening_end < global_end:
						cuts.append(opening_end - global_start)

				cuts.sort()
				var direction := segment.normalized()
				var yaw := atan2(direction.x, direction.y)
				for cut_index in range(cuts.size() - 1):
					var from_distance := float(cuts[cut_index])
					var to_distance := float(cuts[cut_index + 1])
					if to_distance - from_distance < 0.12:
						continue
					var midpoint_s := global_start + (from_distance + to_distance) * 0.5
					var inside_gate := false
					for entry in gate_entries:
						if absf(midpoint_s - float(entry["distance_along"])) < 2.0:
							inside_gate = true
							break
					if inside_gate:
						continue

					var span_start := a2 + direction * from_distance
					var span_end := a2 + direction * to_distance
					var span := span_end - span_start
					var span_length := span.length()
					if span_length < 0.12:
						continue
					var pieces := maxi(1, int(ceil(span_length / 2.6)))
					for piece in range(pieces + 1):
						var t := float(piece) / float(pieces)
						var point := span_start.lerp(span_end, t)
						var ground := _terrain_height_at(point.x, point.y)
						_add_oriented_box(
							surface,
							Vector3(point.x, ground + height * 0.5, point.y),
							Vector3(0.12, height, 0.12),
							yaw,
							colour
						)

					for rail_ratio in [0.42, 0.91]:
						var start_ground := _terrain_height_at(span_start.x, span_start.y)
						var end_ground := _terrain_height_at(span_end.x, span_end.y)
						var centre := Vector3(
							(span_start.x + span_end.x) * 0.5,
							(start_ground + end_ground) * 0.5 + height * rail_ratio,
							(span_start.y + span_end.y) * 0.5
						)
						_add_oriented_box(
							surface,
							centre,
							Vector3(0.075, 0.075, span_length + 0.08),
							yaw,
							colour.lightened(0.08)
						)

			for entry in gate_entries:
				var gate_point: Vector2 = entry["point"]
				var fence_direction: Vector2 = entry["fence_direction"]
				var approach_direction: Vector2 = entry["approach_direction"]
				var gate_yaw := atan2(fence_direction.x, fence_direction.y)
				var opening_half_width := 2.0
				for side in [-1.0, 1.0]:
					var gate_post_point: Vector2 = gate_point + fence_direction * opening_half_width * side
					var post_ground := _terrain_height_at(gate_post_point.x, gate_post_point.y)
					_add_oriented_box(
						surface,
						Vector3(gate_post_point.x, post_ground + height * 0.5, gate_post_point.y),
						Vector3(0.28, height, 0.28),
						gate_yaw,
						colour.darkened(0.08)
					)

					# Open gate leaf, folded inward along the service-road approach.
					var leaf_point: Vector2 = gate_post_point + approach_direction * 0.82
					var leaf_ground := _terrain_height_at(leaf_point.x, leaf_point.y)
					var leaf_yaw := atan2(approach_direction.x, approach_direction.y)
					_add_oriented_box(
						surface,
						Vector3(leaf_point.x, leaf_ground + height * 0.42, leaf_point.y),
						Vector3(0.10, height * 0.82, 1.55),
						leaf_yaw,
						colour.lightened(0.10)
					)
				gate_count += 1

		elif barrier_type in ["wall", "retaining_wall", "hedge", "railing"]:
			for index in range(points.size() - 1):
				var a2 := points[index]
				var b2 := points[index + 1]
				var segment := b2 - a2
				var segment_length := segment.length()
				if segment_length < 0.1:
					continue
				var direction := segment.normalized()
				var yaw := atan2(direction.x, direction.y)
				var start_ground := _terrain_height_at(a2.x, a2.y)
				var end_ground := _terrain_height_at(b2.x, b2.y)
				var wall_height := height if barrier_type != "railing" else minf(height, 1.1)
				var centre := Vector3(
					(a2.x + b2.x) * 0.5,
					(start_ground + end_ground) * 0.5 + wall_height * 0.5,
					(a2.y + b2.y) * 0.5
				)
				var wall_colour := Color(0.25, 0.35, 0.22) if barrier_type == "hedge" else colour
				_add_oriented_box(
					surface,
					centre,
					Vector3(0.14, wall_height, segment_length + 0.04),
					yaw,
					wall_colour
				)
		else:
			for index in range(points.size() - 1):
				var a2 := points[index]
				var b2 := points[index + 1]
				var segment := b2 - a2
				var segment_length := segment.length()
				if segment_length < 0.1:
					continue
				var direction := segment.normalized()
				var yaw := atan2(direction.x, direction.y)
				var start_ground := _terrain_height_at(a2.x, a2.y)
				var end_ground := _terrain_height_at(b2.x, b2.y)
				var centre := Vector3(
					(a2.x + b2.x) * 0.5,
					(start_ground + end_ground) * 0.5 + height * 0.5,
					(a2.y + b2.y) * 0.5
				)
				_add_oriented_box(surface, centre, Vector3(0.18, height, segment_length), yaw, colour)
		count += 1

	if count > 0:
		surface.generate_normals()
		var mesh := surface.commit()
		var instance := MeshInstance3D.new()
		instance.name = "OSM_Yard_Fences_And_Walls"
		instance.mesh = mesh
		instance.material_override = _vertex_material()
		instance.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		add_child(instance)

		var body := StaticBody3D.new()
		body.name = "OSM_Yard_Boundary_Collision"
		var shape := ConcavePolygonShape3D.new()
		shape.set_faces(mesh.get_faces())
		var collision := CollisionShape3D.new()
		collision.shape = shape
		body.add_child(collision)
		add_child(body)
	print("Mapped yard boundaries rendered: ", count, ", inferred service-road gate openings: ", gate_count)

func _nearest_fence_projection(point: Vector2, points: PackedVector2Array, cumulative: PackedFloat32Array) -> Dictionary:
	var best_distance := INF
	var best_point := Vector2.ZERO
	var best_direction := Vector2.RIGHT
	var best_distance_along := 0.0
	for index in range(points.size() - 1):
		var a := points[index]
		var b := points[index + 1]
		var segment := b - a
		var segment_length_squared := segment.length_squared()
		if segment_length_squared < 0.001:
			continue
		var t := clampf((point - a).dot(segment) / segment_length_squared, 0.0, 1.0)
		var nearest := a + segment * t
		var distance := point.distance_to(nearest)
		if distance < best_distance:
			best_distance = distance
			best_point = nearest
			best_direction = segment.normalized()
			best_distance_along = float(cumulative[index]) + sqrt(segment_length_squared) * t
	return {
		"distance": best_distance,
		"point": best_point,
		"direction": best_direction,
		"distance_along": best_distance_along
	}

func _add_oriented_box(surface: SurfaceTool, centre: Vector3, dimensions: Vector3, yaw: float, colour: Color) -> void:
	var basis := Basis(Vector3.UP, yaw)
	var half := dimensions * 0.5
	var corners := [
		Vector3(-half.x, -half.y, -half.z),
		Vector3(half.x, -half.y, -half.z),
		Vector3(half.x, half.y, -half.z),
		Vector3(-half.x, half.y, -half.z),
		Vector3(-half.x, -half.y, half.z),
		Vector3(half.x, -half.y, half.z),
		Vector3(half.x, half.y, half.z),
		Vector3(-half.x, half.y, half.z)
	]
	var world_points: Array[Vector3] = []
	for corner in corners:
		world_points.append(centre + basis * corner)

	var faces := [
		[0, 1, 2], [0, 2, 3],
		[5, 4, 7], [5, 7, 6],
		[4, 0, 3], [4, 3, 7],
		[1, 5, 6], [1, 6, 2],
		[3, 2, 6], [3, 6, 7],
		[4, 5, 1], [4, 1, 0]
	]
	for face in faces:
		_add_triangle(
			surface,
			world_points[face[0]],
			world_points[face[1]],
			world_points[face[2]],
			colour
		)

func _create_trees() -> void:
	var trees: Array = map_data.get("trees", [])
	for item in trees:
		var point: Array = item.get("point", [])
		if point.size() < 2:
			continue
		_create_single_tree(Vector2(float(point[0]), float(point[1])))

	# Exact tree points are sparse. Fill only mapped wood/orchard polygons
	# with a small, regular tree distribution; the area itself is real OSM data.
	var area_tree_count := 0
	for region in landcover_regions:
		if str(region.get("type", "")) not in ["wood", "forest", "orchard"]:
			continue
		if area_tree_count >= 60:
			break
		var polygon: PackedVector2Array = region["polygon"]
		var min_x := INF
		var max_x := -INF
		var min_z := INF
		var max_z := -INF
		for point in polygon:
			min_x = minf(min_x, point.x)
			max_x = maxf(max_x, point.x)
			min_z = minf(min_z, point.y)
			max_z = maxf(max_z, point.y)
		var offset_seed := int(region.get("id", 0)) % 5
		var z := min_z + float(offset_seed)
		while z <= max_z and area_tree_count < 60:
			var x := min_x + float((offset_seed * 2) % 7)
			while x <= max_x and area_tree_count < 60:
				var candidate := Vector2(x, z)
				if Geometry2D.is_point_in_polygon(candidate, polygon):
					_create_single_tree(candidate)
					area_tree_count += 1
				x += 7.5
			z += 7.5
	var rows: Array = map_data.get("tree_rows", [])
	for row in rows:
		var points: Array = row.get("points", [])
		if points.size() < 2:
			continue
		var distance_to_next := 0.0
		for i in range(points.size() - 1):
			var a := Vector2(float(points[i][0]), float(points[i][1]))
			var b := Vector2(float(points[i + 1][0]), float(points[i + 1][1]))
			var segment_length := a.distance_to(b)
			if segment_length < 0.1:
				continue
			var sample_distance := 0.0
			while sample_distance < segment_length:
				if distance_to_next <= 0.0:
					var t := sample_distance / segment_length
					_create_single_tree(a.lerp(b, t))
					distance_to_next = 8.0
				var step := minf(distance_to_next, segment_length - sample_distance)
				distance_to_next -= step
				sample_distance += step

func _create_single_tree(point: Vector2) -> void:
	var ground_y := _terrain_height_at(point.x, point.y)
	var trunk := CylinderMesh.new()
	trunk.top_radius = 0.12
	trunk.bottom_radius = 0.19
	trunk.height = 2.8
	trunk.radial_segments = 7
	var trunk_instance := MeshInstance3D.new()
	trunk_instance.mesh = trunk
	trunk_instance.position = Vector3(point.x, ground_y + 1.4, point.y)
	trunk_instance.material_override = _simple_material(Color(0.30, 0.20, 0.12))
	add_child(trunk_instance)
	var crown_mesh := SphereMesh.new()
	crown_mesh.radius = 1.55
	crown_mesh.height = 3.3
	crown_mesh.radial_segments = 8
	crown_mesh.rings = 5
	var crown := MeshInstance3D.new()
	crown.mesh = crown_mesh
	crown.position = Vector3(point.x, ground_y + 3.5, point.y)
	crown.material_override = _simple_material(Color(0.20, 0.34, 0.18))
	add_child(crown)

func _create_utility_poles() -> void:
	var poles: Array = map_data.get("utility_poles", [])
	var pole_top_positions: Array[Vector3] = []
	for item in poles:
		var point: Array = item.get("point", [])
		if point.size() < 2:
			continue
		var x := float(point[0])
		var z := float(point[1])
		var ground_y := _terrain_height_at(x, z)
		var pole_mesh := CylinderMesh.new()
		pole_mesh.top_radius = 0.07
		pole_mesh.bottom_radius = 0.11
		pole_mesh.height = 6.8
		pole_mesh.radial_segments = 6
		var pole := MeshInstance3D.new()
		pole.mesh = pole_mesh
		pole.position = Vector3(x, ground_y + 3.4, z)
		pole_top_positions.append(Vector3(x, ground_y + 6.8, z))
		pole.material_override = _simple_material(Color(0.39, 0.34, 0.27))
		add_child(pole)
		var crossbar := BoxMesh.new()
		crossbar.size = Vector3(1.25, 0.10, 0.12)
		var beam := MeshInstance3D.new()
		beam.mesh = crossbar
		beam.position = Vector3(x, ground_y + 6.35, z)
		beam.material_override = _simple_material(Color(0.31, 0.29, 0.25))
		add_child(beam)
	_create_power_lines(pole_top_positions)

func _create_power_lines(pole_positions: Array[Vector3]) -> void:
	var linked_pairs: Dictionary = {}
	for index in range(pole_positions.size()):
		var best_index := -1
		var best_distance := 80.0
		for candidate_index in range(pole_positions.size()):
			if candidate_index == index:
				continue
			var distance := pole_positions[index].distance_to(pole_positions[candidate_index])
			if distance > 7.0 and distance < best_distance:
				best_distance = distance
				best_index = candidate_index
		if best_index < 0:
			continue
		var low_index := mini(index, best_index)
		var high_index := maxi(index, best_index)
		var key := "%d:%d" % [low_index, high_index]
		if linked_pairs.has(key):
			continue
		linked_pairs[key] = true
		var start := pole_positions[low_index]
		var finish := pole_positions[high_index]
		var segment_count := 5
		for segment_index in range(segment_count):
			var t0 := float(segment_index) / float(segment_count)
			var t1 := float(segment_index + 1) / float(segment_count)
			var point0 := start.lerp(finish, t0)
			var point1 := start.lerp(finish, t1)
			point0.y -= 1.0 * 4.0 * t0 * (1.0 - t0)
			point1.y -= 1.0 * 4.0 * t1 * (1.0 - t1)
			_add_wire_segment(point0, point1)

func _add_wire_segment(start: Vector3, finish: Vector3) -> void:
	var direction := finish - start
	var length := direction.length()
	if length < 0.05:
		return
	var wire_mesh := CylinderMesh.new()
	wire_mesh.top_radius = 0.018
	wire_mesh.bottom_radius = 0.018
	wire_mesh.height = length
	wire_mesh.radial_segments = 5
	var wire := MeshInstance3D.new()
	wire.mesh = wire_mesh
	wire.position = (start + finish) * 0.5
	wire.quaternion = Quaternion(Vector3.UP, direction.normalized())
	wire.material_override = _simple_material(Color(0.12, 0.13, 0.12))
	wire.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(wire)

func _create_street_lights() -> void:
	var lights: Array = map_data.get("street_lights", [])
	if not lights.is_empty():
		for item in lights:
			var point: Array = item.get("point", [])
			if point.size() < 2:
				continue
			var position := Vector2(float(point[0]), float(point[1]))
			var road_direction := _nearest_road_direction(position)
			_create_single_street_light(position, position.length() < 450.0, road_direction)
		return

	# OSM has no street-lamp nodes in this area. These are explicitly approximate
	# game fixtures, positioned along mapped residential roads rather than random spots.
	var placed := 0
	var roads: Array = map_data.get("roads", [])
	for road in roads:
		if placed >= 18:
			break
		var road_type := str(road.get("type", "residential"))
		if road_type not in ["residential", "tertiary", "secondary", "primary"]:
			continue
		var points: Array = road.get("points", [])
		if points.size() < 2:
			continue
		var next_distance := 55.0
		for i in range(points.size() - 1):
			if placed >= 18:
				break
			var a := Vector2(float(points[i][0]), float(points[i][1]))
			var b := Vector2(float(points[i + 1][0]), float(points[i + 1][1]))
			var segment := b - a
			var segment_length := segment.length()
			if segment_length < 0.1:
				continue
			var travelled := 0.0
			while travelled < segment_length and placed < 18:
				var remaining := segment_length - travelled
				if next_distance <= remaining:
					travelled += next_distance
					var t := travelled / segment_length
					var road_position := a.lerp(b, t)
					var direction := segment.normalized()
					var side := Vector2(-direction.y, direction.x)
					var road_width := _road_width(road_type, "")
					var lamp_position := road_position + side * (road_width * 0.5 + 1.8)
					_create_single_street_light(lamp_position, lamp_position.length() < 450.0, direction)
					placed += 1
					next_distance = 55.0
				else:
					next_distance -= remaining
					travelled = segment_length
	print("Approximate street lamps placed along mapped roads: ", placed)

func _nearest_road_direction(point: Vector2) -> Vector2:
	var best_direction := Vector2(1.0, 0.0)
	var best_distance := INF
	var roads: Array = map_data.get("roads", [])
	for road in roads:
		var points: Array = road.get("points", [])
		for i in range(points.size() - 1):
			var a := Vector2(float(points[i][0]), float(points[i][1]))
			var b := Vector2(float(points[i + 1][0]), float(points[i + 1][1]))
			var segment := b - a
			if segment.length_squared() < 0.1:
				continue
			var t := clampf((point - a).dot(segment) / segment.length_squared(), 0.0, 1.0)
			var nearest := a + segment * t
			var distance := point.distance_squared_to(nearest)
			if distance < best_distance:
				best_distance = distance
				best_direction = segment.normalized()
	return best_direction

func _create_single_street_light(point: Vector2, create_lamp_light: bool, road_direction: Vector2 = Vector2(1.0, 0.0)) -> void:
	var ground_y := _terrain_height_at(point.x, point.y)
	var pole_mesh := CylinderMesh.new()
	pole_mesh.top_radius = 0.055
	pole_mesh.bottom_radius = 0.09
	pole_mesh.height = 5.5
	pole_mesh.radial_segments = 6
	var pole := MeshInstance3D.new()
	pole.mesh = pole_mesh
	pole.position = Vector3(point.x, ground_y + 2.75, point.y)
	pole.material_override = _simple_material(Color(0.20, 0.23, 0.22))
	add_child(pole)

	var arm_direction := Vector2(road_direction.y, -road_direction.x)
	var arm := BoxMesh.new()
	arm.size = Vector3(1.0, 0.07, 0.07)
	var arm_instance := MeshInstance3D.new()
	arm_instance.mesh = arm
	arm_instance.position = Vector3(point.x - arm_direction.x * 0.42, ground_y + 5.35, point.y - arm_direction.y * 0.42)
	arm_instance.rotation.y = atan2(arm_direction.y, arm_direction.x)
	arm_instance.material_override = _simple_material(Color(0.20, 0.23, 0.22))
	add_child(arm_instance)

	var lamp_mesh := SphereMesh.new()
	lamp_mesh.radius = 0.16
	lamp_mesh.height = 0.26
	lamp_mesh.radial_segments = 8
	var lamp := MeshInstance3D.new()
	lamp.mesh = lamp_mesh
	lamp.position = Vector3(point.x - arm_direction.x * 0.86, ground_y + 5.22, point.y - arm_direction.y * 0.86)
	var lamp_material := _simple_material(Color(1.0, 0.82, 0.52))
	lamp_material.emission_enabled = true
	lamp_material.emission = Color(0.75, 0.42, 0.16)
	lamp.material_override = lamp_material
	add_child(lamp)

	if create_lamp_light:
		var light := OmniLight3D.new()
		light.position = Vector3(point.x - arm_direction.x * 0.86, ground_y + 5.0, point.y - arm_direction.y * 0.86)
		light.light_color = Color(1.0, 0.76, 0.48)
		light.light_energy = 0.35
		light.omni_range = 11.0
		light.shadow_enabled = false
		light.light_energy = 0.0
		add_child(light)
		active_street_lights.append(light)

func _create_waterways() -> void:
	var waterways: Array = map_data.get("waterways", [])
	if waterways.is_empty():
		return
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var has_geometry := false
	for way in waterways:
		var points: Array = way.get("points", [])
		if points.size() < 2:
			continue
		var half_width := 0.6
		for i in range(points.size() - 1):
			var a2 := Vector2(float(points[i][0]), float(points[i][1]))
			var b2 := Vector2(float(points[i + 1][0]), float(points[i + 1][1]))
			var direction := (b2 - a2).normalized()
			var side := Vector2(-direction.y, direction.x) * half_width
			var a := _ground_point(a2 + side, 0.12)
			var b := _ground_point(a2 - side, 0.12)
			var c := _ground_point(b2 + side, 0.12)
			var d := _ground_point(b2 - side, 0.12)
			var water_colour := Color(0.16, 0.36, 0.45)
			_add_triangle(surface, a, c, b, water_colour)
			_add_triangle(surface, b, c, d, water_colour)
			has_geometry = true
	if has_geometry:
		surface.generate_normals()
		var instance := MeshInstance3D.new()
		instance.name = "OSM_Waterways_Combined"
		instance.mesh = surface.commit()
		instance.material_override = _vertex_material()
		add_child(instance)

func _vertex_material() -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.vertex_color_use_as_albedo = true
	material.roughness = 0.92
	material.cull_mode = BaseMaterial3D.CULL_DISABLED
	return material

func _simple_material(colour: Color) -> StandardMaterial3D:
	var material := StandardMaterial3D.new()
	material.albedo_color = colour
	material.roughness = 0.86
	return material

func _find_spawn_position() -> Vector3:
	var roads: Array = map_data.get("roads", [])
	var best_point := Vector2.ZERO
	var best_direction := Vector2(0.0, 1.0)
	var best_score := INF
	var found := false
	for road in roads:
		var road_type := str(road.get("type", "residential"))
		var penalty := 0.0
		if road_type == "service":
			penalty = 18.0
		elif road_type in ["tertiary", "secondary"]:
			penalty = 30.0
		elif road_type in ["primary", "trunk", "motorway"]:
			penalty = 90.0
		elif road_type == "track":
			penalty = 55.0
		var points: Array = road.get("points", [])
		for i in range(points.size() - 1):
			var a := Vector2(float(points[i][0]), float(points[i][1]))
			var b := Vector2(float(points[i + 1][0]), float(points[i + 1][1]))
			var segment := b - a
			if segment.length_squared() < 0.1:
				continue
			var t := clampf((-a).dot(segment) / segment.length_squared(), 0.0, 1.0)
			var candidate := a + segment * t
			var score := candidate.length_squared() + penalty * penalty
			if score < best_score:
				best_score = score
				best_point = candidate
				best_direction = segment.normalized()
				found = true
	if not found:
		return Vector3(0.0, _terrain_height_at(0.0, 0.0) + 0.12, 0.0)

	# Place the player on the mapped verge rather than in the road centre.
	var side := Vector2(-best_direction.y, best_direction.x)
	var spawn := best_point + side * 4.0
	return Vector3(spawn.x, _terrain_height_at(spawn.x, spawn.y) + 0.12, spawn.y)

func _find_spawn_rotation() -> float:
	var roads: Array = map_data.get("roads", [])
	var nearest_distance := INF
	var direction := Vector2(0.0, 1.0)
	for road in roads:
		var points: Array = road.get("points", [])
		for i in range(points.size() - 1):
			var a := Vector2(float(points[i][0]), float(points[i][1]))
			var b := Vector2(float(points[i + 1][0]), float(points[i + 1][1]))
			var segment := b - a
			if segment.length_squared() < 0.1:
				continue
			var t := clampf((-a).dot(segment) / segment.length_squared(), 0.0, 1.0)
			var candidate := a + segment * t
			if candidate.length_squared() < nearest_distance:
				nearest_distance = candidate.length_squared()
				direction = segment.normalized()
	return atan2(-direction.x, -direction.y)

func _create_mobile_controls(player: CharacterBody3D) -> void:
	var layer := CanvasLayer.new()
	layer.name = "MobileControlsLayer"
	add_child(layer)
	var controls := Control.new()
	controls.name = "MobileControls"
	controls.set_script(MOBILE_CONTROLS_SCRIPT)
	controls.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	controls.mouse_filter = Control.MOUSE_FILTER_IGNORE
	controls.set("player_path", NodePath("../../Player"))
	layer.add_child(controls)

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
	panel.offset_right = 365.0
	panel.offset_bottom = 72.0
	var style := StyleBoxFlat.new()
	style.bg_color = Color(0.025, 0.045, 0.043, 0.86)
	style.border_color = Color(0.78, 0.83, 0.75, 0.24)
	style.set_border_width_all(1)
	style.set_corner_radius_all(12)
	style.content_margin_left = 14.0
	style.content_margin_right = 14.0
	style.content_margin_top = 9.0
	style.content_margin_bottom = 9.0
	panel.add_theme_stylebox_override("panel", style)
	root.add_child(panel)

	var labels := VBoxContainer.new()
	labels.add_theme_constant_override("separation", 3)
	panel.add_child(labels)
	var title := Label.new()
	title.text = "НОВЫЙ РЕДАНТ  •  ИНГУШЕТИЯ"
	title.add_theme_font_size_override("font_size", 14)
	title.add_theme_color_override("font_color", Color(0.95, 0.97, 0.91))
	labels.add_child(title)
	location_detail_label = Label.new()
	location_detail_label.text = "Определяем улицу…"
	location_detail_label.add_theme_font_size_override("font_size", 12)
	location_detail_label.add_theme_color_override("font_color", Color(0.78, 0.84, 0.75))
	location_detail_label.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	labels.add_child(location_detail_label)

	var attribution := Label.new()
	attribution.anchor_left = 1.0
	attribution.anchor_right = 1.0
	attribution.anchor_top = 1.0
	attribution.anchor_bottom = 1.0
	attribution.offset_left = -290.0
	attribution.offset_top = -25.0
	attribution.offset_right = -12.0
	attribution.offset_bottom = -7.0
	attribution.text = "© OpenStreetMap contributors · ODbL 1.0"
	attribution.add_theme_font_size_override("font_size", 9)
	attribution.add_theme_color_override("font_color", Color(0.93, 0.95, 0.88, 0.75))
	attribution.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	root.add_child(attribution)

	var minimap := Control.new()
	minimap.name = "WorldMap"
	minimap.set_script(MINIMAP_SCRIPT)
	minimap.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	minimap.offset_left = -202.0
	minimap.offset_top = 22.0
	minimap.offset_right = -22.0
	minimap.offset_bottom = 202.0
	root.add_child(minimap)
	minimap.call(
		"configure",
		get_node("Player"),
		map_data.get("roads", []),
		map_data.get("buildings", []),
		map_data.get("pois", [])
	)
	_update_location_detail()
