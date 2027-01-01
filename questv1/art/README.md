# questv1 art

Art working area for questv1. Style rules, technical constraints, asset
specs and the acceptance checklist live in `../docs/ART_AND_VISUALS.md`.

## Folders

- `raw/` - original art exports (spritesheets, reference sheets, sketches).
  Not loaded by the game; processed into game-ready assets.
- `ref/` - reference/spec material (what we want made, concept notes).
- Processed game-ready assets go elsewhere per `ARCHITECTURE.md` §3
  (`assets/sprites/<area>/`), named to match the ids in `ART_AND_VISUALS.md` §4.

## Target color scheme (approved 2027-01-01)

The master palette core for the whole game. All art - generated or
hand-made - draws from these 12 colors (plus dithered blends of adjacent
entries). Palette extensions must be recorded in `../docs/ART_AND_VISUALS.md` §2.

| Name | Hex | Role |
| --- | --- | --- |
| Void black | `#080B18` | Outlines, deepest shadows, void/backdrop |
| Midnight blue | `#11172B` | Dark backgrounds, night interiors |
| Deep blue | `#202448` | Shadowed mid-darks, background walls |
| Shadow violet | `#302653` | Deep shadow tint, dusk mids |
| Royal violet | `#48366F` | Shadow mids, cloth, magical darks |
| Mystic purple | `#65518F` | Magic accents, enemy highlights |
| Deep forest | `#233D3B` | Foliage, sewer grime, dark greens |
| Enchanted green | `#28594C` | Mid greens, moss, slime |
| Emerald teal | `#397B68` | Mid teals, stone with magic |
| Magic teal | `#58A58B` | Magic glows, energy, highlights |
| Spirit glow | `#83C9AE` | Bright magic, glow cores |
| Light magic | `#A9E8D0` | Brightest magic, VFX peaks, UI glow |

Note: `ART_AND_VISUALS.md` §2 mentions warm light sources (torches,
lanterns); warm accent colors are not in this scheme yet - if/when warm
lights are needed, pick 1-3 warm tones and record them as palette
extensions in the design doc.

## Files on hand (2027-01-01)

- `raw/main_character_Sprite_Sheet.png` - 1536x1024, grid of character pose
  frames on a light background. Fully opaque, ~60k colors: NOT game-ready
  (no alpha, no palette compliance, no clean 32x32 grid cut). Kept as
  reference/concept art; a game-ready sheet still needs production.
- `raw/level_tileset_Moonlit_Watermill.png` - 1672x941, mix of tile blocks
  and scenery previews for the Moonlit Watermill (`lvl_mill`). Dimensions
  not divisible by 16; opaque, ~138k colors. Reference only for now.

Both are concept/reference material. Game-ready assets must follow
`../docs/ART_AND_VISUALS.md` §3 (32x32 character cells, 16x16 tiles,
alpha, palette) and be produced/sliced into `assets/sprites/<area>/`.

## Licensing (hard rule)

CC0 or AI-generated art only. Every asset gets a row in
`../docs/ASSET_CREDITS.md` (create on first asset): file, source/tool,
license, date.