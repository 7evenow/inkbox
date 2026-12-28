// node film.cjs dossier scenario.js [L H] : le scenario definit window.S = {prepare(P), pas(P,i) -> demande, garde(P,i) -> bool, fin}
const {chromium}=require('playwright');const fs=require('fs');const [,,dos,sc,L='640',H='360']=process.argv;
(async()=>{fs.rmSync(dos,{recursive:true,force:true});fs.mkdirSync(dos,{recursive:true});
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:+L,height:+H}});
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()=='error'&&console.log(m.text().slice(0,1500)));
await p.addInitScript(()=>{const r=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>window.__stop?0:r(f)});
await p.goto('http://localhost:4200/');await p.waitForFunction(()=>window.inkbox&&!document.querySelector('#jouer').hidden,null,{timeout:60000});await p.click('#jouer');await p.waitForTimeout(200);
await p.evaluate(()=>{window.__stop=true;window.D0=()=>({x:0,y:0,sautGarde:false,glisseGarde:false,fouetGarde:false,encreGardee:false,railGarde:false,frappeGardee:false,armeGardee:false,lacet:0,tangage:0});window.V=[];const P=inkbox.partie;P.quandArrive=e=>V.push(e)});
await p.evaluate(fs.readFileSync(sc,'utf8'));if(process.env.OPT)await p.evaluate(process.env.OPT);
await p.evaluate(()=>S.prepare(inkbox.partie));
let i=0,n=0,t=Date.now();for(;i<3000;i++){const r=await p.evaluate(i=>{const P=inkbox.partie;const d={...D0(),...S.pas(P,i)};P.avancer(1/60,d);if(S.fini(P,i))return 0;if(!S.garde(P,i))return 1;P.dessiner();return document.querySelector('#toile').toDataURL('image/jpeg',.92)},i);
if(r===0)break;if(r!==1){fs.writeFileSync(`${dos}/${String(n).padStart(4,'0')}.jpg`,Buffer.from(r.split(',')[1],'base64'));n++}}
console.log('pas',i,'images',n,(Date.now()-t)/1000+'s',await p.evaluate(()=>JSON.stringify((S.journal||[]))));await b.close()})()
