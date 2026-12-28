window.O=Object.assign({arme:'',fin:0,places:[[0,3]],apres:26,avant:6,tour:0,pas:1,air:false},window.O||{});
window.S={journal:[],k:-1,
prepare(P){const J=P.jeu;inkbox.reglages.combat.attaque=0;inkbox.reglages.combat.parade=0;J.corps.placer(O.x??0,0,O.z??-14,0);J.ordres.regard=0;P.camera.lacet=O.tour;
 J.combat.mannequins.forEach((m,i)=>{const q=O.places[i];if(q){m.x=J.corps.x+q[0];m.z=J.corps.z+q[1];m.y=0;m.cap=Math.PI}else{m.x=60+i*3;m.z=60}});
 if(O.arme)J.combat.formes.arme=O.arme;J.combat.enchainement.fin=O.fin;for(let i=0;i<20;i++)P.avancer(1/60,D0());V.length=0},
pas(P,i){const J=P.jeu,c=J.combat;const d={};
 for(const e of V){if(['coup','coup de grâce','touché'].includes(e.nom))S.journal.push(i+':'+e.nom+' '+(e.coup??e.dernier));if(e.nom==='coup de grâce'&&S.k<0)S.k=i}V.length=0;
 if(S.k<0){if(O.air&&i<25){if(i===1)J.demanderFrappe();d.frappeGardee=true}else J.demanderFrappe(O.arme?'arme':'rapide')}return d},
garde(P,i){return S.k>=0&&((i-S.k)%O.pas===0)},fini(P,i){return S.k>=0&&i>S.k+O.apres}}
