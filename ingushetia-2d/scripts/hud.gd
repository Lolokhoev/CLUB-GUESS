extends CanvasLayer

const MINIMAP_SCRIPT: Script = preload("res://scripts/minimap.gd")

var world: Node
var map_data: Dictionary = {}
var root: Control
var location_label: Label
var clock_label: Label
var quest_label: Label
var money_label: Label
var dialogue_panel: PanelContainer
var dialogue_label: Label
var settings_panel: PanelContainer
var inventory_panel: PanelContainer
var map_view: Control
var map_close_button: Button
var weather_button: Button
var graphics_button: Button
var sound_button: Button
var time_button: Button
var auto_save_button: Button
var winter_button: Button
var blue_hour_button: Button
var interior_button: Button
var volumetric_button: Button
var texture_button: Button
var greebles_button: Button
var displacement_button: Button
var holiday_button: Button
var settings_open := false

func configure(world_node: Node, data: Dictionary) -> void:
	world = world_node
	map_data = data

func _ready() -> void:
	root = Control.new()
	root.name = "HUDRoot"
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_PASS
	add_child(root)
	_build_top_panels()
	_build_map()
	_build_dialogue()
	_build_settings()
	_build_inventory()

func _panel_style(colour: Color = Color(0.035, 0.065, 0.06, 0.90)) -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.bg_color = colour
	style.border_color = Color(0.77, 0.84, 0.75, 0.30)
	style.set_border_width_all(1)
	style.set_corner_radius_all(15)
	style.content_margin_left = 14.0
	style.content_margin_right = 14.0
	style.content_margin_top = 10.0
	style.content_margin_bottom = 10.0
	return style

func _build_top_panels() -> void:
	var top := PanelContainer.new()
	top.name = "VillageInfo"
	top.set_anchors_and_offsets_preset(Control.PRESET_TOP_LEFT)
	top.position = Vector2(18.0, 16.0)
	top.size = Vector2(260.0, 72.0)
	top.add_theme_stylebox_override("panel", _panel_style())
	root.add_child(top)

	var stack := VBoxContainer.new()
	stack.add_theme_constant_override("separation", 3)
	top.add_child(stack)

	var title := Label.new()
	title.text = "НОВЫЙ РЕДАНТ  ·  ПУТЬ ГОР"
	title.add_theme_font_size_override("font_size", 14)
	title.add_theme_color_override("font_color", Color(0.97, 0.96, 0.88))
	stack.add_child(title)

	location_label = Label.new()
	location_label.text = "Рядом: Шоссейная улица"
	location_label.add_theme_font_size_override("font_size", 13)
	location_label.add_theme_color_override("font_color", Color(0.78, 0.85, 0.78))
	stack.add_child(location_label)

	clock_label = Label.new()
	clock_label.text = "10:00  ·  Ясно"
	clock_label.add_theme_font_size_override("font_size", 12)
	clock_label.add_theme_color_override("font_color", Color(0.86, 0.85, 0.75))
	stack.add_child(clock_label)

	var quest := PanelContainer.new()
	quest.position = Vector2(18.0, 98.0)
	quest.size = Vector2(260.0, 66.0)
	quest.add_theme_stylebox_override("panel", _panel_style(Color(0.08, 0.12, 0.10, 0.88)))
	root.add_child(quest)

	var qbox := VBoxContainer.new()
	qbox.add_theme_constant_override("separation", 2)
	quest.add_child(qbox)
	var qtitle := Label.new()
	qtitle.text = "ТЕКУЩЕЕ ЗАДАНИЕ"
	qtitle.add_theme_font_size_override("font_size", 11)
	qtitle.add_theme_color_override("font_color", Color(0.73, 0.82, 0.73))
	qbox.add_child(qtitle)
	quest_label = Label.new()
	quest_label.text = "Познакомиться с селом\nПоговорить с местным жителем"
	quest_label.add_theme_font_size_override("font_size", 13)
	quest_label.add_theme_color_override("font_color", Color(0.97, 0.96, 0.88))
	qbox.add_child(quest_label)

	money_label = Label.new()
	money_label.position = Vector2(18.0, 170.0)
	money_label.size = Vector2(170.0, 24.0)
	money_label.text = "Кошелёк: 250"
	money_label.add_theme_font_size_override("font_size", 13)
	money_label.add_theme_color_override("font_color", Color(0.91, 0.84, 0.62))
	root.add_child(money_label)

	var map_button := _make_button(root, "КАРТА", Vector2(-232.0, 193.0), Vector2(104.0, 38.0))
	map_button.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	map_button.offset_left = -176.0
	map_button.offset_top = 120.0
	map_button.offset_right = -93.0
	map_button.offset_bottom = 153.0
	map_button.pressed.connect(toggle_map)

	var bag_button := Button.new()
	bag_button.text = "СУМКА"
	bag_button.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	bag_button.offset_left = -87.0
	bag_button.offset_top = 120.0
	bag_button.offset_right = -14.0
	bag_button.offset_bottom = 153.0
	_style_button(bag_button)
	bag_button.pressed.connect(toggle_inventory)
	root.add_child(bag_button)

	var settings_button := Button.new()
	settings_button.text = "НАСТР."
	settings_button.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	settings_button.offset_left = -87.0
	settings_button.offset_top = 160.0
	settings_button.offset_right = -14.0
	settings_button.offset_bottom = 193.0
	_style_button(settings_button)
	settings_button.pressed.connect(toggle_settings)
	root.add_child(settings_button)

