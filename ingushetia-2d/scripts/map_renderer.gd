extends Node2D

const VIEW_FOV := deg_to_rad(72.0)
const MAX_VIEW_DISTANCE := 92.0
const MIN_RAY_DISTANCE := 0.18
const RAY_STEP := 2.0
const CAMERA_HEIGHT := 1.62

var map_data: Dictionary = {}
var player: Node2D
var villagers: Array = []
var vehicles: Array = []
var animals: Array = []
var wall_segments: Array[Dictionary] = []
var road_segments: Array[Dictionary] = []
var tree_billboards: Array[Dictionary] = []
var pole_billboards: Array[Dictionary] = []
var daylight := 0.82
var weather := "Ясно"
var graphics_quality := "Баланс"
var camera_pitch := 0.0
var depth_buffer := PackedFloat32Array()
var frame_counter := 0
var last_ray_hit_count := 0
var flicker := 0.0
var winter_mode := true
var blue_hour_mode := true
var interior_mapping := true
var volumetric_light := true
var procedural_textures := true
var facade_greebles := true
var displacement_mode := true
var holiday_dressing := true
var building_polygons: Array[PackedVector2Array] = []
var holiday_billboards: Array[Dictionary] = []
var holiday_lights: Array[Dictionary] = []
var holiday_garlands: Array[Dictionary] = []
var seasonal_state_initialized := false

func configure(data: Dictionary, player_node: Node2D, people: Array, cars: Array, wildlife: Array) -> void:
	map_data = data
	player = player_node
	villagers = people
	vehicles = cars
	animals = wildlife
	_build_geometry()
	queue_redraw()

func set_environment(day_value: float, weather_value: String, quality: String) -> void:
	daylight = clampf(day_value, 0.10, 1.0)
	weather = weather_value
	graphics_quality = quality
	queue_redraw()

func set_camera_pitch(value: float) -> void:
	camera_pitch = clampf(value, -0.22, 0.22)
	queue_redraw()

func set_visual_options(winter: bool, blue_hour: bool, interiors: bool, volume: bool, procedural: bool, greebles: bool, displacement: bool, holiday: bool) -> void:
	var rebuild_seasonal_props := not seasonal_state_initialized or winter_mode != winter or holiday_dressing != holiday
	winter_mode = winter
	blue_hour_mode = blue_hour
	interior_mapping = interiors
	volumetric_light = volume
	procedural_textures = procedural
	facade_greebles = greebles
	displacement_mode = displacement
	holiday_dressing = holiday
	if rebuild_seasonal_props:
		seasonal_state_initialized = true
		_build_holiday_courtyard()
	queue_redraw()

func _process(delta: float) -> void:
	flicker += delta
	frame_counter += 1
	if frame_counter % 2 == 0:
		queue_redraw()

func _build_geometry() -> void:
	wall_segments.clear()
	road_segments.clear()
	tree_billboards.clear()
	pole_billboards.clear()
	building_polygons.clear()

	for building in map_data.get("buildings", []):
		var raw_points: Array = building.get("points", [])
		if raw_points.size() < 3:
			continue
		var points := PackedVector2Array()
		for value in raw_points:
			points.append(Vector2(float(value[0]), float(value[1])))
		if points.size() > 2 and points[0].distance_to(points[points.size() - 1]) < 0.05:
			points.remove_at(points.size() - 1)
		if points.size() < 3:
			continue
		building_polygons.append(points)
		var tags: Dictionary = building.get("tags", {})
		var kind := str(building.get("type", "yes"))
		var wall_height := _building_height(kind, tags)
		var wall_colour := _building_colour(kind, int(building.get("id", 0)), tags)
		for index in range(points.size()):
			var a := points[index]
			var b := points[(index + 1) % points.size()]
			if a.distance_to(b) < 0.25:
				continue
			wall_segments.append({
				"a": a,
				"b": b,
				"length": a.distance_to(b),
				"height": wall_height,
				"colour": wall_colour,
				"kind": "building",
				"id": int(building.get("id", 0)),
				"building_type": kind
			})

	for barrier in map_data.get("barriers", []):
		var raw: Array = barrier.get("points", [])
		if raw.size() < 2:
			continue
		var points := PackedVector2Array()
		for value in raw:
			points.append(Vector2(float(value[0]), float(value[1])))
		var kind := str(barrier.get("type", "fence"))
		var height := 1.8
		var colour := Color(0.39, 0.41, 0.37)
		if kind == "wall":
			height = 2.4
			colour = Color(0.49, 0.46, 0.40)
		elif kind == "hedge":
			height = 1.45
			colour = Color(0.19, 0.31, 0.18)
		elif kind == "railing":
			height = 1.05
		for index in range(points.size() - 1):
			var a := points[index]
			var b := points[index + 1]
			if a.distance_to(b) < 0.25:
				continue
			wall_segments.append({
				"a": a,
				"b": b,
				"length": a.distance_to(b),
				"height": height,
				"colour": colour,
				"kind": "fence",
				"id": int(barrier.get("id", 0)),
				"building_type": kind
			})

	for road in map_data.get("roads", []):
		var raw: Array = road.get("points", [])
		if raw.size() < 2:
			continue
		var road_type := str(road.get("type", "residential"))
		var surface := str(road.get("surface", "")).to_lower()
		var width := _road_width(road_type, str(road.get("width", "")))
		var colour := Color(0.27, 0.29, 0.29)
		var shoulder := Color(0.46, 0.43, 0.35)
		if surface in ["gravel", "unpaved", "dirt", "earth", "ground", "compacted"] or (road_type == "service" and surface.is_empty()):
			colour = Color(0.45, 0.36, 0.25)
			shoulder = Color(0.58, 0.49, 0.34)
		elif road_type in ["track", "path", "footway"]:
			colour = Color(0.52, 0.44, 0.31)
			shoulder = Color(0.60, 0.53, 0.39)
		elif road_type in ["primary", "secondary", "tertiary"]:
			colour = Color(0.25, 0.28, 0.29)
		for index in range(raw.size() - 1):
			var a := Vector2(float(raw[index][0]), float(raw[index][1]))
			var b := Vector2(float(raw[index + 1][0]), float(raw[index + 1][1]))
			if a.distance_to(b) < 0.5:
				continue
			road_segments.append({
				"a": a,
				"b": b,
				"width": width,
				"colour": colour,
				"shoulder": shoulder,
				"type": road_type
			})

	for pole in map_data.get("utility_poles", []):
		var point: Array = pole.get("point", [])
		if point.size() < 2:
			continue
		pole_billboards.append({
			"position": Vector2(float(point[0]), float(point[1])),
			"height": 7.0,
			"type": str(pole.get("tags", {}).get("power", "pole"))
		})

	_build_woodland_objects()
	_build_holiday_courtyard()
	print("First-person map renderer: walls=", wall_segments.size(), ", road strips=", road_segments.size(), ", mapped poles=", pole_billboards.size(), ", winter props=", holiday_billboards.size())

