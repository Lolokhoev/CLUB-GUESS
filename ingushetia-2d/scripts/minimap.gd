extends Control

var player: Node2D
var map_data: Dictionary = {}
var full_map := false
var last_player_position := Vector2.INF
var redraw_timer := 0.0

func configure(player_node: Node2D, data: Dictionary) -> void:
	player = player_node
	map_data = data
	queue_redraw()

func set_full_map(value: bool) -> void:
	full_map = value
	queue_redraw()

func _process(delta: float) -> void:
	redraw_timer += delta
	if redraw_timer < 0.12:
		return
	redraw_timer = 0.0
	if player == null or player.global_position.distance_squared_to(last_player_position) > 16.0:
		if player:
			last_player_position = player.global_position
		queue_redraw()

func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), Color(0.035, 0.055, 0.05, 0.94), true)
	draw_rect(Rect2(Vector2.ZERO, size), Color(0.78, 0.83, 0.73, 0.60), false, 1.5)
	if map_data.is_empty():
		return

	var centre_screen := size * 0.5
	var player_position := Vector2.ZERO
	if player:
		player_position = player.global_position

	var centre_map := player_position
	var radius := 220.0
	var scale_value: float
	if full_map:
		var bounds: Dictionary = map_data.get("local_bounds", {})
		var min_x := float(bounds.get("min_x", -900))
		var max_x := float(bounds.get("max_x", 900))
		var min_z := float(bounds.get("min_z", -950))
		var max_z := float(bounds.get("max_z", 950))
		centre_map = Vector2((min_x + max_x) * 0.5, (min_z + max_z) * 0.5)
		scale_value = minf(size.x / maxf(max_x - min_x, 1.0), size.y / maxf(max_z - min_z, 1.0)) * 0.90
	else:
		scale_value = minf(size.x, size.y) * 0.46 / radius

	var transform_point := func(point: Vector2) -> Vector2:
		return centre_screen + (point - centre_map) * scale_value

	# Buildings are kept small but distinct from the street surface.
	for building in map_data.get("buildings", []):
		var raw: Array = building.get("points", [])
		if raw.size() < 3:
			continue
		var polygon := PackedVector2Array()
		var visible := false
		for value in raw:
			var p := Vector2(float(value[0]), float(value[1]))
			if full_map or p.distance_to(centre_map) < radius * 1.5:
				visible = true
			polygon.append(transform_point.call(p))
		if visible:
			draw_colored_polygon(polygon, Color(0.72, 0.72, 0.64, 0.52))
			var outline := polygon.duplicate()
			outline.append(outline[0])
			draw_polyline(outline, Color(0.88, 0.89, 0.80, 0.58), 0.8, true)

	for road in map_data.get("roads", []):
		var raw: Array = road.get("points", [])
		if raw.size() < 2:
			continue
		var points := PackedVector2Array()
		for value in raw:
			var p := Vector2(float(value[0]), float(value[1]))
			if full_map or p.distance_to(centre_map) <= radius * 1.8:
				points.append(transform_point.call(p))
		if points.size() < 2:
			continue
		var kind := str(road.get("type", "residential"))
		var colour := Color(0.67, 0.71, 0.62, 0.95)
		var width := 1.5
		if kind in ["primary", "secondary", "tertiary"]:
			colour = Color(0.96, 0.75, 0.44, 1.0)
			width = 2.4
		elif kind in ["service", "track"]:
			colour = Color(0.64, 0.54, 0.37, 0.88)
			width = 1.2
		draw_polyline(points, colour, width, true)

	for poi in map_data.get("pois", []):
		var point: Array = poi.get("point", [])
		if point.size() < 2:
			continue
		var p := Vector2(float(point[0]), float(point[1]))
		if not full_map and p.distance_to(centre_map) > radius:
			continue
		draw_circle(transform_point.call(p), 3.2 if full_map else 4.0, Color(0.95, 0.77, 0.44))

	if player:
		var player_screen: Vector2 = transform_point.call(player_position)
		draw_circle(player_screen, 5.5, Color(0.24, 0.76, 0.92))
		draw_arc(player_screen, 8.0, 0.0, TAU, 28, Color(0.95, 0.97, 0.91), 1.4, true)
		var yaw := float(player.call("get_camera_yaw"))
		var forward := Vector2.UP.rotated(yaw)
		var side := Vector2.RIGHT.rotated(yaw)
		var tip := player_screen + forward * 17.0
		var left := player_screen - forward * 5.0 - side * 5.0
		var right_point := player_screen - forward * 5.0 + side * 5.0
		draw_colored_polygon(PackedVector2Array([tip, left, right_point]), Color(0.24, 0.76, 0.92))

	var title := "КАРТА СЕЛА" if full_map else "НОВЫЙ РЕДАНТ"
	draw_string(ThemeDB.fallback_font, Vector2(9.0, 19.0), title, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(0.96, 0.94, 0.84))
