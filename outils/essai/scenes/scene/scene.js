// Démonstration des animations de combat : une petite scène écrite à l'avance, jouée par le vrai rendu du jeu.
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js'
import { Animations } from '/src/affichage/animations.ts'
import { Eclat } from '/src/affichage/eclat.ts'
import { Flash } from '/src/affichage/flash.ts'
import { Sillage } from '/src/affichage/sillage.ts'
import { uniformesFondu } from '/src/affichage/perso.ts'
import { Perso } from '/src/affichage/perso.ts'
const IMPACT={"Direct":.3,"Crochet":.32,"Retourne":.4,"Uppercut":.36,"Air direct":.3,"Air pied":.4,"Marteau":.42}
const DIM={"Direct":.46,"Crochet":.5,"Retourne":.74,"Uppercut":.66,"Air direct":.42,"Air pied":.56,"Marteau":.6}
export async function monter(partie,b64){
 const V=partie.perso.place.position.constructor
 const g=await new GLTFLoader().parseAsync(Uint8Array.from(atob(b64),c=>c.charCodeAt(0)).buffer,'')
 const combat=g.animations.map(a=>a.name)
 const EN_PLUS=['Repos','Sprint','Chute','Atterrissage','Dash']
 class Acteur{
  constructor(perso){this.perso=perso;const noms=[...combat,...EN_PLUS,'Encaisse (miroir)'];this.noms=noms
   this.A=new Animations({animations:[...g.animations,...partie.perso.animations],os:n=>perso.os(n)},noms,{})
   this.x=0;this.y=0;this.z=0;this.vy=0;this.vz=0;this.cap=0;this.nom='Garde';this.boucle=true;this.fondu=.1;this.tremble=0;this.vide=0;this.visible=true;this.tang=0}
  jouer(nom,{boucle=false,fondu=.07,place=0}={}){this.nom=nom;this.boucle=boucle;this.fondu=fondu;const p=this.A.piste(nom);p.place=place;if(!boucle&&p.part.valeur>.01&&place===0)p.part.poser(0)}
  avancer(dt,arret){const p=this.A.piste(this.nom);if(!arret){if(this.boucle)p.boucler(dt);else p.place=Math.min(.9999,p.place+dt/p.duree)}
   this.A.vider();p.but=1;this.A.poser(this.fondu,arret?0:dt)
   const {place,modele}=this.perso;place.position.set(this.x+(arret?Math.sin(partie.t0*260)*.018*this.tremble:0),this.y,this.z);place.rotation.y=this.cap;place.updateMatrixWorld(true)}
  get u(){return this.A.piste(this.nom).place}
  main(nom){return this.perso.os(nom).getWorldPosition(new V())}}
 const hero=new Acteur(partie.perso)
 const ennemis=[];for(let i=0;i<2;i++){const p=await Perso.charger({mannequin:true});partie.rendu.habiter(p);(partie.rendu.scene).add(p.place);ennemis.push(new Acteur(p))}

 // --- où touche chaque coup, et où est la cible
 const MEMBRE={"Direct":'mainD',"Crochet":'mainG',"Retourne":'piedD',"Uppercut":'mainD',"Air direct":'mainD',"Air pied":'piedG',"Marteau":'mainD'}
 const VISE={"Direct":'tete',"Crochet":'tete',"Retourne":'torse',"Uppercut":'tete',"Air direct":'bassin',"Air pied":'bassin',"Marteau":'torse'}
 const MARGE={"Direct":.14,"Crochet":.2,"Retourne":.14,"Uppercut":.3,"Air direct":.2,"Air pied":.2,"Marteau":.42}
 const poseDe=(a,nom,u)=>{a.jouer(nom);a.A.piste(nom).place=u;for(let i=0;i<3;i++){a.A.vider();a.A.piste(nom).but=1;for(const n of a.noms)a.A.piste(n).part.poser(n===nom?1:0);a.A.poser(.01,0)};a.perso.place.position.set(0,0,0);a.perso.place.rotation.y=0;a.perso.place.updateMatrixWorld(true)}
 const portee={};for(const c in IMPACT){poseDe(hero,c,IMPACT[c]);portee[c]=hero.main(MEMBRE[c])}
 const cible={};for(const [p,n] of [['Garde',0],['Souleve',0],['Emporte',0]]){poseDe(ennemis[0],p,n);cible[p]={tete:ennemis[0].main('tete'),torse:ennemis[0].main('torse'),bassin:ennemis[0].main('bassin')}}
 const nettoyer=a=>{for(const n of a.noms)a.A.piste(n).part.poser(0)};[hero,...ennemis].forEach(nettoyer)
 // --- la scène
 const [e1,e2]=ennemis;const Z0=-14
 hero.z=Z0-3.6;e1.z=Z0;e2.z=Z0+6.4;e1.cap=e2.cap=Math.PI;e2.jouer('Garde',{boucle:true,place:.4});e1.jouer('Garde',{boucle:true});hero.jouer('Sprint',{boucle:true})
 partie.t0=0;let arret=0,secousse=0,coup=null
 const eclats=[0,1,2].map(()=>({e:new Eclat(partie.rendu),x:0,y:0,z:0}));let ne=0;const jaillir=(p,s,t,d)=>{const q=eclats[ne=(ne+1)%3];q.x=p.x;q.y=p.y;q.z=p.z;q.e.jaillir(new V(...s),t,d)}
 const flash=new Flash(partie.rendu)
 const sillage=new Sillage(partie.rendu)
 // de quand à quand le coup laisse son trait, et le long de quel os
 const TRAIT={"Direct":[.2,.34],"Crochet":[.16,.42],"Retourne":[.24,.52],"Uppercut":[.2,.46],"Air direct":[.2,.34],"Air pied":[.22,.52],"Marteau":[.26,.5]}
 const LONG_DE={mainD:'avantbrasD',mainG:'avantbrasG',piedD:'molletD',piedG:'molletG'}
 let ink={x:-.3,y:-.3,j:-.3}
 const encrer=dt=>{const c=coup&&coup.nom?coup:null,m=c&&MEMBRE[c.nom],v={x:-.3,y:-.3,j:-.3};if(m==='mainG'||c?.nom==='Marteau')v.x=.24;if(m==='mainD')v.y=.24;if(m?.startsWith('pied'))v.j=.5
  for(const k in v)ink[k]+=Math.max(-1.6*dt,Math.min(6*dt,v[k]-ink[k]));uniformesFondu.uManche.value.set(ink.x,ink.y);uniformesFondu.uJambes.value=ink.j;uniformesFondu.uCoule.value+=dt
  let bout=null,l=new V();if(c){const [a,b]=TRAIT[c.nom];if(hero.u>a&&hero.u<b){bout=hero.main(m);const h=hero.main(LONG_DE[m]);l.subVectors(bout,h).normalize();bout.addScaledVector(l,m.startsWith('pied')?.02:.08);if(c.nom.includes('irect')){l.set(0,1,0)}}}
  sillage.avancer(bout,l,!c?1:m.startsWith('pied')||c.nom==='Marteau'?1:c.nom.includes('irect')?.32:.6,dt);for(const q of eclats)q.e.avancer(q.x,q.y,q.z,dt)}
 const [G]=[24];const gouttes=partie.gouttes
 const touche=(e,nom,p,fort)=>{const s=nom==='Marteau'?[0,-1,.2]:nom==='Uppercut'?[0,1,.25]:[nom==='Crochet'?-.7:nom==='Retourne'?-.4:nom==='Air pied'?.4:0,.15,1];flash.jaillir(p,new V(...s),fort?.86:.55);jaillir(p,s,fort?.75:.45,.34);gouttes.eclater([p.x,p.y,p.z],s,fort?6:4,fort?16:8,0);for(let i=0;i<(fort?12:5);i++)gouttes.semer([p.x,p.y,p.z],[s[0]*5,s[1]*5+1,s[2]*7],0)}
 const suite=[]
 const frapper=(nom,e,{fort=false,arr=.07,apres=()=>{},montee=null,coupe=1}={})=>suite.push({nom,e,fort,arr,apres,montee,coupe})
 frapper('Direct',e1,{apres:e=>{e.jouer('Encaisse',{fondu:.03});e.pz=1.6}})
 frapper('Crochet',e1,{apres:e=>{e.jouer('Encaisse (miroir)',{fondu:.03});e.pz=1.6}})
 frapper('Retourne',e1,{fort:true,arr:.12,coupe:.86,apres:e=>{e.jouer('Emporte',{boucle:true,fondu:.03});e.vole=true;e.vz=8.5;e.vx=8;e.vy=4.6}})
 suite.push({dash:true,e:e2})
 frapper('Uppercut',e2,{fort:true,arr:.12,montee:2.1,coupe:.8,apres:e=>{e.jouer('Souleve',{boucle:true,fondu:.04});e.porte=2.5;e.vz=0}})
 frapper('Air direct',e2,{arr:.06,apres:e=>{e.jouer('Emporte',{boucle:true,fondu:.035});e.pz=1.4}})
 frapper('Air pied',e2,{arr:.07,apres:e=>{e.jouer('Souleve',{boucle:true,fondu:.06});e.pz=1.5;e.porte+=.25;e.tour=0}})
 frapper('Marteau',e2,{fort:true,arr:.14,coupe:.74,apres:e=>{e.jouer('Souleve',{boucle:true,fondu:.03});e.porte=null;e.vole=true;e.vy=-19;e.vz=2.5}})
 suite.push({chute:true})
 let n=-1,t=0;const lance=()=>{n++;coup=suite[n]??null;if(!coup)return;coup.t=0;coup.z=hero.z;coup.y=hero.y;coup.fait=false
  hero.vy=coup.chute?-5:0;if(coup.dash)hero.jouer('Dash',{fondu:.04});else if(coup.chute)hero.jouer('Chute',{boucle:true,fondu:.16});else hero.jouer(coup.nom,{fondu:n===0?.05:.045})}
 const pas=dt=>{partie.t0+=dt
  if(arret>0){arret-=dt;for(const a of [hero,e1,e2])a.avancer(dt,true);secousse*=Math.exp(-6*dt);return}
  t+=dt;secousse*=Math.exp(-9*dt)
  if(n<0){hero.z+=5.7*dt;if(t>.42)lance()}
  else if(coup){coup.t+=dt
   if(coup.dash){const d=.3,k=Math.min(1,coup.t/d);hero.z=coup.z+(coup.e.z-1.9-coup.z)*(1-(1-k)**2);if(k>=1)lance()}
   else if(coup.chute){hero.vy-=G*dt;hero.y=Math.max(0,hero.y+hero.vy*dt);if(hero.y===0&&!coup.fait){coup.fait=true;hero.jouer('Atterrissage',{fondu:.05,place:.3})}if(coup.fait&&hero.u>.98&&hero.nom!=='Garde')hero.jouer('Garde',{boucle:true,fondu:.2})}
   else{const {nom,e}=coup,D=DIM[nom],im=IMPACT[nom]*D,k=Math.min(1,coup.t/im)
    const c=cible[e.nom.startsWith('Encaisse')?'Garde':e.nom]??cible.Garde,m=portee[nom],v=VISE[nom]
    const zc=e.z-c[v].z-m.z-MARGE[nom],yc=e.y+c[v].y-m.y+(nom==='Marteau'?.25:0)
    const f=k*k*(3-2*k);if(!coup.fait){hero.z=coup.z+(zc-coup.z)*f;if(e.y>.3)hero.y=coup.y+(yc-coup.y)*f}
    if(k>=1&&!coup.fait){coup.fait=true;coup.y=hero.y;arret=coup.arr;secousse=coup.fort?1:.45;e.tremble=coup.fort?1.6:1;hero.tremble=0;const p=hero.main(MEMBRE[nom]);coup.apres(e);touche(e,nom,p,coup.fort)
     if(coup.montee)hero.vy=9}
    if(coup.fait){if(coup.montee){const q=Math.min(1,(coup.t-im)/(D-im)/.8);hero.y=coup.montee*(1-(1-q)**2.4)}else if(hero.y>.3){hero.vy=0;if(nom!=='Marteau')hero.z+=1*dt}}
    if(hero.u>=coup.coupe-.001||hero.u>=.999)lance()}}
  for(const e of [e1,e2]){if(e.pz){e.z+=e.pz*dt;e.pz*=Math.exp(-6*dt)}
   if(e.tour!=null){e.tour=Math.min(1,e.tour+dt/.42);e.cap=Math.PI*(1-2*(1-(1-e.tour)**2.2))}
   if(e.porte!=null){e.y+=(e.porte-e.y)*(1-Math.exp(-9*dt))}
   if(e.vole){e.vy-=G*(e.nom==='Emporte'?.6:1)*dt;e.y+=e.vy*dt;e.z+=e.vz*dt;e.x+=(e.vx??0)*dt;if(e.y<=0){e.y=0;e.vole=false;e.jouer('Ecrase',{fondu:.05});e.pz=e.vz*.8;e.sol=0;jaillir({x:e.x,y:.02,z:e.z},[0,1,0],e===e2?1.7:1.1);gouttes.tacher([e.x,.02,e.z],[0,1,0],16);gouttes.eclater([e.x,.2,e.z],[0,1,0],4,26,0);secousse=e===e2?1.2:.3}}
   if(e.sol!=null){e.sol+=dt;const v=Math.max(0,Math.min(1,(e.sol-.75)/.4));if(e.perso.fondu)e.perso.fondu.uVide.value=v}
   if(!e.vole&&e.porte==null&&e.sol==null&&e.nom.startsWith('Encaisse')&&e.u>.98)e.jouer('Garde',{boucle:true,fondu:.15})
   if(e.perso.fondu)e.perso.fondu.uCoule.value+=dt*1.5}
  for(const a of [hero,e1,e2])a.avancer(dt,false)
  gouttes.avancer(dt);encrer(dt)
 }
 const cam={z:hero.z,y:0,d:4.6,a:1.15}
 let vue=0;const cadrer=v=>{vue=v}
 const filmer=dt=>{flash.avancer(partie.camera.oeil,dt);const vise=n<0||n<3?(hero.z+e1.z)/2:(hero.z+e2.z)/2;const zv=n<3?Math.max(hero.z+.6,Math.min(vise,hero.z+1.4)):Math.max(hero.z+.5,Math.min(vise,hero.z+1.6));const l=(v,b,r)=>v+(b-v)*(1-Math.exp(-r*dt))
  cam.z=l(cam.z,zv,7);cam.y=l(cam.y,Math.max(0,hero.y*.92+(n===4||n===3?.25:0)),n<3?7:13);cam.a=l(cam.a,vue===1?(n<3?2.2:n<5?2.5:2.05):n<3?1.2:n<5?1.6:1.3,2.2);cam.d=l(cam.d,n>=4&&n<8?4.4:4.2,3)
  const o=partie.camera.oeil,s=secousse*.05,T=partie.t0;o.position.set(Math.sin(cam.a)*-cam.d+Math.sin(T*91)*s,cam.y+1.05+Math.sin(T*113)*s,cam.z-Math.cos(cam.a)*cam.d)
  o.fov=42;o.setViewOffset?.(o.aspect,1,0,0,o.aspect,1);o.clearViewOffset?.();o.lookAt(0,cam.y+.95+Math.sin(T*127)*s*.6,cam.z);o.updateProjectionMatrix();o.updateMatrixWorld()}
 return{cadrer,pas,filmer,portee,cible,fini:()=>!coup&&n>=0,etat:()=>({t,n,nom:hero.nom,z:hero.z,y:hero.y,ez:e2.z})}
}
