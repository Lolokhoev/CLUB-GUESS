extends Node2D

const WORLD_SCALE := 1.0
const MAP_PATH := "res://data/novy_redant_osm.json"
const RENDERER_SCRIPT: Script = preload("res://scripts/map_renderer.gd")
const PLAYER_SCRIPT: Script = preload("res://scripts/player.gd")
const NPC_SCRIPT: Script = preload("res://scripts/npc.gd")
const VEHICLE_SCRIPT: Script = preload("res://scripts/vehicle.gd")
const ANIMAL_SCRIPT: Script = preload("res://scripts/animal.gd")
const HUD_SCRIPT: Script = preload("res://scripts/hud.gd")
const MOBILE_SCRIPT: Script = preload("res://scripts/mobile_controls.gd")
const SOUND_SCRIPT: Script = preload("res://scripts/sound_manager.gd")

# The exact point supplied in the user's Yandex Maps link.
const START_LAT := 43.472247525116465
const START_LON := 44.80531634179358
const MAP_ORIGIN_LAT := 43.47201
const MAP_ORIGIN_LON := 44.80733

var map_data: Dictionary = {}
var renderer: Node2D
var player: CharacterBody2D
var actors_root: Node2D
var hud: CanvasLayer
var mobile_controls: Control
var sound_manager: Node
var footstep_timer := 0.0
var engine_sfx_timer := 0.0
var bird_sfx_timer := 9.0
var villagers: Array[Node2D] = []
var vehicles: Array[Node2D] = []
var animals: Array[Node2D] = []
var occupied_spawn_points: Array[Vector2] = []
var game_hour := 17.35
var weather := "Снег"
var winter_mode := true
var blue_hour_mode := true
var interior_mapping := true
var volumetric_light := true
var procedural_textures := true
var facade_greebles := true
var displacement_mode := true
var holiday_dressing := true
var graphics_quality := "Баланс"
var sound_enabled := true
var auto_save := true
var coins := 250
var quest_stage := 0
var visited_poi_ids: Array[int] = []
var mission_drive_last_position := Vector2.ZERO
var mission_drive_distance := 0.0
var dialogue_open := false
var auto_save_timer := 0.0
var location_refresh_timer := 0.0
var world_look_timer := 0.0
var vehicle_gas := false
var vehicle_brake := false
var session_clock := 0.0
var spawn_yaw := 0.0

func _ready() -> void:
	randomize()
	_load_map_data()
	_create_world_collisions()
	_create_player()
	_create_actors()
	_load_game()
	_create_map_renderer()
	_create_hud()
	_create_sound_manager()
	_update_world_look()
	_update_hud()
	print(
		"2D first-person New Redant ready: roads=", map_data.get("roads", []).size(),
		", buildings=", map_data.get("buildings", []).size(),
		", villagers=", villagers.size(),
		", cars=", vehicles.size(),
		", animals=", animals.size()
	)

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		match event.keycode:
			KEY_E:
				press_action()
			KEY_M:
				toggle_map()
			KEY_I:
				toggle_inventory()
			KEY_ESCAPE:
				if dialogue_open:
					close_dialogue()
				else:
					toggle_settings()
			KEY_F5:
				save_game()

func _process(delta: float) -> void:
	session_clock += delta
	game_hour = fposmod(game_hour + delta * (24.0 / 1440.0), 24.0)
	auto_save_timer += delta
	location_refresh_timer += delta
	world_look_timer += delta
	if location_refresh_timer >= 1.0:
		location_refresh_timer = 0.0
		_update_location()
		_check_quest_progress()
		_update_hud()
	if world_look_timer >= 1.0:
		world_look_timer = 0.0
		_update_world_look()
	if auto_save and auto_save_timer >= 45.0:
		auto_save_timer = 0.0
		save_game()
	_update_sound_events(delta)
	_update_mission_drive()

func _load_map_data() -> void:
	if not FileAccess.file_exists(MAP_PATH):
		push_error("Missing OSM map data: " + MAP_PATH)
		return
	var file := FileAccess.open(MAP_PATH, FileAccess.READ)
	if file == null:
		push_error("Cannot open OSM map.")
		return
	var parsed: Variant = JSON.parse_string(file.get_as_text())
	if parsed is Dictionary:
		map_data = parsed
		print("2D: real OSM data loaded.")

func _create_map_renderer() -> void:
	renderer = Node2D.new()
	renderer.name = "FirstPersonRaycastWorld"
	renderer.set_script(RENDERER_SCRIPT)
	renderer.z_index = 1
	renderer.z_as_relative = false
	renderer.visible = true
	add_child(renderer)
	renderer.call("configure", map_data, player, villagers, vehicles, animals)
	renderer.queue_redraw()
	renderer.call("set_visual_options", winter_mode, blue_hour_mode, interior_mapping, volumetric_light, procedural_textures, facade_greebles, displacement_mode, holiday_dressing)

