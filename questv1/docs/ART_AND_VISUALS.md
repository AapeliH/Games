# Art and Visuals

Status: **Working art direction document.** Written so that both a human artist and AI image tools can produce assets for this project. The design docs (`GAME_DESIGN.md`) remain the source of truth; this document covers presentation only.

## 1. How to use this document

- Give the **Style guide** (§2) and the spec of the specific asset (§5) to any AI image tool as context, together with a prompt template from §7.
- Every generated asset must pass the **acceptance checklist** (§8) before being committed.
- Record the **source and license** of every asset in `docs/ASSET_CREDITS.md` (create on first asset; see §6 licensing rules).
- When in doubt about a game-content question (what an attack does, what a level is), the design docs win; this document never changes gameplay.

## 2. Style guide

- **Genre feel:** 16-bit pixel-art fantasy, classic SNES-era (*Zelda II* / *Chrono Trigger* / *Secret of Mana* era). Chunky readable silhouettes, limited palettes, no anti-aliasing, no gradients wider than a few dithered steps.
- **Palette:** one coherent master palette for the whole game (target 32 colors or fewer). Pick or generate it FIRST and reuse it everywhere; mixing palettes is the fastest way to make the game look unfinished. Slightly desaturated fantasy tones with warm light sources (torches, lanterns) work well for the SNES feel.
- **Target color scheme (approved 2027-01-01):** the master palette core is fixed to these 12 named colors. All generated and hand-made art should draw from this list (plus dithered blends of adjacent entries); extend the palette only when something is truly impossible, and record additions here.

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
- **Lighting:** baked into the sprites/tiles, not dynamic. No shaders that break the pixel grid.
- **Outlines:** dark 1px outline around characters and key props for readability against busy backgrounds.
- **Proportion:** characters are 2–2.5 heads tall (chibi/SNES proportion). The player's collision box is 48×88 px, so the drawn player should read roughly 96–112 px tall inside its cell.
- **Readability first:** player and enemies must be distinguishable from backgrounds at a glance; backgrounds stay low-contrast, characters stay high-contrast.

## 3. Technical constraints (hard requirements)

| Property | Value |
| --- | --- |
| Base resolution | 1280×720, integer scaling |
| Texture filtering | Nearest neighbour (no smoothing) — art is authored at NATIVE size, never upscaled |
| Pixel snap | On — all art must sit on the pixel grid |
| Character sprite cell | 128×128 px (feet anchored bottom-center) |
| Tile grid | 64×64 px |
| Item / UI icons | 64×64 px |
| NPC dialogue portraits | 384×384 or 512×512 px |
| File format | PNG, 32-bit with alpha (transparent background) |
| Tilesets | PNG with NO alpha; tiles aligned to the 64×64 grid, no gaps |
| Spritesheets | Fixed cell grid, rows = animations, consistent frame counts per row where possible |

Do not exceed the viewport with any single asset: anything larger than 1280×720 is wrong by definition.

## 4. Content inventory (what the game actually needs)

The v1 content slice is fixed by the design docs. Art must cover exactly this, nothing more:

| Area / entity | Id | Notes |
| --- | --- | --- |
| City hub (overworld location) | `city` | Top-down presentation, navigational map style |
| Adventure level — mill | `lvl_mill` | Side-scroll, wooden/industrial interior |
| Adventure level — vault | `lvl_vault` | Side-scroll, stone/treasure interior |
| Adventure level — sewer | `lvl_sewer` | Side-scroll, damp stone/wood, green-brown tones |
| Arena (encounter scene) | `arena` | Disposable neutral combat space |
| Player character | `player` | 2 attack visuals (slot X and slot Y differ) |
| Wandering monster | `wanderer_1` | The only enemy type in v1 |
| NPC — quest giver | `npc_odal` | Portrait + overworld/level sprite |
| NPC — side quest | `npc_briar` | Portrait + overworld/level sprite |
| NPC — vendor | `npc_mera` | Portrait + overworld/level sprite |
| Episode teleporter | `teleporter_1` | Episode-ending exit prop |

## 5. Asset specifications

### 5.1 Player spritesheet (`player.png`)

- 128×128 cells, transparent background, facing RIGHT as the base direction (engine mirrors for left).
- Row layout (columns = frames; pad rows to the same width):
  - Row 0 — idle, 4 frames
  - Row 1 — run, 6 frames
  - Row 2 — jump (rise), 2 frames
  - Row 3 — fall, 2 frames
  - Row 4 — attack 1 (weapon), 4 frames (startup/active/recovery readable)
  - Row 5 — attack 2 (spell or second weapon), 4 frames
  - Row 6 — block hold, 1–2 frames
  - Row 7 — hit reaction (flinch), 2 frames
  - Row 8 — death, 4 frames
- Attack 1 and Attack 2 must look clearly different at a glance (e.g. sword swing vs. bolt of light), because both are on screen frequently.
- Optional 4-direction set (add up/down rows) only if time allows; 2-direction is enough for v1.

### 5.2 Monster spritesheet (`wanderer_1.png`)

