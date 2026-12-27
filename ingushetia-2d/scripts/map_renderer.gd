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
var flicker := 0.0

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
	print("First-person map renderer: walls=", wall_segments.size(), ", road strips=", road_segments.size(), ", mapped poles=", pole_billboards.size())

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
	_draw_sky(width, height, horizon, sky_top, sky_horizon)
	_draw_ground(width, height, horizon, ground_colour)
	_draw_road_surfaces(width, height, player_position, forward, right, focal, horizon, camera_height)
	_draw_distant_landmarks(width, height, player_position, forward, right, focal, horizon, camera_height)
	_draw_wall_rays(width, height, player_position, yaw, forward, right, focal, horizon, camera_height)
	_draw_world_billboards(width, height, player_position, forward, right, focal, horizon, camera_height)
	_draw_weather(width, height)
	_draw_first_person_overlay(width, height, in_vehicle)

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
			var hit_point := camera_position + ray_direction * closest_distance
			corrected_depth = maxf((hit_point - camera_position).dot(forward), 0.15)
			var wall_height := float(closest_wall["height"])
			var wall_pixels := wall_height * focal / corrected_depth
			var foot_y := horizon + camera_height * focal / corrected_depth
			var top_y := foot_y - wall_pixels
			var base_colour: Color = closest_wall["colour"]
			var shade := clampf(1.0 - corrected_depth / MAX_VIEW_DISTANCE * 0.82, 0.18, 1.0)
			var wall_colour := _shade(base_colour, shade)
			if str(closest_wall["kind"]) == "fence":
				wall_colour = _shade(base_colour, shade * 0.88)
			draw_rect(Rect2(screen_x, top_y, RAY_STEP + 0.4, maxf(foot_y - top_y, 1.0)), wall_colour)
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
		var glass := _shade(Color(0.13, 0.23, 0.27), shade * 0.88)
		draw_rect(Rect2(screen_x, window_top, x_width, window_height), glass)
		draw_line(Vector2(screen_x, window_top), Vector2(screen_x + x_width, window_top), Color(0.83, 0.76, 0.62, shade), 1.0)
		draw_line(Vector2(screen_x, window_top + window_height), Vector2(screen_x + x_width, window_top + window_height), Color(0.83, 0.76, 0.62, shade), 1.0)
	elif pattern > 3.0 and pattern < 3.45:
		var door_top := top_y + wall_pixels * 0.43
		var door_height := minf(wall_pixels * 0.56, foot_y - door_top)
		draw_rect(Rect2(screen_x, door_top, x_width, door_height), _shade(Color(0.25, 0.18, 0.13), shade))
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
