"""Range l'écran du fichier de `a_retoucher.py`, pour quelqu'un qui n'a jamais ouvert Blender : le perso, les poses en bas, le mode d'emploi à gauche.

Usage : blender FICHIER.blend --python ecran_de_retouche.py -- IMAGE.png     (enregistre le fichier, photographie l'écran, puis se ferme)
"""
import math
import sys

import bpy
from mathutils import Matrix


def ranger():
    fenetre = bpy.context.window_manager.windows[0]
    ecran = fenetre.screen
    vues = sorted((a for a in ecran.areas if a.type == "VIEW_3D"), key=lambda a: a.width)
    # À droite, à la place des réglages : le perso seul, sans les poignées. Il suit la lecture et les retouches.
    droite = next((a for a in ecran.areas if a.type == "PROPERTIES"), None)
    if droite:
        droite.type = "VIEW_3D"
        n = droite.spaces.active
        n.overlay.show_overlays = n.show_gizmo = n.show_region_ui = n.show_region_toolbar = n.show_region_tool_header = False
        n.shading.type, n.shading.light, n.shading.color_type = "SOLID", "STUDIO", "MATERIAL"
        n.region_3d.view_perspective, n.region_3d.view_location, n.region_3d.view_distance = "PERSP", (0, 0, .72), 2.9
        n.region_3d.view_rotation = (Matrix.Rotation(math.radians(50), 3, "Z") @ Matrix.Rotation(math.radians(82), 3, "X")).to_quaternion()
    if len(vues) > 1:
        vues[0].type = "TEXT_EDITOR"
        t = vues[0].spaces.active
        t.text = bpy.data.texts["MODE D'EMPLOI"]
        t.show_line_numbers, t.show_word_wrap, t.font_size, t.show_syntax_highlight = False, True, 13, False
        t.show_region_footer = False
    v = vues[-1].spaces.active
    v.shading.type, v.shading.light, v.shading.color_type = "SOLID", "STUDIO", "MATERIAL"
    v.overlay.show_relationship_lines = False
    v.overlay.show_extras = False
    v.show_region_ui = False
    r = v.region_3d
    r.view_perspective, r.view_location, r.view_distance = "PERSP", (0, 0, .8), 3.8
    r.view_rotation = (Matrix.Rotation(math.radians(38), 3, "Z") @ Matrix.Rotation(math.radians(80), 3, "X")).to_quaternion()
    arm = bpy.data.objects["Perso"]
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    if arm.mode != "POSE":
        with bpy.context.temp_override(window=fenetre, area=vues[-1]):
            bpy.ops.object.mode_set(mode="POSE")
    with bpy.context.temp_override(window=fenetre, area=vues[-1]):
        bpy.ops.pose.select_all(action="DESELECT")
    for a in ecran.areas:
        if a.type == "DOPESHEET_EDITOR":
            d = a.spaces.active
            d.dopesheet.show_only_selected = False
            d.show_markers = True
            d.show_region_ui = False
            with bpy.context.temp_override(window=fenetre, area=a, region=next(x for x in a.regions if x.type == "WINDOW")):
                bpy.ops.action.view_all()
            with bpy.context.temp_override(window=fenetre, area=a, region=next(x for x in a.regions if x.type == "CHANNELS")):
                bpy.ops.anim.channels_expand(all=False)


def finir():
    if ecran_joue():
        bpy.ops.screen.animation_cancel(restore_frame=False)
    bpy.context.scene.frame_set(0)
    bpy.app.timers.register(photo, first_interval=1)


def ecran_joue():
    return bpy.context.window_manager.windows[0].screen.is_animation_playing


def photo():
    print("LECTURE", ecran_joue(), bpy.context.scene.frame_current)
    bpy.ops.screen.screenshot(filepath=sys.argv[sys.argv.index("--") + 1])
    bpy.ops.wm.save_mainfile(compress=True)
    bpy.ops.wm.quit_blender()


def etape():
    ranger()
    bpy.app.timers.register(finir, first_interval=2)


if __name__ == "__main__":
    bpy.context.window_manager.windows[0].workspace = bpy.data.workspaces["Animation"]
    bpy.app.timers.register(etape, first_interval=2)
