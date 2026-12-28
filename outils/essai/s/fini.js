window.O=Object.assign({arme:'',n:0,d:3,pas:6,at:0,zoom:1,lac:0,autres:0,x:0,z:-14,cap:90,de:0,a:1e9},window.O||{});
window.S={journal:[],k:-1,f:0,
prepare(P){const J=P.jeu,c=J.combat,C=O.cap*Math.PI/180;const L=(d,g)=>[O.x+Math.sin(C)*d+Math.cos(C)*g,O.z+Math.cos(C)*d-Math.sin(C)*g];
 inkbox.reglages.combat.attaque=0;inkbox.reglages.combat.parade=0;J.corps.placer(O.x,0,O.z,C);P.camera.lacet=O.lac+C;
 const pose=()=>c.mannequins.forEach((m,i)=>{const pr=i===0||O.autres;const [x,z]=pr?L(...(i&&O.sur?O.sur[i-1]:[O.d+[0,.6,1][i],[0,1.8,-2.4][i]])):[60+i*3,60];m.x=x;m.z=z});pose();
 if(O.arme){c.formes.arme=O.arme;J.demanderFrappe('arme')}for(let i=0;i<(O.arme?110:30);i++)P.avancer(1/60,D0());
 const m=c.mannequins[0];m.revenir();pose();m.y=0;m.cap=C+Math.PI;J.corps.placer(O.x,0,O.z,C);
 const f=c.finisher;f.barre=1;f.avec=O.arme||'normale';f.tour[f.avec]=O.n;V.length=0},
pas(P,i){const J=P.jeu;for(const e of V)S.journal.push(i+':'+e.nom+(e.coup??''));V.length=0;
 if(O.cote)P.scene.cote=O.cote;if(i===10){S.k=i;S.journal.push('ok '+J.demanderFinisher())}if(S.k>=0&&!S.f&&i>S.k+5&&!J.combat.finisher.scene)S.f=i;return O.bouge&&S.f?{y:1}:{}},
garde(P,i){return i>=Math.max(O.des??8,O.de)&&i<=O.a&&(i-8)%O.pas===0},fini(P,i){return i>O.a||(S.f&&i>S.f+(O.apres??60))}}
