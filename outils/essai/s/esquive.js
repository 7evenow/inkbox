window.O=Object.assign({arme:'',d:2,x:0,z:0,quand:.8,parfaite:false,apres:44,avant:4,tour:0,pas:1,at:0,autres:[]},window.O||{});
window.S={journal:[],k:-1,
prepare(P){const J=P.jeu,c=J.combat;inkbox.reglages.combat.attaque=0;inkbox.reglages.combat.parade=0;J.corps.placer(0,0,-14,0);P.camera.lacet=O.tour;P.camera.cadrage={...P.camera.cadrage,zoom:O.zoom??1};
 const pl=[[0,O.d],...O.autres];c.mannequins.forEach((m,i)=>{const q=pl[i];if(q){m.x=q[0];m.z=-14+q[1];m.y=0;m.cap=Math.PI;m.attaque=O.at}else{m.x=60+i*3;m.z=60}});
 if(O.arme)c.formes.arme=O.arme,c.formes.actuelle!==O.arme&&J.demanderFrappe('arme');for(let i=0;i<(O.arme?100:20);i++)P.avancer(1/60,D0());
 c.mannequins.forEach((m,i)=>{const q=pl[i];if(q){m.revenir();m.x=q[0];m.z=-14+q[1];m.y=0;m.cap=Math.PI;m.attaque=O.at}});J.corps.placer(0,0,-14,0);
 c.menace.colere=99;c.menace.attaquant=c.mannequins[0];c.mannequins[0].attaquer(.8);V.length=0;P.jeu.signaler({nom:'menace'})},
pas(P,i){const J=P.jeu,m=J.combat.mannequins[0];const d={};
 for(const e of V)S.journal.push(i+':'+e.nom+(e.touche??''));V.length=0;
 if(S.k<0&&m.avantLeCoup<=(O.parfaite?.25:.5)){S.k=i;J.demanderGlisse()}
 if(S.k>=0){d.x=-O.x;d.y=O.z}
 if(S.k>=0&&i>S.k+3){d.x=d.y=0}
 if(O.frappe&&S.k>=0&&i===S.k+O.frappe)J.demanderFrappe('rapide');return d},
garde(P,i){return (S.k>=0||(O.debut&&P.jeu.combat.mannequins[0].avantLeCoup<=(O.parfaite?.25:.5)+O.debut))&&(S.k<0||(i-S.k)%O.pas===0)},fini(P,i){return S.k>=0&&i>S.k+O.apres}}