func _create_world_collisions() -> void:
	var buildings_body := StaticBody2D.new()
	buildings_body.name = "RealBuildingFootprintCollisions"
	buildings_body.collision_layer = 1
	buildings_body.collision_mask = 0
	for building in map_data.get("buildings", []):
		var raw: Array = building.get("points", [])
		if raw.size() < 3:
			continue
		var polygon := PackedVector2Array()
		for value in raw:
			polygon.append(Vector2(float(value[0]), float(value[1])) * WORLD_SCALE)
		var shape := CollisionPolygon2D.new()
		shape.polygon = polygon
		shape.build_mode = CollisionPolygon2D.BUILD_SOLIDS
		buildings_body.add_child(shape)
	add_child(buildings_body)

	var fences_body := StaticBody2D.new()
	fences_body.name = "MappedFenceCollision"
	fences_body.collision_layer = 1
	fences_body.collision_mask = 0
	for barrier in map_data.get("barriers", []):
		var raw_points: Array = barrier.get("points", [])
		if raw_points.size() < 2:
			continue
		var points := PackedVector2Array()
		for value in raw_points:
			points.append(Vector2(float(value[0]), float(value[1])))
		var gaps: Array[float] = []
		if int(barrier.get("id", 0)) == 1332834768:
			gaps.append(_distance_along_polyline(points, Vector2(-585.55, 65.21)))
		var cumulative := 0.0
		for index in range(points.size() - 1):
			var a := points[index]
			var b := points[index + 1]
			var segment_length := a.distance_to(b)
			if segment_length < 0.1:
				continue
			var cuts: Array[float] = [0.0, segment_length]
			for gap_centre in gaps:
				var opening_a := gap_centre - 2.0
				var opening_b := gap_centre + 2.0
				if opening_a > cumulative and opening_a < cumulative + segment_length:
					cuts.append(opening_a - cumulative)
				if opening_b > cumulative and opening_b < cumulative + segment_length:
					cuts.append(opening_b - cumulative)
			cuts.sort()
			for cut_index in range(cuts.size() - 1):
				var mid_distance := (float(cuts[cut_index]) + float(cuts[cut_index + 1])) * 0.5
				var global_mid := cumulative + mid_distance
				var in_gap := false
				for gap_centre in gaps:
					if absf(global_mid - gap_centre) < 2.0:
						in_gap = true
						break
				if in_gap:
					continue
				var segment := SegmentShape2D.new()
				segment.a = a.lerp(b, float(cuts[cut_index])) * WORLD_SCALE
				segment.b = a.lerp(b, float(cuts[cut_index + 1])) * WORLD_SCALE
				var collision := CollisionShape2D.new()
				collision.shape = segment
				fences_body.add_child(collision)
			cumulative += segment_length
	add_child(fences_body)

func _distance_along_polyline(points: PackedVector2Array, target: Vector2) -> float:
	var best_distance := INF
	var best_along := 0.0
	var cumulative := 0.0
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
			best_along = cumulative + sqrt(length_sq) * t
		cumulative += sqrt(length_sq)
	return best_along

func _create_player() -> void:
	var player_node := CharacterBody2D.new()
	player_node.name = "Player"
	player_node.set_script(PLAYER_SCRIPT)
	var collision := CollisionShape2D.new()
	var shape := CircleShape2D.new()
	shape.radius = 0.34
	collision.shape = shape
	player_node.add_child(collision)
	add_child(player_node)
	player = player_node
	player.global_position = _find_start_position()
	player.call("set_start_yaw", spawn_yaw)

func _find_start_position() -> Vector2:
	var target := Vector2(
		(START_LON - MAP_ORIGIN_LON) * 111320.0 * cos(deg_to_rad(MAP_ORIGIN_LAT)),
		-(START_LAT - MAP_ORIGIN_LAT) * 111320.0
	)
	var best_point := target
	var best_distance := INF
	var best_direction := Vector2.UP
	for road in map_data.get("roads", []):
		var points: Array = road.get("points", [])
		for index in range(points.size() - 1):
			var a := Vector2(float(points[index][0]), float(points[index][1]))
			var b := Vector2(float(points[index + 1][0]), float(points[index + 1][1]))
			var segment := b - a
			if segment.length_squared() < 0.1:
				continue
			var t := clampf((target - a).dot(segment) / segment.length_squared(), 0.0, 1.0)
			var candidate := a + segment * t
			var distance := candidate.distance_to(target)
			if distance < best_distance:
				best_distance = distance
				best_point = candidate
				best_direction = segment.normalized()
	spawn_yaw = best_direction.angle() + PI * 0.5
	print("Yandex start point local: ", target, "; nearest OSM road: ", best_point, "; offset m: ", best_distance, "; heading: ", spawn_yaw)
	return best_point

func _create_actors() -> void:
	actors_root = Node2D.new()
	actors_root.name = "PeopleVehiclesAnimals"
	add_child(actors_root)
	_create_villagers()
	_create_vehicles()
	_create_animals()

