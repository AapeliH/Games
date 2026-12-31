## Boot scene entry point (M0).
## Responsibilities per AI_BUILD_INSTRUCTIONS.md:
## 1. Validate content at boot — fail loudly with file+field names, never continue.
## 2. Smoke-check autoload services exist.
## 3. (Later milestones) load save, route to first mode via SceneRouter.
extends Node2D

func _ready() -> void:
	print("[Boot] Questv1 booting (Godot %s)" % Engine.get_version_info()["string"])

	# 1. Content validation — abort hard on any error.
	var errors := ContentValidator.validate()
	if not errors.is_empty():
		push_error("[Boot] Content validation FAILED with %d error(s):" % errors.size())
		for e in errors:
			push_error("  " + e)
		print("[Boot] Aborting boot due to invalid content.")
		get_tree().quit(1)
		return
	print("[Boot] Content validation passed.")

	# 2. Service smoke checks.
	var required_services := ["GameRng", "SaveService", "SceneRouter"]
	for service_name in required_services:
		if get_node_or_null("/root/" + service_name) == null:
			push_error("[Boot] Missing autoload: %s" % service_name)
			get_tree().quit(1)
			return
	print("[Boot] Autoloads present: %s" % ", ".join(required_services))

	# RNG determinism smoke check (same seed -> same first value).
	var a: int = GameRng.stream("boot_smoke").randi()
	GameRng.reseed(GameRng.get_base_seed())
	var b: int = GameRng.stream("boot_smoke").randi()
	if a != b:
		push_error("[Boot] RNG determinism check failed: %d != %d" % [a, b])
		get_tree().quit(1)
		return
	print("[Boot] RNG determinism check passed (stream sample: %d)." % a)

	print("[Boot] M0 boot OK. Placeholder scene - no further routing yet.")