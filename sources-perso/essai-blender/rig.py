"""Pose des poignées (IK) sur le squelette du jeu, donne au fichier l'allure du jeu, et met un geste du jeu sur les poignées."""
import bpy,math,sys,re
import numpy as np
from mathutils import Vector,Matrix,Quaternion
ENTREE,SORTIE,GESTE,CLES=sys.argv[1],sys.argv[2],sys.argv[3],[float(x) for x in sys.argv[4].split(',')]
bpy.ops.wm.open_mainfile(filepath=ENTREE)
D,C=bpy.data,bpy.context; S=C.scene
arm=D.objects['Perso']; C.view_layer.objects.active=arm
if arm.animation_data:
    for t in list(arm.animation_data.nla_tracks): arm.animation_data.nla_tracks.remove(t)
act=D.actions[GESTE]
# --- formes des poignées
W=D.collections.new('Formes des poignées'); S.collection.children.link(W)
def forme(nom,v,e):
    m=D.meshes.new(nom); m.from_pydata(v,e,[]); o=D.objects.new(nom,m); W.objects.link(o); return o
def cercle(n=32,r=1,z=0): return [(r*math.cos(2*math.pi*i/n),z,r*math.sin(2*math.pi*i/n)) for i in range(n)],[(i,(i+1)%n) for i in range(n)]
ROND=forme('F_rond',*cercle())
c=[(x,y,z) for x in(-1,1) for y in(-1,1) for z in(-1,1)]; CUBE=forme('F_cube',c,[(a,b) for a in range(8) for b in range(a+1,8) if sum(p!=q for p,q in zip(c[a],c[b]))==1])
o=[(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)]; LOSANGE=forme('F_losange',o,[(a,b) for a in range(6) for b in range(a+1,6) if a//2!=b//2])
W.hide_render=True
# --- os des poignées, sans parent : un pied posé reste posé quand les hanches bougent
bpy.ops.object.mode_set(mode='EDIT'); E=arm.data.edit_bones
def neuf(nom,modele=None,tete=None,queue=None):
    b=E.new(nom); b.use_deform=False
    if modele: m=E[modele]; b.head,b.tail,b.roll=m.head.copy(),m.tail.copy(),m.roll
    else: b.head,b.tail=tete,queue
CHARN={'avantbras.G':(-.86,-.04,-.5),'avantbras.D':(-.86,.03,.5),'mollet.G':(.99,-.09,.09),'mollet.D':(.99,.14,-.09)}   # mesurées sur tous ses gestes
PLI=math.radians(40); LOIN={'avantbras':.35,'mollet':.45}; MEMBRES=[]
for s_ in 'GD':
    for haut,bas,bout,ctl,pl,porte in (('bras','avantbras','main','MAIN','COUDE','epaule'),('cuisse','mollet','pied','PIED','GENOU','bassin')):
        h_,b_,f_=(E[n+'.'+s_] for n in (haut,bas,bout)); neuf(ctl+'.'+s_,bout+'.'+s_); neuf('m_'+haut+'.'+s_,haut+'.'+s_); neuf('m_'+bas+'.'+s_,bas+'.'+s_)
        A,Bm=E['m_'+haut+'.'+s_],E['m_'+bas+'.'+s_]; A.parent=E['bassin'] if porte=='bassin' else E['epaule.'+s_]; Bm.parent=A
        ax=Vector(CHARN[bas+'.'+s_]); g=b_.head.copy(); Rp=Matrix.Translation(g)@Matrix.Rotation(PLI,4,ax)@Matrix.Translation(-g); long=b_.length; Bm.matrix=Rp@b_.matrix; Bm.length=long
        fin=Bm.tail.copy(); m=h_.head+(fin-h_.head)*((g-h_.head).dot(fin-h_.head)/(fin-h_.head).length_squared); d0=(g-m).normalized(); n0=ax.normalized().cross(fin-h_.head).normalized(); sens=1 if n0.dot(d0)>0 else -1
        p=g+d0*LOIN[bas]; neuf(pl+'.'+s_,tete=p,queue=p+Vector((0,0,.06))); MEMBRES.append(dict(haut=haut+'.'+s_,bas=bas+'.'+s_,bout=bout+'.'+s_,ctl=ctl+'.'+s_,pole=pl+'.'+s_,ax=ax.normalized(),sens=sens,fin=fin,genou=g))
r=E['racine']; b=E['bassin']; neuf('HANCHES',tete=b.head.copy(),queue=b.head+(r.tail-r.head)); E['HANCHES'].roll=r.roll; neuf('m_bassin','bassin'); E['m_bassin'].parent=E['HANCHES']
bpy.ops.object.mode_set(mode='POSE'); P=arm.pose.bones
for x in P: x.rotation_mode='QUATERNION'
def cont(os_,t,cible,**k):
    c=P[os_].constraints.new(t); c.target=arm; c.subtarget=cible
    for a,v in k.items(): setattr(c,a,v)
    return c
cont('racine','COPY_LOCATION','HANCHES',owner_space='LOCAL',target_space='LOCAL')
cont('bassin','COPY_ROTATION','m_bassin')
for M in MEMBRES:
    k=cont('m_'+M['bas'],'IK',M['ctl'],chain_count=2,use_stretch=False); k.pole_target=arm; k.pole_subtarget=M['pole']; M['ik']=k
    cont(M['haut'],'COPY_ROTATION','m_'+M['haut']); cont(M['bas'],'COPY_ROTATION','m_'+M['bas']); cont(M['bout'],'COPY_ROTATION',M['ctl'])
def maj(): C.view_layer.update()
def mute(v):
    for x in P:
        for k in x.constraints: k.mute=v
maj()
for M in MEMBRES:                                   # l'angle du pôle : celui qui laisse le membre là où il est au repos
    c=P[M['ctl']]; c.matrix=Matrix.Translation(M['fin']-c.bone.head_local)@c.bone.matrix_local; k=M['ik']; n='m_'+M['bas']; best=(9,0)
    def essai(a):
        global best
        k.pole_angle=math.radians(a); maj(); e=(P[n].matrix.translation-M['genou']).length+(P[n].tail-M['fin']).length
        if e<best[0]: best=(e,a)
    for a in range(-180,180,15): essai(a)
    for d in (8,8,4,4,2,2,1,1,.5,.5,.2,.2,.1,.1): x0=best[1]; essai(x0-d); essai(x0+d)
    k.pole_angle=math.radians(best[1]); c.matrix_basis=Matrix(); maj(); print('pôle',n,round(best[1],1),'mm',round(best[0]*1000,2))
# --- le geste du jeu, posé sur les poignées aux seules poses clés
f0,f1=act.frame_range; F=[round(f0+(f1-f0)*u) for u in CLES]; ad=arm.animation_data_create(); FK=['dos','torse','cou','tete','epaule.G','epaule.D','doigts.G','doigts.D','bouts.G','bouts.D','pouce.G','pouce.D','pointe.G','pointe.D']
def lire(f): S.frame_set(f); maj(); return {x.name:(x.matrix.copy(),x.matrix_basis.copy()) for x in P}
ad.action=act
if hasattr(ad,'action_slot') and ad.action_slot is None and act.slots: ad.action_slot=act.slots[0]
mute(True); ref={f:lire(f) for f in sorted({*F,*range(round(f0),round(f1)+1)})}; ad.action=None
for x in P: x.matrix_basis=Matrix()
mute(False); neufa=D.actions.new(GESTE+' (poignées)'); ad.action=neufa
prec={}
def cle(x,f,loc=False,rot=True):
    if rot:
        q=x.rotation_quaternion
        if x.name in prec and prec[x.name].dot(q)<0: x.rotation_quaternion=-q
        prec[x.name]=x.rotation_quaternion.copy(); x.keyframe_insert('rotation_quaternion',frame=f)
    if loc: x.keyframe_insert('location',frame=f)
for f in F:
    R=ref[f]
    P['HANCHES'].matrix=R['bassin'][0]@arm.data.bones['bassin'].matrix_local.inverted()@arm.data.bones['HANCHES'].matrix_local; maj(); cle(P['HANCHES'],f,True)
    for n in FK: P[n].matrix_basis=R[n][1]; cle(P[n],f)
    for n in [x.name for x in P if x.name.startswith(('toile','bas.'))]: P[n].matrix_basis=R[n][1]; cle(P[n],f); P[n].keyframe_insert('scale',frame=f)
    for M in MEMBRES:
        P[M['ctl']].matrix=R[M['bout']][0]; maj(); cle(P[M['ctl']],f,True)
        h,k_,p=(R[M[n]][0].translation for n in ('haut','bas','bout')); hx=R[M['haut']][0].to_3x3()@arm.data.bones[M['haut']].matrix_local.to_3x3().inverted()@M['ax']
        d=(hx.cross(p-h)).normalized()*M['sens']; P[M['pole']].matrix=Matrix.Translation(k_+d*LOIN[M['bas'].split('.')[0]]); maj(); cle(P[M['pole']],f,True,False)
E_={}
for f in range(round(f0),round(f1)+1):
    S.frame_set(f); maj()
    for n in ('tete','main.G','main.D','avantbras.G','avantbras.D','mollet.G','mollet.D','pied.G','pied.D','bassin'): E_.setdefault(n,[]).append((P[n].matrix.translation-ref[f][n][0].translation).length*1000)
print('écart avec le jeu, en mm (moyen, pire) :',{n:(round(float(np.mean(v))),round(max(v))) for n,v in E_.items()}); print('aux clés :',{n:round(max(v[f-round(f0)] for f in F)) for n,v in E_.items()})
# --- ce qu'on voit du squelette : seulement les poignées
cp=arm.data.collections.new('Poignées'); cs=arm.data.collections.new('Os du jeu')
montre={'HANCHES':(CUBE,.15,'THEME09'),'dos':(ROND,.17,'THEME09'),'torse':(ROND,.2,'THEME09'),'tete':(ROND,.24,'THEME09')}
for s,t in (('G','THEME03'),('D','THEME04')): montre|={f'MAIN.{s}':(CUBE,.055,t),f'PIED.{s}':(CUBE,.085,t),f'COUDE.{s}':(LOSANGE,.035,t),f'GENOU.{s}':(LOSANGE,.035,t),f'epaule.{s}':(ROND,.07,t),f'doigts.{s}':(ROND,.045,t)}
for x in P:
    b=x.bone
    for c_ in list(b.collections): c_.unassign(b)
    (cp if x.name in montre else cs).assign(b)
    if x.name in montre:
        f,t,th=montre[x.name]; x.custom_shape=f; x.use_custom_shape_bone_size=False; x.custom_shape_scale_xyz=(t,t,t); x.color.palette=th; x.custom_shape_wire_width=2.5
        if f is CUBE: x.custom_shape_scale_xyz=(t,t*(.8 if 'HAN' in x.name else 1),t*(.8 if 'HAN' in x.name else 1)); x.custom_shape_translation=(0,b.length/2,0)
        if x.name.startswith(('COUDE','GENOU')): x.lock_rotation=(True,)*3; x.lock_rotation_w=True
        elif x.name in FK: x.lock_location=(True,)*3
cs.is_visible=False; arm.show_in_front=True; arm.data.show_axes=False
# --- l'allure du jeu : deux tons nets et un trait noir
T=re.findall(r"(\w+): \{ clair: \[(.*?)\], ombre: \[(.*?)\]",open('/home/user/inkbox/src/persos/deuxieme/teintes.ts').read())
lin=lambda v:(v/255/12.92 if v/255<=.04045 else ((v/255+.055)/1.055)**2.4)
for nom,cl,om in T:
    m=D.materials.get(nom)
    if not m: continue
    cl,om=[[lin(float(x)) for x in q.split(',')] for q in (cl,om)]; m.use_nodes=True; N=m.node_tree.nodes; L=m.node_tree.links; N.clear()
    d=N.new('ShaderNodeBsdfDiffuse'); sr=N.new('ShaderNodeShaderToRGB'); cr=N.new('ShaderNodeValToRGB'); em=N.new('ShaderNodeEmission'); out=N.new('ShaderNodeOutputMaterial')
    d.inputs[0].default_value=(1,1,1,1); cr.color_ramp.interpolation='CONSTANT'; e=cr.color_ramp.elements; e[0].color=(*om,1); e[1].position=.42; e[1].color=(*cl,1)
    for i,n in enumerate((d,sr,cr,em,out)): n.location=(i*260,0)
    L.new(d.outputs[0],sr.inputs[0]); L.new(sr.outputs[0],cr.inputs[0]); L.new(cr.outputs[0],em.inputs[0]); L.new(em.outputs[0],out.inputs[0]); m.diffuse_color=(*cl,1)
def noir(nom,v):
    m=D.materials.new(nom); m.use_nodes=True; N=m.node_tree.nodes; N.clear(); em=N.new('ShaderNodeEmission'); em.inputs[0].default_value=(*v,1); out=N.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(em.outputs[0],out.inputs[0]); m.use_backface_culling=True; m.diffuse_color=(*v,1); return m
tn,tb=noir('Trait noir',(.003,.002,.004)),noir('Trait brun',(.05,.025,.015))
PER=D.collections.new('Deuxième perso'); S.collection.children.link(PER)
for o in list(D.objects):
    if o.name.startswith('F_'): continue
    for c_ in list(o.users_collection): c_.objects.unlink(o)
    PER.objects.link(o)
    if o.type!='MESH': continue
    o.hide_select=True
    if o.get('dessin'): continue
    o.data.materials.append(tb if o.data.materials[0].name=='Sable' else tn)
    m=o.modifiers.new('Trait',"SOLIDIFY"); m.thickness=.0042; m.offset=1; m.use_flip_normals=True; m.use_rim=False; m.material_offset=1
so=D.lights.new('Soleil','SUN'); so.energy=3.2; so.angle=.01; so.use_shadow=False; o=D.objects.new('Soleil',so); o.rotation_euler=(math.radians(48),0,math.radians(35)); S.collection.objects.link(o)
w=D.worlds.new('Fond'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.62,.8,.92,1); w.node_tree.nodes['Background'].inputs[1].default_value=.35
N=w.node_tree.nodes; L=w.node_tree.links; b1=N['Background']; b2=N.new('ShaderNodeBackground'); b2.inputs[0].default_value=(.62,.8,.92,1); lp=N.new('ShaderNodeLightPath'); mx=N.new('ShaderNodeMixShader'); L.new(lp.outputs['Is Camera Ray'],mx.inputs[0]); L.new(b1.outputs[0],mx.inputs[1]); L.new(b2.outputs[0],mx.inputs[2]); L.new(mx.outputs[0],next(n for n in N if n.type=='OUTPUT_WORLD').inputs[0]); S.eevee.taa_render_samples=16
ca=D.cameras.new('Caméra'); ca.lens=70; o=D.objects.new('Caméra',ca); S.collection.objects.link(o); S.camera=o; o.location=(3.6,-3.2,1.15); o.rotation_euler=(Vector((0,-.1,.85))-o.location).to_track_quat('-Z','Y').to_euler()
S.render.engine='BLENDER_EEVEE'; S.view_settings.view_transform='Standard'; S.render.fps=60; S.frame_start,S.frame_end=round(f0),round(f1); S.frame_set(round(f0)); W.hide_viewport=True
S.name='Deuxième perso'
bpy.ops.object.mode_set(mode='OBJECT'); bpy.context.preferences.filepaths.save_version=0
for a in list(D.actions):
    if a is not neufa and a is not act: D.actions.remove(a)
act.use_fake_user=neufa.use_fake_user=True
bpy.ops.wm.save_as_mainfile(filepath=SORTIE,compress=True)