func _create_villagers() -> void:
	var colours := [
		Color(0.20, 0.38, 0.44),
		Color(0.53, 0.34, 0.22),
		Color(0.31, 0.36, 0.27),
		Color(0.49, 0.48, 0.39),
		Color(0.33, 0.30, 0.45),
		Color(0.62, 0.41, 0.22)
	]
	var names := ["Адам", "Муса", "Зара", "Руслан", "Марьям", "Ибрагим"]
	var routes := _collect_safe_road_routes(6, 12.0, 145.0)
	for index in range(routes.size()):
		var npc := CharacterBody2D.new()
		npc.name = "Villager_%02d" % index
		npc.set_script(NPC_SCRIPT)
		actors_root.add_child(npc)
		npc.call("setup", names[index % names.size()], colours[index % colours.size()], routes[index])
		villagers.append(npc)

func _create_vehicles() -> void:
	var positions := _collect_safe_road_points(4, 15.0, 95.0)
	var colours := [
		Color(0.13, 0.39, 0.58),
		Color(0.58, 0.18, 0.15),
		Color(0.62, 0.62, 0.55),
		Color(0.16, 0.34, 0.24)
	]
	for index in range(positions.size()):
		var car := CharacterBody2D.new()
		car.name = "Vehicle_%02d" % index
		car.set_script(VEHICLE_SCRIPT)
		car.set("body_colour", colours[index % colours.size()])
		actors_root.add_child(car)
		car.global_position = positions[index]["point"]
		var direction: Vector2 = positions[index]["direction"]
		car.rotation = direction.angle() + PI * 0.5
		vehicles.append(car)

func _create_animals() -> void:
	var positions := _collect_safe_road_points(6, 8.0, 72.0)
	var kinds := ["dog", "cat", "chicken", "chicken", "dog", "cat"]
	var colours := [
		Color(0.53, 0.40, 0.29),
		Color(0.38, 0.40, 0.38),
		Color(0.83, 0.78, 0.63),
		Color(0.62, 0.47, 0.30),
		Color(0.33, 0.27, 0.21),
		Color(0.74, 0.68, 0.54)
	]
	for index in range(mini(positions.size(), kinds.size())):
		var animal := CharacterBody2D.new()
		animal.name = "Animal_%02d" % index
		animal.set_script(ANIMAL_SCRIPT)
		actors_root.add_child(animal)
		animal.call("setup", kinds[index], colours[index], positions[index]["point"], 9.0)
		animals.append(animal)

func _collect_safe_road_routes(count: int, min_distance: float, max_distance: float) -> Array[PackedVector2Array]:
	var result: Array[PackedVector2Array] = []
	var candidates := _collect_road_candidates(min_distance, max_distance)
	for candidate in candidates:
		if result.size() >= count:
			break
		var mid: Vector2 = candidate["mid"]
		var direction: Vector2 = candidate["direction"]
		var side: Vector2 = candidate["side"]
		var half_span := minf(7.0, float(candidate["length"]) * 0.22)
		var start_point := mid - direction * half_span + side * 2.8
		var end_point := mid + direction * half_span + side * 2.8
		if not _is_clear_position(start_point, 1.0) or not _is_clear_position(end_point, 1.0):
			start_point = mid - direction * half_span - side * 2.8
			end_point = mid + direction * half_span - side * 2.8
		if _is_clear_position(start_point, 0.65) and _is_clear_position(end_point, 0.65) and _is_spawn_point_available(mid, 9.0):
			var route := PackedVector2Array([start_point, end_point])
			result.append(route)
			occupied_spawn_points.append(mid)
	return result

func _collect_safe_road_points(count: int, min_distance: float, max_distance: float) -> Array[Dictionary]:
	var result: Array[Dictionary] = []
	var candidates := _collect_road_candidates(min_distance, max_distance)
	for candidate in candidates:
		if result.size() >= count:
			break
		var mid: Vector2 = candidate["mid"]
		var side: Vector2 = candidate["side"]
		var point := mid + side * 2.2
		if not _is_clear_position(point, 0.75):
			point = mid - side * 2.2
		if not _is_clear_position(point, 0.75):
			point = mid
		if _is_clear_position(point, 0.4) and _is_spawn_point_available(point, 7.5):
			result.append({"point": point, "direction": candidate["direction"]})
			occupied_spawn_points.append(point)
	return result

