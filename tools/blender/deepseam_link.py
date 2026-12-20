# Deepseam Link: a Blender add-on that sends levels to the Deepseam game (docs/BLENDER.md).
#
# Install: Edit > Preferences > Add-ons > (v) menu > Install from Disk... > pick this file.
# Then in the 3D view press N and open the "Deepseam" tab.
#
# What it does
#   * Export level to game: the active collection (or the whole scene) -> <project>/public/levels/
#     <name>.glb (glTF binary, +Y up, modifiers applied, custom properties as extras, lights on)
#     and adds/updates its entry in public/levels/levels.json. With `npm run dev` running, the
#     game swaps the level in place a moment later.
#   * Add markers: collider box, walk-floor tag, player spawn, enemy, item, light, named the way
#     the game reads them (src/blender/levelLoader.js).
#   * Optional: export automatically every time you save the .blend.
#
# export_level() holds the export logic and runs headless (tests/playwright/blender.cjs).

bl_info = {
    "name": "Deepseam Link",
    "author": "Deepseam",
    "version": (1, 0, 0),
    "blender": (4, 2, 0),
    "location": "3D View > Sidebar (N) > Deepseam",
    "description": "Export levels to the Deepseam game and place game markers",
    "category": "Import-Export",
}

import json
import os
import re

import bpy
from bpy.app.handlers import persistent

ENEMY_TYPES = ("crawler", "hollow", "bandit", "crossbow", "skeleton", "bat")
ENEMY_NAMES = {
    "crawler": "Cave Crawler", "hollow": "Hollow", "bandit": "Bandit",
    "crossbow": "Crossbow Bandit", "skeleton": "Skeleton", "bat": "Bat",
}


# --------------------------------------------------------------------------------------------
# Export logic (no UI): usable from scripts and headless Blender.
# --------------------------------------------------------------------------------------------
def safe_name(name):
    """A file-safe level name: letters, digits, _ and -."""
    s = re.sub(r"[^A-Za-z0-9_-]+", "_", (name or "").strip()).strip("_")
    return s or "level"


def levels_dir(project_dir):
    return os.path.join(bpy.path.abspath(project_dir), "public", "levels")


def check_project(project_dir):
    """Raise a readable error unless project_dir looks like the Deepseam repository."""
    root = bpy.path.abspath(project_dir or "")
    if not root or not os.path.isfile(os.path.join(root, "package.json")) or not os.path.isdir(os.path.join(root, "src")):
        raise RuntimeError("Set the Deepseam project folder (the one with package.json and src/) first")
    return root


def update_manifest(project_dir, file_name, enabled=True):
    """Add or update {file, enabled} in public/levels/levels.json. Returns the manifest list."""
    path = os.path.join(levels_dir(project_dir), "levels.json")
    data = []
    if os.path.isfile(path):
        try:
            with open(path, "r", encoding="utf-8") as fh:
                data = json.load(fh)
        except (OSError, ValueError):
            data = []
    entries = data.get("levels", []) if isinstance(data, dict) else data
    if not isinstance(entries, list):
        entries = []
    for e in entries:
        if isinstance(e, dict) and e.get("file") == file_name:
            e["enabled"] = bool(enabled)
            break
    else:
        entries.append({"file": file_name, "enabled": bool(enabled)})
    out = {"levels": entries} if isinstance(data, dict) else entries
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(out, fh, indent=2)
        fh.write("\n")
    _replace(tmp, path)
    return entries


def _replace(src, dst):
    """os.replace, retried: on Windows the dev server may be reading the old file for a moment."""
    import time
    for i in range(20):
        try:
            os.replace(src, dst)
            return
        except PermissionError:
            if i == 19:
                raise
            time.sleep(0.1)


def _gltf_kwargs(**wanted):
    """Only pass options this Blender's glTF exporter knows (they differ between 4.2 and 5.x)."""
    known = {p.identifier for p in bpy.ops.export_scene.gltf.get_rna_type().properties}
    return {k: v for k, v in wanted.items() if k in known}


def _find_layer_collection(layer_coll, coll):
    if layer_coll.collection == coll:
        return layer_coll
    for child in layer_coll.children:
        found = _find_layer_collection(child, coll)
        if found:
            return found
    return None