func _build_woodland_objects() -> void:
	for area in map_data.get("landcover", []):
		var kind := str(area.get("type", ""))
		if kind not in ["wood", "forest", "orchard"]:
			continue
		var raw: Array = area.get("points", [])
		if raw.size() < 3:
			continue
		var polygon := PackedVector2Array()
		var min_x := INF
		var max_x := -INF
		var min_y := INF
		var max_y := -INF
		for value in raw:
			var point := Vector2(float(value[0]), float(value[1]))
			polygon.append(point)
			min_x = minf(min_x, point.x)
			max_x = maxf(max_x, point.x)
			min_y = minf(min_y, point.y)
			max_y = maxf(max_y, point.y)
		var seed_value := int(area.get("id", 1)) % 11
		var y := min_y + float(seed_value) * 0.9
		while y <= max_y and tree_billboards.size() < 90:
			var x := min_x + float((seed_value * 3) % 8)
			while x <= max_x and tree_billboards.size() < 90:
				var candidate := Vector2(x, y)
				if Geometry2D.is_point_in_polygon(candidate, polygon):
					tree_billboards.append({"position": candidate, "height": 4.2, "type": "tree"})
				x += 7.0
			y += 7.0

func _build_holiday_courtyard() -> void:
	holiday_billboards.clear()
	holiday_lights.clear()
	holiday_garlands.clear()
	if not winter_mode or not holiday_dressing or player == null:
		return

	var forward: Vector2 = player.call("get_forward_vector")
	var right := Vector2.RIGHT.rotated(float(player.call("get_camera_yaw")))
	var target := player.global_position + forward * 29.0
	var best_point := Vector2.ZERO
	var best_score := INF

	# Find a clear yard-sized patch near the mapped street and existing houses.
	# Decorations are temporary game set dressing; they do not alter real OSM geometry.
	for forward_distance in range(14, 58, 3):
		for lateral_distance in range(-24, 25, 3):
			var candidate := player.global_position + forward * float(forward_distance) + right * float(lateral_distance)
			if not _is_open_set_dressing_point(candidate):
				continue
			var road_distance := _distance_to_mapped_roads(candidate)
			var building_distance := _distance_to_buildings(candidate)
			if road_distance < 3.0 or road_distance > 18.0:
				continue
			if building_distance < 3.5 or building_distance > 18.0:
				continue
			var score := absf(road_distance - 6.0) + absf(building_distance - 8.0) + candidate.distance_to(target) * 0.12
			if score < best_score:
				best_score = score
				best_point = candidate

	if best_score == INF:
		push_warning("No clear mapped yard found for seasonal decorations.")
		return

	var tree_position := best_point
	holiday_billboards.append({"position": tree_position, "kind": "holiday_tree", "height": 6.2})
	holiday_lights.append({"position": tree_position, "height": 5.8, "colour": Color(1.0, 0.73, 0.36), "radius": 24.0})

	var gift_offsets := [
		Vector2(-1.5, 1.4), Vector2(1.3, 1.0),
		Vector2(-0.9, -1.7), Vector2(1.9, -1.2)
	]
	var gift_colours := [
		Color(0.68, 0.13, 0.13), Color(0.13, 0.38, 0.28),
		Color(0.77, 0.58, 0.23), Color(0.35, 0.27, 0.55)
	]
	for index in range(gift_offsets.size()):
		holiday_billboards.append({
			"position": tree_position + gift_offsets[index],
			"kind": "gift",
			"colour": gift_colours[index],
			"height": 0.62 if index % 2 == 0 else 0.48
		})

	var lamp_left := tree_position + Vector2(-5.0, 1.5)
	var lamp_right := tree_position + Vector2(5.0, 1.5)
	holiday_billboards.append({"position": lamp_left, "kind": "yard_lamp", "height": 4.1})
	holiday_billboards.append({"position": lamp_right, "kind": "yard_lamp", "height": 4.1})
	holiday_lights.append({"position": lamp_left, "height": 3.8, "colour": Color(1.0, 0.76, 0.49), "radius": 18.0})
	holiday_lights.append({"position": lamp_right, "height": 3.8, "colour": Color(1.0, 0.76, 0.49), "radius": 18.0})
	holiday_billboards.append({"position": tree_position + Vector2(6.0, 4.8), "kind": "bench", "height": 0.8})
	holiday_garlands.append({"a": lamp_left, "b": lamp_right, "height": 3.6, "bulbs": 17})
	holiday_garlands.append({"a": lamp_left, "b": tree_position, "height": 4.8, "bulbs": 9})
	print("Seasonal courtyard instanced at mapped location: ", tree_position)

func _is_open_set_dressing_point(point: Vector2) -> bool:
	for polygon in building_polygons:
		if Geometry2D.is_point_in_polygon(point, polygon):
			return false
	for road in road_segments:
		if _point_segment_distance(point, road["a"], road["b"]) < 2.8:
			return false
	for wall in wall_segments:
		if str(wall["kind"]) == "fence" and _point_segment_distance(point, wall["a"], wall["b"]) < 1.0:
			return false
	return true

func _distance_to_mapped_roads(point: Vector2) -> float:
	var best := INF
	for road in road_segments:
		best = minf(best, _point_segment_distance(point, road["a"], road["b"]))
	return best

func _distance_to_buildings(point: Vector2) -> float:
	var best := INF
	for wall in wall_segments:
		if str(wall["kind"]) != "building":
			continue
		best = minf(best, _point_segment_distance(point, wall["a"], wall["b"]))
	return best

func _point_segment_distance(point: Vector2, a: Vector2, b: Vector2) -> float:
	var segment := b - a
	var length_sq := segment.length_squared()
	if length_sq < 0.0001:
		return point.distance_to(a)
	var t := clampf((point - a).dot(segment) / length_sq, 0.0, 1.0)
	return point.distance_to(a + segment * t)

func _building_height(kind: String, tags: Dictionary) -> float:
	var height_tag := str(tags.get("height", "")).to_lower().replace("m", "").strip_edges()
	if height_tag.is_valid_float():
		return clampf(height_tag.to_float(), 2.2, 14.0)
	var levels_tag := str(tags.get("building:levels", "")).strip_edges()
	if levels_tag.is_valid_int():
		return clampf(float(levels_tag.to_int()) * 3.0, 2.5, 15.0)
	if kind in ["school", "commercial", "industrial", "retail"]:
		return 5.4
	if kind in ["garage", "shed", "greenhouse"]:
		return 2.6
	return 3.35

func _building_colour(kind: String, feature_id: int, tags: Dictionary) -> Color:
	var material := str(tags.get("building:material", tags.get("material", ""))).to_lower()
	if material in ["brick", "red_brick"]:
		return Color(0.52, 0.31, 0.24)
	if material in ["wood", "timber"]:
		return Color(0.43, 0.34, 0.24)
	if material in ["concrete", "plaster", "render"]:
		return Color(0.63, 0.60, 0.51)
	var palette := [
		Color(0.66, 0.60, 0.49),
		Color(0.57, 0.54, 0.46),
		Color(0.72, 0.67, 0.56),
		Color(0.56, 0.47, 0.38),
		Color(0.65, 0.62, 0.57),
		Color(0.48, 0.50, 0.46)
	]
	if kind in ["school", "retail", "commercial", "industrial"]:
		return Color(0.66, 0.64, 0.55)
	if kind in ["garage", "shed"]:
		return Color(0.52, 0.50, 0.43)
	return palette[abs(feature_id) % palette.size()]

func _road_width(kind: String, width_tag: String) -> float:
	var parsed := width_tag.to_lower().replace("m", "").strip_edges()
	if parsed.is_valid_float():
		var numeric := parsed.to_float()
		if numeric >= 1.5 and numeric <= 18.0:
			return numeric
	match kind:
		"primary", "trunk":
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

