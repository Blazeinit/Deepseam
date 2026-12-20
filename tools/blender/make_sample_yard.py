# Builds the "Sample Yard" test level from a script and exports it with the Deepseam Link add-on.
# It doubles as an example of authoring a level in Python.
#
#   blender -b -P tools/blender/make_sample_yard.py -- <project_dir> [variant]
#   python  tools/blender/make_sample_yard.py <project_dir> [variant]      (bpy as a module)
#
# variant 1 (default): the level as committed. variant 2: the collider wall moved 2 m closer and
# renamed visual pieces (tests/playwright/blender.cjs uses it to check the live hot swap).
#
# Layout, in GAME coordinates (x, y up, z; -z is "forward"), around (-300, 0, 300), far from the
# hand-built rooms and every Deeps region:
#   floor 24 x 24 m at y 0 | ramp 4 m wide from z 288 up to z 280 (+3 m) | deck 8 x 8 m at y 3
#   collider wall across the deck at z 275-276 | spawn at z 308 facing -z | crawler | potion | lamp

import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import deepseam_link  # noqa: E402


def g2b(x, y, z):
    """Game (x, y-up, z) -> Blender (x, y, z-up): Blender Y = -game Z."""
    return (x, -z, y)


def material(name, rgb, rough=0.85, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (rgb[0], rgb[1], rgb[2], 1)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
    m.diffuse_color = (rgb[0], rgb[1], rgb[2], 1)
    return m


def mesh_obj(coll, name, verts_game, faces, mat=None, props=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([g2b(*v) for v in verts_game], [], faces)
    me.update()
    if mat:
        me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    for k, v in (props or {}).items():
        o[k] = v
    return o


def quad(coll, name, a, b, c, d, mat=None, props=None):
    # Corners in game space; wound so the face points up (+y game = +z Blender).
    return mesh_obj(coll, name, [a, b, c, d], [(0, 1, 2, 3)], mat, props)


def box(coll, name, mn, mx, mat=None, props=None):
    x0, y0, z0 = mn
    x1, y1, z1 = mx
    v = [(x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), (x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)]
    f = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
    return mesh_obj(coll, name, v, f, mat, props)


def empty(coll, name, pos_game, yaw_game=0.0, props=None, display="PLAIN_AXES"):
    o = bpy.data.objects.new(name, None)
    o.empty_display_type = display
    o.location = g2b(*pos_game)
    # The game looks along the empty's -Z in glTF space (Blender +Y); turning left in the game
    # (positive yaw) is a positive rotation about Blender's Z axis.
    o.rotation_euler = (0, 0, yaw_game)
    coll.objects.link(o)
    for k, v in (props or {}).items():
        o[k] = v
    return o


def build(variant=1):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "Deepseam"
    coll = bpy.data.collections.new("sample_yard")
    scene.collection.children.link(coll)
    # Scene-wide extras the game reads for the level's atmosphere zone.
    scene["title"] = "The Sample Yard"
    scene["subtitle"] = "Built in Blender"
    scene["fog_density"] = 0.025
    scene["ambient"] = 0.7

    stone = material("stone", (0.32, 0.29, 0.26))
    wood = material("wood", (0.45, 0.3, 0.18), 0.7)
    iron = material("iron", (0.35, 0.36, 0.38), 0.45, 0.8)

    X, Z = -300.0, 300.0
    # Walk floor (visible) + ramp + deck: all WALK, one layer.
    quad(coll, "WALK_floor", (X - 12, 0, Z + 12), (X + 12, 0, Z + 12), (X + 12, 0, Z - 12), (X - 12, 0, Z - 12), stone)
    quad(coll, "WALK_ramp", (X - 2, 0, Z - 12), (X + 2, 0, Z - 12), (X + 2, 3, Z - 20), (X - 2, 3, Z - 20), wood)
    quad(coll, "WALK_deck", (X - 4, 3, Z - 20), (X + 4, 3, Z - 20), (X + 4, 3, Z - 28), (X - 4, 3, Z - 28), wood)
    # Collider wall across the deck, and the stone wall you see there.
    wz = Z - 24 if variant == 1 else Z - 22
    box(coll, "COL_deck_wall", (X - 5, 3, wz - 1), (X + 5, 6.5, wz), None)
    box(coll, "deck_wall" if variant == 1 else "deck_wall_moved", (X - 4, 3, wz - 1), (X + 4, 6, wz), stone)
    # A couple of pillars to give it shape (visual only, with colliders).
    for i, px in enumerate((X - 8, X + 8)):
        box(coll, "pillar_%d" % i, (px - 0.5, 0, Z - 4.5), (px + 0.5, 4, Z - 3.5), iron)
        box(coll, "COL_pillar_%d" % i, (px - 0.5, 0, Z - 4.5), (px + 0.5, 4, Z - 3.5), None)
    # Markers.
    empty(coll, "SPAWN_player", (X, 0, Z + 8), 0.0, display="ARROWS")
    empty(coll, "ENEMY_crawler", (X - 9, 0, Z - 2), 0.0, {"enemy": "crawler"}, display="CONE")
    empty(coll, "ITEM_healing_draught", (X + 3, 0.05, Z + 5), 0.0, {"item": "healing_draught"}, display="SPHERE")
    if variant == 2:
        empty(coll, "ITEM_tin_ration", (X + 4, 0.05, Z + 5), 0.0, display="SPHERE")
    # A warm lamp over the yard.
    ld = bpy.data.lights.new("lamp", "POINT")
    ld.energy = 120
    ld.color = (1.0, 0.65, 0.35)
    if hasattr(ld, "use_custom_distance"):
        ld.use_custom_distance = True
        ld.cutoff_distance = 18
    lo = bpy.data.objects.new("LIGHT_lamp", ld)
    lo.location = g2b(X, 4.5, Z)
    lo["flicker"] = 0.2
    coll.objects.link(lo)
    return coll


def main(argv):
    args = argv[argv.index("--") + 1:] if "--" in argv else argv[1:]
    if not args:
        print("usage: make_sample_yard.py <project_dir> [variant] [enabled 0|1]")
        return 2
    project = os.path.abspath(args[0])
    variant = int(args[1]) if len(args) > 1 else 1
    enabled = (args[2] != "0") if len(args) > 2 else False
    try:
        deepseam_link.register()
    except ValueError:
        pass  # already registered (running inside Blender with the add-on on)
    coll = build(variant)
    path = deepseam_link.export_level(project, "sample_yard", coll, enabled)
    print("EXPORTED", path, os.path.getsize(path))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
