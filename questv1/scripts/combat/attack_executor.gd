## Executes an AttackDefinition's effect and resolves hits (COMBAT_SYSTEM.md §7).
## Static helpers only — no persistent state. Spawns hitboxes/projectiles and
## performs the damage pipeline: DamageCalculator -> Hurtbox invulnerability ->
## defender.take_hit -> CombatService broadcast (if present in scene).
class_name AttackExecutor
extends RefCounted

static var _balance: CombatBalance = preload("res://data/balance/combat_balance.tres")

## Spawns the attack's effect relative to the actor. `direction` is -1 or +1.
static func execute(actor: Node2D, attack: AttackDefinition, direction: int) -> void:
	var parent := actor.get_parent()
	if parent == null:
		push_error("[AttackExecutor] Actor has no parent; cannot spawn effect.")
		return
	var dir := 1 if direction >= 0 else -1
	match attack.effect_type:
		AttackDefinition.EffectType.MELEE_HITBOX:
			var hitbox := Hitbox.new()
			hitbox.setup(attack, actor, dir)
			parent.add_child(hitbox)
			hitbox.global_position = actor.global_position + Vector2(
				attack.hitbox_offset.x * float(dir), attack.hitbox_offset.y
			)
		AttackDefinition.EffectType.PROJECTILE:
			var projectile := Projectile.new()
			projectile.setup(attack, actor, dir)
			parent.add_child(projectile)
			projectile.global_position = actor.global_position + Vector2(10.0 * float(dir), -10.0)
		AttackDefinition.EffectType.AREA:
			_execute_area(actor, attack)
	_show_activation_flash(actor, attack)


static func _execute_area(actor: Node2D, attack: AttackDefinition) -> void:
	var space := actor.get_world_2d().direct_space_state
	if space == null:
		return
	var params := PhysicsShapeQueryParameters2D.new()
	var circle := CircleShape2D.new()
	circle.radius = attack.area_radius
	params.shape = circle
	params.transform = Transform2D(0.0, actor.global_position)
	params.collision_mask = Hurtbox.LAYER
	params.collide_with_areas = true
	for result: Dictionary in space.intersect_shape(params, 16):
		var area := result.get("collider") as Hurtbox
		if area == null or area.owner_actor == null or area.owner_actor == actor:
			continue
		if not area.can_be_hit():
			continue
		var dx: int = 1 if area.owner_actor.global_position.x >= actor.global_position.x else -1
		resolve_hit(actor, area, attack, dx)


static func _show_activation_flash(actor: Node2D, attack: AttackDefinition) -> void:
	var visual := ColorRect.new()
	var size := 64.0 + attack.area_radius * 0.25
	visual.size = Vector2(size, size)
	visual.position = -visual.size * 0.5
	visual.color = Color(1.0, 1.0, 1.0, 0.25) if attack.category == AttackDefinition.Category.PHYSICAL \
		else Color(0.5, 0.6, 1.0, 0.3)
	visual.z_index = 10
	actor.get_parent().add_child(visual)
	visual.global_position = actor.global_position + Vector2(0.0, -11.0)
	var tween := visual.create_tween()
	tween.tween_property(visual, "modulate:a", 0.0, 0.15)
	tween.tween_callback(visual.queue_free)


## Full hit resolution for a single (attacker, hurtbox) pair.
## `result` gains a "source" key before being handed to the defender.
static func resolve_hit(attacker: Node2D, hurtbox: Hurtbox, attack: AttackDefinition, direction: int) -> void:
	var defender := hurtbox.owner_actor as Node2D
	if defender == null or defender == attacker:
		return
	var attacker_stats := attacker.get("stats") as PlayerStats
	var defender_stats := defender.get("stats") as PlayerStats
	if attacker_stats == null or defender_stats == null:
		push_error("[AttackExecutor] Actor missing PlayerStats: %s / %s" % [attacker, defender])
		return

	var rng := _combat_rng(attacker)
	var result := DamageCalculator.calculate(attacker_stats, defender_stats, attack, _balance, rng)
	result["source"] = attacker

	hurtbox.start_invulnerability()

	if defender.has_method("take_hit"):
		defender.take_hit(result, direction, attack)

	var service := attacker.get_tree().get_first_node_in_group("combat_service") as CombatService
	if service != null:
		service.report_hit(attacker, defender, attack, result)


static func _combat_rng(actor: Node) -> RandomNumberGenerator:
	var rng_node := actor.get_node_or_null(^"/root/GameRng")
	if rng_node != null and rng_node.has_method(&"stream"):
		return (rng_node as Node).call(&"stream", "combat") as RandomNumberGenerator
	return RandomNumberGenerator.new()
