## Autoload singleton: GameRng.
## Seeded RNG service with named per-system streams (ARCHITECTURE.md invariant:
## "Seeded RNG service: systems ask for `rng.stream("loot")`, never global randi()").
## Each stream is deterministic from (base seed, stream name), so runs are
## reproducible and streams don't perturb each other.
extends Node

const DEFAULT_SEED := 0x5EED3210

var _base_seed: int = DEFAULT_SEED
var _streams: Dictionary = {}


## Returns the named RNG stream, creating it on first use.
func stream(stream_name: String) -> RandomNumberGenerator:
	if not _streams.has(stream_name):
		var rng := RandomNumberGenerator.new()
		rng.seed = hash_to_seed(_base_seed, stream_name)
		_streams[stream_name] = rng
	return _streams[stream_name]


## Reseeds all streams (e.g. new game or daily seed). Existing streams are rebuilt.
func reseed(new_seed: int) -> void:
	_base_seed = new_seed
	_streams.clear()


func get_base_seed() -> int:
	return _base_seed


## Deterministic 64-bit seed derived from a parent seed and a stream name.
func hash_to_seed(parent_seed: int, stream_name: String) -> int:
	var ctx := HashingContext.new()
	ctx.start(HashingContext.HASH_SHA256)
	ctx.update(var_to_bytes(parent_seed))
	ctx.update(stream_name.to_utf8_buffer())
	var digest: PackedByteArray = ctx.finish()
	# Use the first 8 bytes as a signed 64-bit seed.
	return digest.decode_s64(0)