func _collect_road_candidates(min_distance: float, max_distance: float) -> Array[Dictionary]:
	var candidates: Array[Dictionary] = []
	var origin := player.global_position / WORLD_SCALE
	for road in map_data.get("roads", []):
		var kind := str(road.get("type", "residential"))
		if kind not in ["residential", "tertiary", "service", "unclassified"]:
			continue
		var points: Array = road.get("points", [])
		for index in range(points.size() - 1):
			var a := Vector2(float(points[index][0]), float(points[index][1]))
			var b := Vector2(float(points[index + 1][0]), float(points[index + 1][1]))
			var segment := b - a
			var segment_length := segment.length()
			if segment_length < 7.0:
				continue
			var direction := segment.normalized()
			var side := Vector2(-direction.y, direction.x)
			var sample_count := maxi(1, int(ceil(segment_length / 15.0)))
			for sample_index in range(sample_count):
				var t := (float(sample_index) + 0.5) / float(sample_count)
				var mid := a.lerp(b, t)
				var distance := mid.distance_to(origin)
				if distance < min_distance or distance > max_distance:
					continue
				var candidate_point := mid + side * 2.6
				if not _is_clear_position(candidate_point, 1.0):
					candidate_point = mid - side * 2.6
					if not _is_clear_position(candidate_point, 1.0):
						candidate_point = mid
				if not _is_clear_position(candidate_point, 0.4):
					continue
				candidates.append({
					"a": a,
					"b": b,
					"mid": mid,
					"length": segment_length,
					"direction": direction,
					"side": side,
					"distance": distance
				})
	candidates.sort_custom(func(left: Dictionary, right: Dictionary) -> bool:
		return float(left["distance"]) < float(right["distance"])
	)
	return candidates

func _is_spawn_point_available(point: Vector2, minimum_distance: float) -> bool:
	for occupied in occupied_spawn_points:
		if occupied.distance_to(point) < minimum_distance:
			return false
	return true

func _is_clear_position(point: Vector2, edge_clearance: float) -> bool:
	for building in map_data.get("buildings", []):
		var raw: Array = building.get("points", [])
		if raw.size() < 3:
			continue
		var polygon := PackedVector2Array()
		for value in raw:
			polygon.append(Vector2(float(value[0]), float(value[1])))
		if Geometry2D.is_point_in_polygon(point, polygon):
			return false
		for index in range(polygon.size()):
			var a := polygon[index]
			var b := polygon[(index + 1) % polygon.size()]
			var segment := b - a
			if segment.length_squared() < 0.001:
				continue
			var t := clampf((point - a).dot(segment) / segment.length_squared(), 0.0, 1.0)
			if point.distance_to(a + segment * t) < edge_clearance:
				return false
	return true

func _create_sound_manager() -> void:
	sound_manager = Node.new()
	sound_manager.name = "SoundManager"
	sound_manager.set_script(SOUND_SCRIPT)
	add_child(sound_manager)
	sound_manager.call("set_enabled", sound_enabled)

func _update_sound_events(delta: float) -> void:
	if sound_manager == null or not sound_enabled or player == null:
		return
	if player.is_in_vehicle():
		footstep_timer = 0.0
		if vehicle_gas:
			engine_sfx_timer += delta
			if engine_sfx_timer >= 0.65:
				engine_sfx_timer = 0.0
				sound_manager.call("play_engine")
	else:
		engine_sfx_timer = 0.0
		if player.velocity.length() > 0.18:
			footstep_timer += delta
			if footstep_timer >= 0.42:
				footstep_timer = 0.0
				sound_manager.call("play_step")
		else:
			footstep_timer = 0.0
	bird_sfx_timer -= delta
	if bird_sfx_timer <= 0.0:
		bird_sfx_timer = randf_range(10.0, 22.0)
		sound_manager.call("play_bird")

func play_ui_sound() -> void:
	if sound_manager and sound_enabled:
		sound_manager.call("play_ui")

func _create_hud() -> void:
	hud = CanvasLayer.new()
	hud.name = "HUD"
	hud.set_script(HUD_SCRIPT)
	hud.call("configure", self, map_data)
	add_child(hud)
	var mobile_layer := CanvasLayer.new()
	mobile_layer.name = "MobileControlsLayer"
	mobile_layer.layer = 3
	add_child(mobile_layer)
	mobile_controls = Control.new()
	mobile_controls.name = "MobileControls"
	mobile_controls.set_script(MOBILE_SCRIPT)
	mobile_controls.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mobile_controls.call("configure", self)
	mobile_layer.add_child(mobile_controls)

func set_virtual_move(value: Vector2) -> void:
	player.call("set_virtual_move", value)

func add_look_delta(value: Vector2) -> void:
	player.call("add_look_delta", value)
	if renderer:
		renderer.call("set_camera_pitch", float(player.get("pitch")))

func set_sprint(value: bool) -> void:
	player.call("set_sprint", value)

func set_vehicle_gas(value: bool) -> void:
	vehicle_gas = value
	if player:
		player.call("set_vehicle_gas", value)

func set_vehicle_brake(value: bool) -> void:
	vehicle_brake = value
	if player:
		player.call("set_vehicle_brake", value)