func _draw() -> void:
	var viewport := get_viewport_rect().size
	var width := int(viewport.x)
	var height := int(viewport.y)
	if width < 100 or height < 100 or player == null:
		return

	var player_position := player.global_position
	var yaw := float(player.call("get_camera_yaw"))
	var forward := Vector2.UP.rotated(yaw)
	var right := Vector2.RIGHT.rotated(yaw)
	var focal := float(width) / (2.0 * tan(VIEW_FOV * 0.5))
	var horizon := float(height) * (0.405 + camera_pitch)
	var in_vehicle := bool(player.call("is_in_vehicle"))
	var camera_height := 1.28 if in_vehicle else CAMERA_HEIGHT
	var sky_top := Color(0.18, 0.30, 0.41).lerp(Color(0.018, 0.025, 0.045), 1.0 - daylight)
	var sky_horizon := Color(0.68, 0.72, 0.66).lerp(Color(0.09, 0.12, 0.18), 1.0 - daylight)
	var ground_colour := Color(0.29, 0.34, 0.24).lerp(Color(0.07, 0.09, 0.08), 1.0 - daylight)
	if winter_mode:
		ground_colour = Color(0.62, 0.68, 0.70).lerp(Color(0.15, 0.19, 0.26), 1.0 - daylight)
	if blue_hour_mode:
		sky_top = Color(0.035, 0.075, 0.19).lerp(Color(0.16, 0.25, 0.38), daylight)
		sky_horizon = Color(0.28, 0.38, 0.55).lerp(Color(0.72, 0.76, 0.79), daylight)
		ground_colour = ground_colour.lerp(Color(0.24, 0.32, 0.45), 0.24)
	_draw_sky(width, height, horizon, sky_top, sky_horizon)
	_draw_ground(width, height, horizon, ground_colour)
	_draw_road_surfaces(width, height, player_position, forward, right, focal, horizon, camera_height)
	_draw_distant_landmarks(width, height, player_position, forward, right, focal, horizon, camera_height)
	if volumetric_light:
		_draw_volumetric_lights(width, player_position, forward, right, focal, horizon, camera_height)
	_draw_wall_rays(width, height, player_position, yaw, forward, right, focal, horizon, camera_height)
	_draw_garlands(width, player_position, forward, right, focal, horizon, camera_height)
	_draw_world_billboards(width, height, player_position, forward, right, focal, horizon, camera_height)
	_draw_weather(width, height)
	_draw_first_person_overlay(width, height, in_vehicle)
	if wall_segments.is_empty():
		_draw_diagnostic(width, height, "КАРТА НЕ ЗАГРУЖЕНА", "Нет геометрии домов и ограждений")
	elif last_ray_hit_count == 0:
		_draw_diagnostic(width, height, "МИР ВНЕ ОБЗОРА", "Позиция игрока вне дорожной зоны")

func _draw_diagnostic(width: int, height: int, heading: String, detail: String) -> void:
	var panel_width := minf(float(width) - 48.0, 420.0)
	var panel := Rect2((float(width) - panel_width) * 0.5, float(height) * 0.43, panel_width, 68.0)
	draw_rect(panel, Color(0.025, 0.045, 0.07, 0.94))
	draw_rect(panel, Color(0.42, 0.72, 0.88, 0.78), false, 1.5)
	draw_string(ThemeDB.fallback_font, Vector2(panel.position.x + 14.0, panel.position.y + 27.0), heading, HORIZONTAL_ALIGNMENT_LEFT, panel_width - 28.0, 16, Color(0.95, 0.98, 1.0))
	draw_string(ThemeDB.fallback_font, Vector2(panel.position.x + 14.0, panel.position.y + 50.0), detail, HORIZONTAL_ALIGNMENT_LEFT, panel_width - 28.0, 11, Color(0.73, 0.82, 0.88))

func _draw_sky(width: int, height: int, horizon: float, top_colour: Color, horizon_colour: Color) -> void:
	var bands := 22
	var band_height := maxf(horizon / float(bands), 1.0)
	for index in range(bands):
		var blend := float(index) / float(maxi(1, bands - 1))
		var colour := top_colour.lerp(horizon_colour, blend)
		draw_rect(Rect2(0.0, float(index) * band_height, float(width), band_height + 1.0), colour)
	if daylight < 0.28:
		var star_colour := Color(0.85, 0.88, 0.78, (0.28 - daylight) * 2.0)
		for index in range(28):
			var x := fposmod(float(index * 113 + 27), float(width))
			var y := fposmod(float(index * 47 + 13), maxf(horizon - 10.0, 1.0))
			draw_rect(Rect2(x, y, 1.5, 1.5), star_colour)
	else:
		var sun_x := float(width) * 0.78
		var sun_y := horizon * 0.30
		var sun_radius := 9.0 + daylight * 5.0
		draw_circle(Vector2(sun_x, sun_y), sun_radius * 2.0, Color(1.0, 0.78, 0.48, 0.08))
		draw_circle(Vector2(sun_x, sun_y), sun_radius, Color(1.0, 0.86, 0.62, 0.82))
	draw_rect(Rect2(0.0, horizon - 2.0, float(width), 3.0), horizon_colour.lightened(0.08))

func _draw_ground(width: int, height: int, horizon: float, base_colour: Color) -> void:
	var bands := 38
	var start_y := int(clampf(horizon, 0.0, float(height - 1)))
	var band_height := maxf(float(height - start_y) / float(bands), 1.0)
	for index in range(bands):
		var progress := float(index) / float(maxi(1, bands - 1))
		var shade := sin(float(index) * 0.73) * 0.018
		var colour := base_colour.darkened(progress * 0.06)
		colour = Color(clampf(colour.r + shade, 0.0, 1.0), clampf(colour.g + shade, 0.0, 1.0), clampf(colour.b + shade * 0.4, 0.0, 1.0))
		var y := float(start_y) + float(index) * band_height
		draw_rect(Rect2(0.0, y, float(width), band_height + 1.0), colour)
	if procedural_textures:
		for index in range(150):
			var x := fposmod(float(index * 73 + 19), float(width))
			var y := float(start_y) + fposmod(float(index * 137 + 41), maxf(float(height - start_y), 1.0))
			var alpha := 0.06 + fposmod(float(index * 17), 9.0) * 0.009
			var speckle := Color(0.10, 0.14, 0.17, alpha) if winter_mode else Color(0.08, 0.07, 0.05, alpha)
			draw_rect(Rect2(x, y, 1.0 + fposmod(float(index), 3.0), 1.0), speckle)
	if winter_mode:
		for index in range(36):
			var x := fposmod(float(index * 97 + 31), float(width))
			var y := float(start_y) + fposmod(float(index * 59 + 13), maxf(float(height - start_y), 1.0))
			draw_rect(Rect2(x, y, 2.0 + fposmod(float(index), 3.0), 1.0), Color(0.91, 0.95, 0.98, 0.26))

func _project(point: Vector2, camera_position: Vector2, forward: Vector2, right: Vector2, focal: float, horizon: float, camera_height: float) -> Vector3:
	var relative := point - camera_position
	var depth := relative.dot(forward)
	var lateral := relative.dot(right)
	if depth <= MIN_RAY_DISTANCE:
		return Vector3(-9999.0, -9999.0, depth)
	var screen_x := float(get_viewport_rect().size.x) * 0.5 + lateral * focal / depth
	var screen_y := horizon + camera_height * focal / depth
	return Vector3(screen_x, screen_y, depth)

