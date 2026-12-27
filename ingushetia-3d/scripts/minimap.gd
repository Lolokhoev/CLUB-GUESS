extends Control

@export var player_path: NodePath
@export var radius_m: float = 190.0

var player: Node3D
var road_sections: Array = []
var building_footprints: Array = []
var points_of_interest: Array = []
var last_position := Vector3.INF
var last_rotation := INF

func configure(player_node: Node3D, roads: Array, buildings: Array = [], pois: Array = []) -> void:
	player = player_node
	road_sections = roads
	building_footprints = buildings
	points_of_interest = pois
	queue_redraw()

func _ready() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	queue_redraw()

func _process(_delta: float) -> void:
	if player == null:
		player = get_node_or_null(player_path) as Node3D
	if player == null:
		return
	if player.global_position.distance_squared_to(last_position) > 0.5 or absf(player.rotation.y - last_rotation) > 0.01:
		last_position = player.global_position
		last_rotation = player.rotation.y
		queue_redraw()

func _map_point(point: Vector2, centre: Vector2, scale_value: float, player_x: float, player_z: float) -> Vector2:
	return centre + Vector2(point.x - player_x, point.y - player_z) * scale_value

func _draw() -> void:
	var panel := Rect2(Vector2.ZERO, size)
	draw_rect(panel, Color(0.025, 0.045, 0.043, 0.90), true)
	draw_rect(panel, Color(0.79, 0.86, 0.78, 0.42), false, 1.4)

	var centre := size * 0.5
	var scale_value := minf(size.x, size.y) * 0.42 / maxf(radius_m, 1.0)
	var player_x := 0.0
	var player_z := 0.0
	if player:
		player_x = player.global_position.x
		player_z = player.global_position.z

	# Building plots are drawn first, so streets stay readable on top.
	for building in building_footprints:
		var raw_points: Array = building.get("points", [])
		if raw_points.size() < 3:
			continue
		var polygon := PackedVector2Array()
		var visible := false
		for point in raw_points:
			var local := Vector2(float(point[0]) - player_x, float(point[1]) - player_z)
			if local.length() <= radius_m * 1.55:
				visible = true
			polygon.append(centre + local * scale_value)
		if visible:
			draw_colored_polygon(polygon, Color(0.70, 0.73, 0.65, 0.28))
			polygon.append(polygon[0])
			draw_polyline(polygon, Color(0.85, 0.88, 0.80, 0.40), 0.65, true)

	for road in road_sections:
		var points: Array = road.get("points", [])
		if points.size() < 2:
			continue
		var road_type := str(road.get("type", "residential"))
		var road_colour := Color(0.70, 0.75, 0.67, 0.90)
		var road_width := 1.5
		if road_type in ["primary", "secondary", "tertiary"]:
			road_colour = Color(0.97, 0.78, 0.46, 1.0)
			road_width = 2.6
		elif road_type in ["track", "path", "footway"]:
			road_colour = Color(0.52, 0.55, 0.46, 0.66)
			road_width = 1.0

		var screen_points := PackedVector2Array()
		for value in points:
			var local := Vector2(float(value[0]) - player_x, float(value[1]) - player_z)
			if local.length() <= radius_m * 1.8:
				screen_points.append(centre + local * scale_value)
		if screen_points.size() >= 2:
			draw_polyline(screen_points, road_colour, road_width, true)

	# Named places get a small marker on the minimap.
	for poi in points_of_interest:
		var point: Array = poi.get("point", [])
		var name := str(poi.get("name", ""))
		if point.size() < 2 or name.is_empty():
			continue
		var world_point := Vector2(float(point[0]), float(point[1]))
		if world_point.distance_to(Vector2(player_x, player_z)) > radius_m:
			continue
		var screen_point := _map_point(world_point, centre, scale_value, player_x, player_z)
		draw_circle(screen_point, 3.2, Color(0.95, 0.78, 0.44, 0.95))
		draw_arc(screen_point, 4.7, 0.0, TAU, 20, Color(0.08, 0.10, 0.08, 0.90), 0.9, true)

	draw_circle(centre, 4.8, Color(0.96, 0.91, 0.72, 0.98))
	draw_arc(centre, 7.0, 0.0, TAU, 28, Color(0.04, 0.08, 0.07, 0.9), 1.5, true)

	if player:
		var forward_3d := -player.global_transform.basis.z
		var forward := Vector2(forward_3d.x, forward_3d.z).normalized()
		var side := Vector2(-forward.y, forward.x)
		var tip := centre + forward * 12.0
		var left := centre - forward * 5.0 + side * 5.2
		var right := centre - forward * 5.0 - side * 5.2
		draw_colored_polygon(PackedVector2Array([tip, left, right]), Color(0.35, 0.78, 0.92, 1.0))

	draw_string(
		ThemeDB.fallback_font,
		Vector2(9.0, 17.0),
		"N",
		HORIZONTAL_ALIGNMENT_LEFT,
		-1,
		11,
		Color(0.94, 0.96, 0.90, 0.88)
	)
