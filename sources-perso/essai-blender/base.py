import bpy
bpy.ops.wm.open_mainfile(filepath='/tmp/bl/ori/deuxieme.blend')
G=['Crochet lourd','Tibia haut','Talon lourd','Son poing dans la paume','Son attente','Passe','Tornade']
a=bpy.data.objects['Perso']
for t in list(a.animation_data.nla_tracks):
    if t.name not in G: a.animation_data.nla_tracks.remove(t)
for ac in list(bpy.data.actions):
    if ac.name not in G: bpy.data.actions.remove(ac)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath='/tmp/bl/w/base.blend',compress=True)
