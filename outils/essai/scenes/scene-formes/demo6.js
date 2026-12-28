import * as THREE from 'three'
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js'
import { Animations } from '/src/affichage/animations.ts'
import { Eclat } from '/src/affichage/eclat.ts'
import { Flash } from '/src/affichage/flash.ts'
import { Sillage } from '/src/affichage/sillage.ts'
import { Lame } from '/src/affichage/formes/lame.ts'
import { Tentacules } from '/src/affichage/formes/tentacules.ts'
const V=THREE.Vector3,G=24,PI=Math.PI,Z0=-14
const pal=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)},mel=(a,b,t)=>a+(b-a)*t
export async function monter(partie,b64){
 const g=await new GLTFLoader().parseAsync(Uint8Array.from(atob(b64),c=>c.charCodeAt(0)).buffer,'')
 const miens=g.animations,deja=new Set(miens.map(a=>a.name)),toutes=[...miens,...partie.perso.animations.filter(a=>!deja.has(a.name))]
 const noms=[...miens.map(a=>a.name),'Encaisse (miroir)','Repos']
 class Acteur{
  constructor(perso){this.perso=perso;this.A=new Animations({animations:toutes,os:n=>perso.os(n)},noms,{});this.remettre()}
  remettre(){Object.assign(this,{x:0,y:0,z:0,vx:0,vy:0,vz:0,px:0,pz:0,cap:0,vole:false,sol:null,tremble:0,ici:true,tenu:false,penche:0});this.nom='Garde';this.boucle=true;this.fondu=.1;for(const n of noms){const p=this.A.piste(n);p.part.poser(0);p.but=0}this.A.piste('Garde').part.poser(1);if(this.perso.mannequin)this.perso.fondu.uVide.value=0}
  jouer(nom,{boucle=false,fondu=.07,place=0}={}){this.nom=nom;this.boucle=boucle;this.fondu=fondu;const p=this.A.piste(nom);p.place=place;if(!boucle&&p.part.valeur>.01&&place===0)p.part.poser(0)}
  avancer(dt,arret,t0){const p=this.A.piste(this.nom);if(!arret){if(this.boucle)p.boucler(dt);else p.place=Math.min(.9999,p.place+dt/p.duree)}
   this.A.vider();p.but=1;this.A.poser(this.fondu,arret?0:dt)
   const {place}=this.perso;place.position.set(this.x+(arret?Math.sin(t0*260)*.02*this.tremble:0),this.y,this.z);place.rotation.set(this.penche,this.cap,0,'YXZ');place.updateMatrixWorld(true)}
  get u(){return this.A.piste(this.nom).place}
 }
 const hero=new Acteur(partie.perso),corps=partie.mannequins.corps,E=corps.slice(0,3).map(c=>{c.montrer(true);return new Acteur(c.perso)});corps.slice(3).forEach(c=>c.montrer(false));const [e1,e2,e3]=E
 const rendu=partie.rendu,gouttes=partie.gouttes,flash=new Flash(rendu),sil=[new Sillage(rendu),new Sillage(rendu)]
 const lame=new Lame(rendu,partie.perso),T=['G','D'].map(c=>new Tentacules(rendu,partie.perso,c)),F=partie.perso.fondu
 const eclats=[0,1,2,3,4,5].map(()=>({e:new Eclat(rendu),x:0,y:0,z:0}));let ne=0;const jaillir=(p,s,t,d)=>{const q=eclats[ne=(ne+1)%6];q.x=p.x;q.y=p.y;q.z=p.z;q.e.jaillir(new V(...s),t,d)}
 let t0=0,arret=0,sec=0,plan=-1,n=-1,P=null,t=0,suite=[],pas_=null,pousse=0,vit=0,but=0,eclat=-1,bras=-.3,tr=0,neuf=true
 const choc=(e,s,f=1)=>{const p={x:mel(e.x,hero.x,.12),y:e.y+1.05,z:mel(e.z,hero.z,.12)};flash.jaillir(new V(p.x,p.y,p.z),new V(...s),.95*f);jaillir(p,s,.85*f,.36);gouttes.eclater([p.x,p.y,p.z],s,6,18,0);for(let i=0;i<10;i++)gouttes.semer([p.x,p.y,p.z],[s[0]*7,s[1]*5+1,s[2]*7],0);e.tremble=1.5}
 const enc=(e,mir,v,cote=0)=>{e.jouer(mir?'Encaisse (miroir)':'Encaisse',{fondu:.03});e.pz=v;e.px=cote}
 const vol=(e,vz,vy,vx=0)=>{e.jouer('Emporte',{boucle:true,fondu:.03});e.vole=true;e.y=.05;e.vx=vx;e.vz=vz;e.vy=vy}
 const ecrase=(e,f=1)=>{e.jouer('Ecrase',{fondu:.04});e.sol=0;e.y=0;e.vole=false;e.penche=0;jaillir({x:e.x,y:.02,z:e.z},[0,1,0],1.2*f);gouttes.tacher([e.x,.02,e.z],[0,1,0],16);gouttes.eclater([e.x,.2,e.z],[0,1,0],4,22*f,0)}
 const poser=(a,x,z,cap,place=0)=>{a.x=x;a.z=z;a.cap=cap;a.A.piste('Garde').place=place}
 const pousser=()=>{but=1;vit=0;const p=hero.perso.os('mainD').getWorldPosition(new V());if(P.nom==='lame'){if(!window.NU)jaillir(p,[-1,-.2,.2],.34,.2);gouttes.eclater([p.x,p.y,p.z],[-1,.2,.1],4,12,0)}else for(const c of 'GD'){const q=hero.perso.os('main'+c).getWorldPosition(new V());jaillir(q,[c==='G'?1:-1,.1,0],.34,.2);gouttes.eclater([q.x,q.y,q.z],[c==='G'?1:-1,.2,0],3,10,0)}sec=.5}
 // un pas : {nom, im : quand ça touche, de : où il va, coupe, touche(), trait:[a,b]}
 const PLANS=[
  {nom:'lame',garde:'Garde lame',prep(){poser(hero,0,Z0,0);poser(e1,-.35,Z0+3.4,PI,.2);poser(e2,.75,Z0+3.7,PI,.6);poser(e3,0,Z0+6.6,PI,.8)},suite:()=>[
   {nom:'Garde',repos:.3},{nom:'Lame pousse',im:.36,touche:pousser,sans:true},{nom:'Garde lame',repos:.5},
   {nom:'Lame taille',axe:[0,1,0],im:.4,z:Z0+2.0,arr:.1,trait:[.24,.62],coupe:.86,touche(){enc(e1,false,1.6,.5);enc(e2,false,1.6,.5);choc(e1,[.8,.1,.7]);choc(e2,[.8,.1,.7],.8)}},
   {nom:'Lame revers',axe:[0,-1,.35],im:.38,z:Z0+2.75,arr:.13,trait:[.2,.62],coupe:.8,touche(){choc(e1,[-.8,.5,.8]);choc(e2,[-.8,.5,.8],.8);vol(e1,7,4.2,-3.4);vol(e2,8,4.6,-1.2)}},
   {nom:'Lame fendoir',axe:[1,0,0],im:.52,z:Z0+4.7,arr:.16,trait:[.3,.6],touche(){choc(e3,[0,-1,.3],1.15);ecrase(e3,.9);e3.pz=1.4;const q=lame.pointe;jaillir({x:q.x,y:.02,z:q.z},[0,1,0],1.1);gouttes.tacher([q.x,.02,q.z],[0,1,0],20);sec=1.6}},{nom:'Garde lame',repos:1}]},
  {nom:'tentacules',garde:'Garde tentacules',prep(){poser(hero,0,Z0,0);for(const e of E)poser(e,0,Z0+90,PI)},suite:()=>[
   {nom:'Garde',repos:.25},{nom:'Tentacules poussent',im:.31,sans:true,touche(){for(const c of 'GD'){const q=hero.perso.os('main'+c).getWorldPosition(new V()),k=c==='G'?1:-1;jaillir(q,[k,.5,0],.42,.22);gouttes.eclater([q.x,q.y,q.z],[k,.6,0],4,10,0)}sec=.7},
     evts:[[.64,()=>{for(const q of T){const p=[q.bout.x,.02,q.bout.z];jaillir({x:p[0],y:.02,z:p[2]},[0,1,0],.32,.22);gouttes.tacher(p,[0,1,0],7);gouttes.eclater(p,[0,1,0],4,12,0)}sec=1.4}]]},{nom:'Garde tentacules',repos:.75},
   {nom:'Fouette',debut(){poser(e1,-.55,Z0+3.1,PI,.2);poser(e2,.55,Z0+3.3,PI,.6);poser(e3,0,Z0+5.9,PI,.8);neuf=true},cible:e1,im:.5,arr:.1,z:Z0+.35,coupe:.97,touche(){choc(e1,[1,.35,.3]);choc(e2,[1,.35,.3],.9);vol(e1,2.6,4.8,8);vol(e2,2.2,5.2,9.5)}},
   {nom:'Pique',cible:e3,im:.42,arr:.12,z:Z0+.95,coupe:.95,touche(){choc(e3,[0,.15,1],1.1);enc(e3,false,1.6)}},
   {nom:'Attrape',cible:e3,im:.7,arr:.15,z:Z0+1.6,touche(){ecrase(e3,1.6);choc(e3,[0,1,.2],1.1);sec=2;gouttes.tacher([e3.x,.02,e3.z],[0,1,0],24)},
    suivre(u){if(u>.24&&u<.7){if(!e3.tenu){e3.tenu=true;e3.dep=e3.z-hero.z;e3.jouer('Emporte',{boucle:true,fondu:.12});sec=.6}
      const ray=mel(e3.dep,2.9,pal(.28,.44,u)),x=Math.min(1,(u-.6)/.1),a=u<.6?mel(0,1.95,pal(.33,.58,u)):mel(1.95,0,x**1.9);e3.z=hero.z+Math.cos(a)*ray;e3.y=Math.max(0,Math.sin(a)*ray*.95+(u<.6?.14*pal(.27,.33,u):.02));e3.penche=-a*.55}}},{nom:'Garde tentacules',repos:.9}]}]
 const CIB={vise:new V(),debout:new V()},viser=(e,n)=>{const a=e.perso.os('torse').getWorldPosition(CIB.vise),b=e.perso.os('tete').getWorldPosition(new V());CIB.debout.subVectors(b,a).normalize();a.addScaledVector(CIB.debout,-.05);if(n==='Pique'){a.y=Math.max(a.y,1);a.z+=1.25;a.y+=.12}return CIB}
 const lance=()=>{n++;pas_=suite[n]??null;if(!pas_)return suivant();pas_.t=0;pas_.z0=hero.z;pas_.fait=false;const r=pas_.repos!=null;if(r&&hero.nom===pas_.nom)return;pas_.debut?.();pas_.ev=(pas_.evts??[]).slice();hero.jouer(pas_.nom,{boucle:r,fondu:r?.14:.05})}
 const suivant=()=>{plan++;P=PLANS[plan]??null;n=-1;t=0;arret=0;sec=0;if(!P)return;hero.remettre();E.forEach(e=>e.remettre());P.prep();pousse=0;but=0;vit=0;bras=-.3;eclat=-1;lame.effacer();T.forEach(q=>{q.effacer();0});sil.forEach(s=>s.effacer());gouttes.effacer();flash.effacer();eclats.forEach(q=>q.e.effacer());suite=P.suite();neuf=true;lance()}
 const L=new V(),B=new V()
 const formes=dt=>{const lam=P.nom==='lame'
  // l'encre couvre son bras, puis la forme en jaillit, trop loin d'abord
  if(pas_&&/pousse/.test(pas_.nom))bras=mel(-.3,.7,pal(.02,.32,hero.u))
  if(but){vit+=((but-pousse)*420-vit*24)*dt;pousse+=vit*dt;if(dt&&eclat<2)eclat=(eclat<-.5?-.6:eclat)+dt*2.6}
  F.uManche.value.set(lam?-.3:bras,bras);const c=T[0].geste.pousse>.25?.62:-.3;F.uSansBras.value.set(lam?-.3:c,c);F.uCoule.value+=dt
  const u=hero.u;lame.axe=pas_?.axe?new V(...pas_.axe):null;if(lam)lame.avancer(pousse,eclat,dt);else {const N=/entacule|Fouette|Pique|Attrape/.test(hero.nom)?hero.nom:'Tentacules poussent',uu=N===hero.nom?hero.u:0,ci=pas_?.cible?(pas_.nom==='Pique'&&pas_.fait?CIB:viser(pas_.cible,pas_.nom)):null;T.forEach(q=>q.avancer(N,uu,ci,0,dt))}
  const tr=pas_?.trait,on=tr&&u>tr[0]&&u<tr[1]
  if(lam){B.copy(lame.pointe).add(lame.milieu).multiplyScalar(.5);L.subVectors(lame.pointe,lame.milieu).normalize();sil[0].avancer(on?B:null,L,2.6,dt)}
  else{sil[0].avancer(on?T[1].bout:null,L.set(0,1,0),.32,dt)}
  eclats.forEach(q=>q.e.avancer(q.x,q.y,q.z,dt))}
 const pas=dt=>{if(!P)return;t0+=dt
  if(arret>0){arret-=dt;for(const a of [hero,...E])a.avancer(dt,true,t0);formes(0);sec*=Math.exp(-6*dt);return}
  t+=dt;sec*=Math.exp(-9*dt);const p=pas_;p.t+=dt
  if(p.repos!=null){if(p.t>p.repos){lance();if(!P)return}}
  else{const D=hero.A.piste(p.nom).duree,k=Math.min(1,p.t/(p.im*D));if(p.z!=null&&!p.fait)hero.z=mel(p.z0,p.z,k*k*(3-2*k));if(k>=1&&!p.fait){p.fait=true;if(!p.sans){arret=p.arr;sec=1.1}p.touche()}
   while(p.ev[0]&&hero.u>=p.ev[0][0])p.ev.shift()[1]();
   p.suivre?.(hero.u);
   if(hero.u>=(p.coupe??.999)-.001)lance()}
  for(const e of E){e.x+=e.px*dt;e.z+=e.pz*dt;e.px*=Math.exp(-6*dt);e.pz*=Math.exp(-6*dt)
   if(e.vole){e.vy-=G*.6*dt;e.y+=e.vy*dt;e.x+=e.vx*dt;e.z+=e.vz*dt;if(e.y<=0){ecrase(e);e.px=e.vx*.6;e.pz=e.vz*.6}}
   if(e.sol!=null){e.sol+=dt;e.perso.fondu.uVide.value=pal(.75,1.15,e.sol)}
   if(!e.vole&&!e.tenu&&e.sol==null&&e.u>.98&&e.nom.startsWith('Encaisse'))e.jouer('Garde',{boucle:true,fondu:.15})
   e.perso.fondu.uCoule.value+=dt*1.5}
  for(const a of [hero,...E])a.avancer(dt,false,t0);gouttes.avancer(dt);formes(dt)}
 let vue=0;const cam=new V(),vis=new V()
 const filmer=dt=>{flash.avancer(partie.camera.oeil,dt);if(!P)return;const lam=P.nom==='lame',debut=n<=2
  // d'abord de près, pour voir la forme pousser ; puis de côté
  const [a,d,h,dz,vy]=lam?(debut?[2.45,3.4,1.25,-.1,.98]:[4.65,5.2,1.35,1,1]):debut?[2.75,3.5,.8,0,.98]:({Fouette:[.7,4.9,2.2,1.2,.95],Pique:[5.15,5.9,1.3,1.2,1.1],Attrape:[5.1,7,1.2,1.5,1.95]}[pas_?.nom]??[5.45,5,1.75,.9,1.05])
  const zz=hero.z+dz,k=neuf?1:1-Math.exp(-5.5*dt);neuf=false;const c=new V(-Math.sin(a)*d,h,zz-Math.cos(a)*d),v=new V(0,vy,zz);cam.lerp(c,k);vis.lerp(v,k)
  const o=partie.camera.oeil,s=sec*.05;o.position.copy(cam);o.position.x+=Math.sin(t0*91)*s;o.position.y+=Math.sin(t0*113)*s;o.fov=42;o.clearViewOffset?.();o.lookAt(vis.x,vis.y+Math.sin(t0*127)*s*.6,vis.z);o.updateProjectionMatrix();o.updateMatrixWorld()}
 rendu.soleil.set(0,0,0);suivant()
 return{lame,hero,cadrer:v=>{vue=v;neuf=true},pas,filmer,fini:()=>!P,plan:()=>plan,sauter:k=>{while(plan<k)suivant();neuf=true},etat:()=>({plan:P?.nom,n,nom:hero.nom})}
}
