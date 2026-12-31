# Mouse Quest

A retro side-scrolling action platformer (NES-era style) starring a big-eared
mouse. Unarmed it fights by spinning and swatting with its ears; later it finds a
sewing-needle sword. **Draft engine** — story, levels and abilities
are meant to grow from here.

Plain HTML5 Canvas + JavaScript ES modules, no build step and no libraries, so the
same `www/` folder runs in a browser, installs as a PWA, and is wrapped as a native
Android app with [Capacitor](https://capacitorjs.com/).

## Controls

| Action | Keyboard | Touch | Gamepad |
| --- | --- | --- | --- |
| Move | Arrow keys | D-pad | D-pad / left stick |
| Climb a ladder (H jumps off) | `Up` / `Down` | D-pad | D-pad / left stick |
| Jump (hold = higher) | `H` | JUMP | A |
| Attack: ear spin (unarmed) / weapon stab | `N` | HIT | X |
| Downthrust (with a weapon) | `Down` while in the air | D-pad down | Down |
| Cast spell (costs mana) | `J` | MAGIC | Y |
| Switch spell | `K` | tap the spell box | B |
| Backpack (pauses) | `I` or `B` | BAG | Back / Select |
| Use belt slot 1–4 | `1` `2` `3` `4` | tap the slot | LB / RB / LT / RT |
| Close backpack / dialog, resume from pause | `I` / `H` / `P` | BAG | B |
| Pause | `Enter` / `P` / `Esc` | II | Start |
| Mute | `M` | – | R3 (click right stick) |

Gamepad names are Xbox style; on a PlayStation pad A = Cross, B = Circle,
X = Square, Y = Triangle. Plug in or pair a controller any time (press a button so
the browser notices it). On-screen prompts switch to the buttons of whatever you
used last, the touch buttons hide while you play with a gamepad, and the
controller rumbles when you get hurt or beat a boss (where the browser supports
it). If the gamepad disconnects during a level, the game pauses. The Android app's
WebView supports the same gamepad API, so controllers should work there too
(not tried on a device yet).

Stomp, ear-spin or stab enemies. The ear spin hits both sides at once. The needle
sword lies further into level 1: once you have it, `N` becomes a longer forward stab
that breaks bricks, and the downthrust unlocks. Bricks can also be broken by
jumping into them from below.

### Weapons and damage

Every attack deals damage, and every enemy has health. Beetles and bats have 10, so
one hit of anything kills them. Damage numbers pop up over whatever you hit.

| Weapon | Damage | Attack | Where |
| --- | --- | --- | --- |
| Ears (unarmed) | 10 | spin, both sides | always |
| Needle sword | 15 | forward stab | level 1 |
| Turtle's stick | 20 | longer forward stab | Old Snapper, level 2 |

The weapon in your paws and its damage show at the top of the screen. When you find
a stronger weapon you take it in hand; a weaker one goes into the backpack. Pick a
weapon in the backpack and press `H` to switch (the old one goes into the bag).

### Old Snapper (boss)

At the end of the Cave of Echoes waits **Old Snapper**, a big turtle with a stick
(70 health). The exit door stays barred until he is beaten. He swings the stick
after a short wind-up, and after taking enough hits (or every so often) pulls into
his shell and slides around the arena, bouncing off the walls. In the shell he can't
be hurt. At half health he gets faster. Stomping him does 10 damage.

The first time you beat him he drops his **stick** and a **pizza**. Eat the pizza
from the backpack (`H`) to raise your maximum health by 20 for good. Replaying the
cave lets you fight him again, but without the loot.

### Grubsnout the anteater (boss)

At the end of the Hilltops (level 3), past a rest stop with a heart and potions,
waits **Grubsnout**, a giant anteater (100 health). Like Old Snapper, he keeps the
exit door barred until he is beaten, so you need to beat him to clear level 3 and
finish the wizard's quest.

- He waddles toward you upright, arms out. When he drops to all fours and
  **sniffs**, his long **tongue** is about to shoot out along the ground: jump
  over it.
- Every few attacks he **rears up** on his hind legs and **slams** the ground.
  Shockwaves roll out both ways: jump over them too.
- After each attack he stops and pants (still down after the tongue, standing
  after the slam): the best moment to hit him.
- At half health he gets angry: he moves faster, his tongue reaches further, and
  he slams twice.

The first time you beat him he drops a **purple flask** and a mana potion. Drink
the flask from the backpack (`H`) to raise your maximum mana by 10 for good.

### Level 4: The Big Tree

Deep in the forest stands the biggest tree you have ever seen, and the mouse
climbs it. This level goes **up** instead of sideways, Donkey Kong style: hop
from branch to branch (you can jump up through a branch from below, and stand on
it), climb **ladders** where a gap is too tall to jump (`Up` / `Down`, `H` to
jump off), and land on the pink **jump pads** for a bounce of about 8 tiles.
**Red ants** patrol the branches and turn around at the ends.

Grubsnout is back, and hungry. Soon after you start he comes **climbing up the
trunk** after you. A `!` at the bottom of the screen shows where he is, and it
turns red when he is close. He keeps climbing a little faster as time passes, and
flicks his tongue up at you if you stay within reach. If he catches you, or you
fall below him, you lose a life. Keep climbing!

At the top, the ladder hole closes behind you and Grubsnout leaps up for the
final fight: **GRUBSNOUT RETURNS** (120 health, the same moves as in level 3).
Beat him and the exit **door appears**.

Slain enemies randomly drop cheese, hearts, and health or mana potions (tables in
`js/loot.js`). Drops vanish after about 8 seconds. 100 cheese = extra life.

### Health, mana and the backpack

The red orb (bottom left) is health, the blue orb (bottom right) is mana. Enemies
and spikes hit for 10 of your 30 health; hearts heal 10 instantly. Mana regenerates
slowly and pays for the squeak wave spell (`J`, 5 mana), a sound ring that flies
forward and hurts the first enemy it meets.

### Spells

`J` casts the spell shown in the box left of the mana orb; `K` switches between
the spells you know.

| Spell | Mana | Damage | How you get it |
| --- | --- | --- | --- |
| Squeak wave | 5 | 15 | known from the start; flies until it hits something |
| Fireball | 8 | 20 | quest from Zandor the wizard; flies 4 blocks, then burns out |

Potions go into your **backpack**: an 8×3 grid plus a 4-slot **belt** shown at the
bottom of the screen, Diablo II style. Potions fill the belt first, and similar items
stack up to 5 per slot. Press `1`–`4` (or tap a belt slot) to drink from the belt;
potions restore health / mana over about a second.

Press `I` to open the backpack (the game pauses). Arrows move the cursor over the bag
and the belt row, `H` uses the item, `N` picks it up and puts it down (swapping or
stacking), and `I` closes. On touch, tap a cell to select it and tap it again to pick
up or put down. You start a new game with 2 health potions and 1 mana potion.

## Look

The levels use a dark, moody ruins style: mossy cut stone on rough rock, wooden
crates and planks, iron spikes, purple banners, glowing teal windows and warm
lanterns. Outdoor levels (theme `overworld`) are ruins at night with a moon,
castle towers and an old mill with a water wheel; the cave (theme `cave`) is the
inside of the mill; the big tree (theme `tree`) has bark walls, leafy branches,
thorns, glowing hollows and a firefly forest behind it. All art is drawn in code (`tiles.js`, `background.js`), so the
palettes at the top of those files restyle everything. Ferns, crystals, mushrooms
and pebbles appear on top of the ground automatically (`decorAt` in `tiles.js`).
The overworld map is night-time too: dark grass, worn stone paths, glowing
flowers with fireflies, and warm or teal light around your home, the tower, the
wizard and every level entrance (palette `N` at the top of `worldmap.js`).

## Overworld

After the title screen you start outside your mouse hole in an open world, seen
from above. Walk freely with the arrow keys (diagonals work), explore, and find
the level entrances: a door in a grassy mound, a cave in the mountains, stairs
hidden in the hilltop woods, and the big tree past the bridge, in the north-east. Stand on an entrance and press `H` (or `Enter`) to
play it. Every level can be entered at any time, and cleared ones get a floating
cheese and can be replayed. Press `H` facing a sign or landmark to read it.

Next to the Hilltop Woods sign stands **Zandor the wizard**. A `!` over his head
means he has something to say; face him and press `H` to talk. He asks you to clear
the Hilltop Woods (level 3). Clear it, come back to him, and he teaches you the
**fireball**.

Losing a life, or choosing **Pause → N: back to map**, returns you to the overworld
where you entered. The world lives in `js/worldmap.js`: a terrain grid
(legend at the top of the file), which level each entrance opens, and the text of
signs and landmarks, and the characters (`npcs`) you can talk to.

## Run locally

ES modules need a web server (opening `index.html` as a file will not work):

```bash
cd mousequest && python3 -m http.server 8080 --directory www
```

Then open <http://localhost:8080>.

## Project layout

```text
mousequest/
├── www/                  ← the game (this is what gets shipped)
│   ├── index.html, style.css, manifest.json, sw.js, icon.svg
│   └── js/
│       ├── main.js        entry point, canvas scaling, fixed 60 Hz loop
│       ├── config.js      physics + player tuning values
│       ├── game.js        state machine, collisions between things, HUD, rendering
│       ├── player.js      the mouse: movement, jump, ear spin, stab, downthrust
│       ├── entities.js    enemies (Beetle, Bat, Ant) with health + damage, pickups, jump pads, exit door
│       ├── boss.js        Old Snapper, the turtle boss: art, attack pattern
│       ├── anteater.js    Grubsnout, the anteater boss: art, tongue, shockwaves, level 4 climb chase
│       ├── loot.js        what enemies drop, with weights  ← tune drops here
│       ├── items.js       weapons (damage, reach) and backpack items  ← tune damage here
│       ├── spells.js      spells: mana cost, damage, HUD icon, projectile
│       ├── quests.js      quests given by overworld characters, and their rewards
│       ├── inventory.js   backpack + belt slots, stacking, moving items
│       ├── ui.js          health / mana orbs, belt, backpack panel
│       ├── worldmap.js    open-world overworld: terrain, entrances, signs  ← edit the world here
│       ├── entity.js      base class: AABB vs tile-map collision
│       ├── level.js       tile legend + map loading
│       ├── levels/        one file per level  ← build levels here
│       │   ├── index.js       registry: which level files exist
│       │   ├── pieces.js      optional shared 20x12 chunks + tile legend
│       │   └── meadow.js, cave.js, hilltops.js, bigtree.js
│       ├── gfx.js         pixel-art sprites as text + bitmap font  ← redraw here
│       ├── tiles.js       tile art per theme (overworld, cave, tree) + ground decorations
│       ├── background.js  parallax backgrounds: night ruins outside, old mill inside
│       ├── input.js       keyboard + gamepad → named actions, button names for prompts
│       ├── touch.js       on-screen controls
│       └── audio.js       generated chiptune sound effects
├── capacitor.config.json
└── package.json
```

### Extending

- **New level:** levels and the overworld are developed separately and linked by id.
  1. Copy a file in `js/levels/` (e.g. `cave.js`) to `js/levels/<id>.js` and give it
     a unique `id`, a `name`, a `theme` and its map. A map is a list of 20×12 text
     chunks placed left to right: write your own in the file, import shared ones from
     `pieces.js`, or both. It needs a `P` (start) and a `D` (exit door).
     For a tall, climbing level give `rows` instead of `chunks`: one string per
     tile row, top to bottom (see `bigtree.js`). A level narrower than the screen
     is centred, with solid walls drawn outside it. Ladders are `H` (the top rung
     goes in the floor row and works as a one-way floor), jump pads `J`, ants `a`.
     `chase: { arenaTop, floorRow }` turns on the anteater chase and the hidden
     door that appears after the boss (see the top of `bigtree.js`).
  2. Import it in `js/levels/index.js` and add it to `LEVELS`.
  3. On the overworld (`worldmap.js`), put a free entrance digit in the terrain and
     add it to `entrances` with `level: '<id>'`.
  4. Add the new file to the list in `sw.js` so it works offline.

  The browser console warns about an entrance that opens an unknown level, or a
  level with no entrance yet. Progress (cleared levels) is tracked by id, so adding
  or reordering levels never mixes them up.
- **New enemy:** subclass `Enemy` in `entities.js`, pick a map character, and add
  it to `Game.spawn()` in `game.js`. Set `this.loot` to a table name from `loot.js`,
  and `hp` / `damage` for its health and how hard it hits.
- **New boss:** see `TurtleBoss` in `boss.js` or `AnteaterBoss` in `anteater.js`.
  Set `boss = true`, an `id`, a `name` and a `drops` list of guaranteed item ids. A
  level with a boss locks its exit door until the boss falls, and the drops are given
  only the first time. `attackBox()` may return a list of hitboxes, each with its own
  `damage`.
- **New backpack item:** add it to `ITEMS` in `items.js` (name, sprite, stack size,
  whether it fits the belt, and a `use()` function), draw its sprite in `gfx.js`, and
  add its id to a loot table in `loot.js`.
- **New weapon:** add it to `WEAPONS` in `items.js` (damage, `spin` or `stab`, reach,
  colours) and an item with a `weapon:` field in `ITEMS`. Place it in a level with
  an `ItemPickup` in `Game.spawn()`, or give it as a boss drop.
- **New spell:** add it to `SPELLS` in `spells.js` (cost, damage, icon and a projectile
  class in `entities.js`, like `Fireball`), then teach it with `game.learnSpell(id)`.
- **New quest:** add it to `QUESTS` in `quests.js` (the level to clear, the spell it
  rewards and the dialog), put a letter for the character in the overworld terrain
  and list it in `npcs` in `worldmap.js` with `quest: '<id>'`.
- **New sprite:** add a text grid in `gfx.js` (colors come from `PAL`) and return it
  from `buildSprites()`.
- **Game feel:** tune jump height, speed, gravity etc. in `config.js`.

## Build for Android

Requires Node.js and Android Studio.

```bash
cd mousequest
npm install
npx cap add android      # first time only, creates android/
npx cap sync android     # after every change to www/
npx cap open android     # opens Android Studio → Run ▶ or Build APK
```

Recommended once after `cap add android`: in
`android/app/src/main/AndroidManifest.xml` add
`android:screenOrientation="sensorLandscape"` to the `<activity>` tag so the game
stays in landscape.
