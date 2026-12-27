extends Node2D

const WORLD_SCALE := 8.0
var map_data: Dictionary = {}
var daylight := 0.78
var weather := "Ясно"
var graphics_quality := "Баланс"
var tree_points: Array[Vector2] = []
var road_name_font: Font
var poi_font: Font

func configure(data: Dictionary) -> void:
	map_data = data
	_build_tree_points()
	queue_redraw()

func set_environment(day_value: float, weather_value: String, quality: String) -> void:
	daylight = clampf(day_value, 0.12, 1.0)
	weather = weather_value
	graphics_quality = quality
	queue_redraw()

func _world_point(point: Array) -> Vector2:
	return Vector2(float(point[0]) * WORLD_SCALE, float(point[1]) * WORLD_SCALE)

func _draw() -> void:
	var land := Color(0.39, 0.46, 0.30).lerp(Color(0.20, 0.25, 0.24), 1.0 - daylight)
	draw_rect(Rect2(Vector2(-9000.0, -9000.0), Vector2(18000.0, 18000.0)), land, true)

	_draw_landcover()
	_draw_fields_and_tree_lines()
	_draw_roads()
	_draw_waterways()
	_draw_buildings()
	_draw_barriers()
	_draw_poi_markers()
	_draw_weather_overlay()

func _draw_landcover() -> void:
	for area in map_data.get("landcover", []):
		var raw: Array = area.get("points", [])
		if raw.size() < 3:
			continue
		var polygon := PackedVector2Array()
		for value in raw:
			polygon.append(Vector2(float(value[0]), float(value[1])) * WORLD_SCALE)
		var kind := str(area.get("type", ""))
		var colour := Color(0.37, 0.43, 0.28)
		match kind:
			"residential":
				colour = Color(0.43, 0.43, 0.34)
			"wood", "forest":
				colour = Color(0.20, 0.34, 0.21)
			"grass", "meadow", "grassland":
				colour = Color(0.40, 0.49, 0.31)
			"farmyard", "farmland":
				colour = Color(0.48, 0.43, 0.30)
			"garden", "orchard":
				colour = Color(0.31, 0.44, 0.25)
			"water", "wetland":
				colour = Color(0.19, 0.38, 0.43)
			"industrial", "commercial":
				colour = Color(0.40, 0.40, 0.36)
		draw_colored_polygon(polygon, colour)
		draw_polyline(_closed_polygon(polygon), colour.lightened(0.10), 1.3, true)

func _draw_fields_and_tree_lines() -> void:
	for point in tree_points:
		draw_circle(point + Vector2(3.0, 4.0), 8.0, Color(0.04, 0.07, 0.04, 0.22))
		draw_circle(point, 7.5, Color(0.11, 0.27, 0.15))
		draw_circle(point + Vector2(-2.0, -2.0), 4.3, Color(0.26, 0.42, 0.22))
	for row in map_data.get("tree_rows", []):
		var points: Array = row.get("points", [])
		if points.size() < 2:
			continue
		var line := PackedVector2Array()
		for value in points:
			line.append(Vector2(float(value[0]), float(value[1])) * WORLD_SCALE)
		draw_polyline(line, Color(0.20, 0.36, 0.18), 13.0, true)

func _build_tree_points() -> void:
	tree_points.clear()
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
			var p := Vector2(float(value[0]), float(value[1]))
			polygon.append(p)
			min_x = minf(min_x, p.x)
			max_x = maxf(max_x, p.x)
			min_y = minf(min_y, p.y)
			max_y = maxf(max_y, p.y)
		var seed_value := int(area.get("id", 1)) % 13
		var y := min_y + float(seed_value) * 0.7
		while y <= max_y and tree_points.size() < 140:
			var x := min_x + float((seed_value * 3) % 9)
			while x <= max_x and tree_points.size() < 140:
				var candidate := Vector2(x, y)
				if Geometry2D.is_point_in_polygon(candidate, polygon):
					tree_points.append(candidate * WORLD_SCALE)
				x += 5.2
			y += 5.2

func _draw_roads() -> void:
	var roads: Array = map_data.get("roads", [])
	for road in roads:
		var raw: Array = road.get("points", [])
		if raw.size() < 2:
			continue
		var kind := str(road.get("type", "residential"))
		var surface := str(road.get("surface", "")).to_lower()
		var width_m := _road_width(kind, road.get("width", ""))
		var points := PackedVector2Array()
		for value in raw:
			points.append(Vector2(float(value[0]), float(value[1])) * WORLD_SCALE)
		var casing_colour := Color(0.68, 0.63, 0.49)
		var road_colour := Color(0.34, 0.34, 0.31)
		if surface in ["gravel", "unpaved", "dirt", "earth", "ground", "compacted"] or (kind == "service" and surface.is_empty()):
			road_colour = Color(0.51, 0.42, 0.28)
			casing_colour = Color(0.66, 0.58, 0.42)
		elif kind in ["track", "path", "footway"]:
			road_colour = Color(0.55, 0.48, 0.34)
			casing_colour = Color(0.62, 0.55, 0.39)
		draw_polyline(points, casing_colour, width_m * WORLD_SCALE + 5.0, true)
		draw_polyline(points, road_colour, width_m * WORLD_SCALE, true)
		if kind in ["primary", "tertiary"]:
			draw_polyline(points, road_colour.lightened(0.08), maxf(width_m * WORLD_SCALE - 4.0, 2.0), true)
		_draw_road_label(road, points)

