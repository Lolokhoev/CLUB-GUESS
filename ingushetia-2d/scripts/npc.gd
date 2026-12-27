extends CharacterBody2D

var display_name := "Житель"
var coat_colour := Color(0.24, 0.38, 0.42)
var route: PackedVector2Array = PackedVector2Array()
var route_index := 0
var walk_speed := 0.82
var pause_timer := 0.0
var is_talking := false
var idle_phase := 0.0

func setup(person_name: String, colour: Color, waypoints: PackedVector2Array) -> void:
	display_name = person_name
	coat_colour = colour
	route = waypoints
	if route.size() > 0:
		global_position = route[0]

func _ready() -> void:
	add_to_group("villagers")
	z_index = 24
	visible = false
	var collision := CollisionShape2D.new()
	var capsule := CapsuleShape2D.new()
	capsule.radius = 0.28
	capsule.height = 0.68
	collision.shape = capsule
	add_child(collision)

func _physics_process(delta: float) -> void:
	idle_phase += delta
	if is_talking or route.size() < 2:
		velocity = velocity.move_toward(Vector2.ZERO, walk_speed * delta * 3.0)
		return
	if pause_timer > 0.0:
		pause_timer -= delta
		velocity = Vector2.ZERO
		return
	var target := route[route_index]
	var offset := target - global_position
	if offset.length() < 0.45:
		route_index = (route_index + 1) % route.size()
		pause_timer = 0.8
		return
	velocity = offset.normalized() * walk_speed
	move_and_slide()
	queue_redraw()

func start_talking() -> void:
	is_talking = true
	velocity = Vector2.ZERO

func stop_talking() -> void:
	is_talking = false

func get_dialogue() -> String:
	var messages := [
		"Салам алейкум! Добро пожаловать в Новый Редант.",
		"Главная улица рядом — Шоссейная. Здесь лучше идти осторожно.",
		"В селе есть школа, две мечети и дом культуры. Осматривайся."
	]
	return messages[int(abs(hash(display_name))) % messages.size()]

func _draw() -> void:
	var step := sin(idle_phase * 10.0) * (1.3 if velocity.length() > 2.0 else 0.0)
	draw_circle(Vector2(1.0, 9.0), 9.0, Color(0.05, 0.07, 0.05, 0.25))
	draw_rect(Rect2(Vector2(-6.0, -1.0 + step), Vector2(12.0, 16.0)), coat_colour, true)
	draw_rect(Rect2(Vector2(-4.0, 12.0), Vector2(3.0, 8.0)), Color(0.18, 0.20, 0.19), true)
	draw_rect(Rect2(Vector2(1.0, 12.0), Vector2(3.0, 8.0)), Color(0.18, 0.20, 0.19), true)
	draw_circle(Vector2(0.0, -5.0), 5.2, Color(0.71, 0.52, 0.38))
	draw_arc(Vector2.ZERO, 10.0, 0.0, TAU, 24, Color(0.08, 0.10, 0.08, 0.65), 1.0, true)
