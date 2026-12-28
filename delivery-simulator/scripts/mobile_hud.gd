extends CanvasLayer

signal move_changed(value: Vector2)
signal look_changed(delta: Vector2)
signal interact_pressed
signal sprint_changed(value: bool)
signal jump_pressed

var joystick_vector := Vector2.ZERO
var joystick_touch := -1
var look_touch := -1
var sprint_touch := -1
var sprinting := false
var action_rect := Rect2()
var sprint_rect := Rect2()
var jump_rect := Rect2()
var screen_size := Vector2.ZERO
var touch_ui: Control

func _ready() -> void:
	layer = 10
	touch_ui = Control.new()
	touch_ui.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	touch_ui.mouse_filter = Control.MOUSE_FILTER_STOP
	touch_ui.draw.connect(_draw_controls)
	touch_ui.gui_input.connect(_on_gui_input)
	add_child(touch_ui)
	get_viewport().size_changed.connect(_refresh)
	_refresh()

func _process(_delta: float) -> void:
	var size := get_viewport().get_visible_rect().size
	if size != screen_size:
		_refresh()

func _refresh() -> void:
	screen_size = get_viewport().get_visible_rect().size
	action_rect = Rect2(Vector2(screen_size.x - 112, screen_size.y - 180), Vector2(88,88))
	sprint_rect = Rect2(Vector2(screen_size.x - 220, screen_size.y - 116), Vector2(76,76))
	jump_rect = Rect2(Vector2(screen_size.x - 112, screen_size.y - 290), Vector2(76,76))
	if touch_ui:
		touch_ui.queue_redraw()

func _draw_controls() -> void:
	var center := Vector2(112, screen_size.y - 120)
	touch_ui.draw_circle(center, 70, Color(0.06,0.10,0.16,0.34))
	touch_ui.draw_arc(center, 70, 0, TAU, 64, Color(1,1,1,0.38), 2.0)
	touch_ui.draw_circle(center + joystick_vector * 42, 29, Color(0.20,0.48,0.95,0.82))
	_draw_button(action_rect, "E", Color(0.12,0.62,0.40))
	_draw_button(sprint_rect, "»", Color(0.16,0.43,0.82))
	_draw_button(jump_rect, "↑", Color(0.22,0.48,0.86))

func _draw_button(rect: Rect2, symbol: String, color: Color) -> void:
	touch_ui.draw_circle(rect.get_center(), rect.size.x * 0.5, Color(0.04,0.08,0.14,0.34))
	touch_ui.draw_circle(rect.get_center(), rect.size.x * 0.43, color)
	touch_ui.draw_string(ThemeDB.fallback_font, rect.get_center() + Vector2(-12,10), symbol, HORIZONTAL_ALIGNMENT_CENTER, 28, 30, Color.WHITE)

func _on_gui_input(event: InputEvent) -> void:
	if event is InputEventScreenTouch:
		var touch_event := event as InputEventScreenTouch
		var p: Vector2 = touch_event.position
		if event.pressed:
			if p.x < screen_size.x * 0.42 and joystick_touch == -1:
				joystick_touch = event.index
				_update_joystick(p)
			elif action_rect.has_point(p):
				interact_pressed.emit()
			elif sprint_rect.has_point(p) and sprint_touch == -1:
				sprint_touch = event.index
				sprinting = true
				sprint_changed.emit(true)
			elif jump_rect.has_point(p):
				jump_pressed.emit()
			else:
				look_touch = event.index
		else:
			if event.index == joystick_touch:
				joystick_touch = -1
				joystick_vector = Vector2.ZERO
				move_changed.emit(Vector2.ZERO)
			if event.index == look_touch:
				look_touch = -1
			if event.index == sprint_touch:
				sprint_touch = -1
				sprinting = false
				sprint_changed.emit(false)
	elif event is InputEventScreenDrag:
		if event.index == joystick_touch:
			_update_joystick(event.position)
		elif event.index == look_touch:
			look_changed.emit(event.relative * 0.75)

func _update_joystick(p: Vector2) -> void:
	var center := Vector2(112, screen_size.y - 120)
	joystick_vector = ((p - center) / 58.0).limit_length()
	move_changed.emit(joystick_vector)