func _road_width(kind: String, width_value: Variant) -> float:
	var parsed := str(width_value).to_lower().replace("m", "").strip_edges().to_float()
	if parsed >= 1.5 and parsed <= 18.0:
		return parsed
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

func _draw_road_label(road: Dictionary, points: PackedVector2Array) -> void:
	var name := str(road.get("name", "")).strip_edges()
	if name.is_empty() or points.size() < 2:
		return
	var longest := -1.0
	var middle := Vector2.ZERO
	for index in range(points.size() - 1):
		var length := points[index].distance_to(points[index + 1])
		if length > longest:
			longest = length
			middle = points[index].lerp(points[index + 1], 0.5)
	if longest < 260.0:
		return
	var font := ThemeDB.fallback_font
	draw_string(font, middle + Vector2(2.0, -10.0), name, HORIZONTAL_ALIGNMENT_CENTER, -1, 21, Color(0.94, 0.89, 0.74, 0.95))

func _draw_waterways() -> void:
	for water in map_data.get("waterways", []):
		var raw: Array = water.get("points", [])
		if raw.size() < 2:
			continue
		var points := PackedVector2Array()
		for value in raw:
			points.append(Vector2(float(value[0]), float(value[1])) * WORLD_SCALE)
		draw_polyline(points, Color(0.21, 0.44, 0.52), 12.0, true)
		draw_polyline(points, Color(0.34, 0.61, 0.69), 5.0, true)

func _draw_buildings() -> void:
	var buildings: Array = map_data.get("buildings", [])
	for building in buildings:
		var raw: Array = building.get("points", [])
		if raw.size() < 3:
			continue
		var polygon := PackedVector2Array()
		var centre := Vector2.ZERO
		for value in raw:
			var p := Vector2(float(value[0]), float(value[1])) * WORLD_SCALE
			polygon.append(p)
			centre += p
		centre /= float(polygon.size())
		var tags: Dictionary = building.get("tags", {})
		var kind := str(building.get("type", "yes"))
		var fill := Color(0.69, 0.62, 0.50)
		var roof := Color(0.39, 0.27, 0.22)
		if kind in ["school", "retail"]:
			fill = Color(0.72, 0.68, 0.57)
			roof = Color(0.30, 0.29, 0.25)
		elif kind in ["greenhouse"]:
			fill = Color(0.48, 0.62, 0.51)
			roof = Color(0.30, 0.45, 0.37)
		elif kind in ["garage", "shed"]:
			fill = Color(0.58, 0.54, 0.45)
			roof = Color(0.32, 0.30, 0.26)
		if str(tags.get("amenity", "")) == "place_of_worship":
			fill = Color(0.80, 0.77, 0.67)
			roof = Color(0.19, 0.35, 0.23)
		var shadow := PackedVector2Array()
		for p in polygon:
			shadow.append(p + Vector2(5.0, 7.0))
		draw_colored_polygon(shadow, Color(0.05, 0.07, 0.05, 0.25))
		draw_colored_polygon(polygon, fill)
		draw_polyline(_closed_polygon(polygon), Color(0.18, 0.19, 0.17), 2.2, true)
		_draw_roof_detail(polygon, centre, roof)
		var house_number := str(tags.get("addr:housenumber", ""))
		if not house_number.is_empty():
			draw_string(ThemeDB.fallback_font, centre + Vector2(-8.0, 4.0), house_number, HORIZONTAL_ALIGNMENT_CENTER, 40.0, 13, Color(0.98, 0.92, 0.77))

func _draw_roof_detail(polygon: PackedVector2Array, centre: Vector2, roof_colour: Color) -> void:
	var bounds := Rect2(polygon[0], Vector2.ZERO)
	for point in polygon:
		bounds = bounds.expand(point)
	var ridge_colour := roof_colour.lightened(0.14)
	draw_colored_polygon(polygon, roof_colour)
	if bounds.size.x > bounds.size.y:
		draw_line(Vector2(bounds.position.x + 5.0, centre.y), Vector2(bounds.end.x - 5.0, centre.y), ridge_colour, 2.0)
	else:
		draw_line(Vector2(centre.x, bounds.position.y + 5.0), Vector2(centre.x, bounds.end.y - 5.0), ridge_colour, 2.0)
	draw_line(polygon[0], polygon[1], roof_colour.lightened(0.20), 1.0)