func _draw_road_surfaces(width: int, height: int, camera_position: Vector2, forward: Vector2, right: Vector2, focal: float, horizon: float, camera_height: float) -> void:
	var draw_queue: Array[Dictionary] = []
	for road in road_segments:
		var a: Vector2 = road["a"]
		var b: Vector2 = road["b"]
		var midpoint := (a + b) * 0.5
		if midpoint.distance_to(camera_position) > MAX_VIEW_DISTANCE:
			continue
		var direction := (b - a).normalized()
		var normal := Vector2(-direction.y, direction.x)
		var half_width := float(road["width"]) * 0.5
		var shoulder_width := half_width + 1.0
		var left_a := a + normal * shoulder_width
		var right_a := a - normal * shoulder_width
		var left_b := b + normal * shoulder_width
		var right_b := b - normal * shoulder_width
		var near_left := _project(left_a, camera_position, forward, right, focal, horizon, camera_height)
		var near_right := _project(right_a, camera_position, forward, right, focal, horizon, camera_height)
		var far_right := _project(right_b, camera_position, forward, right, focal, horizon, camera_height)
		var far_left := _project(left_b, camera_position, forward, right, focal, horizon, camera_height)
		if near_left.z <= 1.8 or near_right.z <= 1.8 or far_left.z <= 1.8 or far_right.z <= 1.8:
			continue
		if minf(minf(near_left.z, near_right.z), minf(far_left.z, far_right.z)) > MAX_VIEW_DISTANCE:
			continue
		var polygon := PackedVector2Array([
			Vector2(near_left.x, near_left.y),
			Vector2(near_right.x, near_right.y),
			Vector2(far_right.x, far_right.y),
			Vector2(far_left.x, far_left.y)
		])
		var average_depth := (near_left.z + near_right.z + far_left.z + far_right.z) * 0.25
		draw_queue.append({
			"polygon": polygon,
			"depth": average_depth,
			"shoulder": road["shoulder"],
			"colour": road["colour"],
			"width": float(road["width"]),
			"type": str(road["type"])
		})
	draw_queue.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
		return float(a["depth"]) > float(b["depth"])
	)
	for item in draw_queue:
		var polygon: PackedVector2Array = item["polygon"]
		var depth := float(item["depth"])
		var fade := clampf(1.0 - depth / 125.0, 0.24, 1.0)
		var shoulder: Color = item["shoulder"]
		var road_colour: Color = item["colour"]
		if winter_mode:
			shoulder = shoulder.lerp(Color(0.76, 0.81, 0.84), 0.48)
			road_colour = road_colour.lerp(Color(0.38, 0.43, 0.49), 0.27)
		draw_colored_polygon(polygon, _shade(shoulder, fade))
		var inner := PackedVector2Array()
		var centre := (polygon[0] + polygon[1]) * 0.5
		var far_centre := (polygon[2] + polygon[3]) * 0.5
		var scale_ratio := float(item["width"]) / (float(item["width"]) + 2.0)
		inner.append(centre.lerp(polygon[0], scale_ratio))
		inner.append(centre.lerp(polygon[1], scale_ratio))
		inner.append(far_centre.lerp(polygon[2], scale_ratio))
		inner.append(far_centre.lerp(polygon[3], scale_ratio))
		draw_colored_polygon(inner, _shade(road_colour, fade))
		if str(item["type"]) in ["primary", "secondary", "tertiary"] and depth < 40.0:
			var line_colour := _shade(Color(0.77, 0.68, 0.48, 0.55), fade)
			draw_line(inner[0].lerp(inner[1], 0.5), inner[2].lerp(inner[3], 0.5), line_colour, 1.0)

func _draw_wall_rays(width: int, height: int, camera_position: Vector2, yaw: float, forward: Vector2, right: Vector2, focal: float, horizon: float, camera_height: float) -> void:
	last_ray_hit_count = 0
	var columns := int(ceil(float(width) / RAY_STEP))
	depth_buffer.resize(columns)
	var nearby: Array[Dictionary] = []
	for wall in wall_segments:
		var a: Vector2 = wall["a"]
		var b: Vector2 = wall["b"]
		if ((a + b) * 0.5).distance_to(camera_position) <= MAX_VIEW_DISTANCE + 8.0:
			nearby.append(wall)

	for column in range(columns):
		var screen_x := float(column) * RAY_STEP
		var normalized_x := ((screen_x + RAY_STEP * 0.5) / float(width)) - 0.5
		var ray_angle := yaw + normalized_x * VIEW_FOV
		var ray_direction := Vector2.UP.rotated(ray_angle)
		var closest_distance := MAX_VIEW_DISTANCE
		var closest_u := 0.0
		var closest_wall: Dictionary = {}
		for wall in nearby:
			var a: Vector2 = wall["a"]
			var segment_vector: Vector2 = wall["b"] - a
			var denominator := ray_direction.cross(segment_vector)
			if absf(denominator) < 0.0001:
				continue
			var offset := a - camera_position
			var ray_distance := offset.cross(segment_vector) / denominator
			var segment_u := offset.cross(ray_direction) / denominator
			if ray_distance > MIN_RAY_DISTANCE and ray_distance < closest_distance and segment_u >= 0.0 and segment_u <= 1.0:
				closest_distance = ray_distance
				closest_u = segment_u
				closest_wall = wall

		var corrected_depth := MAX_VIEW_DISTANCE
		if not closest_wall.is_empty():
			last_ray_hit_count += 1
			var hit_point := camera_position + ray_direction * closest_distance
			corrected_depth = maxf((hit_point - camera_position).dot(forward), 0.15)
			var wall_height := float(closest_wall["height"])
			var wall_pixels := wall_height * focal / corrected_depth
			var foot_y := horizon + camera_height * focal / corrected_depth
			var top_y := foot_y - wall_pixels
			if displacement_mode:
				var displacement_phase := closest_u * float(closest_wall["length"]) * 3.4 + float(int(closest_wall["id"]) % 19)
				top_y += sin(displacement_phase) * 0.72 + sin(displacement_phase * 2.7) * 0.24
			var base_colour: Color = closest_wall["colour"]
			var shade := clampf(1.0 - corrected_depth / MAX_VIEW_DISTANCE * 0.82, 0.18, 1.0)
			var wall_colour := _shade(base_colour, shade)
			var tex_seed := float(int(closest_wall["id"]) % 31)
			if procedural_textures or displacement_mode:
				var bump := sin(closest_u * float(closest_wall["length"]) * 5.3 + tex_seed) * 0.035
				bump += sin(closest_u * float(closest_wall["length"]) * 17.0 + tex_seed * 0.7) * 0.015
				wall_colour = _shade(base_colour, shade * (1.0 + bump))
			if str(closest_wall["kind"]) == "fence":
				wall_colour = _shade(base_colour, shade * 0.88)
			if facade_greebles and str(closest_wall["kind"]) == "building":
				var detail_seed := fposmod(closest_u * float(closest_wall["length"]) + tex_seed, 17.0)
				if detail_seed < 0.22:
					draw_rect(Rect2(screen_x, top_y, RAY_STEP + 0.5, maxf(foot_y - top_y, 1.0)), wall_colour.darkened(0.32))
			draw_rect(Rect2(screen_x, top_y, RAY_STEP + 0.4, maxf(foot_y - top_y, 1.0)), wall_colour)
			if winter_mode:
				draw_rect(Rect2(screen_x, top_y - 1.5, RAY_STEP + 0.5, 2.0), Color(0.88, 0.92, 0.95, 0.86))
			draw_line(Vector2(screen_x, top_y), Vector2(screen_x + RAY_STEP, top_y), wall_colour.lightened(0.18), 1.0)
			if str(closest_wall["kind"]) == "building":
				_draw_facade_detail(screen_x, top_y, foot_y, wall_pixels, closest_wall, closest_u, shade)
			else:
				var rail_y := top_y + wall_pixels * 0.30
				draw_line(Vector2(screen_x, rail_y), Vector2(screen_x + RAY_STEP, rail_y), wall_colour.lightened(0.22), 1.0)
			if foot_y > horizon:
				depth_buffer[column] = corrected_depth
			else:
				depth_buffer[column] = MAX_VIEW_DISTANCE
		else:
			depth_buffer[column] = MAX_VIEW_DISTANCE

