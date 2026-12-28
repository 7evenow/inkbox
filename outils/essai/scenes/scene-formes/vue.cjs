// node vue.cjs sortie.jpg forme "Clip:u,u|..." tours zoom W
const {chromium}=require('playwright');const fs=require('fs');const [,,sortie,forme,liste,tours='0.6,2.2',Z='3.2',W='420']=process.argv;
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:+W,height:+W}});
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()=='error'&&console.log(m.text().slice(0,900)))
await p.addInitScript(()=>{const r=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>window.__stop?0:r(f)})
await p.goto('http://localhost:4200/');await p.waitForFunction(()=>window.inkbox&&!document.querySelector('#jouer').hidden,null,{timeout:60000});await p.click('#jouer');await p.waitForTimeout(300);
const glb=process.env.GLB||'/tmp/essai/cf/perso.glb';
const im=await p.evaluate(async({b64,liste,tours,Z,forme})=>{window.__stop=true;await new Promise(r=>setTimeout(r,200));const {partie}=window.inkbox;
const {GLTFLoader}=await import('/node_modules/three/examples/jsm/loaders/GLTFLoader.js');const {Animations}=await import('/src/affichage/animations.ts');
const {Lame}=await import('/src/affichage/formes/lame.ts');const {Tentacules}=await import('/src/affichage/formes/tentacules.ts');
const g=await new GLTFLoader().parseAsync(Uint8Array.from(atob(b64),c=>c.charCodeAt(0)).buffer,'');const perso=partie.perso,noms=[...g.animations.map(a=>a.name),'Repos','Sprint'];
const A=new Animations({animations:[...g.animations,...partie.perso.animations],os:n=>perso.os(n)},noms,{});
const lame=new Lame(partie.rendu,perso),T=['G','D'].map(c=>new Tentacules(partie.rendu,perso,c));window.L={lame,T};
partie.mannequins.corps.forEach(c=>c.montrer(false));perso.place.position.set(0,0,-14);perso.place.rotation.y=0;
const poser=(nom,u)=>{for(let i=0;i<3;i++){A.vider();A.piste(nom).but=1;for(const n of noms)A.piste(n).part.poser(n===nom?1:0);A.piste(nom).place=Math.min(.9999,Math.max(0,u));A.poser(.01,0)}perso.place.updateMatrixWorld(true)};
const c=document.querySelector('#toile'),out=[];
for(const l of liste.split('|')){const [n,pl]=l.split(':');for(const t of tours.split(',').map(Number)){const L=[];for(const x of pl.split(',')){const D=A.piste(n).duree;const AX={'Lame taille':[0,1,0],'Lame revers':[0,-1,.35],'Lame fendoir':[1,0,0]}[n];lame.axe=AX?perso.place.position.clone().set(...AX):null;lame.effacer();T.forEach(q=>q.effacer());
for(let k=12;k>=0;k--){const u=+x-k/120/D*2;poser(n,u);const dt=1/60;if(forme==='lame'){lame.avancer(+(window.PO??1),.5,dt)}else T.forEach(q=>q.avancer(1,0,dt))}
perso.fondu.uManche.value.set(forme==='lame'?-.3:.8,.8);perso.fondu.uSansBras.value.set(forme==='lame'?-.3:.3,.3);
const o=partie.camera.oeil;o.position.set(Math.sin(t)*Z,1.3,-14+Math.cos(t)*Z);o.lookAt(0,.85,-14);o.fov=42;o.clearViewOffset?.();o.updateProjectionMatrix();o.updateMatrixWorld();partie.dessiner();L.push([c.toDataURL('image/jpeg',.9),n+' '+x])}out.push(L)}}return out},{b64:fs.readFileSync(glb).toString('base64'),liste,tours,Z:+Z,forme});
const n=Math.max(...im.map(l=>l.length));await p.setContent(`<body style="margin:0;font:12px sans-serif">`+im.map(l=>'<div style="display:flex">'+l.map(([i,t])=>`<div style="position:relative"><img src="${i}" style="display:block"><span style="position:absolute;left:3px;top:2px;background:#fff">${t}</span></div>`).join('')+'</div>').join(''));await p.setViewportSize({width:+W*n,height:200});await p.waitForTimeout(150);await p.screenshot({path:sortie,type:'jpeg',fullPage:true});await b.close()})()