func _build_map() -> void:
	map_view = Control.new()
	map_view.name = "VillageMinimap"
	map_view.set_script(MINIMAP_SCRIPT)
	map_view.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
	map_view.offset_left = -176.0
	map_view.offset_top = 18.0
	map_view.offset_right = -14.0
	map_view.offset_bottom = 112.0
	root.add_child(map_view)
	map_view.call("configure", world.get("player"), map_data)

	map_close_button = Button.new()
	map_close_button.text = "ЗАКРЫТЬ КАРТУ"
	map_close_button.visible = false
	map_close_button.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	map_close_button.offset_left = -92.0
	map_close_button.offset_top = 125.0
	map_close_button.offset_right = 92.0
	map_close_button.offset_bottom = 165.0
	_style_button(map_close_button)
	map_close_button.pressed.connect(toggle_map)
	root.add_child(map_close_button)

func _build_dialogue() -> void:
	dialogue_panel = PanelContainer.new()
	dialogue_panel.name = "DialoguePanel"
	dialogue_panel.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_WIDE)
	dialogue_panel.anchor_left = 0.5
	dialogue_panel.anchor_right = 0.5
	dialogue_panel.offset_left = -250.0
	dialogue_panel.offset_top = -106.0
	dialogue_panel.offset_right = 250.0
	dialogue_panel.offset_bottom = -12.0
	dialogue_panel.add_theme_stylebox_override("panel", _panel_style(Color(0.035, 0.065, 0.06, 0.96)))
	dialogue_panel.visible = false
	root.add_child(dialogue_panel)

	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 8)
	dialogue_panel.add_child(box)

	dialogue_label = Label.new()
	dialogue_label.text = ""
	dialogue_label.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	dialogue_label.add_theme_font_size_override("font_size", 16)
	dialogue_label.add_theme_color_override("font_color", Color(0.97, 0.96, 0.88))
	box.add_child(dialogue_label)

	var close := _make_button(box, "ПОНЯТНО", Vector2.ZERO, Vector2(120.0, 38.0))
	close.pressed.connect(func(): world.call("close_dialogue"))

