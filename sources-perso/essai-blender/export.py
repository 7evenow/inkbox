import bpy
def glb(f):
    bpy.ops.export_scene.gltf(filepath=f,export_format="GLB",export_yup=True,export_texcoords=False,export_extras=True,export_skins=True,export_animations=True,export_animation_mode="NLA_TRACKS",export_optimize_animation_size=True)
