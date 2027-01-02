# Enchanted mill tileset layout (4x art)

- File: `lvl_mill_tileset_4x.png`
- Tile cell size: **64 × 64 px** (4× the original 16 × 16 logical tile)
- Sheet size: **1024 × 768 px** (16 columns × 12 rows)
- Format: PNG, RGB (opaque; no alpha channel)
- Grid: exact 64 × 64 cell alignment; no gaps or padding
- Palette direction: midnight blue, blue-violet stone, emerald/teal moss, turquoise water, purple magic and warm lantern accents.
- Filtering: nearest-neighbour; do not smooth or resample.

Atlas organization (zero-based rows):
- Rows 0–2: foreground stone/platform surfaces and edge variants.
- Rows 3–5: mill interior masonry, wall sections, window/bannering details and stone structures.
- Rows 6–8: wooden mill structures, beams, supports, ladders, crates/barrels, chains and hanging props.
- Rows 9–11: water/waterfall sections, vegetation, crystals and environmental accents.

The atlas is assembled from 64 × 64 crops of the original mill environment concept image, with the checkerboard preview background replaced by opaque dark backing colours. Some cells contain partial architectural/prop fragments from the source composition; review the atlas visually and assign TileSet collision/navigation properties in Godot rather than treating every cell as a solid tile.