func _build_settings() -> void:
	settings_panel = PanelContainer.new()
	settings_panel.name = "SettingsPanel"
	settings_panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	settings_panel.offset_left = -195.0
	settings_panel.offset_top = -170.0
	settings_panel.offset_right = 195.0
	settings_panel.offset_bottom = 170.0
	settings_panel.add_theme_stylebox_override("panel", _panel_style(Color(0.035, 0.055, 0.052, 0.985)))
	settings_panel.visible = false
	root.add_child(settings_panel)

	var scroll := ScrollContainer.new()
	scroll.name = "SettingsScroll"
	scroll.custom_minimum_size = Vector2(360.0, 315.0)
	scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	settings_panel.add_child(scroll)

	var stack := VBoxContainer.new()
	stack.custom_minimum_size = Vector2(350.0, 0.0)
	stack.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	stack.add_theme_constant_override("separation", 5)
	scroll.add_child(stack)

	var title := Label.new()
	title.text = "НАСТРОЙКИ ИГРЫ"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 16)
	title.add_theme_color_override("font_color", Color(0.97, 0.96, 0.88))
	stack.add_child(title)

	weather_button = _make_button(stack, "ПОГОДА: СНЕГ", Vector2.ZERO, Vector2(340.0, 34.0))
	weather_button.pressed.connect(func(): world.call("cycle_weather"))
	time_button = _make_button(stack, "ВРЕМЯ: 17:20", Vector2.ZERO, Vector2(340.0, 34.0))
	time_button.pressed.connect(func(): world.call("cycle_time"))
	graphics_button = _make_button(stack, "ГРАФИКА: БАЛАНС", Vector2.ZERO, Vector2(340.0, 34.0))
	graphics_button.pressed.connect(func(): world.call("toggle_graphics"))
	sound_button = _make_button(stack, "ЗВУК: ВКЛ", Vector2.ZERO, Vector2(340.0, 34.0))
	sound_button.pressed.connect(func(): world.call("toggle_sound"))
	auto_save_button = _make_button(stack, "АВТОСОХРАНЕНИЕ: ВКЛ", Vector2.ZERO, Vector2(340.0, 34.0))
	auto_save_button.pressed.connect(func(): world.call("toggle_auto_save"))

	var visual_header := Label.new()
	visual_header.text = "ГРАФИКА И АТМОСФЕРА"
	visual_header.add_theme_font_size_override("font_size", 12)
	visual_header.add_theme_color_override("font_color", Color(0.80, 0.88, 0.84))
	stack.add_child(visual_header)

	winter_button = _make_button(stack, "ЗИМА И СНЕГ: ВКЛ", Vector2.ZERO, Vector2(340.0, 34.0))
	winter_button.pressed.connect(func(): world.call("toggle_winter_mode"))
	blue_hour_button = _make_button(stack, "ГОЛУБОЙ ЧАС: ВКЛ", Vector2.ZERO, Vector2(340.0, 34.0))
	blue_hour_button.pressed.connect(func(): world.call("toggle_blue_hour"))
	interior_button = _make_button(stack, "ИНТЕРЬЕРЫ В ОКНАХ: ВКЛ", Vector2.ZERO, Vector2(340.0, 34.0))
	interior_button.pressed.connect(func(): world.call("toggle_interior_mapping"))
	volumetric_button = _make_button(stack, "ОБЪЁМНЫЙ СВЕТ: ВКЛ", Vector2.ZERO, Vector2(340.0, 34.0))
	volumetric_button.pressed.connect(func(): world.call("toggle_volumetric_light"))
	texture_button = _make_button(stack, "ПРОЦЕДУРНЫЕ ТЕКСТУРЫ: ВКЛ", Vector2.ZERO, Vector2(340.0, 34.0))
	texture_button.pressed.connect(func(): world.call("toggle_procedural_textures"))
	greebles_button = _make_button(stack, "ДЕТАЛИ ФАСАДОВ: ВКЛ", Vector2.ZERO, Vector2(340.0, 34.0))
	greebles_button.pressed.connect(func(): world.call("toggle_facade_greebles"))
	displacement_button = _make_button(stack, "РЕЛЬЕФ ПОВЕРХНОСТЕЙ: ВКЛ", Vector2.ZERO, Vector2(340.0, 34.0))
	displacement_button.pressed.connect(func(): world.call("toggle_displacement_mode"))
	holiday_button = _make_button(stack, "НОВОГОДНИЙ ДВОР: ВКЛ", Vector2.ZERO, Vector2(340.0, 34.0))
	holiday_button.pressed.connect(func(): world.call("toggle_holiday_dressing"))

	var save_button := _make_button(stack, "СОХРАНИТЬ ИГРУ", Vector2.ZERO, Vector2(340.0, 34.0))
	save_button.pressed.connect(func(): world.call("save_game"))
	var close := _make_button(stack, "ЗАКРЫТЬ", Vector2.ZERO, Vector2(340.0, 34.0))
	close.pressed.connect(toggle_settings)

