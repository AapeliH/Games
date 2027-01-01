# art/ref - reference art requests

Quick sketches / concept references for what the game needs. These are
NOT game assets - they exist to guide the final art (yours or generated).
Drop actual source files into `../raw/` when they are made.

---

## 1. Starter enemy concept (M3 - needed first)

One melee enemy, reused in the Feel Lab and a second scene (per
AI_BUILD_INSTRUCTIONS acceptance test). Grey-box stands in until art lands.

**Proposal: "Sewer Ghoul"** - hunched scavenger humanoid, fits `lvl_sewer`
and the city outskirts wandering encounters.

Silhouette / readability requirements:

- Clear hunched silhouette, bigger than the player box (grey-box body is
  20x40; enemy can be ~24x48) so it reads against backgrounds.
- **Telegraph pose must be unmistakable**: crouch-back / wind-up before the
  lunge. Even in silhouette, player must know "attack coming, block or dodge".
- One bright accent color (eyes / claws) that flashes on telegraph.
- Poses wanted as a concept sheet: idle, walk, telegraph (wind-up),
  lunge attack, hurt-flinch, death.
- Target sprite size: 32x32 or 48x48 base frame (we render at 640x360
  internal resolution, nearest-neighbor).

## 2. Telegraph / hit VFX (M3)

- Block spark, hit spark, post-hit invulnerability flash tint - currently
  colored rects; simple 8x8-16x16 sprite frames would already improve feel.

## 3. Later milestones (nice to have eventually)

- M4: item icons (16x16 or 24x24) for the v1 base item list.
- M5: NPC portraits (128x128) for `npc_odal`, `npc_briar`, `npc_mera`.
- Tilesets: city hub, `lvl_mill`, `lvl_vault`, `lvl_sewer` (16x16 tiles).

---

Style anchor: dark-fantasy side-scroller, limited palette, crisp silhouettes,
readable at 640x360. Matches the grey-box direction already approved in M1/M2
but eventually replaces it.