def export_level(project_dir, name, collection=None, enabled=True, context=None):
    """
    Export `collection` (with its child collections), or the whole scene when None, to
    <project>/public/levels/<name>.glb and register it in levels.json. Returns the .glb path.
    """
    context = context or bpy.context
    check_project(project_dir)
    name = safe_name(name)
    out_dir = levels_dir(project_dir)
    os.makedirs(out_dir, exist_ok=True)
    final = os.path.join(out_dir, name + ".glb")
    # Write next to the target, then swap it in: the game never reads a half-written file.
    tmp = os.path.join(out_dir, "." + name + ".export.glb")
    opts = dict(
        filepath=tmp,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_extras=True,
        export_lights=True,
        export_cameras=False,
        export_animations=False,
        export_import_convert_lighting_mode="SPEC",
        use_selection=False,
        use_visible=False,
        check_existing=False,
    )
    view_layer = context.view_layer
    prev_active = view_layer.active_layer_collection
    if collection is not None:
        lc = _find_layer_collection(view_layer.layer_collection, collection)
        if lc is None:
            raise RuntimeError("Collection '%s' is not in the current view layer" % collection.name)
        view_layer.active_layer_collection = lc
        opts.update(use_active_collection=True, use_active_collection_with_nested=True)
    try:
        if context.mode != "OBJECT" and context.view_layer.objects.active is not None:
            bpy.ops.object.mode_set(mode="OBJECT")
        res = bpy.ops.export_scene.gltf(**_gltf_kwargs(**opts))
    finally:
        view_layer.active_layer_collection = prev_active
    if "FINISHED" not in res or not os.path.isfile(tmp):
        raise RuntimeError("glTF export failed")
    _replace(tmp, final)
    update_manifest(project_dir, name + ".glb", enabled)
    return final


def item_ids(project_dir):
    """Item ids the game knows (parsed from src/data/items.js), for the Add Item menu."""
    path = os.path.join(bpy.path.abspath(project_dir or ""), "src", "data", "items.js")
    try:
        with open(path, "r", encoding="utf-8") as fh:
            text = fh.read()
    except OSError:
        return []
    return re.findall(r"^  ([a-z0-9_]+): \{", text, flags=re.M)


# --------------------------------------------------------------------------------------------
# Settings
# --------------------------------------------------------------------------------------------
def _prefs(context):
    addon = context.preferences.addons.get(__name__)
    return addon.preferences if addon else None


def project_of(context):
    s = context.scene.deepseam
    if s.project_dir:
        return s.project_dir
    p = _prefs(context)
    return p.project_dir if p else ""


class DeepseamPreferences(bpy.types.AddonPreferences):
    bl_idname = __name__
    project_dir: bpy.props.StringProperty(
        name="Default project folder", subtype="DIR_PATH",
        description="The Deepseam folder (with package.json); used when a scene doesn't set its own")

    def draw(self, context):
        self.layout.prop(self, "project_dir")


_item_cache = {"dir": None, "items": [("", "(type an id below)", "")]}


def _item_enum(self, context):
    d = project_of(context)
    if _item_cache["dir"] != d:
        ids = item_ids(d)
        _item_cache["dir"] = d
        _item_cache["items"] = [(i, i, "") for i in ids] or [("", "(set the project folder)", "")]
    return _item_cache["items"]


class DeepseamSettings(bpy.types.PropertyGroup):
    project_dir: bpy.props.StringProperty(
        name="Project folder", subtype="DIR_PATH",
        description="The Deepseam folder (the one with package.json and src/)")
    level_name: bpy.props.StringProperty(
        name="Level name", description="File name in public/levels/ (empty: the collection's or scene's name)")
    source: bpy.props.EnumProperty(
        name="Export", items=[("COLLECTION", "Active collection", "The collection selected in the Outliner, with its children"),
                              ("SCENE", "Whole scene", "Everything in the scene")], default="COLLECTION")
    enabled: bpy.props.BoolProperty(name="Enabled in game", default=True,
                                    description="Load this level for everyone (off: only with ?level=<name>)")
    auto_export: bpy.props.BoolProperty(name="Export on save", default=False,
                                        description="Export to the game every time you save the .blend")
    enemy_type: bpy.props.EnumProperty(name="Enemy", items=[(t, ENEMY_NAMES[t], "") for t in ENEMY_TYPES], default="crawler")
    item_pick: bpy.props.EnumProperty(name="Item", items=_item_enum)
    item_id: bpy.props.StringProperty(name="Item id", description="Overrides the list (an id from src/data/items.js)")
    last_export: bpy.props.StringProperty(name="Last export")


