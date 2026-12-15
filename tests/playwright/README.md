# Playwright regression suite

Headless Chromium (SwiftShader WebGL) drives the real game through `window.deepseam` (dev-only hooks
in `src/main.js`) and real keyboard / mouse / touch input. Run `bash tests/playwright/run-all.sh`.

| Suite | Covers |
|---|---|
| e2e | Story path start -> foundry -> guard post, ladders, items, dialogue |
| combat | Sword swings, damage, XP |
| sword / swordtouch | Real mouse (or iPhone Strike button): pick up, ready and swing the blade after every situation (bag, dialogue, carrying, torch, quick-load, death, the Deeps); feedback when too tired |
| save | Quick-save -> reload -> Continue restores world, props, inventory, flags |
| topics | Keyword topic dialogue |
| regions | Every Deeps region bakes, landmarks screenshot, all bosses defeatable |
| bolts | Crossbow bolts + melee mix, line of sight |
| enemies | Skeleton blade/blunt rules, bandit parries |
| endings | All three endings play without errors |
| dsave | Deeps creatures / bosses / chests persist across save-load |
| deepslife | Death + respawn + save/continue inside the Deeps |
| uichaos | 160 random UI actions: one screen at a time, pointer captured in play |
| monkey | Random real-input play in 7 areas: falls, NaN, stuck UI, errors |
| floaters | Every placed object in 10 areas ray-tested for gaps to wall / floor / ceiling (> 6 cm = floating). Writes `out/floaters.json`; intentional cases are allow-listed in the script |
| drawprobe | Draw calls / visible meshes per area (performance budget) |
| phone2 | iPhone 15 Pro landscape touch flow: new game -> creator -> menus -> death |
| cc | Character creator (4 steps) -> stats applied -> live paper doll |
| studio | Character Studio page: origins, points, skills, tints, confirm JSON |

Screenshots and logs: `tests/playwright/out/` (git-ignored).