func _build_inventory() -> void:
	inventory_panel = PanelContainer.new()
	inventory_panel.name = "InventoryPanel"
	inventory_panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
	inventory_panel.offset_left = -170.0
	inventory_panel.offset_top = -120.0
	inventory_panel.offset_right = 170.0
	inventory_panel.offset_bottom = 120.0
	inventory_panel.add_theme_stylebox_override("panel", _panel_style(Color(0.035, 0.055, 0.052, 0.98)))
	inventory_panel.visible = false
	root.add_child(inventory_panel)

	var stack := VBoxContainer.new()
	stack.add_theme_constant_override("separation", 10)
	inventory_panel.add_child(stack)
	var title := Label.new()
	title.text = "РЮКЗАК"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 20)
	title.add_theme_color_override("font_color", Color(0.97, 0.96, 0.88))
	stack.add_child(title)

	var info := Label.new()
	info.text = "Телефон       ×1\nКлючи            ×1\nБутылка воды ×1\nКарта села     ×1"
	info.add_theme_font_size_override("font_size", 16)
	info.add_theme_color_override("font_color", Color(0.83, 0.87, 0.80))
	stack.add_child(info)

	var close := _make_button(stack, "ЗАКРЫТЬ", Vector2.ZERO, Vector2(340.0, 42.0))
	close.pressed.connect(toggle_inventory)

func _make_button(parent: Node, label: String, _position: Vector2, dimensions: Vector2) -> Button:
	var button := Button.new()
	button.text = label
	button.custom_minimum_size = dimensions
	_style_button(button)
	parent.add_child(button)
	return button

func _style_button(button: Button) -> void:
	button.add_theme_font_size_override("font_size", 13)
	button.add_theme_color_override("font_color", Color(0.96, 0.96, 0.89))
	button.add_theme_color_override("font_hover_color", Color(1.0, 1.0, 0.96))
	var normal := StyleBoxFlat.new()
	normal.bg_color = Color(0.10, 0.18, 0.17, 0.95)
	normal.border_color = Color(0.66, 0.76, 0.68, 0.45)
	normal.set_border_width_all(1)
	normal.set_corner_radius_all(10)
	normal.content_margin_left = 10
	normal.content_margin_right = 10
	normal.content_margin_top = 6
	normal.content_margin_bottom = 6
	var hover := normal.duplicate()
	hover.bg_color = Color(0.15, 0.28, 0.25, 0.98)
	var pressed := normal.duplicate()
	pressed.bg_color = Color(0.08, 0.13, 0.12, 0.98)
	button.add_theme_stylebox_override("normal", normal)
	button.add_theme_stylebox_override("hover", hover)
	button.add_theme_stylebox_override("pressed", pressed)
	button.add_theme_stylebox_override("focus", StyleBoxEmpty.new())

func update_location(value: String) -> void:
	if location_label:
		location_label.text = value

func update_clock(time_text: String, weather: String) -> void:
	if clock_label:
		clock_label.text = "%s  ·  %s" % [time_text, weather]

func update_quest(value: String) -> void:
	if quest_label:
		quest_label.text = value

func update_money(amount: int) -> void:
	if money_label:
		money_label.text = "Кошелёк: %d" % amount

