extends CharacterBody2D

@export var body_colour := Color(0.16, 0.40, 0.61)
@export var max_speed := 180.0
@export var acceleration := 260.0
@export var steering_speed := 2.1

var controlled := false
var current_speed := 0.0
var driver_input := Vector2.ZERO
var engine_on := false

func _ready() -> void:
	add_to_group("vehicles")
	z_index = 18
	var collision := CollisionShape2D.new()
	var shape := RectangleShape2D.new()
	shape.size = Vector2(40.0, 76.0)
	collision.shape = shape
	add_child(collision)

func set_controlled(value: bool) -> void:
	controlled = value
	engine_on = value
	if not value:
		current_speed = 0.0
	queue_redraw()

func apply_driver_input(move: Vector2, gas: bool, brake: bool, delta: float) -> void:
	if not controlled:
		return
	var steering := move.x
	if absf(steering) > 0.08:
		rotation += steering * steering_speed * clampf(absf(current_speed) / max_speed, 0.24, 1.0) * delta
	var target := max_speed if gas else 0.0
	if brake:
		target = -max_speed * 0.22
	current_speed = move_toward(current_speed, target, acceleration * delta)
	if not gas and not brake:
		current_speed = move_toward(current_speed, 0.0, acceleration * 0.33 * delta)
	velocity = Vector2.UP.rotated(rotation) * current_speed
	move_and_slide()
	queue_redraw()

func get_display_name() -> String:
	return "Автомобиль"

func _draw() -> void:
	draw_ellipse(Vector2(3.0, 8.0), Vector2(25.0, 43.0), Color(0.04, 0.06, 0.06, 0.27))
	# Wheels
	draw_rect(Rect2(Vector2(-23.0, -27.0), Vector2(7.0, 19.0)), Color(0.08, 0.09, 0.09), true)
	draw_rect(Rect2(Vector2(16.0, -27.0), Vector2(7.0, 19.0)), Color(0.08, 0.09, 0.09), true)
	draw_rect(Rect2(Vector2(-23.0, 12.0), Vector2(7.0, 18.0)), Color(0.08, 0.09, 0.09), true)
	draw_rect(Rect2(Vector2(16.0, 12.0), Vector2(7.0, 18.0)), Color(0.08, 0.09, 0.09), true)
	draw_rect(Rect2(Vector2(-19.0, -39.0), Vector2(38.0, 76.0)), body_colour, true)
	draw_rect(Rect2(Vector2(-14.0, -28.0), Vector2(28.0, 21.0)), Color(0.12, 0.20, 0.23), true)
	draw_rect(Rect2(Vector2(-14.0, 6.0), Vector2(28.0, 21.0)), Color(0.13, 0.21, 0.23), true)
	draw_rect(Rect2(Vector2(-15.0, -35.0), Vector2(30.0, 5.0)), Color(0.92, 0.82, 0.56), true)
	draw_rect(Rect2(Vector2(-15.0, 32.0), Vector2(30.0, 4.0)), Color(0.68, 0.16, 0.13), true)
	draw_arc(Rect2(Vector2(-19.0, -39.0), Vector2(38.0, 76.0)).get_center(), 14.0, 0.0, TAU, 24, Color(0.04, 0.06, 0.06), 1.2, true)

func draw_ellipse(at: Vector2, radii: Vector2, colour: Color) -> void:
	var points := PackedVector2Array()
	for i in range(24):
		var angle := TAU * float(i) / 24.0
		points.append(at + Vector2(cos(angle) * radii.x, sin(angle) * radii.y))
	draw_colored_polygon(points, colour)
