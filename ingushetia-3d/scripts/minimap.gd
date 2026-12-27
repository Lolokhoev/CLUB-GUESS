extends Control

@export var player_path: NodePath
@export var radius_m: float = 190.0

var player: Node3D
var road_sections: Array = []
var last_position := Vector3.INF
var last_rotation := INF

func configure(player_node: Node3D, roads: Array) -> void:
	player = player_node
	road_sections = roads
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

func _draw() -> void:
	var panel := Rect2(Vector2.ZERO, size)
	draw_rect(panel, Color(0.025, 0.045, 0.043, 0.88), true)
	draw_rect(panel, Color(0.79, 0.86, 0.78, 0.38), false, 1.4)

	var centre := size * 0.5
	var scale_value := minf(size.x, size.y) * 0.42 / maxf(radius_m, 1.0)
	var player_x := 0.0
	var player_z := 0.0
	if player:
		player_x = player.global_position.x
		player_z = player.global_position.z

	for road in road_sections:
		var points: Array = road.get("points", [])
		if points.size() < 2:
			continue
		var road_type := str(road.get("type", "residential"))
		var road_colour := Color(0.60, 0.65, 0.57, 0.85)
		if road_type in ["primary", "secondary", "tertiary"]:
			road_colour = Color(0.88, 0.75, 0.48, 0.95)
		elif road_type in ["track", "path", "footway"]:
			road_colour = Color(0.48, 0.49, 0.40, 0.62)

		for i in range(points.size() - 1):
			var a: Array = points[i]
			var b: Array = points[i + 1]
			var local_a := Vector2(float(a[0]) - player_x, float(a[1]) - player_z)
			var local_b := Vector2(float(b[0]) - player_x, float(b[1]) - player_z)
			if local_a.length() > radius_m * 1.6 and local_b.length() > radius_m * 1.6:
				continue
			var screen_a := centre + local_a * scale_value
			var screen_b := centre + local_b * scale_value
			draw_line(screen_a, screen_b, road_colour, 2.0, true)

	draw_circle(centre, 4.8, Color(0.96, 0.91, 0.72, 0.95))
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