def _source_collection(context):
    s = context.scene.deepseam
    if s.source != "COLLECTION":
        return None
    coll = context.view_layer.active_layer_collection.collection
    return None if coll == context.scene.collection else coll


def _level_name(context):
    s = context.scene.deepseam
    if s.level_name.strip():
        return safe_name(s.level_name)
    coll = _source_collection(context)
    return safe_name(coll.name if coll else context.scene.name)


# --------------------------------------------------------------------------------------------
# Operators
# --------------------------------------------------------------------------------------------
class DEEPSEAM_OT_export_level(bpy.types.Operator):
    bl_idname = "deepseam.export_level"
    bl_label = "Export level to game"
    bl_description = "Write public/levels/<name>.glb and list it in levels.json; a running `npm run dev` reloads it"

    def execute(self, context):
        s = context.scene.deepseam
        try:
            path = export_level(project_of(context), _level_name(context), _source_collection(context), s.enabled, context)
        except Exception as e:  # shown in the status bar, not a traceback
            self.report({"ERROR"}, str(e))
            return {"CANCELLED"}
        s.last_export = os.path.basename(path)
        self.report({"INFO"}, "Exported " + path)
        return {"FINISHED"}


def _link(context, obj):
    coll = context.view_layer.active_layer_collection.collection
    coll.objects.link(obj)
    obj.location = context.scene.cursor.location
    for o in context.view_layer.objects:
        o.select_set(False)
    context.view_layer.objects.active = obj
    obj.select_set(True)
    return obj


def _empty(context, name, display="PLAIN_AXES", size=0.5):
    o = bpy.data.objects.new(name, None)
    o.empty_display_type = display
    o.empty_display_size = size
    return _link(context, o)


