import bpy,sys,json,struct,time
import numpy as np
GESTE,OUT=sys.argv[1],sys.argv[2]; ELAN=24
bpy.ops.wm.open_mainfile(filepath='/tmp/bl/w/cheveux.blend'); D,C=bpy.data,bpy.context; S=C.scene; S.render.fps=60
arm=D.objects['Perso']; ad=arm.animation_data
for t in list(ad.nla_tracks): ad.nla_tracks.remove(t)
act=D.actions[GESTE]; f0,f1=map(round,act.frame_range); N=f1-f0
# elle prend la première pose en douceur, puis le geste
ad.action=act; S.frame_set(f0); C.view_layer.update(); P=arm.pose.bones; dep={b.name:(b.location.copy(),b.rotation_quaternion.copy(),b.scale.copy()) for b in P}; ad.action=None
piste=ad.nla_tracks.new(); st=piste.strips.new('g',ELAN,act); st.extrapolation='HOLD_FORWARD'
debut=D.actions.new('debut'); ad.action=debut
for b in P:
    b.rotation_mode='QUATERNION'; b.location=(0,0,0); b.rotation_quaternion=(1,0,0,0); b.scale=(1,1,1)
    for d in ('location','rotation_quaternion','scale'): b.keyframe_insert(d,frame=0)
    b.location,b.rotation_quaternion,b.scale=dep[b.name]
    for d in ('location','rotation_quaternion','scale'): b.keyframe_insert(d,frame=ELAN-8); b.keyframe_insert(d,frame=ELAN)
ad.action=None; p2=ad.nla_tracks.new(); s2=p2.strips.new('d',0,debut); s2.extrapolation='NOTHING'
def z_de(o): return np.array([(o.matrix_world@v.co)[:] for v in o.data.vertices])
liss=lambda x,a,b: np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
def tissu(nom,tenu,**k):
    o=D.objects[nom]; fl=k.get('fond',.66); t=fl+(1-fl)*np.clip(tenu(z_de(o),o),0,1); g=o.vertex_groups.new(name='tenu')
    for i,v in enumerate(t): g.add([i],float(v),'REPLACE')
    m=o.modifiers.new('Tissu','CLOTH'); s=m.settings; s.vertex_group_mass='tenu'; s.pin_stiffness=k.get('pin',45.); s.quality=k.get('q',9); s.mass=k.get('masse',.09); s.air_damping=1.2; s.effector_weights.gravity=.5; s.time_scale=1
    s.tension_stiffness=s.compression_stiffness=k.get('tend',40); s.shear_stiffness=20; s.bending_stiffness=k.get('plie',6); s.tension_damping=s.compression_damping=8; s.bending_damping=1.5
    c=m.collision_settings; c.use_collision=k.get('bute',True); c.distance_min=.002; c.collision_quality=3; c.use_self_collision=False; l=o.modifiers.new('Lisse','SMOOTH'); l.factor=.5; l.iterations=k.get('lisse',3); m.point_cache.frame_start=0; m.point_cache.frame_end=ELAN+N
    return o
def poids(o,noms):
    ix={o.vertex_groups[n].index for n in noms if n in o.vertex_groups}; return np.array([sum(g.weight for g in v.groups if g.group in ix) for v in o.data.vertices])
V=tissu('Veste2',lambda p,o: np.maximum(liss(p[:,2],1.06,1.17),liss(poids(o,['bras.G','bras.D','deltoide.G','deltoide.D','avantbras.G','avantbras.D']),.1,.4)))
def cloche(p,o):
    a,b=np.array([.2,.08,1.13]),np.array([.27,.10,1.01]); q=p.copy(); q[:,0]=abs(q[:,0]); u=((q-a)@(b-a))/((b-a)@(b-a)); return 1-liss(u,-.1,.75)
tissu('Cloches2',cloche)
# les pans ont des points confondus, que la simulation refuse : on simule une copie propre, et l'original la suit
o=D.objects['Pans2']; q=o.copy(); q.data=o.data.copy(); q.name='Pans_simules'; C.collection.objects.link(q)
import bmesh
b=bmesh.new(); b.from_mesh(q.data); bmesh.ops.remove_doubles(b,verts=b.verts,dist=.0006); bmesh.ops.dissolve_degenerate(b,edges=b.edges,dist=.0003); bmesh.ops.triangulate(b,faces=[f for f in b.faces if len(f.verts)>4]); b.to_mesh(q.data); b.free()
tissu('Pans_simules',lambda p,o: liss(p[:,2],.76,.84),masse=.06,bute=False,fond=.66,plie=8)
tissu('Pantalon2',lambda p,o: np.maximum(liss(p[:,2],.68,.8),1-liss(p[:,2],.13,.22)),fond=.66,plie=8,lisse=6)
for n in ('Maillot2','Short2','Cuisses2','Sous_manches2','Tiges2'):
    m=D.objects[n].modifiers.new('Bute','COLLISION'); D.objects[n].collision.thickness_outer=.003; D.objects[n].collision.cloth_friction=4
SIMS=['Veste2','Cloches2','Pantalon2']
# ce qui est cousu dessus suit le tissu
SUIT={'Veste2':['Doublure2','Dessin2_veste','Dessin2_veste_plis','Dessin2_bandes','Dessin2_bandes_bord','Dessin2_bandes_filet','Dessin2_bandes_menthe'],'Cloches2':['Dedans_cloches2'],
      'Pans_simules':['Pans2','Dessin2_pans','Dessin2_pans_bord'],'Pantalon2':['Dessin2_pantalon','Dessin2_pantalon_plis','Dedans_pantalon2','Languettes2']}
for porte,l in SUIT.items():
    for n in l:
        o=D.objects[n]; 
        for m in list(o.modifiers): o.modifiers.remove(m)
        m=o.modifiers.new('Suit','SURFACE_DEFORM'); m.target=D.objects[porte]; m.falloff=4
S.frame_start,S.frame_end=0,ELAN+N; S.frame_set(0); C.view_layer.update()
for x in P: x.matrix_basis.identity()
for porte,l in SUIT.items():
    for n in l:
        C.view_layer.objects.active=D.objects[n]
        with C.temp_override(object=D.objects[n],active_object=D.objects[n]): bpy.ops.object.surfacedeform_bind(modifier='Suit')
        if not D.objects[n].modifiers['Suit'].is_bound: print('PAS LIÉ',n)
TOUS=SIMS+[n for l in SUIT.values() for n in l]; t=time.time(); sortie=[]
for f in range(0,ELAN+N+1):
    S.frame_set(f); dg=C.evaluated_depsgraph_get()
    if f<ELAN: continue
    ligne=[]
    for n in TOUS:
        e=D.objects[n].evaluated_get(dg); me=e.data; k=len(me.vertices); a=np.empty(k*3,np.float32); b=np.empty(k*3,np.float32); me.vertices.foreach_get('co',a); me.vertex_normals.foreach_get('vector',b); ligne+=[a,b]
    sortie.append(np.concatenate(ligne))
print('simulé en',round(time.time()-t,1),'s')
A=np.stack(sortie); print(A.shape,'nan',np.isnan(A).sum(),'max',np.abs(A).max())
repos=[]; 
for n in TOUS: a=np.empty(len(D.objects[n].data.vertices)*3,np.float32); D.objects[n].data.vertices.foreach_get('co',a); repos.append(a)
json.dump({'pieces':[[n,len(r)//3] for n,r in zip(TOUS,repos)],'images':len(A),'ips':60},open(OUT+'.json','w')); np.concatenate(repos).tofile(OUT+'.repos'); A.astype(np.float32).tofile(OUT+'.bin')
