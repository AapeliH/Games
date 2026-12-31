## Shared game-state types and enums (M0).
## Mode ownership lives in SceneRouter (single authoritative owner); this file
## holds the type definitions other systems reference.
class_name GameState

enum GameMode {
	BOOT,
	MAIN_MENU,
	CHARACTER_SELECT,
	CLASS_SELECT,
	REGION_SELECT,
	CAMPAIGN_MAP,
	ADVENTURE_LEVEL,
	TOWN,
	HUB,
	ARENA,
	REST_SITE,
	CUTSCENE,
	PAUSED,
}