func press_action() -> void:
	play_ui_sound()
	if sound_manager and sound_enabled:
		sound_manager.call("play_interaction")
	if dialogue_open:
		close_dialogue()
		return
	if player.is_in_vehicle():
		player.call("leave_vehicle")
		vehicle_gas = false
		vehicle_brake = false
		_refresh_vehicle_controls()
		return
	var player_position := player.global_position
	var nearest_npc: Node2D
	var npc_distance := 2.8
	for npc in villagers:
		var distance := _front_interaction_distance(npc.global_position, 2.8, 0.95)
		if distance >= 0.0 and distance < npc_distance:
			npc_distance = distance
			nearest_npc = npc
	var nearest_vehicle: Node2D
	var vehicle_distance := 3.2
	for car in vehicles:
		var distance := _front_interaction_distance(car.global_position, 3.2, 1.25)
		if distance >= 0.0 and distance < vehicle_distance:
			vehicle_distance = distance
			nearest_vehicle = car
	if nearest_npc != null and (nearest_vehicle == null or npc_distance <= vehicle_distance):
		nearest_npc.call("start_talking")
		dialogue_open = true
		var name := str(nearest_npc.get("display_name"))
		var message := str(nearest_npc.call("get_dialogue"))
		hud.call("show_dialogue", "%s\n%s" % [name, message])
		if quest_stage == 0:
			quest_stage = 1
			_update_quest_text()
		return
	if nearest_vehicle != null:
		player.call("enter_vehicle", nearest_vehicle)
		if quest_stage == 2:
			mission_drive_last_position = player.global_position
		_refresh_vehicle_controls()
		return
	var nearest_animal: Node2D
	var animal_distance := 2.0
	for animal in animals:
		var distance := _front_interaction_distance(animal.global_position, 2.0, 0.9)
		if distance >= 0.0 and distance < animal_distance:
			animal_distance = distance
			nearest_animal = animal
	if nearest_animal != null:
		var animal_kind := str(nearest_animal.get("animal_type"))
		var animal_title := "Собака" if animal_kind == "dog" else ("Кошка" if animal_kind == "cat" else "Курица")
		hud.call("show_dialogue", animal_title + "\nЖивотное подошло близко. Ты можешь спокойно осмотреть его.")
		dialogue_open = true
		return
	var nearest_poi: Dictionary = {}
	var nearest_poi_depth := 6.0
	for poi in map_data.get("pois", []):
		var poi_point: Array = poi.get("point", [])
		if poi_point.size() < 2:
			continue
		var candidate_point := Vector2(float(poi_point[0]), float(poi_point[1]))
		var poi_distance := _front_interaction_distance(candidate_point, 6.0, 2.0)
		if poi_distance >= 0.0 and poi_distance < nearest_poi_depth:
			nearest_poi_depth = poi_distance
			nearest_poi = {
				"name": str(poi.get("name", "")) if not str(poi.get("name", "")).is_empty() else _poi_default_name(str(poi.get("type", ""))),
				"distance": poi_distance,
				"type": str(poi.get("type", ""))
			}
	if not nearest_poi.is_empty():
		var label := str(nearest_poi.get("name", "Ориентир"))
		hud.call("show_dialogue", label + "\nОбъект отмечен на реальной карте Нового Реданта.")
		dialogue_open = true
		return
	hud.call("show_dialogue", "Рядом пока никого нет. Подойди ближе к жителю или автомобилю.")
	dialogue_open = true

func _front_interaction_distance(target: Vector2, max_distance: float, max_lateral: float) -> float:
	var offset := target - player.global_position
	var forward: Vector2 = player.call("get_forward_vector")
	var depth := offset.dot(forward)
	if depth < 0.0 or depth > max_distance:
		return -1.0
	var lateral := absf(forward.cross(offset))
	if lateral > max_lateral:
		return -1.0
	return depth

func close_dialogue() -> void:
	dialogue_open = false
	hud.call("hide_dialogue")
	for npc in villagers:
		npc.call("stop_talking")

func exit_vehicle() -> void:
	if player.is_in_vehicle():
		player.call("leave_vehicle")
		vehicle_gas = false
		vehicle_brake = false
		_refresh_vehicle_controls()

func _refresh_vehicle_controls() -> void:
	if mobile_controls:
		mobile_controls.call("set_vehicle_mode", player.is_in_vehicle())

func _nearest_poi(position: Vector2, exclude_visited: bool = false) -> Dictionary:
	var best: Dictionary = {}
	var best_distance := 24.0
	for poi in map_data.get("pois", []):
		var poi_id := int(poi.get("id", 0))
		if exclude_visited and visited_poi_ids.has(poi_id):
			continue
		var point: Array = poi.get("point", [])
		if point.size() < 2:
			continue
		var distance := position.distance_to(Vector2(float(point[0]), float(point[1])))
		if distance < best_distance:
			best_distance = distance
			best = {
				"id": poi_id,
				"name": str(poi.get("name", "")) if not str(poi.get("name", "")).is_empty() else _poi_default_name(str(poi.get("type", ""))),
				"distance": distance,
				"type": str(poi.get("type", ""))
			}
	return best

