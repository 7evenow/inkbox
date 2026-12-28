// Démonstration : la suite des animations de combat. Des petits plans écrits à l'avance, joués par le vrai rendu du jeu.
import * as THREE from 'three'
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js'
import { Animations } from '/src/affichage/animations.ts'
import { CordeDEncre } from '/src/affichage/corde.ts'
import { construireDecor } from '/src/affichage/decor.ts'
import { Eclat } from '/src/affichage/eclat.ts'
import { Flash } from '/src/affichage/flash.ts'
import { Sillage } from '/src/affichage/sillage.ts'
import { uniformesFondu } from '/src/affichage/perso.ts'
// nom : [quand il touche, durée, membre, où il vise, marge, trait, largeur, sens du choc]
const T={
 "Direct":[.3,.46,'mainD','tete',.14,[.2,.34],.32,[0,.15,1]],"Crochet":[.32,.5,'mainG','tete',.2,[.16,.42],.6,[-.7,.15,1]],"Retourne":[.4,.74,'piedD','torse',.14,[.24,.52],1,[-.4,.15,1]],"Uppercut":[.36,.66,'mainD','tete',.3,[.2,.46],.6,[0,1,.25]],
 "Revers":[.36,.5,'mainD','tete',.16,[.2,.46],.6,[.7,.1,1]],"Genou":[.38,.54,'molletD','tete',.1,[.22,.42],.8,[0,.8,.7]],"Pied":[.4,.58,'piedD','torse',.12,[.26,.46],1,[0,.15,1]],
 "Genou saute":[.4,.62,'molletD','tete',.2,[.14,.42],1,[0,.3,1]],"Coude":[.42,.56,'avantbrasD','tete',.17,[.2,.52],.7,[.8,.1,1]],"Balayage":[.46,.76,'piedD','bassin',.1,[.28,.74],1,[.8,.3,.4]],
 "Talon":[.46,.82,'piedD','tete',.2,[.28,.56],1,[0,-1,.2]],"Repousse":[.36,.66,'mainD','torse',.14,[.2,.38],.6,[0,.1,1]],"Appui":[.36,.86,'piedD','torse',.12,[.1,.38],1,[0,.1,1]],"Lasso":[.74,1.16,'mainD','torse',2.2,[2,3],.5,[0,0,1]]}
