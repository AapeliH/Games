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
| Jump (hold = higher) | `H` | JUMP | A |
| Attack: ear spin (unarmed) / needle stab | `N` | HIT | X / B |
| Downthrust (needle only) | `Down` while in the air | D-pad down | Down |
| Pause | `Enter` / `P` / `Esc` | II | Start |
| Mute | `M` | – | – |

Stomp, ear-spin or stab enemies. The ear spin hits both sides at once. The needle
sword lies further into level 1: once you have it, `N` becomes a longer forward stab
that breaks bricks, and the downthrust unlocks. Bricks can also be broken by
jumping into them from below.

Slain enemies randomly drop cheese or hearts (tables in `js/loot.js`). Drops vanish
after about 8 seconds. 100 cheese = extra life.

## Overworld

After the title screen you start outside your mouse hole in an open world, seen
from above. Walk freely with the arrow keys (diagonals work), explore, and find
the level entrances: a door in a grassy mound, a cave in the mountains, and stairs
hidden in the hilltop woods. Stand on an entrance and press `H` (or `Enter`) to
play it. Every level can be entered at any time, and cleared ones get a floating
cheese and can be replayed. Press `H` facing a sign or landmark to read it.

Losing a life, or choosing **Pause → N: back to map**, returns you to the overworld
where you entered. The world lives in `js/worldmap.js`: a terrain grid
(legend at the top of the file), which level each entrance opens, and the text of
signs and landmarks.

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
│       ├── entities.js    enemies (Beetle, Bat), pickups, equipment, exit door
│       ├── loot.js        what enemies drop, with weights  ← tune drops here
│       ├── worldmap.js    open-world overworld: terrain, entrances, signs  ← edit the world here
│       ├── entity.js      base class: AABB vs tile-map collision
│       ├── level.js       tile legend + map loading
│       ├── levels.js      level data as 20x12 text chunks  ← edit levels here
│       ├── gfx.js         pixel-art sprites as text + bitmap font  ← redraw here
│       ├── tiles.js       tile art per theme (overworld, cave)
│       ├── background.js  parallax sky / hills / cave
│       ├── input.js       keyboard + gamepad → named actions
│       ├── touch.js       on-screen controls
│       └── audio.js       generated chiptune sound effects
├── capacitor.config.json
└── package.json
```

### Extending

- **New level:** add chunks in `levels.js` and a new entry in `LEVELS`. Each chunk is
  20 characters × 12 rows; the legend is at the top of the file. Then put an entrance
  digit in the `WORLD` terrain in `worldmap.js` and map it in `entrances`.
- **New enemy:** subclass `Enemy` in `entities.js`, pick a map character, and add
  it to `Game.spawn()` in `game.js`. Set `this.loot` to a table name from `loot.js`.
- **New loot item:** add it to a table in `loot.js` and to the `make` list in
  `Game.dropLoot()`.
- **New equipment:** `game.weapon` holds what the mouse carries; see
  `NeedlePickup` and the attack code in `player.js`.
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