func _draw_facade_detail(screen_x: float, top_y: float, foot_y: float, wall_pixels: float, wall: Dictionary, segment_u: float, shade: float) -> void:
	if wall_pixels < 22.0:
		return
	var wall_length := float(wall["length"])
	var position_along := segment_u * wall_length
	var pattern := fposmod(position_along + float(int(wall["id"]) % 7), 5.4)
	var x_width := RAY_STEP + 0.25
	if pattern > 1.15 and pattern < 2.35:
		var window_top := top_y + wall_pixels * 0.25
		var window_height := wall_pixels * 0.28
		var interior_seed: int = absi(int(wall["id"]) + int(floor(position_along * 2.0)))
		var lit: bool = interior_mapping and interior_seed % 5 != 0
		var glass_base := Color(0.11, 0.20, 0.27)
		if lit:
			var warm := Color(1.0, 0.69, 0.34) if interior_seed % 3 == 0 else Color(0.91, 0.79, 0.57)
			glass_base = warm
			draw_rect(Rect2(screen_x - 0.5, window_top - 0.5, x_width + 1.0, window_height + 1.0), Color(1.0, 0.72, 0.36, 0.12 * shade))
		var glass := _shade(glass_base, shade * (0.98 if lit else 0.72))
		draw_rect(Rect2(screen_x, window_top, x_width, window_height), glass)
		if interior_mapping and lit:
			# Fake parallax room: back wall, floor band, furniture silhouette and curtain edges.
			var room_floor := window_top + window_height * 0.76
			draw_rect(Rect2(screen_x, window_top + window_height * 0.67, x_width, window_height * 0.12), Color(0.31, 0.20, 0.12, 0.82))
			if interior_seed % 2 == 0:
				draw_rect(Rect2(screen_x, window_top + window_height * 0.40, x_width, window_height * 0.25), Color(0.21, 0.16, 0.12, 0.78))
			draw_rect(Rect2(screen_x, window_top, maxf(x_width * 0.18, 1.0), window_height), Color(0.72, 0.60, 0.43, 0.75))
			draw_rect(Rect2(screen_x + x_width * 0.82, window_top, maxf(x_width * 0.18, 1.0), window_height), Color(0.72, 0.60, 0.43, 0.75))
			draw_line(Vector2(screen_x, room_floor), Vector2(screen_x + x_width, room_floor), Color(0.91, 0.78, 0.58, shade), 1.0)
		draw_line(Vector2(screen_x, window_top), Vector2(screen_x + x_width, window_top), Color(0.83, 0.76, 0.62, shade), 1.0)
		draw_line(Vector2(screen_x, window_top + window_height), Vector2(screen_x + x_width, window_top + window_height), Color(0.83, 0.76, 0.62, shade), 1.0)
		if facade_greebles:
			draw_line(Vector2(screen_x, window_top + window_height * 0.52), Vector2(screen_x + x_width, window_top + window_height * 0.52), Color(0.67, 0.61, 0.52, shade), 1.0)
			if interior_seed % 4 == 0:
				var ac_y := window_top + window_height + 2.0
				draw_rect(Rect2(screen_x - 1.0, ac_y, x_width + 2.0, maxf(3.0, wall_pixels * 0.035)), _shade(Color(0.49, 0.52, 0.51), shade))
				draw_line(Vector2(screen_x - 1.0, ac_y), Vector2(screen_x + x_width + 1.0, ac_y), Color(0.87, 0.88, 0.84, shade), 1.0)
	elif pattern > 3.0 and pattern < 3.45:
		var door_top := top_y + wall_pixels * 0.43
		var door_height := minf(wall_pixels * 0.56, foot_y - door_top)
		draw_rect(Rect2(screen_x, door_top, x_width, door_height), _shade(Color(0.25, 0.18, 0.13), shade))
	if facade_greebles:
		var detail_phase := fposmod(position_along + float(int(wall["id"]) % 13), 13.0)
		if detail_phase < 0.22:
			draw_rect(Rect2(screen_x, top_y + wall_pixels * 0.12, 1.5, wall_pixels * 0.88), _shade(Color(0.23, 0.25, 0.24), shade))
		elif detail_phase > 7.8 and detail_phase < 8.1 and wall_pixels > 36.0:
			var balcony_y := top_y + wall_pixels * 0.61
			draw_rect(Rect2(screen_x, balcony_y, RAY_STEP + 0.5, 3.0), _shade(Color(0.23, 0.26, 0.25), shade))
			draw_rect(Rect2(screen_x, balcony_y - 8.0, RAY_STEP + 0.5, 1.4), _shade(Color(0.33, 0.36, 0.35), shade))
	if winter_mode:
		draw_rect(Rect2(screen_x, foot_y - 1.5, x_width, 1.5), Color(0.82, 0.88, 0.91, 0.36))
	if wall_pixels > 45.0:
		var floor_line := top_y + wall_pixels * 0.68
		draw_line(Vector2(screen_x, floor_line), Vector2(screen_x + x_width, floor_line), _shade(Color(0.33, 0.30, 0.25), shade), 1.0)

