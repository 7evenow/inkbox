window.O=Object.assign({arme:'',d:2,quand:.55,apres:70,pas:7,zoom:1,cap:0},window.O||{});
window.S={journal:[],k:-1,
prepare(P){const J=P.jeu,c=J.combat;inkbox.reglages.combat.attaque=0;inkbox.reglages.combat.parade=0;J.corps.placer(0,0,-14,0);P.camera.lacet=O.cap;P.camera.cadrage={...P.camera.cadrage,zoom:O.zoom};
 c.mannequins.forEach((m,i)=>{m.x=i?60+i*3:0;m.z=i?60:-14+O.d});
 if(O.arme){c.formes.arme=O.arme;J.demanderFrappe('arme')}for(let i=0;i<(O.arme?110:30);i++)P.avancer(1/60,D0());
 const m=c.mannequins[0];m.revenir();m.x=0;m.z=-14+O.d;m.y=0;m.cap=Math.PI;J.corps.placer(0,0,-14,0);
 c.menace.colere=99;c.menace.attaquant=m;m.attaquer(.8);V.length=0},
pas(P,i){const J=P.jeu,m=J.combat.mannequins[0];
 for(const e of V)S.journal.push(i+':'+e.nom+(e.coup??''));V.length=0;
 if(S.k<0&&m.avantLeCoup<=O.quand){S.k=i;J.demanderContre()}return {contreGarde:S.k>=0&&i<S.k+(O.tient??55)}},
garde(P,i){return S.k>=0&&(i-S.k)%O.pas===0},fini(P,i){return S.k>=0&&i>S.k+O.apres}}