func _poi_default_name(kind: String) -> String:
	match kind:
		"place_of_worship":
			return "Мечеть"
		"school":
			return "Школа"
		"community_centre":
			return "Дом культуры"
		"fuel":
			return "АЗС"
		"shelter":
			return "Остановка"
		"outpost":
			return "Пункт выдачи"
		_:
			return "Ориентир"

func _update_mission_drive() -> void:
	if quest_stage != 2:
		return
	if not player.is_in_vehicle():
		mission_drive_last_position = Vector2.ZERO
		return
	var current_position := player.global_position
	if mission_drive_last_position == Vector2.ZERO:
		mission_drive_last_position = current_position
		return
	mission_drive_distance += current_position.distance_to(mission_drive_last_position)
	mission_drive_last_position = current_position
	if mission_drive_distance >= 45.0:
		quest_stage = 3
		coins += 200
		mission_drive_last_position = Vector2.ZERO
		hud.call("show_dialogue", "Поездка завершена!\\nНаграда: 200 игровых монет. Теперь посети ещё один местный ориентир.")
		dialogue_open = true
		_update_quest_text()
		hud.call("update_money", coins)

func _check_quest_progress() -> void:
	if quest_stage != 1 and quest_stage != 3:
		return
	var nearest := _nearest_poi(player.global_position, true)
	if nearest.is_empty() or float(nearest.get("distance", INF)) > 14.0:
		return
	var poi_id := int(nearest.get("id", 0))
	if poi_id != 0 and not visited_poi_ids.has(poi_id):
		visited_poi_ids.append(poi_id)
	if quest_stage == 1:
		quest_stage = 2
		coins += 150
		hud.call("show_dialogue", "Ориентир найден!\\nНаграда: 150 игровых монет. Теперь найди автомобиль и проедь хотя бы 45 метров.")
		dialogue_open = true
		_update_quest_text()
		hud.call("update_money", coins)
	elif quest_stage == 3:
		quest_stage = 4
		coins += 300
		hud.call("show_dialogue", "Маршрут по селу завершён!\\nНаграда: 300 игровых монет. Теперь ты можешь свободно исследовать Новый Редант.")
		dialogue_open = true
		_update_quest_text()
		hud.call("update_money", coins)

func _update_quest_text() -> void:
	match quest_stage:
		0:
			hud.call("update_quest", "Знакомство с селом\\nПоговори с местным жителем")
		1:
			hud.call("update_quest", "Первый ориентир\\nДойди до отмеченного места")
		2:
			var progress := int(clampf(mission_drive_distance / 45.0, 0.0, 1.0) * 100.0)
			hud.call("update_quest", "Первая поездка\\nПроедь 45 м на автомобиле · %d%%" % progress)
		3:
			hud.call("update_quest", "Второй ориентир\\nПосети ещё одно место в селе")
		4:
			hud.call("update_quest", "Маршрут завершён\\nИсследуй Новый Редант свободно")
		_:
			hud.call("update_quest", "Свободное исследование")

func _update_location() -> void:
	var point := player.global_position
	var best_name := ""
	var best_distance := INF
	for road in map_data.get("roads", []):
		var name := str(road.get("name", ""))
		if name.is_empty():
			continue
		var points: Array = road.get("points", [])
		for index in range(points.size() - 1):
			var a := Vector2(float(points[index][0]), float(points[index][1]))
			var b := Vector2(float(points[index + 1][0]), float(points[index + 1][1]))
			var segment := b - a
			if segment.length_squared() < 0.001:
				continue
			var t := clampf((point - a).dot(segment) / segment.length_squared(), 0.0, 1.0)
			var nearest := a + segment * t
			var distance := point.distance_to(nearest)
			if distance < best_distance:
				best_distance = distance
				best_name = name
	if best_distance > 80.0:
		best_name = "Новый Редант · проверка координат"
	elif best_name.is_empty():
		best_name = "Новый Редант"
	hud.call("update_location", "Рядом: " + best_name)

func _update_hud() -> void:
	var hours := int(floor(game_hour))
	var minutes := int(floor((game_hour - float(hours)) * 60.0))
	var time_text := "%02d:%02d" % [hours, minutes]
	hud.call("update_clock", time_text, weather)
	hud.call("update_quest", _quest_text())
	hud.call("update_money", coins)
	hud.call("refresh_settings", weather, graphics_quality, sound_enabled, auto_save, time_text, winter_mode, blue_hour_mode, interior_mapping, volumetric_light, procedural_textures, facade_greebles, displacement_mode, holiday_dressing)

func _quest_text() -> String:
	match quest_stage:
		0:
			return "Знакомство с селом\nПоговори с местным жителем"
		1:
			return "Первый ориентир\nДойди до отмеченного места"
		2:
			var progress := int(clampf(mission_drive_distance / 45.0, 0.0, 1.0) * 100.0)
			return "Первая поездка\nПроедь 45 м на автомобиле · %d%%" % progress
		3:
			return "Второй ориентир\nПосети ещё одно место в селе"
		4:
			return "Маршрут завершён\nИсследуй Новый Редант свободно"
		_:
			return "Свободное исследование"