func _draw_world_billboards(width: int, height: int, camera_position: Vector2, forward: Vector2, right: Vector2, focal: float, horizon: float, camera_height: float) -> void:
	var billboards: Array[Dictionary] = []
	for npc in villagers:
		if not is_instance_valid(npc):
			continue
		billboards.append({"node": npc, "position": npc.global_position, "kind": "person"})
	for car in vehicles:
		if not is_instance_valid(car):
			continue
		billboards.append({"node": car, "position": car.global_position, "kind": "car"})
	for animal in animals:
		if not is_instance_valid(animal):
			continue
		billboards.append({"node": animal, "position": animal.global_position, "kind": "animal"})
	for tree in tree_billboards:
		billboards.append({"node": null, "position": tree["position"], "kind": "tree"})
	for pole in pole_billboards:
		billboards.append({"node": null, "position": pole["position"], "kind": "pole"})
	for poi in map_data.get("pois", []):
		var point: Array = poi.get("point", [])
		if point.size() >= 2:
			billboards.append({
				"node": null,
				"position": Vector2(float(point[0]), float(point[1])),
				"kind": "poi",
				"name": str(poi.get("name", ""))
			})
	for prop in holiday_billboards:
		billboards.append({
			"node": null,
			"position": prop["position"],
			"kind": str(prop["kind"]),
			"height": float(prop.get("height", 1.0)),
			"colour": prop.get("colour", Color.WHITE)
		})

	var draw_queue: Array[Dictionary] = []
	for item in billboards:
		var position: Vector2 = item["position"]
		var relative := position - camera_position
		var depth := relative.dot(forward)
		if depth < 1.0 or depth > MAX_VIEW_DISTANCE:
			continue
		var lateral := relative.dot(right)
		var screen_x := float(width) * 0.5 + lateral * focal / depth
		if screen_x < -90.0 or screen_x > float(width) + 90.0:
			continue
		var column := clampi(int(screen_x / RAY_STEP), 0, depth_buffer.size() - 1)
		if depth > float(depth_buffer[column]) + 0.8:
			continue
		draw_queue.append({
			"source": item,
			"x": screen_x,
			"depth": depth,
			"foot_y": horizon + camera_height * focal / depth
		})
	draw_queue.sort_custom(func(a: Dictionary, b: Dictionary) -> bool:
		return float(a["depth"]) > float(b["depth"])
	)
	for entry in draw_queue:
		var source: Dictionary = entry["source"]
		var kind := str(source["kind"])
		var x := float(entry["x"])
		var depth := float(entry["depth"])
		var foot_y := float(entry["foot_y"])
		var scale_value := focal / depth
		match kind:
			"person":
				_draw_person_billboard(x, foot_y, scale_value, source["node"])
			"car":
				_draw_car_billboard(x, foot_y, scale_value, source["node"])
			"animal":
				_draw_animal_billboard(x, foot_y, scale_value, source["node"])
			"tree":
				_draw_tree_billboard(x, foot_y, scale_value)
			"pole":
				_draw_pole_billboard(x, foot_y, scale_value)
			"poi":
				_draw_poi_billboard(x, foot_y, scale_value, str(source.get("name", "")))
			"holiday_tree":
				_draw_christmas_tree_billboard(x, foot_y, scale_value)
			"gift":
				_draw_gift_billboard(x, foot_y, scale_value, source.get("colour", Color(0.68, 0.13, 0.13)))
			"yard_lamp":
				_draw_yard_lamp_billboard(x, foot_y, scale_value)
			"bench":
				_draw_bench_billboard(x, foot_y, scale_value)

func _draw_christmas_tree_billboard(x: float, foot_y: float, scale_value: float) -> void:
	var h := clampf(6.2 * scale_value, 5.0, 270.0)
	var w := h * 0.56
	var top := foot_y - h
	draw_rect(Rect2(x - w * 0.06, foot_y - h * 0.18, w * 0.12, h * 0.19), Color(0.28, 0.18, 0.11))
	var tiers := 4
	for tier in range(tiers):
		var y0 := top + h * (0.12 + float(tier) * 0.20)
		var y1 := top + h * (0.47 + float(tier) * 0.16)
		var half := w * (0.17 + float(tier) * 0.12)
		var foliage := Color(0.08, 0.30, 0.18).lightened(float(tier) * 0.035)
		draw_colored_polygon(PackedVector2Array([
			Vector2(x, y0), Vector2(x - half, y1), Vector2(x + half, y1)
		]), foliage)
		draw_line(Vector2(x - half * 0.78, y1 - h * 0.035), Vector2(x + half * 0.78, y1 - h * 0.035), Color(0.82, 0.91, 0.91, 0.88), maxf(1.0, scale_value * 0.018))
	for bulb_index in range(15):
		var progress := float(bulb_index) / 14.0
		var y := top + h * (0.25 + progress * 0.55)
		var sway := sin(progress * TAU * 2.0) * w * 0.20
		var bulb_x := x + sway
		var bulb_colour: Color = [Color(1.0, 0.35, 0.22), Color(1.0, 0.80, 0.36), Color(0.30, 0.72, 1.0), Color(0.42, 1.0, 0.62)][bulb_index % 4]
		var bulb_size := clampf(scale_value * 0.038, 1.0, 5.0)
		draw_circle(Vector2(bulb_x, y), bulb_size * 2.2, Color(bulb_colour.r, bulb_colour.g, bulb_colour.b, 0.12))
		draw_circle(Vector2(bulb_x, y), bulb_size, bulb_colour)
	var star := PackedVector2Array()
	for point_index in range(10):
		var radius := h * (0.045 if point_index % 2 == 0 else 0.020)
		var angle := -PI * 0.5 + float(point_index) * PI / 5.0
		star.append(Vector2(x, top + h * 0.045) + Vector2(cos(angle), sin(angle)) * radius)
	draw_colored_polygon(star, Color(1.0, 0.79, 0.33))
	draw_circle(Vector2(x, top + h * 0.045), h * 0.045, Color(1.0, 0.79, 0.33, 0.12))

func _draw_gift_billboard(x: float, foot_y: float, scale_value: float, colour: Color) -> void:
	var size := clampf(0.62 * scale_value, 3.0, 34.0)
	var top := foot_y - size
	draw_rect(Rect2(x - size * 0.50, top + size * 0.16, size, size * 0.78), colour)
	draw_rect(Rect2(x - size * 0.07, top + size * 0.16, size * 0.14, size * 0.78), Color(0.95, 0.81, 0.49))
	draw_rect(Rect2(x - size * 0.50, top + size * 0.42, size, size * 0.13), Color(0.95, 0.81, 0.49))
	draw_line(Vector2(x - size * 0.18, top + size * 0.16), Vector2(x, top - size * 0.05), Color(0.98, 0.87, 0.61), maxf(1.0, size * 0.055))
	draw_line(Vector2(x, top - size * 0.05), Vector2(x + size * 0.18, top + size * 0.16), Color(0.98, 0.87, 0.61), maxf(1.0, size * 0.055))

func _draw_yard_lamp_billboard(x: float, foot_y: float, scale_value: float) -> void:
	var h := clampf(4.1 * scale_value, 4.0, 170.0)
	var top := foot_y - h
	draw_rect(Rect2(x - 1.3, top + h * 0.12, 2.6, h * 0.88), Color(0.13, 0.16, 0.19))
	draw_rect(Rect2(x - h * 0.10, top, h * 0.20, maxf(3.0, h * 0.07)), Color(0.14, 0.16, 0.18))
	draw_rect(Rect2(x - h * 0.075, top + h * 0.02, h * 0.15, h * 0.08), Color(1.0, 0.76, 0.43))
	draw_circle(Vector2(x, top + h * 0.06), maxf(2.0, h * 0.08), Color(1.0, 0.72, 0.36, 0.14))

func _draw_bench_billboard(x: float, foot_y: float, scale_value: float) -> void:
	var w := clampf(1.4 * scale_value, 4.0, 54.0)
	var h := clampf(0.78 * scale_value, 3.0, 27.0)
	draw_rect(Rect2(x - w * 0.5, foot_y - h, w, h * 0.34), Color(0.34, 0.22, 0.14))
	draw_rect(Rect2(x - w * 0.5, foot_y - h * 0.56, w, h * 0.16), Color(0.26, 0.19, 0.13))
	draw_rect(Rect2(x - w * 0.37, foot_y - h * 0.42, w * 0.12, h * 0.44), Color(0.15, 0.17, 0.17))
	draw_rect(Rect2(x + w * 0.25, foot_y - h * 0.42, w * 0.12, h * 0.44), Color(0.15, 0.17, 0.17))