func show_dialogue(text_value: String) -> void:
	dialogue_label.text = text_value
	dialogue_panel.visible = true

func hide_dialogue() -> void:
	dialogue_panel.visible = false

func toggle_settings() -> void:
	settings_panel.visible = not settings_panel.visible
	inventory_panel.visible = false
	dialogue_panel.visible = false
	settings_open = settings_panel.visible

func toggle_inventory() -> void:
	inventory_panel.visible = not inventory_panel.visible
	settings_panel.visible = false
	dialogue_panel.visible = false

func toggle_map() -> void:
	var expanded := not bool(map_view.get("full_map"))
	if expanded:
		map_view.set_anchors_and_offsets_preset(Control.PRESET_CENTER)
		map_view.offset_left = -290.0
		map_view.offset_top = -155.0
		map_view.offset_right = 290.0
		map_view.offset_bottom = 145.0
		map_view.call("set_full_map", true)
		map_close_button.visible = true
	else:
		map_view.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT)
		map_view.offset_left = -176.0
		map_view.offset_top = 18.0
		map_view.offset_right = -14.0
		map_view.offset_bottom = 178.0
		map_view.call("set_full_map", false)
		map_close_button.visible = false

func refresh_settings(weather: String, graphics: String, sound_enabled: bool, auto_save: bool = true, time_text: String = "", winter: bool = true, blue_hour: bool = true, interiors: bool = true, volume: bool = true, procedural: bool = true, greebles: bool = true, displacement: bool = true, holiday: bool = true) -> void:
	if weather_button:
		weather_button.text = "ПОГОДА: %s" % weather.to_upper()
	if graphics_button:
		graphics_button.text = "ГРАФИКА: %s" % graphics.to_upper()
	if sound_button:
		sound_button.text = "ЗВУК: ВКЛ" if sound_enabled else "ЗВУК: ВЫКЛ"
	if time_button and not time_text.is_empty():
		time_button.text = "ВРЕМЯ: %s  ·  +6 ЧАСОВ" % time_text
	if auto_save_button:
		auto_save_button.text = "АВТОСОХРАНЕНИЕ: ВКЛ" if auto_save else "АВТОСОХРАНЕНИЕ: ВЫКЛ"
	if winter_button:
		winter_button.text = "ЗИМА И СНЕГ: ВКЛ" if winter else "ЗИМА И СНЕГ: ВЫКЛ"
	if blue_hour_button:
		blue_hour_button.text = "ГОЛУБОЙ ЧАС: ВКЛ" if blue_hour else "ГОЛУБОЙ ЧАС: ВЫКЛ"
	if interior_button:
		interior_button.text = "ИНТЕРЬЕРЫ В ОКНАХ: ВКЛ" if interiors else "ИНТЕРЬЕРЫ В ОКНАХ: ВЫКЛ"
	if volumetric_button:
		volumetric_button.text = "ОБЪЁМНЫЙ СВЕТ: ВКЛ" if volume else "ОБЪЁМНЫЙ СВЕТ: ВЫКЛ"
	if texture_button:
		texture_button.text = "ПРОЦЕДУРНЫЕ ТЕКСТУРЫ: ВКЛ" if procedural else "ПРОЦЕДУРНЫЕ ТЕКСТУРЫ: ВЫКЛ"
	if greebles_button:
		greebles_button.text = "ДЕТАЛИ ФАСАДОВ: ВКЛ" if greebles else "ДЕТАЛИ ФАСАДОВ: ВЫКЛ"
	if displacement_button:
		displacement_button.text = "РЕЛЬЕФ ПОВЕРХНОСТЕЙ: ВКЛ" if displacement else "РЕЛЬЕФ ПОВЕРХНОСТЕЙ: ВЫКЛ"
	if holiday_button:
		holiday_button.text = "НОВОГОДНИЙ ДВОР: ВКЛ" if holiday else "НОВОГОДНИЙ ДВОР: ВЫКЛ"