- 128×128 cells, same discipline: idle 4 / walk 4–6 / attack windup+strike 4 / hit 2 / death 4.
- Silhouette must differ strongly from the player.

### 5.3 Tilesets (one per environment, 64×64 tiles, opaque)

Each tileset PNG should include, in a fixed order the engine can reference:

1. Solid ground/platform tiles (top surface + filler) — **these need visible top edges** so players can read collision.
2. Background wall tiles (low contrast).
3. Decoration tiles (barrels, pipes, banners, chains — environment flavor).
4. Hazard-edge and checkpoint-adjacent accent tiles.

Environments: `city` (also used as overworld map tileset, top-down), `lvl_mill`, `lvl_vault`, `lvl_sewer`, `arena`.

### 5.4 NPC assets

- Overworld/level sprite: 128×128 cells, idle 2–4 frames each, facing front or right.
- Portrait: 384×384 or 512×512, SNES dialogue-box style (head-and-shoulders, dark outline, flat shading), used in the dialogue UI later.

### 5.5 UI and icons

- Item icons 64×64: at minimum weapons, armor, potion/consumable, quest item. Two visual tiers only: **Common** (plain) and **Magic** (subtle glow/colored accent — affix count is NOT shown on the icon).
- Quick-slot icons (4), health/mana bar frames, heart/potion pickups.
- Font: a pixel font sized for 1280×720 (32px tall max for body text); any OFL-licensed pixel font is acceptable.

### 5.6 VFX (last priority)

- Slash arc, hit spark, projectile sprite(s), block flash, teleporter shimmer.
- Small (32×32 to 128×128), 4–8 frame sheets, additive-looking bright colors.
- Cheap to generate; do not block other assets on these.

## 6. Naming, storage, and licensing

- Store under `assets/sprites/<area>/` and `assets/animations/` per `ARCHITECTURE.md` §3.
- File names match the ids in §4 exactly: `player.png`, `wanderer_1.png`, `npc_odal.png`, `lvl_mill_tileset.png`, etc.
- Spritesheets are delivered as a single PNG **plus** a one-line layout note (cell size, row order) in `assets/sprites/<area>/LAYOUT.md`.
- **Licensing (hard rule from `AI_BUILD_INSTRUCTIONS.md`):** CC0 or AI-generated art only. No ripped or unknown-license assets. Every asset gets a row in `docs/ASSET_CREDITS.md`: file, source/tool, license, date.

## 7. Prompt templates for AI generation

Use these as the skeleton; fill the bracketed parts from §5. Keep one template invocation per asset type so results stay consistent.

**Character sheet:**

> 16-bit SNES-era pixel art character spritesheet, [<character: young adventurer with sword and shield | sewer rat beast | elderly miller>], chibi 2-head proportion, dark 1px outline, limited palette of [<list hex colors>] , transparent background, grid of 128x128 pixel cells, rows for animations: idle 4 frames, run 6 frames, jump 2, fall 2, attack 4, hit 2, death 4. Facing right. Flat shading, no anti-aliasing, crisp pixel grid.

**Tileset:**

> 64x64 tile pixel art tileset for a [<mill interior | stone vault | damp sewer | fantasy city>] side-scrolling level, SNES 16-bit style, palette [<hex list>], opaque PNG, tiles aligned to grid, includes: ground platform tiles with clearly visible top edges, low-contrast background wall tiles, decorative props [<props>]. No anti-aliasing.

**Portrait:**

> SNES-era pixel art RPG dialogue portrait, [<NPC description>], head and shoulders, dark outline, flat shading, palette [<hex list>], transparent background, [<384x384 | 512x512>] pixels.

**Icon:**

> 64x64 pixel art game icon of [<item>], SNES 16-bit style, [<plain medieval | faint blue magical glow>] , dark outline, limited palette, transparent background, readable at small size.

## 8. Acceptance checklist (every asset)

- [ ] Native size matches spec (§3); nothing upscaled or blurry.
- [ ] Nearest-neighbour safe: no anti-aliased/soft edges.
- [ ] Transparent PNG where required; tilesets opaque and grid-aligned.
- [ ] Uses the master palette (or an approved subset).
- [ ] Silhouette readable against a busy mid-gray background.
- [ ] Frame counts and cell size match the row layout note.
- [ ] Source + license recorded in `docs/ASSET_CREDITS.md`.

## 9. Integration notes (for the game developer)

- Sprites are wired via `Sprite2D` + `AnimatedSprite2D`/`AtlasTexture`; the developer supplies exact cell/row expectations per milestone — confirm layout BEFORE generating a sheet.
- Tilesets are wired via `TileMapLayer` with a 64×64 project; solid tiles get a physics layer, so top-edge readability is a gameplay requirement, not just aesthetics.
- Grey-box placeholder scenes (`test_sandbox.tscn`) already exist; real art drops in without scene changes once ids and cell sizes match.
- Verify generated sheets with the sprite-sheet-analysis workflow (cell grid alignment, stray pixels, frame consistency) before committing.