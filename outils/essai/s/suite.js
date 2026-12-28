// un vrai bout de combat : il frappe, esquive, refrappe, esquive au dernier moment, et finit
window.O=Object.assign({arme:'',pas:1,fin:70},window.O||{});
window.S={journal:[],k:0,e:0,n:0,
prepare(P){const J=P.jeu,c=J.combat;inkbox.reglages.combat.attaque=0;inkbox.reglages.combat.parade=0;J.corps.placer(0,0,-14,0);P.camera.lacet=.25;if(O.zoom)P.camera.cadrage={...P.camera.cadrage,zoom:O.zoom};
 const pl=[[0,3.2],[2.6,3.6]];c.mannequins.forEach((m,i)=>{const q=pl[i];if(q){m.x=q[0];m.z=-14+q[1];m.y=0;m.cap=Math.PI}else{m.x=60+i*3;m.z=60}});
 if(O.arme){J.demanderFrappe('arme');c.formes.arme=O.arme}for(let i=0;i<(O.arme?150:20);i++)P.avancer(1/60,D0());V.length=0},
pas(P,i){const J=P.jeu,c=J.combat,d={};const m=c.mannequins;
 for(const e of V)if(['coup','esquive','attaque','coup de grâce','menace'].includes(e.nom))S.journal.push(i+':'+e.nom+(e.touche??e.parfaite??''));V.length=0;
 const f=(a)=>{if((i-S.k)%6===0)J.demanderFrappe(O.arme?'arme':'rapide')};
 const suivant=()=>{S.e++;S.k=i+1};
 if(S.e===0){if(i>6)f();if(i===50)suivant()}
 else if(S.e===1){if(i-S.k===5){c.menace.colere=99;const a=m[1];c.menace.attaquant=a;a.attaquer(.8);J.signaler({nom:'menace'})}
  if(i-S.k>5&&c.menace.reste<.42){d.x=1;S.dir=1;J.demanderGlisse();suivant()}}
 else if(S.e===2){if(i-S.k<4)d.x=1;if(i-S.k===26)suivant()}
 else if(S.e===3){if(i-S.k<14)f();if(i-S.k===40)suivant()}
 else if(S.e===4){if(i-S.k===2){const a=m.find(q=>q.etat==='garde')??m[0];c.menace.colere=99;c.menace.attaquant=a;a.attaquer(.8);J.signaler({nom:'menace'})}
  if(i-S.k>2&&c.menace.reste<.2){J.demanderGlisse();suivant()}}
 else if(S.e===5){if(i-S.k>46&&i-S.k<60)f();if(i-S.k===60)suivant()}
 return d},
garde(P,i){return i%O.pas===0},fini(P,i){return S.e===6&&i>S.k+O.fin}}
