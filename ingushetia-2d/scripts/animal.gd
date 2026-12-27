extends CharacterBody2D

var animal_type := "dog"
var animal_colour := Color(0.55, 0.48, 0.38)
var home_position := Vector2.ZERO
var wander_radius := 9.0
var target_position := Vector2.ZERO
var decision_timer := 0.0
var movement_speed := 0.52
var phase := 0.0

func setup(kind: String, colour: Color, home: Vector2, radius: float = 92.0) -> void:
	animal_type = kind
	animal_colour = colour
	home_position = home
	wander_radius = radius
	global_position = home
	target_position = home

func _ready() -> void:
	add_to_group("animals")
	z_index = 22
	visible = false
	var collision := CollisionShape2D.new()
	var shape := CircleShape2D.new()
	shape.radius = 0.22
	collision.shape = shape
	add_child(collision)

func _physics_process(delta: float) -> void:
	phase += delta
	decision_timer -= delta
	if decision_timer <= 0.0:
		decision_timer = randf_range(1.3, 3.8)
		if randf() < 0.68:
			target_position = home_position + Vector2(randf_range(-wander_radius, wander_radius), randf_range(-wander_radius, wander_radius))
	var offset := target_position - global_position
	if offset.length() > 0.25:
		velocity = offset.normalized() * movement_speed
	else:
		velocity = velocity.move_toward(Vector2.ZERO, movement_speed * delta * 2.0)
	move_and_slide()
	queue_redraw()

func _draw() -> void:
	var bob := sin(phase * 9.0) * (1.2 if velocity.length() > 2.0 else 0.3)
	draw_circle(Vector2(1.0, 5.0), 8.0, Color(0.04, 0.06, 0.04, 0.24))
	match animal_type:
		"dog":
			_draw_oval(Vector2(0.0, 0.0 + bob), Vector2(10.0, 14.0), animal_colour)
			draw_circle(Vector2(0.0, -9.0 + bob), 7.0, animal_colour.lightened(0.08))
			draw_circle(Vector2(-5.0, -14.0 + bob), 3.0, animal_colour.darkened(0.35))
			draw_circle(Vector2(5.0, -14.0 + bob), 3.0, animal_colour.darkened(0.35))
			draw_circle(Vector2(0.0, -8.0 + bob), 1.7, Color(0.07, 0.07, 0.07))
		"cat":
			_draw_oval(Vector2(0.0, 1.0 + bob), Vector2(8.0, 11.0), animal_colour)
			draw_circle(Vector2(0.0, -7.0 + bob), 6.5, animal_colour)
			draw_colored_polygon(PackedVector2Array([Vector2(-6.0, -11.0 + bob), Vector2(-4.0, -18.0 + bob), Vector2(-1.0, -10.0 + bob)]), animal_colour)
			draw_colored_polygon(PackedVector2Array([Vector2(1.0, -10.0 + bob), Vector2(5.0, -18.0 + bob), Vector2(7.0, -10.0 + bob)]), animal_colour)
			draw_line(Vector2(6.0, 5.0), Vector2(12.0, 10.0), animal_colour, 3.0)
		"chicken":
			draw_circle(Vector2(0.0, 0.0 + bob), 7.0, animal_colour)
			draw_circle(Vector2(0.0, -6.0 + bob), 4.5, animal_colour.lightened(0.1))
			draw_circle(Vector2(1.0, -8.0 + bob), 1.0, Color(0.06, 0.06, 0.05))
			draw_colored_polygon(PackedVector2Array([Vector2(4.0, -6.0 + bob), Vector2(9.0, -4.0 + bob), Vector2(4.0, -2.0 + bob)]), Color(0.85, 0.49, 0.15))

func _draw_oval(at: Vector2, radii: Vector2, colour: Color) -> void:
	var points := PackedVector2Array()
	for i in range(18):
		var angle := TAU * float(i) / 18.0
		points.append(at + Vector2(cos(angle) * radii.x, sin(angle) * radii.y))
	draw_colored_polygon(points, colour)