func cycle_weather() -> void:
	play_ui_sound()
	match weather:
		"Снег":
			weather = "Ясно"
		"Ясно":
			weather = "Дождь"
		_:
			weather = "Снег" if winter_mode else "Ясно"
	_update_world_look()
	_update_hud()

func toggle_graphics() -> void:
	play_ui_sound()
	graphics_quality = "Высокое" if graphics_quality == "Баланс" else "Баланс"
	_update_world_look()
	_update_hud()

func toggle_sound() -> void:
	sound_enabled = not sound_enabled
	if sound_manager:
		sound_manager.call("set_enabled", sound_enabled)
	if sound_enabled:
		play_ui_sound()
	_update_hud()

func cycle_time() -> void:
	play_ui_sound()
	game_hour = fposmod(game_hour + 6.0, 24.0)
	_update_world_look()
	_update_hud()

func toggle_auto_save() -> void:
	play_ui_sound()
	auto_save = not auto_save
	_update_hud()

func toggle_winter_mode() -> void:
	play_ui_sound()
	winter_mode = not winter_mode
	if winter_mode:
		weather = "Снег"
	elif weather == "Снег":
		weather = "Ясно"
	_update_world_look()
	_update_hud()

func toggle_blue_hour() -> void:
	play_ui_sound()
	blue_hour_mode = not blue_hour_mode
	_update_world_look()
	_update_hud()

func toggle_interior_mapping() -> void:
	play_ui_sound()
	interior_mapping = not interior_mapping
	_update_world_look()
	_update_hud()

func toggle_volumetric_light() -> void:
	play_ui_sound()
	volumetric_light = not volumetric_light
	_update_world_look()
	_update_hud()

func toggle_procedural_textures() -> void:
	play_ui_sound()
	procedural_textures = not procedural_textures
	_update_world_look()
	_update_hud()

func toggle_facade_greebles() -> void:
	play_ui_sound()
	facade_greebles = not facade_greebles
	_update_world_look()
	_update_hud()

func toggle_holiday_dressing() -> void:
	play_ui_sound()
	holiday_dressing = not holiday_dressing
	_update_world_look()
	_update_hud()

func toggle_displacement_mode() -> void:
	play_ui_sound()
	displacement_mode = not displacement_mode
	_update_world_look()
	_update_hud()

func _update_world_look() -> void:
	var solar := sin((game_hour - 6.0) / 12.0 * PI)
	var daylight := clampf((solar + 0.05) / 0.55, 0.18, 1.0)
	if blue_hour_mode:
		daylight = minf(daylight, 0.38)
	if renderer:
		renderer.call("set_environment", daylight, weather, graphics_quality)
		renderer.call("set_visual_options", winter_mode, blue_hour_mode, interior_mapping, volumetric_light, procedural_textures, facade_greebles, displacement_mode, holiday_dressing)
	if weather == "Дождь":
		modulate = Color(0.83, 0.88, 0.96)
	elif weather == "Снег":
		modulate = Color(0.90, 0.94, 1.0)
	else:
		modulate = Color.WHITE.lerp(Color(0.55, 0.62, 0.78), 1.0 - daylight)

func save_game() -> void:
	play_ui_sound()
	var config := ConfigFile.new()
	config.set_value("player", "position", player.global_position)
	config.set_value("player", "coordinate_version", 2)
	config.set_value("player", "quest_stage", quest_stage)
	config.set_value("player", "coins", coins)
	config.set_value("player", "visited_poi_ids", visited_poi_ids)
	config.set_value("player", "mission_drive_distance", mission_drive_distance)
	config.set_value("world", "hour", game_hour)
	config.set_value("world", "weather", weather)
	config.set_value("settings", "graphics", graphics_quality)
	config.set_value("settings", "sound", sound_enabled)
	config.set_value("settings", "auto_save", auto_save)
	config.set_value("settings", "winter", winter_mode)
	config.set_value("settings", "blue_hour", blue_hour_mode)
	config.set_value("settings", "interiors", interior_mapping)
	config.set_value("settings", "volumetric_light", volumetric_light)
	config.set_value("settings", "procedural_textures", procedural_textures)
	config.set_value("settings", "facade_greebles", facade_greebles)
	config.set_value("settings", "displacement", displacement_mode)
	config.set_value("settings", "holiday_dressing", holiday_dressing)
	var error := config.save("user://novy_redant_2d.cfg")
	if error == OK:
		if hud:
			hud.call("show_dialogue", "Игра сохранена на устройстве.")
			dialogue_open = true
	else:
		push_warning("Could not save 2D game: " + str(error))

