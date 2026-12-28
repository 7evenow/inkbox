// arme, d: distance, garde: touche gardée, autres, haut: cible en l'air, saute: le perso est en l'air, de: angle du regard, tour: quel coup
window.O=Object.assign({arme:'',d:8,garde:0,tour:0,pas:3,apres:55,autres:0,g:0,lac:0,suite:0},window.O||{});
window.S={journal:[],k:-1,
prepare(P){const J=P.jeu,c=J.combat;inkbox.reglages.combat.attaque=0;inkbox.reglages.combat.parade=0;const C=Math.PI/2;
 const pose=()=>c.mannequins.forEach((m,i)=>{m.revenir();const ok=i===0||O.autres;m.x=ok?O.d+i*1.5:60+i*3;m.z=ok?-14-O.g-i*2:60;m.y=0;m.cap=C+Math.PI});pose();
 J.corps.placer(0,0,-14,C);P.camera.lacet=C+O.lac;
 if(O.arme){c.formes.arme=O.arme;J.demanderFrappe('arme')}for(let i=0;i<(O.arme?80:30);i++)P.avancer(1/60,D0());pose();J.corps.placer(0,0,-14,C);c.vols=O.tour;if(O.haut){const m=c.mannequins[0];m.y=2;m.suspendre(2,3)}V.length=0},
pas(P,i){for(const e of V)S.journal.push(i+':'+e.nom+(e.coup??e.genre??''));V.length=0;const J=P.jeu;if(O.saute&&i===1)J.demanderSaut();if(i===10){S.k=i;J.demanderFouet()}
 if(O.suite&&i>30&&i%8===0)J.demanderFrappe();return{fouetGarde:i>=10&&i<(O.garde?40:14)}},
garde(P,i){return i>=(O.des??9)&&(i-8)%O.pas===0},fini(P,i){return i>10+O.apres}}
