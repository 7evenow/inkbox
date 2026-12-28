import bpy,math,sys
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0,'/tmp/bl/w')
from export import glb
bpy.ops.wm.open_mainfile(filepath='/tmp/bl/w/base.blend')
D,C=bpy.data,bpy.context
def seul(o):
    for x in C.selected_objects: x.select_set(False)
    o.select_set(True); C.view_layer.objects.active=o
def mod(o,t,**k):
    m=o.modifiers.new('m',t)
    for a,b in k.items(): setattr(m,a,b)
    seul(o); bpy.ops.object.modifier_move_to_index(modifier=m.name,index=0); bpy.ops.object.modifier_apply(modifier=m.name)
cap,bou=D.objects['Cheveux2'],D.objects['Boucles2']
ref=cap.copy(); ref.data=cap.data.copy(); ref.name='ref'; C.collection.objects.link(ref)
# 1. une seule masse : la calotte et ses écailles fondues ensemble (remaillage par voxels), puis lissée
masse=cap.copy(); masse.data=cap.data.copy(); masse.modifiers.clear(); C.collection.objects.link(masse)
seul(masse); bpy.ops.mesh.separate(type='LOOSE'); parts=sorted(C.selected_objects,key=lambda o:-max(v.co.z for v in o.data.vertices)); print('MORCEAUX',[(len(o.data.vertices)) for o in parts])
masse=parts[0]; reste=parts[1:]
mod(masse,'SOLIDIFY',thickness=.02,offset=-1); mod(masse,'REMESH',mode='VOXEL',voxel_size=.004)
# des ondulations douces, comme passées au pinceau de sculpture
t=D.textures.new('onde','CLOUDS'); t.noise_scale=.075; t.noise_depth=0
mod(masse,'DISPLACE',texture=t,strength=.011,mid_level=.5)
mod(masse,'SMOOTH',factor=.5,iterations=24); mod(masse,'DECIMATE',ratio=min(1,7000/len(masse.data.polygons)))
bvh=BVHTree.FromPolygons([v.co.copy() for v in masse.data.vertices],[p.vertices[:] for p in masse.data.polygons])
print('MASSE',len(masse.data.vertices),[tuple(round(c,2) for c in f([v.co for v in masse.data.vertices],key=lambda c:c[i]) ) for f in (min,max) for i in range(3)] if len(masse.data.vertices) else 0, list(masse.matrix_world.translation))
centre=Vector((0,.0,1.50))
def sur(az,el):
    a,e=math.radians(az),math.radians(el); d=Vector((math.sin(a)*math.cos(e),-math.cos(a)*math.cos(e),math.sin(e)))
    p,n,_,_=bvh.ray_cast(centre+d*.6,-d)
    if p is None: print('RATE',az,el); p,n,_,_=bvh.find_nearest(centre+d*.2)
    return p,n
def boucle(az,el,sens,long,tourne,gros,leve=.007):
    """part de (az, el), descend dans la direction `sens` (degrés, 0 = vers le bas, + = vers la gauche du perso) et s'enroule de `tourne` degrés."""
    p,n=sur(az,el); pts=[]; N=12; s=math.radians(sens)
    haut=(Vector((0,0,1))-n*n.z).normalized() if abs(n.z)<.97 else Vector((0,1,0)); cote=haut.cross(n).normalized()
    pos=p.copy()
    for i in range(N):
        t=i/(N-1); q,nn,_,_=bvh.find_nearest(pos); pts.append((q+nn*(leve*(.2+t*1.6)+ (gros*.75*t**4-.012*(1-t)**3)),gros*max(.04,math.sin(math.pi*t**.8)**.8)))
        a=s+math.radians(tourne)*t**1.3; pos=q+(-haut*math.cos(a)+cote*math.sin(a))*long/(N-1)
    return pts
B=[(-8,66,-35,.12,-190,.024),(16,62,40,.12,190,.021),(-42,54,-25,.12,-170,.02),(46,52,30,.12,170,.02),(-78,46,25,.11,170,.019),(80,48,-20,.11,-170,.019),
   (-112,58,-20,.10,-150,.018),(116,60,20,.10,150,.018),(168,60,-25,.12,-160,.02),(-150,50,30,.11,160,.019),(176,34,25,.10,150,.017),(150,38,-20,.10,-150,.017),(-20,45,30,.10,150,.014),(36,30,-35,.095,-160,.013),(-172,14,15,.08,130,.014)]
cu=D.curves.new('Boucles_b','CURVE'); cu.dimensions='3D'; cu.bevel_depth=1; cu.bevel_resolution=3; cu.resolution_u=3; cu.use_fill_caps=True
for q in B:
    pts=boucle(*q); s=cu.splines.new('NURBS'); s.points.add(len(pts)-1); s.use_endpoint_u=True; s.order_u=4
    for pt,(p,r) in zip(s.points,pts): pt.co=(*p,1); pt.radius=r
oc=D.objects.new('Boucles_b',cu); C.collection.objects.link(oc); seul(oc); bpy.ops.object.convert(target='MESH'); oc=C.object
# 3. on remplace dans les pièces d'origine, et les poids sont repris de l'ancienne surface
def remplace(o,neuf):
    vieux=o.data; mat=vieux.materials[0]; me=neuf.data.copy(); me.materials.clear(); me.materials.append(mat)
    for l in list(me.uv_layers): me.uv_layers.remove(l)
    o.data=me; o.vertex_groups.clear()
    for vg in ref.vertex_groups: o.vertex_groups.new(name=vg.name)
    mod(o,'DATA_TRANSFER',object=ref,use_vert_data=True,data_types_verts={'VGROUP_WEIGHTS'},vert_mapping='POLYINTERP_NEAREST',layers_vgroup_select_src='ALL',layers_vgroup_select_dst='NAME')
    seul(o); bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL',limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=.0004); bpy.ops.mesh.dissolve_degenerate(threshold=.0003); bpy.ops.mesh.delete_loose(); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.object.mode_set(mode='OBJECT'); o.data.validate()
    seuls=[v.index for v in o.data.vertices if sum(g.weight for g in v.groups)<.5]; o.vertex_groups['tete'].add(seuls,1,'REPLACE'); print('sans poids',len(seuls))
    o.data.shade_smooth(); print(o.name,len(o.data.polygons))
seul(masse); [o.select_set(True) for o in reste]; bpy.ops.object.join(); remplace(cap,masse); remplace(bou,oc)
for o in (masse,oc,ref): D.objects.remove(o)
bpy.ops.wm.save_as_mainfile(filepath='/tmp/bl/w/cheveux.blend',compress=True)
glb('/home/user/inkbox/outils/essai-blender/m/b.glb')