func _nearest_road_distance(point: Vector2) -> float:
	var best_distance := INF
	for road in map_data.get("roads", []):
		var points: Array = road.get("points", [])
		for index in range(points.size() - 1):
			var a := Vector2(float(points[index][0]), float(points[index][1]))
			var b := Vector2(float(points[index + 1][0]), float(points[index + 1][1]))
			var segment := b - a
			if segment.length_squared() < 0.001:
				continue
			var t := clampf((point - a).dot(segment) / segment.length_squared(), 0.0, 1.0)
			best_distance = minf(best_distance, point.distance_to(a + segment * t))
	return best_distance

func _is_valid_map_position(point: Vector2) -> bool:
	var bounds: Dictionary = map_data.get("local_bounds", {})
	if bounds.is_empty():
		return _nearest_road_distance(point) <= 65.0
	var margin := 35.0
	if point.x < float(bounds.get("min_x", -INF)) - margin or point.x > float(bounds.get("max_x", INF)) + margin:
		return false
	if point.y < float(bounds.get("min_z", -INF)) - margin or point.y > float(bounds.get("max_z", INF)) + margin:
		return false
	return _nearest_road_distance(point) <= 65.0

func _load_game() -> void:
	var config := ConfigFile.new()
	if config.load("user://novy_redant_2d.cfg") != OK:
		print("No previous save: using the verified New Redant start point.")
		return

	var saved_position: Variant = config.get_value("player", "position", player.global_position)
	var coordinate_version := int(config.get_value("player", "coordinate_version", 0))
	var migrated_position := false
	if saved_position is Vector2:
		var candidate: Vector2 = saved_position
		var legacy_candidate: Vector2 = candidate / 8.0
		var direct_valid := _is_valid_map_position(candidate)
		var legacy_valid := coordinate_version < 2 and _is_valid_map_position(legacy_candidate)
		if legacy_valid and not direct_valid:
			player.global_position = legacy_candidate
			migrated_position = true
			print("Migrated legacy x8 save position: ", candidate, " -> ", player.global_position)
		elif legacy_valid and direct_valid:
			var direct_road_distance := _nearest_road_distance(candidate)
			var legacy_road_distance := _nearest_road_distance(legacy_candidate)
			if legacy_road_distance + 8.0 < direct_road_distance:
				player.global_position = legacy_candidate
				migrated_position = true
				print("Migrated ambiguous legacy x8 save by road proximity: ", candidate, " -> ", player.global_position)
			else:
				player.global_position = candidate
				print("Accepted valid first-person save without legacy coordinate marker: ", candidate)
		elif direct_valid:
			player.global_position = candidate
			print("Save position accepted in current map coordinates: ", candidate)
		elif legacy_valid:
			player.global_position = legacy_candidate
			migrated_position = true
			print("Migrated legacy x8 save position: ", candidate, " -> ", player.global_position)
		else:
			player.global_position = _find_start_position()
			migrated_position = true
			print("Discarded out-of-map save position and restored New Redant start: ", candidate)

	quest_stage = int(config.get_value("player", "quest_stage", 0))
	coins = int(config.get_value("player", "coins", 250))
	var saved_poi_ids: Variant = config.get_value("player", "visited_poi_ids", [])
	visited_poi_ids.clear()
	if saved_poi_ids is Array:
		for value in saved_poi_ids:
			visited_poi_ids.append(int(value))
	mission_drive_distance = float(config.get_value("player", "mission_drive_distance", 0.0))
	game_hour = float(config.get_value("world", "hour", 17.35))
	weather = str(config.get_value("world", "weather", "Снег"))
	graphics_quality = str(config.get_value("settings", "graphics", "Баланс"))
	sound_enabled = bool(config.get_value("settings", "sound", true))
	auto_save = bool(config.get_value("settings", "auto_save", true))
	winter_mode = bool(config.get_value("settings", "winter", true))
	blue_hour_mode = bool(config.get_value("settings", "blue_hour", true))
	interior_mapping = bool(config.get_value("settings", "interiors", true))
	volumetric_light = bool(config.get_value("settings", "volumetric_light", true))
	procedural_textures = bool(config.get_value("settings", "procedural_textures", true))
	facade_greebles = bool(config.get_value("settings", "facade_greebles", true))
	displacement_mode = bool(config.get_value("settings", "displacement", true))
	holiday_dressing = bool(config.get_value("settings", "holiday_dressing", true))

	if migrated_position or coordinate_version < 2:
		config.set_value("player", "position", player.global_position)
		config.set_value("player", "coordinate_version", 2)
		var migration_save_error := config.save("user://novy_redant_2d.cfg")
		if migration_save_error != OK:
			push_warning("Could not write migrated save format: " + str(migration_save_error))

func toggle_map() -> void:
	play_ui_sound()
	hud.call("toggle_map")

func toggle_inventory() -> void:
	play_ui_sound()
	hud.call("toggle_inventory")

func toggle_settings() -> void:
	play_ui_sound()
	hud.call("toggle_settings")
