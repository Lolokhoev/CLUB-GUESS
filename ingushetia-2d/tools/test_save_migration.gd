extends SceneTree

const START_LAT := 43.472247525116465
const START_LON := 44.80531634179358
const MAP_PATH := "res://data/novy_redant_osm.json"
const SAVE_PATH := "user://novy_redant_2d.cfg"

func _initialize() -> void:
	call_deferred("_run_migration_test")

func _run_migration_test() -> void:
	var file := FileAccess.open(MAP_PATH, FileAccess.READ)
	if file == null:
		push_error("SAVE_MIGRATION_TEST_FAILED: map file is missing.")
		quit(1)
		return

	var parsed: Variant = JSON.parse_string(file.get_as_text())
	if not parsed is Dictionary:
		push_error("SAVE_MIGRATION_TEST_FAILED: map JSON could not be parsed.")
		quit(1)
		return

	var data: Dictionary = parsed
	var centre: Dictionary = data.get("centre", {})
	var target := Vector2(
		(START_LON - float(centre.get("lon", 44.80733))) * 111320.0 * cos(deg_to_rad(float(centre.get("lat", 43.47201)))),
		-(START_LAT - float(centre.get("lat", 43.47201))) * 111320.0
	)
	var nearest_point := target
	var nearest_distance := INF

	for road in data.get("roads", []):
		var points: Array = road.get("points", [])
		for index in range(points.size() - 1):
			var a := Vector2(float(points[index][0]), float(points[index][1]))
			var b := Vector2(float(points[index + 1][0]), float(points[index + 1][1]))
			var segment := b - a
			if segment.length_squared() < 0.001:
				continue
			var t := clampf((target - a).dot(segment) / segment.length_squared(), 0.0, 1.0)
			var candidate := a + segment * t
			var distance := candidate.distance_to(target)
			if distance < nearest_distance:
				nearest_distance = distance
				nearest_point = candidate

	if nearest_distance > 30.0:
		push_error("SAVE_MIGRATION_TEST_FAILED: expected start point is not near a mapped road.")
		quit(1)
		return

	# Simulate a save made by the older 8x-scale top-down build.
	var config := ConfigFile.new()
	config.set_value("player", "position", nearest_point * 8.0)
	config.set_value("player", "coins", 250)
	var save_error := config.save(SAVE_PATH)
	if save_error != OK:
		push_error("SAVE_MIGRATION_TEST_FAILED: could not create legacy save.")
		quit(1)
		return

	var game_scene := load("res://scenes/main.tscn")
	if game_scene == null:
		push_error("SAVE_MIGRATION_TEST_FAILED: main scene failed to load.")
		quit(1)
		return

	var game: Node = game_scene.instantiate()
	root.add_child(game)
	await process_frame

	var player: CharacterBody2D = game.get("player")
	if player == null:
		push_error("SAVE_MIGRATION_TEST_FAILED: player was not created.")
		quit(1)
		return

	var migration_error := player.global_position.distance_to(nearest_point)
	if migration_error > 0.5:
		push_error("SAVE_MIGRATION_TEST_FAILED: legacy position was not migrated. Error metres: " + str(migration_error))
		quit(1)
		return

	var renderer: Node2D = game.get("renderer")
	if renderer == null:
		push_error("SAVE_MIGRATION_TEST_FAILED: first-person renderer is missing.")
		quit(1)
		return

	var walls: Variant = renderer.get("wall_segments")
	if not walls is Array or walls.size() < 1000:
		push_error("SAVE_MIGRATION_TEST_FAILED: real building geometry did not load.")
		quit(1)
		return

	var migrated_config := ConfigFile.new()
	if migrated_config.load(SAVE_PATH) != OK:
		push_error("SAVE_MIGRATION_TEST_FAILED: migrated save was not written.")
		quit(1)
		return
	var version := int(migrated_config.get_value("player", "coordinate_version", 0))
	if version != 2:
		push_error("SAVE_MIGRATION_TEST_FAILED: save coordinate version is not 2.")
		quit(1)
		return

	print("SAVE_MIGRATION_OK | legacy x8 position migrated | position=", player.global_position, " | wall segments=", walls.size(), " | road offset=", nearest_distance)

	# Also protect a first-person save created before the explicit coordinate version was added.
	var current_scale_config := ConfigFile.new()
	current_scale_config.set_value("player", "position", nearest_point)
	current_scale_config.set_value("player", "coins", 275)
	if current_scale_config.save(SAVE_PATH) != OK:
		push_error("SAVE_MIGRATION_TEST_FAILED: could not create unversioned first-person save.")
		quit(1)
		return

	var second_game: Node = game_scene.instantiate()
	root.add_child(second_game)
	await process_frame
	var second_player: CharacterBody2D = second_game.get("player")
	if second_player == null or second_player.global_position.distance_to(nearest_point) > 0.5:
		push_error("SAVE_MIGRATION_TEST_FAILED: valid first-person save was incorrectly divided by 8.")
		quit(1)
		return

	print("SAVE_COMPATIBILITY_OK | both legacy x8 and current unversioned saves are preserved.")
	quit(0)
