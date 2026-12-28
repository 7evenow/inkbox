window.O=Object.assign({arme:'',d:2,quand:.25,apres:80,debut:0,pas:1,at:0,zoom:1},window.O||{});
window.S={journal:[],k:-1,
prepare(P){const J=P.jeu,c=J.combat;inkbox.reglages.combat.attaque=0;inkbox.reglages.combat.parade=0;J.corps.placer(0,0,-14,0);P.camera.lacet=O.lac??0;P.camera.cadrage={...P.camera.cadrage,zoom:O.zoom};
 c.mannequins.forEach((m,i)=>{const a=[[0,O.d],[1.9,-1.1],[-1.9,-1]][i];const pr=a&&(i===0||O.cas==='autour');m.x=pr?a[0]:60+i*3;m.z=pr?-14+a[1]:60});
 if(O.arme){c.formes.arme=O.arme;J.demanderFrappe('arme')}for(let i=0;i<(O.arme?110:30);i++)P.avancer(1/60,D0());
 const m=c.mannequins[0];m.revenir();m.x=0;m.z=-14+O.d;m.y=0;m.cap=Math.PI;m.attaque=O.at;J.corps.placer(0,0,-14,0);c.enchainement.fin=O.fin??0;
 if(O.cas==='dos')J.corps.placer(0,0,-14,Math.PI);c.menace.colere=99;c.menace.attaquant=m;m.attaquer(.8);V.length=0;J.signaler({nom:'menace'})},
pas(P,i){const J=P.jeu,m=J.combat.mannequins[0];
 for(const e of V)S.journal.push(i+':'+e.nom+(e.coup??''));V.length=0;
 if(S.k<0&&m.avantLeCoup<=O.quand){S.k=i;J.demanderContre()}return {}},
garde(P,i){return (S.k>=0||(O.debut&&P.jeu.combat.mannequins[0].avantLeCoup<=O.quand+O.debut))&&(S.k<0||(i-S.k)%O.pas===0)},fini(P,i){return S.k>=0&&i>S.k+O.apres}}