func _draw_person_billboard(x: float, foot_y: float, scale_value: float, node: Node) -> void:
	var coat: Color = node.get("coat_colour")
	var width := clampf(0.54 * scale_value, 2.0, 62.0)
	var height := clampf(1.72 * scale_value, 4.0, 170.0)
	var head_size := height * 0.19
	var body_top := foot_y - height * 0.75
	draw_rect(Rect2(x - width * 0.58, body_top, width * 1.16, height * 0.69), Color(0.08, 0.09, 0.08, 0.9))
	draw_rect(Rect2(x - width * 0.5, body_top, width, height * 0.64), coat)
	draw_rect(Rect2(x - width * 0.40, foot_y - height * 0.12, width * 0.30, height * 0.12), Color(0.17, 0.19, 0.18))
	draw_rect(Rect2(x + width * 0.10, foot_y - height * 0.12, width * 0.30, height * 0.12), Color(0.17, 0.19, 0.18))
	draw_rect(Rect2(x - head_size * 0.5, body_top - head_size * 0.80, head_size, head_size), Color(0.67, 0.48, 0.34))
	draw_rect(Rect2(x - head_size * 0.52, body_top - head_size * 0.88, head_size * 1.04, head_size * 0.35), Color(0.13, 0.13, 0.12))
	if scale_value > 36.0:
		var display_name := str(node.get("display_name"))
		draw_string(ThemeDB.fallback_font, Vector2(x, body_top - head_size * 1.2), display_name, HORIZONTAL_ALIGNMENT_CENTER, 130.0, 9, Color(0.97, 0.94, 0.84))

func _draw_car_billboard(x: float, foot_y: float, scale_value: float, node: Node) -> void:
	var body_colour: Color = node.get("body_colour")
	var car_width := clampf(2.0 * scale_value, 6.0, 150.0)
	var car_height := clampf(1.45 * scale_value, 4.0, 115.0)
	var top := foot_y - car_height
	draw_rect(Rect2(x - car_width * 0.56, top + car_height * 0.20, car_width * 1.12, car_height * 0.70), Color(0.035, 0.04, 0.04))
	draw_rect(Rect2(x - car_width * 0.5, top + car_height * 0.22, car_width, car_height * 0.65), body_colour)
	draw_rect(Rect2(x - car_width * 0.36, top, car_width * 0.72, car_height * 0.40), body_colour.darkened(0.12))
	draw_rect(Rect2(x - car_width * 0.29, top + car_height * 0.05, car_width * 0.58, car_height * 0.29), Color(0.09, 0.20, 0.25))
	draw_rect(Rect2(x - car_width * 0.47, top + car_height * 0.66, car_width * 0.20, car_height * 0.12), Color(0.91, 0.80, 0.54))
	draw_rect(Rect2(x + car_width * 0.27, top + car_height * 0.66, car_width * 0.20, car_height * 0.12), Color(0.91, 0.80, 0.54))

func _draw_animal_billboard(x: float, foot_y: float, scale_value: float, node: Node) -> void:
	var kind := str(node.get("animal_type"))
	var fur: Color = node.get("animal_colour")
	var animal_width := clampf(0.68 * scale_value, 2.0, 52.0)
	var animal_height := clampf(0.58 * scale_value, 2.0, 45.0)
	var top := foot_y - animal_height
	if kind == "chicken":
		draw_rect(Rect2(x - animal_width * 0.34, top + animal_height * 0.25, animal_width * 0.68, animal_height * 0.67), fur)
		draw_rect(Rect2(x - animal_width * 0.18, top, animal_width * 0.36, animal_height * 0.40), fur.lightened(0.12))
		draw_rect(Rect2(x + animal_width * 0.10, top + animal_height * 0.19, animal_width * 0.22, animal_height * 0.10), Color(0.86, 0.48, 0.14))
	else:
		draw_rect(Rect2(x - animal_width * 0.46, top + animal_height * 0.34, animal_width * 0.92, animal_height * 0.53), fur)
		draw_rect(Rect2(x - animal_width * 0.25, top, animal_width * 0.50, animal_height * 0.50), fur.lightened(0.08))
		draw_rect(Rect2(x - animal_width * 0.20, top + animal_height * 0.02, animal_width * 0.14, animal_height * 0.17), fur.darkened(0.25))
		draw_rect(Rect2(x + animal_width * 0.06, top + animal_height * 0.02, animal_width * 0.14, animal_height * 0.17), fur.darkened(0.25))

func _draw_tree_billboard(x: float, foot_y: float, scale_value: float) -> void:
	var height := clampf(4.2 * scale_value, 3.0, 220.0)
	var canopy_width := height * 0.72
	var top := foot_y - height
	draw_rect(Rect2(x - canopy_width * 0.08, foot_y - height * 0.53, canopy_width * 0.16, height * 0.55), Color(0.29, 0.20, 0.13))
	draw_rect(Rect2(x - canopy_width * 0.50, top + height * 0.15, canopy_width, height * 0.48), Color(0.12, 0.29, 0.16))
	draw_rect(Rect2(x - canopy_width * 0.34, top, canopy_width * 0.68, height * 0.39), Color(0.20, 0.38, 0.20))

func _draw_pole_billboard(x: float, foot_y: float, scale_value: float) -> void:
	var pole_height := clampf(7.0 * scale_value, 3.0, 250.0)
	var pole_width := clampf(scale_value * 0.12, 1.0, 8.0)
	var top := foot_y - pole_height
	draw_rect(Rect2(x - pole_width * 0.5, top, pole_width, pole_height), Color(0.42, 0.39, 0.31))
	draw_rect(Rect2(x - pole_width * 2.2, top + pole_height * 0.08, pole_width * 4.4, pole_width * 0.65), Color(0.39, 0.37, 0.32))

func _draw_poi_billboard(x: float, foot_y: float, scale_value: float, label: String) -> void:
	var h := clampf(1.8 * scale_value, 4.0, 65.0)
	draw_rect(Rect2(x - h * 0.42, foot_y - h, h * 0.84, h * 0.76), Color(0.12, 0.24, 0.20))
	draw_rect(Rect2(x - h * 0.34, foot_y - h * 0.90, h * 0.68, h * 0.56), Color(0.77, 0.72, 0.56))
	if not label.is_empty() and scale_value > 18.0:
		draw_string(ThemeDB.fallback_font, Vector2(x, foot_y - h * 1.08), label, HORIZONTAL_ALIGNMENT_CENTER, 100.0, 9, Color(0.96, 0.92, 0.80))

func _draw_volumetric_lights(width: int, camera_position: Vector2, forward: Vector2, right: Vector2, focal: float, horizon: float, camera_height: float) -> void:
	if not blue_hour_mode and daylight > 0.5:
		return
	for light in holiday_lights:
		var position: Vector2 = light["position"]
		var relative := position - camera_position
		var depth := relative.dot(forward)
		if depth < 1.5 or depth > MAX_VIEW_DISTANCE * 0.72:
			continue
		var lateral := relative.dot(right)
		var x := float(width) * 0.5 + lateral * focal / depth
		if x < -50.0 or x > float(width) + 50.0:
			continue
		var foot_y := horizon + camera_height * focal / depth
		var top_y := foot_y - float(light["height"]) * focal / depth
		var colour: Color = light["colour"]
		var beam_width := clampf(float(light.get("radius", 20.0)) * focal / depth, 4.0, 95.0)
		# Layered translucent cones approximate volumetric scattering in this 2D renderer.
		draw_colored_polygon(PackedVector2Array([
			Vector2(x - 2.0, top_y),
			Vector2(x + 2.0, top_y),
			Vector2(x + beam_width, foot_y + 18.0),
			Vector2(x - beam_width, foot_y + 18.0)
		]), Color(colour.r, colour.g, colour.b, 0.035))
		draw_colored_polygon(PackedVector2Array([
			Vector2(x - 1.0, top_y),
			Vector2(x + 1.0, top_y),
			Vector2(x + beam_width * 0.42, foot_y + 10.0),
			Vector2(x - beam_width * 0.42, foot_y + 10.0)
		]), Color(colour.r, colour.g, colour.b, 0.045))
		var glow := clampf(6.0 * focal / depth, 2.0, 24.0)
		draw_circle(Vector2(x, top_y), glow * 2.4, Color(colour.r, colour.g, colour.b, 0.055))
		draw_circle(Vector2(x, top_y), glow * 0.70, Color(colour.r, colour.g, colour.b, 0.78))