def _box_mesh(name, sx, sy, sz):
    """A box mesh with its base at z=0 (so it stands on the cursor)."""
    me = bpy.data.meshes.new(name)
    x, y = sx / 2, sy / 2
    v = [(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0), (-x, -y, sz), (x, -y, sz), (x, y, sz), (-x, y, sz)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    me.from_pydata(v, [], f)
    me.update()
    return me


def _plane_mesh(name, sx, sy):
    me = bpy.data.meshes.new(name)
    x, y = sx / 2, sy / 2
    me.from_pydata([(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0)], [], [(0, 1, 2, 3)])
    me.update()
    return me


MARKERS = [
    ("COLLIDER", "Collider box", "An invisible wall/box the player can't walk through (COL_)"),
    ("WALK", "Walk floor", "Tag the selected meshes as walkable floor (WALK_), or add a 10 m floor"),
    ("SPAWN", "Player spawn", "Where ?level=<name> starts you; you look along the green Y arrow"),
    ("ENEMY", "Enemy", "A creature of the chosen type"),
    ("ITEM", "Item", "An item lying on the floor"),
    ("LIGHT", "Light", "A warm point light (goes through the game's light pool)"),
]


class DEEPSEAM_OT_add_marker(bpy.types.Operator):
    bl_idname = "deepseam.add_marker"
    bl_label = "Add Deepseam marker"
    bl_options = {"REGISTER", "UNDO"}
    kind: bpy.props.EnumProperty(items=MARKERS)

    @classmethod
    def description(cls, context, props):
        return next((m[2] for m in MARKERS if m[0] == props.kind), "")

    def execute(self, context):
        if context.mode != "OBJECT":
            bpy.ops.object.mode_set(mode="OBJECT")
        s = context.scene.deepseam
        k = self.kind
        if k == "COLLIDER":
            o = _link(context, bpy.data.objects.new("COL_wall", _box_mesh("COL_wall", 2, 0.5, 3)))
            o.display_type = "WIRE"
            o.hide_render = False
        elif k == "WALK":
            # Tag the selected meshes (never a collider / ceiling); nothing suitable: add a floor.
            sel = [o for o in context.selected_objects if o.type == "MESH" and not o.name.upper().startswith(("COL_", "CEIL_"))]
            if sel:
                for o in sel:
                    if not o.name.upper().startswith("WALK_"):
                        o.name = "WALK_" + o.name
                    o["walk"] = True
                self.report({"INFO"}, "Tagged %d mesh(es) as walk floor" % len(sel))
                return {"FINISHED"}
            _link(context, bpy.data.objects.new("WALK_floor", _plane_mesh("WALK_floor", 10, 10)))
        elif k == "SPAWN":
            _empty(context, "SPAWN_player", "ARROWS", 0.8)
        elif k == "ENEMY":
            o = _empty(context, "ENEMY_" + s.enemy_type, "CONE", 0.4)
            o["enemy"] = s.enemy_type
        elif k == "ITEM":
            item = (s.item_id or s.item_pick or "").strip()
            if not item:
                self.report({"ERROR"}, "Pick an item (or type its id) first")
                return {"CANCELLED"}
            o = _empty(context, "ITEM_" + item, "SPHERE", 0.15)
            o["item"] = item
        elif k == "LIGHT":
            ld = bpy.data.lights.new("LIGHT_lamp", "POINT")
            ld.energy = 100
            ld.color = (1.0, 0.62, 0.32)
            ld.shadow_soft_size = 0.1
            if hasattr(ld, "use_custom_distance"):
                ld.use_custom_distance = True
                ld.cutoff_distance = 12
            o = _link(context, bpy.data.objects.new("LIGHT_lamp", ld))
            o.location.z += 2.5
        return {"FINISHED"}


# --------------------------------------------------------------------------------------------
# Panel
# --------------------------------------------------------------------------------------------
class DEEPSEAM_PT_panel(bpy.types.Panel):
    bl_label = "Deepseam"
    bl_idname = "DEEPSEAM_PT_panel"
    bl_space_type = "VIEW_3D"
    bl_region_type = "UI"
    bl_category = "Deepseam"

    def draw(self, context):
        s = context.scene.deepseam
        col = self.layout.column()
        col.prop(s, "project_dir")
        if not s.project_dir and _prefs(context) and _prefs(context).project_dir:
            col.label(text="Using default: " + _prefs(context).project_dir, icon="INFO")
        box = col.box()
        box.label(text="Level", icon="EXPORT")
        box.prop(s, "source", expand=True)
        box.prop(s, "level_name", text="Name")
        box.label(text="Will write: " + _level_name(context) + ".glb")
        box.prop(s, "enabled")
        box.prop(s, "auto_export")
        box.operator("deepseam.export_level", icon="EXPORT")
        if s.last_export:
            box.label(text="Last: " + s.last_export, icon="CHECKMARK")
        box = col.box()
        box.label(text="Add marker at 3D cursor", icon="EMPTY_AXIS")
        g = box.grid_flow(columns=2, align=True)
        g.operator("deepseam.add_marker", text="Collider box", icon="MESH_CUBE").kind = "COLLIDER"
        g.operator("deepseam.add_marker", text="Walk floor", icon="MESH_PLANE").kind = "WALK"
        g.operator("deepseam.add_marker", text="Player spawn", icon="ARMATURE_DATA").kind = "SPAWN"
        g.operator("deepseam.add_marker", text="Light", icon="LIGHT_POINT").kind = "LIGHT"
        box.prop(s, "enemy_type")
        box.operator("deepseam.add_marker", text="Add enemy", icon="GHOST_ENABLED").kind = "ENEMY"
        box.prop(s, "item_pick")
        box.prop(s, "item_id")
        box.operator("deepseam.add_marker", text="Add item", icon="PACKAGE").kind = "ITEM"


# --------------------------------------------------------------------------------------------
# Export on save
# --------------------------------------------------------------------------------------------
@persistent
def _on_save(_dummy=None):
    ctx = bpy.context
    scene = getattr(ctx, "scene", None)
    if scene is None or not hasattr(scene, "deepseam") or not scene.deepseam.auto_export:
        return
    try:
        path = export_level(project_of(ctx), _level_name(ctx), _source_collection(ctx), scene.deepseam.enabled, ctx)
        scene.deepseam.last_export = os.path.basename(path)
        print("[Deepseam] exported", path)
    except Exception as e:
        print("[Deepseam] export on save failed:", e)


CLASSES = (DeepseamPreferences, DeepseamSettings, DEEPSEAM_OT_export_level, DEEPSEAM_OT_add_marker, DEEPSEAM_PT_panel)


def register():
    for c in CLASSES:
        bpy.utils.register_class(c)
    bpy.types.Scene.deepseam = bpy.props.PointerProperty(type=DeepseamSettings)
    if _on_save not in bpy.app.handlers.save_post:
        bpy.app.handlers.save_post.append(_on_save)


def unregister():
    if _on_save in bpy.app.handlers.save_post:
        bpy.app.handlers.save_post.remove(_on_save)
    del bpy.types.Scene.deepseam
    for c in reversed(CLASSES):
        bpy.utils.unregister_class(c)


if __name__ == "__main__":
    register()
