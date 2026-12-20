# Deepseam + Blender

Build levels and props in Blender and walk around them in the game a moment later. You can also
take any part of the existing game into Blender to use as a starting point.

How it fits together:

```
Blender  --(Deepseam Link add-on: "Export level to game")-->  public/levels/<name>.glb + levels.json
                                                                   |
npm run dev (the game in your browser)  <--- watches that folder, swaps the level in, no reload
```

---

## 1. One-time setup (Windows)

1. **Install the tools** (once per PC):
   - [Blender](https://www.blender.org/download/) 4.2 or newer (5.x works too).
   - [Node.js](https://nodejs.org/) LTS (the big green button). Keep the default options.
   - [Git for Windows](https://git-scm.com/download/win). Keep the default options.
2. **Get the game.** Open *Command Prompt* (Start menu, type `cmd`) and run, one line at a time:
   ```
   cd %USERPROFILE%\Documents
   git clone https://github.com/Blazeinit/Deepseam.git deepseam
   cd deepseam
   npm install
   ```
   Your project folder is now `Documents\deepseam` (it has `package.json` and `src` in it).
3. **Start the game in dev mode** (do this every time you want to work):
   ```
   cd %USERPROFILE%\Documents\deepseam
   npm run dev
   ```
   Leave that window open. Open <http://localhost:5173/> in Chrome or Edge.
4. **Install the add-on in Blender:** *Edit > Preferences > Add-ons*, click the small **v** menu at
   the top right, **Install from Disk...**, and pick
   `Documents\deepseam\tools\blender\deepseam_link.py`. Tick **Deepseam Link** if it isn't ticked.
   (Optional: in the add-on's preferences set *Default project folder* so every new .blend knows it.)
5. In the 3D view press **N** to open the sidebar and click the **Deepseam** tab.
   Set **Project folder** to your `Documents\deepseam` folder.

## 2. Make a level and see it in the game

1. In Blender, make a new collection for your level (Outliner: right click > *New Collection*) and
   name it, e.g. `my_cave`. Click it so it is the active collection (highlighted).
2. Build the walkable ground: add a plane or any mesh, then with it selected press
   **Walk floor** in the Deepseam panel (it renames it `WALK_...`). Without a selection that button
   adds a 10 x 10 m floor at the 3D cursor.
3. Add the rest with the panel buttons (each one appears at the 3D cursor):
   - **Player spawn** - where you start. You look along the green **Y** arrow.
   - **Collider box** - an invisible wall. Scale/move it over your visible walls.
   - **Add enemy** (pick the type first), **Add item** (pick from the list), **Light**.
   Anything else you model (walls, pillars, props) shows up as-is, with its materials.
4. Press **Export level to game**. The status bar says where it wrote the file.
5. In the browser open <http://localhost:5173/?level=my_cave> (use your collection's name).
   The intro is skipped and you start at your spawn. Click the page to look around with the mouse.
6. Keep the browser open, change something in Blender and press **Export level to game** again:
   the level swaps in place within a second (a small "Level reloaded from Blender" message shows).
   Tick **Export on save** and every **Ctrl+S** does the export for you.

**Enabled in game** (on by default) means the level is loaded in every game, not just with
`?level=`. It is a normal part of the world then, at the coordinates you built it at, so build it
somewhere empty (see *Where to build* below).

## 3. Naming rules (what the game reads)

Names are not case sensitive, and Blender's `.001` endings are ignored. Instead of a name you can
also use a **custom property** (Object Properties > Custom Properties) - shown in brackets.

| Name | What it becomes in the game |
|---|---|
| `WALK_anything` (`walk` = 1) | Ground you can walk on. Visible unless it has custom property `hidden` = 1. The edge of the walk floor acts as a wall. |
| `COL_anything` (`collider` = 1) | Invisible solid box, from the object's bounding box. Tall ones also count as walls for creatures. Custom property `carve` = 0: only a box, creatures ignore it. |
| `CEIL_anything` (`ceil` = 1) | A ceiling: you can't jump through it. |
| `SPAWN_player` | Where `?level=` starts you. Look direction = the empty's green Y axis. |
| `ENEMY_crawler` (`enemy` = "crawler") | A creature: `crawler`, `hollow`, `bandit`, `crossbow`, `skeleton`, `bat`. Must stand over a walk floor. |
| `ITEM_healing_draught` (`item` = "healing_draught") | An item lying there, picked up with E. Ids are in `src/data/items.js` (the panel's list reads them). |
| any point light | A game light (warm lamps look right at 50-150 W). Custom properties: `intensity` (game units, ~12 is a lamp), `range` (metres), `flicker` (0.1-0.4 makes it a flame). |
| anything else | Scenery with its Blender material (Principled BSDF: base colour, roughness, metal, textures). |

Level-wide settings are **Scene custom properties** (Scene Properties > Custom Properties):
`title` and `subtitle` (the title card when you walk in), `fog` (hex colour like `#0b0a09`),
`fog_density` (0.01 thin - 0.08 thick), `ambient` (0.3 dark - 1.0 bright).

Stacked floors (a balcony over a hall): give the upper walk meshes a custom property
`layer` = "upper" (and its ceiling meshes the same). Each layer is its own walkable ground.

## 4. Where to build

Blender's X is the game's X, Blender's Z is up, and Blender's Y is the game's **-Z** (north).
One Blender unit is one metre. The existing world sits roughly between X 0-650 and
Y -400 to +150 (Blender Y = minus the game's Z); the start rooms are near the origin. A good empty
place for new levels is **negative X**, e.g. around X = -300. The sample level is there:
`public/levels/sample_yard.glb` (made by `tools/blender/make_sample_yard.py`); open
<http://localhost:5173/?level=sample_yard> to walk it.

## 5. Take part of the game into Blender

With `npm run dev` running:

1. Open <http://localhost:5173/?export=world> (the start rooms) or
   `?export=great_cavern` (also `glowcap_grotto`, `hollowdeep`, `barrow`). After the game loads
   (give it ~10 s) the browser downloads `deepseam_world.glb` (30-40 MB for the big caverns).
   From the browser console (F12) you can also run `deepseam.exportGLB('great_cavern')`, or
   `deepseam.exportGLB('level:my_cave')` for one of your own levels.
2. In Blender: *File > Import > glTF 2.0* and pick the file.
3. You get three groups: **geometry** (everything you see), **colliders** (the game's collision
   boxes as red `COL_` boxes - set their Viewport Display to *Wire*), and **markers**
   (`SPAWN_player`, `ENEMY_...` where creatures live).

It lands at the game's real coordinates. To make a new level from it, move it somewhere empty,
mark the floor meshes as walk floors (or draw simpler `WALK_` floors over them), and export.
The cave rock comes in as plain coloured meshes (its tint is in the vertex colours).

## 6. Limits (good to know)

- **One floor height per spot per layer.** Where walk meshes overlap, the highest wins. Use
  `layer` for floors above floors.
- **Walk floors are the ground.** Off the edge of a walk floor is a wall, not a drop; a drop must
  be part of the floor (a cliff down to a lower floor of the same layer). Walls are where the floor
  ends or where a tall collider box stands.
- **Colliders are boxes and never rotate.** A rotated `COL_` object becomes the box around it. Use
  several boxes for diagonal walls.
- Ramps steeper than about 50 degrees count as walls. Collider boxes lower than ~0.35 m can be stepped onto.
- Only point lights (spot lights act like point lights; sun lights are ignored). Many lights are
  fine, but only the ~6 nearest to you shine at once.
- No animation, rigs or physics from Blender yet: scenery is static.
- Enemies from a level come back after a hot reload; ones you killed stay dead after a save/load
  like everywhere else. An item you already picked up is not put back by a hot reload.
- The exported area files are big and use simple materials (no roughness maps, no shader effects
  like the glowing crystals or water). Dynamic things (crates, NPCs, bosses) and lights are not
  exported.
- Hot reload needs `npm run dev`. In a built game (`npm run build`) levels load once at start
  from `levels.json`.

## 7. If something doesn't show up

- Nothing changes in the game: check the dev window (`npm run dev`) is still running, the Project
  folder is right, and the level is in `public/levels/levels.json` with `"enabled": true` (or use
  `?level=<name>`).
- Press F12 in the browser: messages starting with `[levels]` say what was wrong (unknown item
  id, an enemy not over a walk floor, ...).
- You fall through the world: the spawn is not above a `WALK_` floor, or the floor has no faces
  (only edges/vertices). Which way the faces point doesn't matter.