func _draw_garlands(width: int, camera_position: Vector2, forward: Vector2, right: Vector2, focal: float, horizon: float, camera_height: float) -> void:
	for garland in holiday_garlands:
		var a: Vector2 = garland["a"]
		var b: Vector2 = garland["b"]
		var relative_a := a - camera_position
		var relative_b := b - camera_position
		var depth_a := relative_a.dot(forward)
		var depth_b := relative_b.dot(forward)
		if depth_a < 1.5 or depth_b < 1.5 or depth_a > MAX_VIEW_DISTANCE or depth_b > MAX_VIEW_DISTANCE:
			continue
		var x_a := float(width) * 0.5 + relative_a.dot(right) * focal / depth_a
		var x_b := float(width) * 0.5 + relative_b.dot(right) * focal / depth_b
		var y_a := horizon + camera_height * focal / depth_a - float(garland["height"]) * focal / depth_a
		var y_b := horizon + camera_height * focal / depth_b - float(garland["height"]) * focal / depth_b
		if maxf(x_a, x_b) < -30.0 or minf(x_a, x_b) > float(width) + 30.0:
			continue
		var mid := Vector2((x_a + x_b) * 0.5, (y_a + y_b) * 0.5 + absf(x_b - x_a) * 0.045)
		draw_line(Vector2(x_a, y_a), mid, Color(0.10, 0.12, 0.12), 1.4)
		draw_line(mid, Vector2(x_b, y_b), Color(0.10, 0.12, 0.12), 1.4)
		var bulbs := int(garland.get("bulbs", 12))
		for bulb_index in range(bulbs):
			var t := float(bulb_index + 1) / float(bulbs + 1)
			var point := Vector2(x_a, y_a).lerp(Vector2(x_b, y_b), t)
			point.y += sin(t * PI) * absf(x_b - x_a) * 0.045
			var colour: Color = [Color(1.0, 0.43, 0.25), Color(1.0, 0.82, 0.42), Color(0.35, 0.72, 1.0), Color(0.48, 1.0, 0.62)][bulb_index % 4]
			draw_circle(point, 3.2, Color(colour.r, colour.g, colour.b, 0.16))
			draw_circle(point, 1.35, colour)

func _draw_distant_landmarks(width: int, height: int, camera_position: Vector2, forward: Vector2, right: Vector2, focal: float, horizon: float, camera_height: float) -> void:
	var mountain_line := PackedVector2Array()
	for index in range(13):
		var x := float(index) * float(width) / 12.0
		var y := horizon - 9.0 - fposmod(float(index * 31 + 11), 23.0)
		mountain_line.append(Vector2(x, y))
	draw_colored_polygon(PackedVector2Array([
		Vector2(0.0, horizon + 1.0),
		Vector2(0.0, mountain_line[0].y),
		mountain_line[0], mountain_line[1], mountain_line[2], mountain_line[3],
		mountain_line[4], mountain_line[5], mountain_line[6], mountain_line[7],
		mountain_line[8], mountain_line[9], mountain_line[10], mountain_line[11],
		mountain_line[12], Vector2(float(width), horizon + 1.0)
	]), Color(0.34, 0.42, 0.36, 0.72).lerp(Color(0.07, 0.11, 0.14, 0.90), 1.0 - daylight))

func _draw_weather(width: int, height: int) -> void:
	if weather == "Дождь":
		var streaks := 70 if graphics_quality == "Высокое" else 34
		for index in range(streaks):
			var x := fposmod(float(index * 83 + int(flicker * 170.0)), float(width))
			var y := fposmod(float(index * 131 + int(flicker * 320.0)), float(height))
			draw_line(Vector2(x, y), Vector2(x - 4.0, y + 11.0), Color(0.68, 0.78, 0.83, 0.50), 1.0)
	elif winter_mode and weather == "Снег":
		var flakes := 96 if graphics_quality == "Высокое" else 48
		for index in range(flakes):
			var drift := flicker * (9.0 + float(index % 7) * 2.2)
			var x := fposmod(float(index * 79 + 23) + drift, float(width))
			var y := fposmod(float(index * 137 + 11) + flicker * (17.0 + float(index % 5) * 4.0), float(height))
			var size := 1.0 + fposmod(float(index * 3), 2.6)
			var alpha := 0.32 + fposmod(float(index * 7), 5.0) * 0.08
			draw_circle(Vector2(x, y), size, Color(0.91, 0.95, 1.0, alpha))

func _draw_first_person_overlay(width: int, height: int, in_vehicle: bool) -> void:
	var centre := Vector2(float(width) * 0.5, float(height) * 0.5)
	var cross_colour := Color(0.93, 0.93, 0.83, 0.68)
	draw_line(centre + Vector2(-7.0, 0.0), centre + Vector2(-2.0, 0.0), cross_colour, 1.0)
	draw_line(centre + Vector2(2.0, 0.0), centre + Vector2(7.0, 0.0), cross_colour, 1.0)
	draw_line(centre + Vector2(0.0, -7.0), centre + Vector2(0.0, -2.0), cross_colour, 1.0)
	draw_line(centre + Vector2(0.0, 2.0), centre + Vector2(0.0, 7.0), cross_colour, 1.0)
	if in_vehicle:
		var dashboard_top := float(height) * 0.84
		draw_colored_polygon(PackedVector2Array([
			Vector2(0.0, float(height)), Vector2(0.0, dashboard_top + 14.0),
			Vector2(float(width) * 0.28, dashboard_top), Vector2(float(width) * 0.72, dashboard_top),
			Vector2(float(width), dashboard_top + 14.0), Vector2(float(width), float(height))
		]), Color(0.08, 0.10, 0.10))
		draw_arc(Vector2(float(width) * 0.5, float(height) * 1.04), float(width) * 0.14, PI, TAU, 28, Color(0.28, 0.30, 0.28), 8.0)
	else:
		var sleeve := Color(0.12, 0.22, 0.23)
		draw_colored_polygon(PackedVector2Array([
			Vector2(float(width) * 0.68, float(height)),
			Vector2(float(width) * 0.74, float(height) * 0.92),
			Vector2(float(width) * 0.84, float(height) * 0.90),
			Vector2(float(width) * 0.91, float(height)),
		]), sleeve)
		draw_colored_polygon(PackedVector2Array([
			Vector2(float(width) * 0.78, float(height)),
			Vector2(float(width) * 0.81, float(height) * 0.91),
			Vector2(float(width) * 0.86, float(height) * 0.90),
			Vector2(float(width) * 0.90, float(height)),
		]), Color(0.66, 0.47, 0.34))

func _shade(colour: Color, amount: float) -> Color:
	var safe := clampf(amount, 0.0, 1.0)
	var night_tint := Color(0.44, 0.51, 0.70).lerp(Color.WHITE, daylight)
	return Color(colour.r * safe * night_tint.r, colour.g * safe * night_tint.g, colour.b * safe * night_tint.b, colour.a)