const LONG_DE={mainD:'avantbrasD',mainG:'avantbrasG',piedD:'molletD',molletD:'cuisseD',avantbrasD:'brasD'}
const G=24
export async function monter(partie,b64){
 const V=THREE.Vector3
 const g=await new GLTFLoader().parseAsync(Uint8Array.from(atob(b64),c=>c.charCodeAt(0)).buffer,'')
 const combat=g.animations.map(a=>a.name),EN_PLUS=['Repos','Sprint','Chute','Atterrissage','Dash']
 class Acteur{
  constructor(perso){this.perso=perso;const noms=[...combat,...EN_PLUS,'Encaisse (miroir)'];this.noms=noms
   this.A=new Animations({animations:[...g.animations,...partie.perso.animations],os:n=>perso.os(n)},noms,{});this.remettre()}
  remettre(){Object.assign(this,{x:0,y:0,z:0,vx:0,vy:0,vz:0,px:0,pz:0,cap:0,but:null,vole:false,sol:null,tremble:0,ici:true,mur:null,orbite:null});this.nom='Garde';this.boucle=true;this.fondu=.1;for(const n of this.noms){const p=this.A.piste(n);p.part.poser(0);p.but=0}this.A.piste('Garde').part.poser(1);if(this.perso.fondu)this.perso.fondu.uVide.value=0}
  jouer(nom,{boucle=false,fondu=.07,place=0}={}){this.nom=nom;this.boucle=boucle;this.fondu=fondu;const p=this.A.piste(nom);p.place=place;if(!boucle&&p.part.valeur>.01&&place===0)p.part.poser(0)}
  avancer(dt,arret){const p=this.A.piste(this.nom);if(!arret){if(this.boucle)p.boucler(dt);else p.place=Math.min(.9999,p.place+dt/p.duree)}
   this.A.vider();p.but=1;this.A.poser(this.fondu,arret?0:dt)
   if(this.but!=null){let d=((this.but-this.cap+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;this.cap+=d*(1-Math.exp(-14*dt))}
   const {place}=this.perso;place.position.set(this.x+(arret?Math.sin(partie.t0*260)*.02*this.tremble:0),this.y,this.z);place.rotation.y=this.cap;place.updateMatrixWorld(true)}
  get u(){return this.A.piste(this.nom).place}
  main(nom){return this.perso.os(nom).getWorldPosition(new V())}}
 const hero=new Acteur(partie.perso)
 const corps=partie.mannequins.corps,ennemis=corps.slice(0,3).map(c=>{c.montrer(true);return new Acteur(c.perso)});corps.slice(3).forEach(c=>c.montrer(false))
 const poseDe=(a,nom,u)=>{a.jouer(nom);a.A.piste(nom).place=u;for(let i=0;i<3;i++){a.A.vider();a.A.piste(nom).but=1;for(const n of a.noms)a.A.piste(n).part.poser(n===nom?1:0);a.A.poser(.01,0)};a.perso.place.position.set(0,0,0);a.perso.place.rotation.y=0;a.perso.place.updateMatrixWorld(true)}
 const portee={};for(const c in T){poseDe(hero,c,T[c][0]);portee[c]=hero.main(T[c][2])}
 const cible={};for(const [p,u] of [['Garde',0],['Bloque',0],['Garde cassee',.6]]){poseDe(ennemis[0],p,u);cible[p]={};for(const n of ['tete','torse','bassin'])cible[p][n]=ennemis[0].main(n)}
 // --- le mur du troisième plan
 const Z0=-14,MUR=Z0+3.7,rendu=partie.rendu,forme=construireDecor([{forme:'boite',x:0,y:0,z:MUR+.6,largeur:9,hauteur:3.6,profondeur:1.2,matiere:'mur'}],48000)
 const murs=[[rendu.scene,rendu.decor.aplats],[rendu.sceneEncre,rendu.decor.encre],[rendu.sceneDecor,rendu.sceneDecor.children[0].material]].map(([s,m])=>{const o=new THREE.Mesh(forme,m);o.frustumCulled=false;s.add(o);return o})
 // --- les effets du jeu
 const gouttes=partie.gouttes,flash=new Flash(rendu),sillage=new Sillage(rendu),corde=new CordeDEncre(rendu,partie.perso,gouttes)
 const eclats=[0,1,2,3].map(()=>({e:new Eclat(rendu),x:0,y:0,z:0}));let ne=0;const jaillir=(p,s,t,d)=>{const q=eclats[ne=(ne+1)%4];q.x=p.x;q.y=p.y;q.z=p.z;q.e.jaillir(new V(...s),t,d)}
 const vueCorde={mouvement:'fouet',prise:null,x:0,y:0,z:0,cap:0,fouet:{cote:-1,x:0,y:0,z:0,nx:0,nz:0,genre:'mannequin',coup:1,charge:.8}}
 partie.t0=0;let arret=0,secousse=0,coup=null,ink={x:-.3,y:-.3,j:-.3}
 const encrer=dt=>{const nom=coup?.nom,m=nom&&T[nom][2],v={x:-.3,y:-.3,j:-.3}
  if(nom==='Repousse'||nom==='Lasso'||nom==='Genou')v.x=v.y=.24;else if(m==='mainG')v.x=.24;else if(m==='mainD'||m==='avantbrasD')v.y=m==='mainD'?.24:.4;if(m?.startsWith('pied')||m==='molletD')v.j=.5
  for(const k in v)ink[k]+=Math.max(-1.6*dt,Math.min(6*dt,v[k]-ink[k]));uniformesFondu.uManche.value.set(ink.x,ink.y);uniformesFondu.uJambes.value=ink.j;uniformesFondu.uCoule.value+=dt
  let bout=null,l=new V();if(nom){const [a,b]=T[nom][5];if(hero.u>a&&hero.u<b){bout=hero.main(m);l.subVectors(bout,hero.main(LONG_DE[m])).normalize();bout.addScaledVector(l,m.startsWith('main')?.08:.03);if(nom.includes('irect')||nom==='Repousse')l.set(0,1,0)}}
  sillage.avancer(bout,l,nom?T[nom][6]:1,dt);for(const q of eclats)q.e.avancer(q.x,q.y,q.z,dt)}
 const orienter=([a,h,d])=>{const s=Math.sin(hero.cap),c=Math.cos(hero.cap);return[c*a+s*d,h,-s*a+c*d]}
 const touche=(nom,p,fort)=>{const s=orienter(T[nom][7]);flash.jaillir(p,new V(...s),fort?.86:.55);jaillir(p,s,fort?.75:.45,.34);gouttes.eclater([p.x,p.y,p.z],s,fort?6:4,fort?16:8,0);for(let i=0;i<(fort?12:5);i++)gouttes.semer([p.x,p.y,p.z],[s[0]*5,s[1]*5+1,s[2]*7],0)}
 const bloquer=p=>{jaillir(p,orienter([0,.2,-1]),.35,.24);gouttes.eclater([p.x,p.y,p.z],orienter([0,.5,-1]),2,5,0)}
 // --- ce qui arrive à celui qui prend le coup
 const vers=()=>[Math.sin(hero.cap),Math.cos(hero.cap)]
 const recule=(e,v)=>{const [s,c]=vers();e.px=s*v;e.pz=c*v}
 const encaisse=(miroir,v=1.6)=>e=>{e.jouer(miroir?'Encaisse (miroir)':'Encaisse',{fondu:.03});recule(e,v)}
 const envole=(v,h,cote=0)=>e=>{const [s,c]=vers();e.jouer('Emporte',{boucle:true,fondu:.03});e.vole=true;e.y=Math.max(e.y,.05);e.vx=s*v+c*cote;e.vz=c*v-s*cote;e.vy=h}
 const [e1,e2,e3]=ennemis
 const poser=(a,x,z,cap,geste='Garde',place=0)=>{a.x=x;a.z=z;a.cap=cap;a.jouer(geste,{boucle:true,place});a.A.piste('Garde').part.poser(0);a.A.piste(geste).part.poser(1)}
 const cacher=(...l)=>l.forEach(e=>{e.ici=false;e.z=-300})
 const frapper=(nom,e,{fort=false,arr=.07,coupe=1,apres=()=>{},tourne=null,bloque=false}={})=>({nom,e,fort,arr,coupe,apres,tourne,bloque})
 const PI=Math.PI
 // chaque plan : de quoi le préparer, ses coups, sa caméra [tour, loin, hauteur] de côté puis au ralenti
 const PLANS=[
  {nom:'enchainement',cam:[[1.25,4.4],[1.95,4.3]],prep(){hero.z=Z0-7.2;hero.jouer('Sprint',{boucle:true});hero.A.piste('Garde').part.poser(0);hero.A.piste('Sprint').part.poser(1);poser(e1,0,Z0,PI);cacher(e2,e3)},course:.36,suite:()=>[
   frapper('Genou saute',e1,{fort:true,arr:.1,coupe:.84,apres:encaisse(false,3.2)}),frapper('Revers',e1,{coupe:.74,apres:encaisse(true)}),{...frapper('Genou',e1,{arr:.09,coupe:.76,apres:encaisse(false,2.4)}),avant:e=>e.jouer('Garde cassee',{fondu:.09,place:.44})},frapper('Pied',e1,{fort:true,arr:.12,apres:envole(9,3.6)}),{repos:.45}]},
  {nom:'entoure',cam:[[1.35,4.6],[1.8,4.5]],prep(){poser(hero,0,Z0,0);poser(e1,0,Z0+1.25,PI);poser(e2,-.2,Z0-1.9,0,'Garde',.4);poser(e3,1.7,Z0-2.3,-.5,'Garde',.7)},course:.12,suite:()=>[
   frapper('Direct',e1,{coupe:.8,apres:encaisse(false)}),frapper('Coude',e2,{arr:.1,coupe:.8,tourne:PI,fort:true,apres:e=>{encaisse(false,1.2)(e);e1.but=PI;e3.vers=[1,Z0-1.15]}}),
   frapper('Balayage',e2,{fort:true,arr:.12,apres:()=>{for(const e of [e2,e3]){e.vers=null;e.jouer('Fauche',{fondu:.03});e.px=(e===e3?2.6:-1.6);e.pz=-1.6;e.fauche=true}}}),{repos:.35}]},
  {nom:'garde',cam:[[1.2,4.2],[2.45,3.7]],prep(){poser(hero,0,Z0,0);poser(e1,0,Z0+1.3,PI,'Bloque');cacher(e2,e3)},course:.12,suite:()=>[
   frapper('Direct',e1,{arr:.05,coupe:.74,bloque:true}),frapper('Crochet',e1,{arr:.05,coupe:.78,bloque:true}),
   frapper('Uppercut',e1,{fort:true,arr:.13,coupe:.62,apres:e=>{e.jouer('Garde cassee',{fondu:.03});recule(e,1.6)}}),
   frapper('Talon',e1,{fort:true,arr:.15,apres:e=>{e.jouer('Ecrase',{fondu:.04});e.sol=0;recule(e,.8);jaillir({x:e.x,y:.02,z:e.z},[0,1,0],.9);gouttes.tacher([e.x,.02,e.z],[0,1,0],16);gouttes.eclater([e.x,.2,e.z],[0,1,0],4,24,0)}}),{repos:.3}]},
  {nom:'mur',mur:true,cam:[[1.0,4.3],[1.45,3.9]],prep(){poser(hero,0,Z0,0);poser(e1,0,Z0+1.3,PI);cacher(e2,e3)},course:.12,suite:()=>[
   frapper('Revers',e1,{coupe:.74,apres:encaisse(true)}),frapper('Repousse',e1,{fort:true,arr:.09,apres:e=>{envole(12,2.4)(e);e.y=.25;e.mur=MUR-.24}}),{repos:.9}]},
  {nom:'appui',cam:[[1.3,5],[2.1,4.6]],prep(){hero.z=Z0-5.4;hero.jouer('Sprint',{boucle:true});hero.A.piste('Garde').part.poser(0);hero.A.piste('Sprint').part.poser(1);poser(e1,0,Z0,PI);cacher(e2,e3)},course:.3,suite:()=>[
   frapper('Appui',e1,{fort:true,arr:.11,apres:e=>{envole(10,3.4)(e);coup.recul=3.4}}),{repos:.12}]},
  {nom:'fouet',cam:[[1.35,6.6],[2.1,6]],prep(){poser(hero,0,Z0,0);poser(e1,0,Z0+3.4,PI);poser(e2,-.75,Z0+4.9,PI,'Garde',.3);poser(e3,.6,Z0+6.1,PI,'Garde',.7)},course:.25,suite:()=>[{nom:'Lasso',lasso:true,e:e1,coupe:1},{repos:.7}]}]
 let plan=-1,n=-1,t=0,suite=[],P=null
 const lance=()=>{n++;coup=suite[n]??null;if(!coup)return;Object.assign(coup,{t:0,x:hero.x,z:hero.z,fait:false})
  if(coup.tourne!=null){hero.cap=coup.tourne;hero.but=null}
  if(coup.repos!=null){if(hero.nom!=='Garde')hero.jouer('Garde',{boucle:true,fondu:.16})}
  else hero.jouer(coup.nom,{fondu:coup.tourne!=null?.03:n===0?.06:.045})
  coup.avant?.(coup.e)
  if(coup.lasso){coup.a=0;coup.brut=0;coup.r=coup.e.z-hero.z;corde.reagir({nom:'fouet',genre:'accrochée'},Object.assign(vueCorde,{mouvement:'fouet',prise:coup.e}))}}
 const suivant=()=>{plan++;P=PLANS[plan]??null;n=-1;t=0;coup=null;arret=0;secousse=0;if(!P)return
  hero.remettre();for(const e of ennemis){e.remettre();e.vers=null;e.fauche=false}P.prep();suite=P.suite();murs.forEach(m=>m.visible=!!P.mur);rendu.soleil.set(0,0,0)
  sillage.effacer();gouttes.effacer();flash.effacer();for(const q of eclats)q.e.effacer();corde.reagir({nom:'retour'},vueCorde);cam.neuf=true}
 const cam={z:0,x:0,y:0,neuf:true}
 const pas=dt=>{if(!P)return;partie.t0+=dt
  if(arret>0){arret-=dt;for(const a of [hero,...ennemis])a.avancer(dt,true);secousse*=Math.exp(-6*dt);return}
  t+=dt;secousse*=Math.exp(-9*dt)
  if(n<0){if(hero.nom==='Sprint')hero.z+=6.4*dt;if(t>P.course)lance()}
  else if(coup){coup.t+=dt
   if(coup.repos!=null){if(coup.t>coup.repos){coup=null;suivant();return}}
   else if(coup.lasso){const e=coup.e,D=T.Lasso[1],u=coup.t/D
    // l'autre tourne au bout de l'encre, un peu en retard sur ses mains
    const m=hero.main('mainG').add(hero.main('mainD')).multiplyScalar(.5),b=Math.atan2(m.x-hero.x,m.z-hero.z);let d=b-coup.brut;d-=2*PI*Math.round(d/(2*PI));coup.brut+=d
    if(!coup.fait){if(u>.1&&e.nom!=='Emporte')e.jouer('Emporte',{boucle:true,fondu:.08})
     const f=Math.min(1,Math.max(0,(u-.1)/.24));coup.a+=(Math.max(0,coup.brut)-coup.a)*(1-Math.exp(-11*dt));const r=coup.r+(2.5-coup.r)*f*f*(3-2*f)
     e.x=hero.x+Math.sin(coup.a)*r;e.z=hero.z+Math.cos(coup.a)*r;e.y=.75*f*f*(1-.6*Math.max(0,(u-.55)/.19));e.cap=coup.a+PI+.5*f
     if(u>=.74){coup.fait=true;vueCorde.prise=null;vueCorde.mouvement='sol';const dx=(e2.x+e3.x)/2-e.x,dz=e2.z-e.z,l=Math.hypot(dx,dz);e.vole=true;e.vx=dx/l*17;e.vz=dz/l*17;e.vy=.6;e.boule=true;secousse=.6;jaillir({x:e.x,y:e.y+1,z:e.z},[dx/l,.1,dz/l],.6,.3)}}
    if(hero.u>.999)lance()}
   else{const {nom,e}=coup,[im0,D,mb,v,marge]=T[nom],im=im0*D,k=Math.min(1,coup.t/im)
    const c=(cible[e.nom]??cible.Garde)[v],m=portee[nom],dist=c.z+m.z+marge,[s,co]=vers()
    if(!coup.fait){const f=k*k*(3-2*k);hero.x=coup.x+(e.x-s*dist-coup.x)*f;hero.z=coup.z+(e.z-co*dist-coup.z)*f}
    if(k>=1&&!coup.fait){coup.fait=true;arret=coup.arr;secousse=coup.fort?1:.45;e.tremble=coup.fort?1.6:1;const p=hero.main(mb);if(nom==='Repousse'||nom==='Appui')p.add(hero.main(mb.replace('D','G'))).multiplyScalar(.5)
     if(coup.bloque){e.jouer('Bloque touche',{fondu:.02});recule(e,1.4);secousse=.25;bloquer(p)}else{coup.apres(e);touche(nom,p,coup.fort)}}
    if(coup.recul&&coup.fait&&hero.u<.88){hero.x-=s*coup.recul*dt;hero.z-=co*coup.recul*dt}
    if(hero.u>=coup.coupe-.001||hero.u>=.999)lance()}}
  for(const e of ennemis){if(!e.ici)continue
   e.x+=e.px*dt;e.z+=e.pz*dt;e.px*=Math.exp(-6*dt);e.pz*=Math.exp(-6*dt)
   if(e.vers){e.x+=(e.vers[0]-e.x)*(1-Math.exp(-5*dt));e.z+=(e.vers[1]-e.z)*(1-Math.exp(-5*dt))}
   if(e.fauche&&e.nom==='Fauche'&&e.u>.98){e.jouer('Ecrase',{fondu:.05});e.sol=0;jaillir({x:e.x,y:.02,z:e.z},[0,1,0],1);gouttes.tacher([e.x,.02,e.z],[0,1,0],12);secousse=.35}
   if(e.vole){e.vy-=G*(e.nom==='Emporte'?.6:1)*dt;e.y+=e.vy*dt;e.z+=e.vz*dt;e.x+=e.vx*dt
    if(e.boule)for(const o of [e2,e3])if(o!==e&&o.nom==='Garde'&&Math.hypot(o.x-e.x,o.z-e.z)<.85){const c=o===e2?(e3.x-e2.x)/(e3.z-e2.z)*8.5:1.2;o.boule=o===e2;o.jouer('Emporte',{boucle:true,fondu:.03});o.vole=true;o.y=.05;o.vx=c;o.vz=8.5;o.vy=3.6;o.tremble=1.4;const p={x:(o.x+e.x)/2,y:1.1,z:(o.z+e.z)/2};flash.jaillir(new V(p.x,p.y,p.z),new V(0,.2,1),.8);jaillir(p,[c*.3,.3,1],.75,.34);gouttes.eclater([p.x,p.y,p.z],[0,.4,1],5,16,0);arret=.09;secousse=1;e.vz*=.45}
    if(e.mur!=null&&e.z>=e.mur){e.z=e.mur;e.vole=false;e.y=.05;e.plaque=true;e.jouer('Plaque',{fondu:.02});e.sol=-.15;arret=.1;secousse=1.2;e.tremble=1.4;const p={x:e.x,y:1.15,z:MUR-.03};jaillir(p,[0,0,-1],1.5);gouttes.tacher([p.x,p.y,p.z],[0,0,-1],20);gouttes.eclater([p.x,p.y,p.z-.2],[0,.3,-1],4,22,0)}
    else if(e.y<=0){e.y=0;e.vole=false;e.jouer('Ecrase',{fondu:.05});e.px=e.vx*.7;e.pz=e.vz*.7;e.sol=0;jaillir({x:e.x,y:.02,z:e.z},[0,1,0],1.2);gouttes.tacher([e.x,.02,e.z],[0,1,0],16);gouttes.eclater([e.x,.2,e.z],[0,1,0],4,22,0);secousse=Math.max(secousse,.35)}}
   if(e.nom==='Plaque'&&e.y>0)e.y=Math.max(0,e.y-.3*dt)
   if(e.sol!=null){e.sol+=dt;e.perso.fondu.uVide.value=Math.max(0,Math.min(1,(e.sol-.75)/.4))}
   if(!e.vole&&e.sol==null&&e.u>.98){if(e.nom.startsWith('Encaisse')||e.nom==='Garde cassee')e.jouer('Garde',{boucle:true,fondu:.15});if(e.nom==='Bloque touche')e.jouer('Bloque',{boucle:true,fondu:.1})}
   e.perso.fondu.uCoule.value+=dt*1.5}
  for(const a of [hero,...ennemis])a.avancer(dt,false)
  Object.assign(vueCorde,{x:hero.x,y:hero.y,z:hero.z,cap:hero.cap});corde.avancer(vueCorde,dt)
  gouttes.avancer(dt);encrer(dt)}
 let vue=0;const cadrer=v=>{vue=v}
 const filmer=dt=>{flash.avancer(partie.camera.oeil,dt);if(!P)return
  const [a,d]=P.cam[vue],e=coup?.e??e1,loin=P.nom==='fouet'?2.2:P.mur?1.5:1.1
  const dz=Math.max(-loin,Math.min(loin,(e.ici?e.z-hero.z:0)*.5));let zv=hero.z+(P.nom==='fouet'?2.3+(coup?.fait||coup?.repos?1.2:0):dz),r=1-Math.exp(-8*dt);if(P.nom==='entoure')zv=Z0-.3-.5*(n>=1);if(cam.neuf){cam.z=P.nom==='enchainement'?Z0-4.6:P.nom==='appui'?Z0-3.4:zv;cam.neuf=false}else cam.z+=(zv-cam.z)*r
  const o=partie.camera.oeil,s=secousse*.05,K=partie.t0;o.position.set(-Math.sin(a)*d+Math.sin(K*91)*s,1.1+Math.sin(K*113)*s,cam.z-Math.cos(a)*d);o.fov=42;o.clearViewOffset?.();o.lookAt(0,.95+Math.sin(K*127)*s*.6,cam.z);o.updateProjectionMatrix();o.updateMatrixWorld()}
 suivant()
 return{cadrer,pas,filmer,portee,cible,fini:()=>!P,etat:()=>({plan:P?.nom,n,t:+t.toFixed(2),nom:hero.nom,z:hero.z})}
}