func _draw_barriers() -> void:
	for barrier in map_data.get("barriers", []):
		var raw: Array = barrier.get("points", [])
		if raw.size() < 2:
			continue
		var points := PackedVector2Array()
		for value in raw:
			points.append(Vector2(float(value[0]), float(value[1])) * WORLD_SCALE)
		var colour := Color(0.27, 0.30, 0.27)
		var thickness := 5.0
		if str(barrier.get("type", "")) == "fence":
			colour = Color(0.32, 0.36, 0.34)
			thickness = 4.0
		if int(barrier.get("id", 0)) == 1332834768 and points.size() >= 3:
			# The OSM service-lane endpoint meets this school fence within ~6m.
			# Leave a 4m opening at the mapped access point, with gate posts on both sides.
			var metres := PackedVector2Array()
			for value in raw:
				metres.append(Vector2(float(value[0]), float(value[1])))
				var gate_along := _distance_on_line(metres, Vector2(-585.55, 65.21))
			var walked := 0.0
			for index in range(metres.size() - 1):
				var a := metres[index]
				var b := metres[index + 1]
				var length := a.distance_to(b)
				var cuts: Array[float] = [0.0, length]
				for edge in [gate_along - 2.0, gate_along + 2.0]:
					if edge > walked and edge < walked + length:
						cuts.append(edge - walked)
				cuts.sort()
				for cut_index in range(cuts.size() - 1):
					var mid := walked + (float(cuts[cut_index]) + float(cuts[cut_index + 1])) * 0.5
					if absf(mid - gate_along) < 2.0:
						continue
					var from_point := a.lerp(b, float(cuts[cut_index]) / maxf(length, 0.01)) * WORLD_SCALE
					var to_point := a.lerp(b, float(cuts[cut_index + 1]) / maxf(length, 0.01)) * WORLD_SCALE
					draw_line(from_point, to_point, colour, thickness, true)
				walked += length
			var gate_center := Vector2(-585.55, 59.0) * WORLD_SCALE
			draw_circle(gate_center + Vector2(-15.0, 0.0), 4.0, colour.lightened(0.22))
			draw_circle(gate_center + Vector2(15.0, 0.0), 4.0, colour.lightened(0.22))
		else:
			draw_polyline(points, colour, thickness, true)
		for point in points:
			draw_circle(point, 2.2, colour.lightened(0.18))

func _draw_poi_markers() -> void:
	for poi in map_data.get("pois", []):
		var point: Array = poi.get("point", [])
		if point.size() < 2:
			continue
		var position := Vector2(float(point[0]), float(point[1])) * WORLD_SCALE
		var kind := str(poi.get("type", ""))
		var colour := Color(0.82, 0.72, 0.48)
		var label := str(poi.get("name", ""))
		match kind:
			"place_of_worship":
				colour = Color(0.83, 0.76, 0.53)
				if label.is_empty():
					label = "Мечеть"
			"school":
				colour = Color(0.49, 0.66, 0.76)
				if label.is_empty():
					label = "Школа"
			"community_centre":
				colour = Color(0.79, 0.57, 0.40)
				label = "Дом культуры"
			"fuel":
				colour = Color(0.72, 0.40, 0.35)
				label = "АЗС"
			"shelter":
				colour = Color(0.61, 0.63, 0.56)
				label = "Остановка"
			"outpost":
				colour = Color(0.43, 0.68, 0.54)
				if label.is_empty():
					label = "Пункт выдачи"
		draw_circle(position, 12.0, Color(0.04, 0.06, 0.05, 0.34))
		draw_circle(position, 8.0, colour)
		draw_arc(position, 10.0, 0.0, TAU, 28, Color(0.96, 0.92, 0.81), 1.6, true)
		if not label.is_empty():
			draw_string(ThemeDB.fallback_font, position + Vector2(13.0, 5.0), label, HORIZONTAL_ALIGNMENT_LEFT, 240.0, 17, Color(0.97, 0.92, 0.78))

func _draw_weather_overlay() -> void:
	if weather == "Дождь":
		var viewport := get_viewport_rect()
		var camera := get_viewport().get_camera_2d()
		if camera:
			var centre := camera.global_position
			var extents := viewport.size / camera.zoom * 0.5
			for i in range(90 if graphics_quality == "Высокое" else 42):
				var x := fposmod(float(i * 83 + 17), extents.x * 2.0) - extents.x
				var y := fposmod(float(i * 131 + 31), extents.y * 2.0) - extents.y
				draw_line(centre + Vector2(x, y), centre + Vector2(x - 5.0, y + 15.0), Color(0.67, 0.78, 0.84, 0.48), 1.5)

func _distance_on_line(points: PackedVector2Array, target: Vector2) -> float:
	var best_distance := INF
	var best_along := 0.0
	var walked := 0.0
	for index in range(points.size() - 1):
		var a := points[index]
		var b := points[index + 1]
		var segment := b - a
		var length_sq := segment.length_squared()
		if length_sq < 0.001:
			continue
		var t := clampf((target - a).dot(segment) / length_sq, 0.0, 1.0)
		var projected := a + segment * t
		var distance := projected.distance_to(target)
		if distance < best_distance:
			best_distance = distance
			best_along = walked + sqrt(length_sq) * t
		walked += sqrt(length_sq)
	return best_along

func _closed_polygon(points: PackedVector2Array) -> PackedVector2Array:
	var result := points.duplicate()
	if not result.is_empty():
		result.append(result[0])
	return result
