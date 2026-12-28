// node film_combat.cjs dossier debut fin fps larg haut [pasDePhotos]
const {chromium}=require('playwright');const fs=require('fs');const [,,dos,de,a,fps,L,H,un='1',reste='0']=process.argv;
(async()=>{fs.mkdirSync(dos,{recursive:true});const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:+L,height:+H}});
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()=='error'&&console.log(m.text().slice(0,400)));
await p.addInitScript(()=>{const r=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>window.__stop?0:r(f)});
await p.route('**/demo-combat.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync('/tmp/essai/formes/demo6.js','utf8').replace("from 'three'","from '/node_modules/.vite/deps/three.js?v=c1a7bcd6'")}));
await p.goto('http://localhost:4200/');await p.waitForFunction(()=>window.inkbox&&!document.querySelector('#jouer').hidden,null,{timeout:60000});await p.click('#jouer');await p.waitForTimeout(200);
await p.evaluate(async b64=>{window.__stop=true;await new Promise(r=>setTimeout(r,150));const {partie}=window.inkbox;const d0={x:0,y:0,sautGarde:false,glisseGarde:false,fouetGarde:false,encreGardee:false,railGarde:false,lacet:0,tangage:0};partie.jeu.corps.placer(0,0,-14,0);for(let i=0;i<20;i++)partie.avancer(1/60,d0);
const {monter}=await import('/demo-combat.js');window.D=await monter(partie,b64);window.P=partie},fs.readFileSync('/tmp/essai/cf/perso.glb').toString('base64'));
if(0)console.log(await p.evaluate(()=>JSON.stringify(Object.fromEntries(Object.entries(D.portee).map(([k,v])=>[k,v.toArray().map(x=>+x.toFixed(2))])))+JSON.stringify(D.cible)));
await p.evaluate(([v,k])=>{D.sauter(k);D.cadrer(v);D.filmer(1/30)},[+(process.env.VUE||0),+(process.env.PLAN||0)]);const lent=+(process.env.LENT||1);let i=0;for(;i<+a;i++){const photo=process.env.LISTE?process.env.LISTE.split(',').includes(''+i):i>=+de&&i%(+un)===(+reste);if(await p.evaluate(k=>D.fini()||(k!==''&&D.plan()>+k),process.env.PLAN??''))break;const r=await p.evaluate(([photo,fps,lent])=>{const N=Math.max(1,Math.round(120/fps));for(let k=0;k<N;k++)D.pas(lent/fps/N);D.filmer(lent/fps);if(!photo)return null;P.dessiner();return document.querySelector('#toile').toDataURL('image/jpeg',.92)},[photo,+fps,lent]);
if(r)fs.writeFileSync(`${dos}/${String(i).padStart(5,'0')}.jpg`,Buffer.from(r.split(',')[1],'base64'))}
console.log(i,await p.evaluate(()=>JSON.stringify(D.etat())));await b.close()})()
