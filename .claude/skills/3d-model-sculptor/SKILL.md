---
name: 3d-model-sculptor
description: Upgrade procedural Three.js characters, creatures, armor, weapons, and props from primitive shapes into sculpted, multi-layered, PBR-textured 3D assets. Load whenever creating or refining any 3D model, character mesh, armor set, weapon, or hero prop.
---

# High-Craft Three.js 3D Modeling & PBR Sculpture Skill

## Anti-Primitive Geometry Rules (Never Build Box-People)
- **Ban raw unshaped primitives:** Never use raw `BoxGeometry`, `CylinderGeometry`, or `SphereGeometry` for organic anatomy, armor plates, or hero props.
- **Organic limb & torso lofting:** Construct torsos, limbs, necks, and tails using `THREE.LatheGeometry` with custom anatomical cross-section profiles (tapered waists, flared shoulders, calf muscles, wrist narrows) or `TubeGeometry` along `CatmullRomCurve3` paths, then compute smooth vertex normals (`computeVertexNormals()`).
- **Sculpted facial & helmet forms:** Deform high-segment sphere/lathe cages (`>= 24x24`) via deterministic vertex displacement for brow ridges, cheekbones, jawlines, nasal bridges, and domed helms—never stick a sphere on top of a cylinder.
- **Hard-surface bevels & trim:** Build armor plates, pauldrons, shields, and weapon hilts using `THREE.ExtrudeGeometry` with `bevelEnabled: true` (`bevelThickness`, `bevelSize`, `bevelSegments: 3`) plus raised metallic trim rims, rivets (`InstancedMesh`), leather straps, and belt buckles.

## Procedural PBR Textures (No Flat Solid Colors)
- **Canvas-generated PBR maps:** Generate cached offscreen `<canvas>` `DataTexture` / `CanvasTexture` sets (`map`, `roughnessMap`, `bumpMap`) per material archetype instead of flat `color` hexes:
  - **Skin / Hide:** Subsurface warm/cool mottling, pore grain, subtle knuckle/cheek flushing, `roughness: 0.65`.
  - **Hammered Steel / Bronze:** Directional brushed scratches, edge wear highlights, dark crevice patina, `metalness: 0.88`, `roughnessMap` (`0.22–0.48`).
  - **Worn Leather & Cloth:** Cross-hatch weave or pebbled hide grain, stitched seam borders, edge scuffing, `roughness: 0.78`.
  - **Chiseled Stone & Timber:** Layered strata/woodgrain fibers, moss/soot gradient in lower crevices, deep `bumpScale`.
- **Material contrast separation:** Every character or hero prop must combine at least **3 distinct PBR roughness/metalness tiers** (e.g., matte cloth `0.85`, satin leather `0.65`, specular metal trim `0.25`) so silhouettes pop under cavern torchlight.

## Anatomical Proportion & Silhouette Readability
- **Heroic anatomical ratios:** Use `7.5` heads tall for standard humanoids, wide trapezoid shoulder-to-waist taper (`1.45:1`), slightly bent athletic knee/elbow rest pose (`5°–12°`), and grounded boot soles with heels and toe caps.
- **Layered silhouette breakup:** Add overlapping secondary geometry—layered pauldrons, faulds/tassets over hips, hooded cowls, draped cloaks (`vertex-weighted` drape curves), scabbards, and pouch belts—so the outline reads cleanly from 15 meters away in dim lighting.
- **Clean topology & memory hygiene:** Merge static sub-parts of the same material via `BufferGeometryUtils.mergeGeometries`, share procedural `CanvasTexture` instances in a global `MaterialLibrary` cache, and stay under `8,000` triangles per hero character.
