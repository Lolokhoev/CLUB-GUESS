extends Control

@export var player_path: NodePath
var player: CharacterBody3D
var joystick_touch := -1
var look_touch := -1
var joystick_value := Vector2.ZERO

func _ready() -> void:
	player = get_node_or_null(player_path) as CharacterBody3D

func _input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		var p := event.position
		if event.pressed:
			if p.x < get_viewport_rect().size.x * 0.45 and joystick_touch == -1:
				joystick_touch = event.index
				_update_joystick(p)
			elif look_touch == -1:
				look_touch = event.index
		else:
			if event.index == joystick_touch:
				joystick_touch = -1
				joystick_value = Vector2.ZERO
				if player:
					player.set_virtual_move(Vector2.ZERO)
			if event.index == look_touch:
				look_touch = -1
			if _action_rect().has_point(p) and player:
				player._interact()
			queue_redraw()
	elif event is InputEventScreenDrag:
		if event.index == joystick_touch:
			_update_joystick(event.position)
		elif event.index == look_touch and player:
			player.add_touch_look(event.relative)
	queue_redraw()

func _update_joystick(position: Vector2) -> void:
	var center := Vector2(112, get_viewport_rect().size.y - 118)
	var offset := (position - center) / 72.0
	joystick_value = Vector2(offset.x, -offset.y).limit_length(1.0)
	if player:
		player.set_virtual_move(joystick_value)

func _action_rect() -> Rect2:
	var s := get_viewport_rect().size
	return Rect2(Vector2(s.x - 112, s.y - 150), Vector2(90, 90))

func _draw() -> void:
	var s := get_viewport_rect().size
	var center := Vector2(112, s.y - 118)
	draw_circle(center, 66, Color(0.04, 0.08, 0.12, 0.25))
	draw_circle(center, 44, Color(0.8, 0.88, 0.92, 0.14))
	draw_circle(center + Vector2(joystick_value.x, -joystick_value.y) * 36.0, 22, Color(0.88, 0.94, 1.0, 0.52))
	var action := _action_rect()
	draw_circle(action.position + action.size * 0.5, 42, Color(0.08, 0.32, 0.62, 0.62))
	draw_string(ThemeDB.fallback_font, action.position + Vector2(23, 52), "E", HORIZONTAL_ALIGNMENT_LEFT, -1, 24, Color.WHITE)
