// Les dix looks. Chacun est un nuanceur plein écran qui relit les trois images de matieres.js.
// Pour en ajouter un : écrire `vec4 look(vec2 uv)` et l'ajouter à LOOKS. L'alpha rendu sert au traitement d'après (`apres`).
import { HEROS } from '../../src/affichage/heros/partage.js'

// Le code du look My Hero est celui du jeu : il est rangé avec lui.
export { APRES, COMMUN, FLOU, NET_FLOU, NET_PRE, lHeure } from '../../src/affichage/heros/partage.js'



const JEU = /* glsl */ `
vec3 ciel(vec3 v) {
  float haut = max(v.y, 0.);
  vec3 air = vec3(214., 233., 244.) / 255.;
  vec3 teinte = mix(air, vec3(.56, .83, .92), smoothstep(0., .22, v.y));
  teinte = mix(teinte, vec3(.4, .73, .88), points(vec2(atan(v.x, v.z), asin(clamp(v.y, -1., 1.))) * 700., 9., .32 * smoothstep(.12, .85, haut)) * step(.1, haut));
  vec2 p = v.xz / (haut + .16) * .95 + vec2(uTemps * .006, 0.) + 2.7;
  p += .55 * vec2(bruit(p * 1.3 + 4.), bruit(p * 1.3 + 19.));
  float n = fbm(p);
  float px = max(fwidth(n), 1e-4);
  float corps = smoothstep(.5 - px, .5 + px, n) * smoothstep(.015, .05, v.y);
  float creux = smoothstep(-.012, .012, fbm(p + normalize(uSoleil.xz) * .16) - n + .015);
  teinte = mix(teinte, mix(vec3(.995, .995, 1.), vec3(.8, .82, .95), creux), corps);
  float cerne = (1. - smoothstep(1.2, 2.6, abs(n - .5) / px)) * smoothstep(.03, .12, v.y);
  return mix(teinte, vec3(.45, .5, .78), cerne * .55);
}
vec4 look(vec2 uv) {
  Px x = lire(uv);
  vec2 pix = uv * uRes;
  vec3 teinte;
  if (x.fam == 0) teinte = ciel(x.vers);
  else {
    vec3 ombre = x.ombre;
    if (!x.perso) ombre *= 1. - points(pix, 8. * uEch, .26) * vec3(.2, .21, .1);
    teinte = mix(ombre, x.clair, eclaire(x));
    if (x.perso && lum(x.clair) < .25) teinte += smoothstep(.66, .72, rasant(x)) * step(.12, dot(x.n, uSoleil)) * .5 * vec3(.24, .19, .36);
    if (!x.perso) teinte = mix(teinte, vec3(214., 233., 244.) / 255., smoothstep(25., 120., x.dist) * .7);
  }
  float demi = 1.15 * uTrait * uEch * (x.perso ? 1. : mix(1., .42, smoothstep(6., 70., x.dist)));
  vec3 encre = x.fam == CHEVEUX ? vec3(.27, .22, .2) : mix(vec3(.085, .07, .115), vec3(.44, .41, .66), smoothstep(30., 110., x.dist));
  teinte = mix(teinte, encre, contour(uv, demi));
  teinte *= 1. + (hacher(pix) - .5) * .03;
  return vec4(teinte, 0.);
}`

const MANGA = /* glsl */ `
vec4 look(vec2 uv) {
  Px x = lire(uv);
  vec2 pix = uv * uRes;
  vec3 papier = vec3(.96, .95, .92), noir = vec3(.055, .05, .065);
  vec3 teinte = papier;
  if (x.fam == 0) {
    // Des traits de concentration, qui partent du milieu.
    vec2 q = (uv - .5) * vec2(uRes.x / uRes.y, 1.);
    float a = atan(q.y, q.x) * 90., r = length(q);
    float h = hacher(vec2(floor(a), floor(uTemps * 10.)));
    float fil = step(.62, h) * smoothstep(.45 + .35 * hacher(vec2(floor(a), 3.)), 1.05, r) * smoothstep(.5, .1, abs(fract(a) - .5));
    teinte = mix(papier, noir, max(fil, points(pix, 7. * uEch, .22 * smoothstep(.05, .6, x.vers.y))));
    teinte = mix(teinte, mix(noir, papier, points(pix, 7. * uEch, .1)), uNuit);
  } else {
    float l = lum(x.clair), lit = eclaire(x);
    float v = l * mix(.5, 1., lit);
    if (x.fam == PEAU) v = .55 + .45 * lit;
    if (v < .17) teinte = noir;
    else if (v < .42) teinte = mix(papier, noir, points(pix, 5.5 * uEch, .55));
    else if (v < .68) teinte = mix(papier, noir, points(pix, 6.5 * uEch, .22));
    if (lit < .5 && v >= .17 && x.fam != DESSIN) teinte = mix(teinte, noir, hachures(pix, .8, 6. * uEch, x.vis < .5 && !x.perso ? .42 : .2));
    if (x.fam == DESSIN) teinte = l > .6 ? papier : l > .25 ? mix(papier, noir, .5) : noir;
    // Le noir se détache par un liseré blanc.
    if (x.perso && v < .17 && rasant(x) > .72 && dot(x.n, uSoleil) > 0.) teinte = papier;
    // Une seule couleur gardée : son orange.
    if (chaud(x.clair) && x.fam != PEAU) teinte = mix(vec3(.66, .22, .06), vec3(.96, .42, .1), lit);
    if (!x.perso) teinte = mix(teinte, mix(papier, mix(noir, papier, .22), uNuit), smoothstep(20., 75., x.dist) * .65);
  }
  float demi = (x.perso ? 1.9 : mix(1.6, .6, smoothstep(6., 60., x.dist))) * uTrait * uEch;
  teinte = mix(teinte, noir, contour(uv, demi));
  teinte *= 1. - .06 * hacher(pix);
  return vec4(teinte, 0.);
}`

const COMICS = /* glsl */ `
vec3 aplat(vec2 uv, vec2 pix) {
  Px x = lire(uv);
  if (x.fam == 0) {
    vec3 t = mix(vec3(1., .52, .52), vec3(.16, .55, .86), smoothstep(-.05, .42, x.vers.y));
    t = mix(t, vec3(1., .86, .3), points(pix, 13. * uEch, .55 * (1. - smoothstep(-.02, .22, x.vers.y))));
    return t;
  }
  vec3 clair = saturer(x.clair, 1.45), ombre = saturer(x.ombre * vec3(.82, .72, .95), 1.35);
  float vu = smoothstep(.35, .65, x.vis);
  float t = smoothstep(0., .02, x.s) * vu;
  vec3 teinte = mix(ombre, clair, t);
  // La demi-teinte en points d'imprimeur, et un éclat franc.
  if (t > .5 && x.s < .38 && x.fam != DESSIN) teinte = mix(teinte, ombre, points(pix, 7. * uEch, .6 * (1. - x.s / .38)));
  if (t > .5 && x.s > .78 && x.fam != DESSIN) teinte = mix(teinte, min(vec3(1.), clair * 1.18 + .07), points(pix, 7. * uEch, .5));
  if (t < .5 && x.fam != DESSIN) teinte = mix(teinte, teinte * .5, hachures(pix, -.75, 7. * uEch, .2 * smoothstep(-.05, -.5, x.s) + (vu < .5 ? .22 : 0.)));
  if (x.perso && rasant(x) > .7 && dot(x.n, uDroite) > .25) teinte = mix(teinte, vec3(.35, .95, 1.), .7);
  if (!x.perso) teinte = mix(teinte, mix(vec3(.62, .5, .86), vec3(.17, .1, .34), uNuit), smoothstep(16., 75., x.dist) * .75);
  return teinte;
}
vec4 look(vec2 uv) {
  Px x = lire(uv);
  vec2 pix = uv * uRes;
  // L'impression est un peu décalée : surtout au loin.
  float ecart = (x.perso ? .8 : 2.6) * uEch;
  vec2 d = vec2(ecart, ecart * .5) / uRes;
  vec3 teinte = aplat(uv, pix);
  if (x.fam != DESSIN) { teinte.r = aplat(uv + d, pix).r; teinte.b = aplat(uv - d, pix).b; }
  float demi = (x.perso ? 1.9 : mix(1.7, .6, smoothstep(6., 60., x.dist))) * uTrait * uEch;
  teinte = mix(teinte, vec3(.07, .035, .11), contour(uv, demi));
  teinte = teinte * vec3(1., .975, .92) + (bruit(pix * .5) - .5) * .09;
  return vec4(teinte, 0.);
}`

const CRAYON = /* glsl */ `
vec4 look(vec2 uv) {
  vec2 pix = uv * uRes / uEch;
  float temps = floor(uTemps * 7.);
  vec2 tremble = vec2(bruit(pix / 22. + temps * 7.3), bruit(pix / 22. + 31. + temps * 3.1)) - .5;
  Px x = lire(uv + tremble * 2.5 / uRes);
  float grain = bruit(pix * .9) * .6 + bruit(pix * .35) * .4;
  vec3 papier = vec3(.955, .935, .885) - (grain - .5) * .07;
  vec3 mine = vec3(.17, .16, .2);
  vec3 teinte = papier;
  if (x.fam == 0) {
    float t = bruit(mat2(.8, -.6, .6, .8) * pix * vec2(.012, .22) + temps);
    teinte = mix(papier, vec3(.62, .74, .86), smoothstep(.45, .8, t) * smoothstep(0., .5, x.vers.y) * .8);
    teinte = mix(teinte, mix(papier, vec3(.13, .16, .36), .68 + .3 * t), uNuit);
  } else {
    float lit = eclaire(x);
    vec3 couleur = saturer(mix(x.ombre, x.clair, .35 + .65 * lit), 1.05);
    // Le crayon de couleur, frotté en biais : le papier passe entre les traits.
    float frotte = bruit(mat2(.82, -.57, .57, .82) * (pix + tremble * 8.) * vec2(.05, .55));
    float pose = clamp(smoothstep(.18, .7, frotte) * .75 + .25 + (grain - .5) * .6, 0., 1.);
    teinte = mix(papier, couleur, pose * (x.perso ? .97 : .75));
    float noirceur = 1. - lum(mix(x.ombre * .85, x.clair, lit));
    vec2 q = pix + tremble * 9. + (bruit(pix * .12) - .5) * 3.;
    float h = hachures(q, .9, 6., .22) * smoothstep(.28, .4, noirceur);
    h = max(h, hachures(q, -.55, 6.5, .22) * smoothstep(.55, .66, noirceur));
    h = max(h, hachures(q, .2, 5., .24) * smoothstep(.74, .86, noirceur));
    if (x.fam != DESSIN) teinte = mix(teinte, mine, h * (.35 + .5 * grain));
    else teinte = mix(papier, x.clair, .9);
    if (!x.perso) teinte = mix(teinte, mix(papier, vec3(.33, .34, .52), uNuit), smoothstep(14., 70., x.dist) * .7);
    // La nuit, le papier du décor s'éteint : sinon les façades restent blanches.
    if (!x.perso) teinte *= mix(vec3(1.), vec3(.62, .63, .82), uNuit);
  }
  float demi = (x.perso ? 1.1 : .75) * uTrait * uEch;
  float t1 = contour(uv + tremble * 4. / uRes, demi);
  float t2 = contour(uv - tremble.yx * 6. / uRes, demi * .6);
  teinte = mix(teinte, mine, clamp(t1 * (.65 + .5 * grain) + t2 * .4, 0., 1.) * (1. - smoothstep(20., 80., x.dist) * .5 * step(.5, float(x.fam))));
  return vec4(teinte, 0.);
}`

const ENCRE = /* glsl */ `
vec4 look(vec2 uv) {
  vec2 pix = uv * uRes / uEch;
  float fibre = fbm(pix * vec2(.02, .25)) - .5;
  vec3 papier = vec3(.925, .89, .805) + fibre * .06 - (bruit(pix * .6) - .5) * .05;
  vec3 encre = vec3(.085, .08, .095);
  // L'eau emporte l'encre un peu à côté de la forme.
  vec2 bave = vec2(fbm(pix / 34.), fbm(pix / 34. + 9.)) - .5;
  Px x = lire(uv);
  Px y = lire(uv + bave * (x.perso ? 5. : 16.) * uEch / uRes);
  float nuage = fbm(pix / 75. + 4.);
  vec3 teinte = papier;
  if (y.fam == 0) {
    float a = atan(x.vers.x, x.vers.z);
    float cretes = .02 + .17 * fbm(vec2(a * 3.2, 1.));
    float mont = smoothstep(cretes + .004, cretes - .004, x.vers.y) * smoothstep(-.25, .05, x.vers.y - cretes + .2);
    teinte = mix(teinte, encre, mont * (.16 + .2 * nuage));
    // Un soleil rouge, devant soi.
    vec3 la = normalize(uAvant * vec3(1., 0., 1.) - uDroite * .42 + vec3(0., .2, 0.));
    float disque = smoothstep(.0852, .0832, length(x.vers - la) + (bruit(pix / 9.) - .5) * .004);
    teinte = mix(teinte, mix(papier, encre, .68 + .22 * nuage), uNuit);
    teinte = mix(teinte, mix(vec3(.76, .22, .14), papier, uNuit), disque * (.82 + .18 * nuage));
  } else {
    float lit = eclaire(y);
    float v = lum(mix(y.ombre * .9, y.clair, lit));
    float a = clamp((1. - v) * 1.12 - .06 + (nuage - .5) * .5, 0., 1.);
    // Trois lavis, pas un dégradé.
    float lavis = (smoothstep(.16, .24, a) * .26 + smoothstep(.45, .53, a) * .3 + smoothstep(.73, .8, a) * .36);
    if (!y.perso) lavis *= .72 * (1. - smoothstep(9., 55., y.dist) * mix(.75, .25, uNuit));
    lavis *= .8 + .4 * fbm(pix / 14.);
    if (!y.perso) lavis += uNuit * .24 * (1. - smoothstep(.55, .85, v)) * (.7 + .6 * nuage);
    if (y.fam == PEAU) lavis = (1. - lit) * .22;
    teinte = mix(papier, encre, clamp(lavis, 0., 1.));
    if (chaud(y.clair) && y.fam != PEAU) teinte = mix(papier, vec3(.74, .2, .12), (.6 + .35 * (1. - lit)) * (.75 + .5 * nuage));
    if (x.fam == DESSIN) teinte = lum(x.clair) < .5 ? mix(encre, x.clair, .35) : papier;
  }
  // Le pinceau : plein par endroits, sec et fin ailleurs.
  float appui = fbm(pix / 46. + 21.);
  float demi = (x.perso ? .5 + 4.2 * appui * appui : .4 + 2. * appui * appui) * uTrait * uEch;
  float t = contour(uv + bave * 2. * uEch / uRes, demi);
  float sec = smoothstep(.16, .42, bruit(mat2(.8, -.6, .6, .8) * pix * vec2(.08, .9)) + appui * .5);
  if (!x.perso) t *= 1. - smoothstep(12., 50., x.dist) * .8;
  teinte = mix(teinte, encre, t * sec);
  return vec4(teinte, 0.);
}`

const ANIME = /* glsl */ `
vec4 look(vec2 uv) {
  Px x = lire(uv);
  vec3 teinte;
  float eclat = 0.;
  if (x.fam == 0) {
    float h = x.vers.y;
    teinte = mix(vec3(1., .86, .76), vec3(.56, .8, 1.), smoothstep(-.03, .16, h));
    teinte = mix(teinte, vec3(.2, .42, .84), smoothstep(.12, .7, h));
    vec2 p = x.vers.xz / (max(h, 0.) + .22) * 1.3 + vec2(uTemps * .008, 0.);
    float n = fbm(p + fbm(p * 2.) * .7);
    float corps = smoothstep(.5, .56, n) * smoothstep(.0, .09, h);
    float dessus = smoothstep(.56, .68, fbm(p + fbm(p * 2.) * .7 + uSoleil.xz * .12));
    teinte = mix(teinte, mix(vec3(1., .99, .97), vec3(.74, .76, .95), dessus), corps);
    eclat = corps * (1. - dessus) * .12;
  } else {
    float vu = smoothstep(.3, .7, x.vis);
    float t = smoothstep(-.03, .08, x.s) * vu;
    vec3 ombre = mix(x.ombre, x.clair * vec3(.68, .6, .86), .55);
    if (x.fam == PEAU) ombre = mix(x.ombre, x.clair * vec3(.93, .7, .72), .6);
    teinte = mix(ombre, x.clair * vec3(1.05, 1.02, .98), t);
    // Là où l'ombre commence, la couleur se réchauffe.
    teinte += t * (1. - t) * 4. * vec3(.16, .03, -.02) * vu;
    if (x.fam == DESSIN) teinte = x.clair;
    if (x.perso && x.fam != DESSIN) {
      teinte *= mix(.84, 1.09, smoothstep(0., 1.7, x.p.y - uCentre.y));
      float contre = smoothstep(.56, .7, rasant(x)) * smoothstep(-.1, .35, dot(x.n, uDroite) + x.n.y * .6);
      teinte += contre * vec3(1., .82, .66) * (x.fam == CHEVEUX ? .28 : .5);
      eclat = contre * (x.fam == CHEVEUX ? .12 : .45);
      // L'anneau de lumière des cheveux.
      if (x.fam == CHEVEUX) {
        float anneau = smoothstep(.05, .0, abs(dot(x.n, normalize(-x.vers + vec3(0., 1.1, 0.))) - .9) - .022 - .03 * bruit(uv * uRes * vec2(.14, .02)));
        teinte = mix(teinte, vec3(1., .96, .86), anneau * .6 * t);
      }
    }
    if (!x.perso) {
      teinte = x.clair * mix(vec3(.55, .64, .98), vec3(1.02, .95, .84), t) + t * (1. - t) * vec3(.3, .1, 0.);
      if (x.fam == SOL && x.n.y > .5) teinte *= mix(.86, 1.02, fbm(x.p.xz * .18 + 2.));
      teinte = mix(teinte, mix(vec3(.62, .78, 1.), vec3(.1, .12, .3), uNuit), smoothstep(10., 80., x.dist) * mix(.72, .5, uNuit));
      if (x.fam == ALLUMEE) teinte = mix(teinte, vec3(.85, .94, 1.), .35 * (1. - uNuit));
    }
  }
  float demi = (x.perso ? .85 : mix(.8, .3, smoothstep(6., 50., x.dist))) * uTrait * uEch;
  teinte = mix(teinte, teinte * vec3(.34, .22, .34), contour(uv, demi) * .92);
  return vec4(teinte, eclat);
}`

const GOUACHE = /* glsl */ `
vec4 look(vec2 uv) {
  vec2 pix = uv * uRes / uEch;
  vec2 touche = vec2(fbm(pix / 16.), fbm(pix / 16. + 7.)) - .5;
  Px x = lire(uv + touche * 7. * uEch / uRes);
  vec3 teinte;
  if (x.fam == 0) {
    float h = x.vers.y + touche.x * .05;
    teinte = mix(vec3(1., .66, .42), vec3(.93, .6, .66), smoothstep(-.02, .12, h));
    teinte = mix(teinte, vec3(.42, .46, .72), smoothstep(.1, .42, h));
    vec2 p = vec2(atan(x.vers.x, x.vers.z) * 2.6, h * 14.);
    float n = fbm(p + vec2(uTemps * .01, 0.));
    teinte = mix(teinte, vec3(1., .82, .62), smoothstep(.52, .68, n) * smoothstep(0., .1, h));
    teinte = mix(teinte, vec3(.62, .42, .62), smoothstep(.55, .7, fbm(p * 1.4 + 9.)) * .55);
  } else {
    float t = smoothstep(-.22, .42, x.s) * smoothstep(.15, .85, x.vis);
    vec3 ombre = mix(x.ombre, x.clair * vec3(.52, .47, .74), .55);
    teinte = mix(ombre, x.clair * (x.perso ? vec3(1.14, 1., .84) : vec3(.93, .76, .66)), t);
    // La lumière qui remonte du sol.
    teinte += x.clair * vec3(.22, .1, .04) * max(-x.n.y, 0.) * (1. - t);
    // Des coups de brosse collés à la matière.
    float b = bruit3(x.p * vec3(7., 17., 7.)) - .5, c = bruit3(x.p * 3.3 + 5.) - .5;
    if (x.fam != DESSIN) teinte *= 1. + b * (x.perso ? .3 : .24) + c * vec3(.2, 0., -.2);
    if (x.fam == DESSIN) teinte = x.clair * mix(.85, 1.05, t);
    if (x.perso) teinte += smoothstep(.55, .85, rasant(x)) * vec3(.9, .45, .25) * .45 * smoothstep(-.2, .3, dot(x.n, uDroite));
    else teinte = mix(teinte, mix(vec3(.88, .62, .66), vec3(.2, .13, .3), uNuit), smoothstep(8., 70., x.dist) * mix(.72, .55, uNuit));
    if (x.fam == ALLUMEE) teinte = mix(teinte, vec3(1., .76, .42), .7);
  }
  teinte = mix(teinte, teinte * vec3(.6, .45, .62), contour(uv + touche * 5. / uRes, .7 * uTrait * uEch) * .45);
  return vec4(teinte, x.fam == DESSIN ? 1. : x.perso ? .6 : 0.);
}`

const NEON = /* glsl */ `
/** Ce qui éclaire tout seul : les fenêtres, l'enseigne, les bords des blocs. */
vec3 lampe(Px x) {
  if (uScene > .5) return x.fam == ENSEIGNE || x.fam == ALLUMEE ? x.clair * 1.2 : vec3(0.);
  if (x.fam == ENSEIGNE) return vec3(1., .25, .62);
  if (x.fam == ACCENT) return vec3(1., .42, .14) * .9;
  if (x.fam == ALLUMEE || x.fam == FENETRE) {
    vec2 case_ = floor(vec2(x.p.x + x.p.z, x.p.y) / vec2(2.1, 3.));
    float h = hacher(case_ + 13.);
    if (x.fam == FENETRE && h < .84) return vec3(0.);
    float k = hacher(case_);
    return k < .5 ? vec3(1., .72, .34) : k < .75 ? vec3(.3, .85, 1.) : vec3(1., .36, .7);
  }
  return vec3(0.);
}
vec3 ciel(vec3 v) {
  vec3 t = mix(vec3(.42, .14, .42), vec3(.045, .03, .13), smoothstep(-.02, .34, v.y));
  vec2 q = vec2(atan(v.x, v.z), v.y) * 190.;
  return t + step(.988, hacher(floor(q))) * smoothstep(.34, .1, length(fract(q) - .5)) * smoothstep(.1, .4, v.y) * .8;
}
vec4 look(vec2 uv) {
  Px x = lire(uv);
  vec3 rose = vec3(1., .16, .68), cyan = vec3(.08, .86, 1.);
  vec3 gauche = normalize(-uDroite + vec3(0., .25, 0.) + uAvant * .15);
  vec3 droite = normalize(uDroite + vec3(0., .35, 0.) + uAvant * .45);
  vec3 teinte;
  float eclat = 0.;
  if (x.fam == 0) teinte = ciel(x.vers);
  else {
    vec3 feu = lampe(x);
    teinte = x.clair * vec3(.14, .12, .27) * (x.perso ? 1.9 : 1.);
    teinte += x.clair * vec3(.2, .18, .3) * eclaire(x) * (x.perso ? 1.4 : .5);
    float g = smoothstep(.08, .16, dot(x.n, gauche)), d = smoothstep(.2, .28, dot(x.n, droite));
    float force = x.perso ? .62 : .3 * (1. - smoothstep(8., 30., x.dist));
    if (x.fam != DESSIN) teinte += (x.clair * .8 + .06) * (rose * g + cyan * d) * force;
    if (x.fam == DESSIN) teinte = x.clair * vec3(.8, .72, .92);
    if (x.perso && x.fam != DESSIN) {
      float bord = smoothstep(.6, .72, rasant(x));
      vec3 lis = rose * bord * smoothstep(-.1, .25, dot(x.n, gauche)) + cyan * bord * smoothstep(-.1, .25, dot(x.n, droite));
      teinte += lis * .95;
      eclat = min(1., lum(lis) * .9);
    }
    if (lum(feu) > 0.) { teinte = feu * (x.fam == ENSEIGNE ? 1.1 : .9); eclat = x.fam == ENSEIGNE ? 1. : .65; }
    if (x.fam == SOL && x.n.y > .5) {
      // Le toit est mouillé : on suit le rayon qui rebondit, et on rapporte ce qu'il touche.
      vec3 ride = vec3(bruit(x.p.xz * 7.) - .5, 0., bruit(x.p.xz * 7. + 31.) - .5) * .045;
      vec3 r = reflect(x.vers, normalize(vec3(0., 1., 0.) + ride));
      float t = .12 + .12 * hacher(uv * uRes), pas = .14;
      vec3 reflet = ciel(r) * .7;
      for (int i = 0; i < 34; i++) {
        vec4 q = uVP * vec4(x.p + r * t, 1.);
        if (q.w <= 0.) break;
        vec2 e = q.xy / q.w * .5 + .5;
        if (e.x < 0. || e.x > 1. || e.y < 0. || e.y > 1.) break;
        Px y = lire(e);
        float ecart = q.w - y.dist;
        if (y.fam != 0 && y.fam != SOL && ecart > 0. && ecart < pas * 2. + .3) {
          vec3 f = lampe(y);
          reflet = lum(f) > 0. ? f : y.clair * (y.perso ? vec3(.4, .3, .6) : vec3(.14, .12, .27));
          break;
        }
        pas *= 1.13; t += pas;
      }
      float flaque = smoothstep(.45, .6, fbm(x.p.xz * .55 + 3.));
      float part = (.16 + .5 * flaque) * (.5 + .5 * pow(1. - clamp(-x.vers.y, 0., 1.), 2.));
      teinte = teinte * (1. - .4 * flaque) + reflet * part;
      vec2 dalle = abs(fract(x.p.xz + .5) - .5);
      float fil = 1. - smoothstep(0., max(fwidth(x.p.x), .012) * 1.5, min(dalle.x, dalle.y));
      teinte += vec3(.3, .12, .55) * fil * .45 * (1. - smoothstep(5., 18., x.dist));
      // La flaque de lumière autour de lui.
      teinte += (rose * smoothstep(2.4, 0., length(x.p.xz - uCentre.xz - vec2(-.9, .2))) + cyan * smoothstep(2.4, 0., length(x.p.xz - uCentre.xz - vec2(.9, -.2)))) * .1;
    }
    if (!x.perso && x.fam != ENSEIGNE) teinte = mix(teinte, vec3(.2, .08, .28), smoothstep(12., 70., x.dist) * .7);
  }
  float demi = (x.perso ? 1.1 : .7) * uTrait * uEch;
  teinte = mix(teinte, vec3(.02, .01, .05), contour(uv, demi) * (x.perso ? 1. : .8));
  return vec4(teinte, eclat);
}`

const FIGURINE = /* glsl */ `
/** De combien ce qui est autour cache la lumière. */
float creux(vec2 uv, Px x) {
  if (x.fam == 0) return 0.;
  float rayon = clamp(.14 / (x.dist * uMaille), 4., 90.);
  float tour = hacher(uv * uRes) * 6.2832, somme = 0.;
  for (int i = 0; i < 20; i++) {
    float f = (float(i) + .5) / 20.;
    float a = tour + float(i) * 2.39996;
    vec2 e = uv + vec2(cos(a), sin(a)) * rayon * sqrt(f) / uRes;
    vec3 v = mondeDe(e, textureLod(uProf, e, 0.).r) - x.p;
    float l = length(v);
    somme += max(dot(x.n, v / max(l, 1e-4)) - .12, 0.) * (1. - smoothstep(.12, .42, l));
  }
  return clamp(somme / 20. * 2.6, 0., .85);
}
vec4 look(vec2 uv) {
  Px x = lire(uv);
  vec3 teinte;
  if (x.fam == 0) {
    float h = x.vers.y;
    teinte = mix(vec3(.86, .82, .8), vec3(.55, .66, .84), smoothstep(-.05, .5, h));
    teinte += vec3(.16, .1, .04) * pow(max(dot(x.vers, uSoleil), 0.), 6.);
  } else {
    vec3 matiere = pow(x.clair, vec3(2.2));
    float face = dot(x.n, uSoleil);
    float doux = clamp((face + (x.fam == PEAU ? .45 : .2)) / (x.fam == PEAU ? 1.45 : 1.2), 0., 1.);
    float vu = smoothstep(0., 1., x.vis);
    float ao = 1. - creux(uv, x);
    vec3 soleil = vec3(1.95, 1.72, 1.45) * doux * vu;
    if (x.fam == PEAU) soleil += vec3(.3, .06, .02) * smoothstep(.5, 0., doux * vu);
    vec3 ambiant = mix(vec3(.3, .22, .18), vec3(.36, .46, .68), x.n.y * .5 + .5) * ao;
    if (!x.perso) { soleil *= .62; ambiant *= .85; }
    teinte = matiere * (soleil * mix(1., ao, .5) + ambiant);
    float brille = x.fam == CHEVEUX ? .22 : x.fam == PEAU ? .1 : x.fam == TISSU ? .07 : x.fam == ACCENT ? .2 : .03;
    teinte += vec3(1., .95, .88) * pow(max(dot(reflect(-uSoleil, x.n), -x.vers), 0.), x.fam == ACCENT ? 40. : 14.) * brille * vu;
    teinte += vec3(.5, .62, .85) * pow(rasant(x), 3.) * .12 * ao * (x.perso ? 1.6 : .5);
    if (x.fam == DESSIN) teinte = matiere * (vec3(.95, .9, .85) * (.55 + .7 * doux * vu) + .15);
    teinte = teinte / (1. + teinte * .22) * 1.12;
    teinte = pow(clamp(teinte, 0., 1.), vec3(1. / 2.2));
    if (!x.perso) teinte = mix(teinte, mix(vec3(.78, .78, .84), vec3(.12, .12, .22), uNuit), smoothstep(14., 90., x.dist) * .7);
  }
  // L'alpha : de combien le point est flou, comme sur une photo de près.
  float foyer = length(uOeil - uCentre - vec3(0., 1., 0.));
  float flou = x.fam == 0 ? 1. : x.perso ? 0. : clamp(abs(x.dist - foyer) / (foyer * 1.6) - .25, 0., 1.);
  return vec4(teinte, flou);
}`

const PIXELS = /* glsl */ `
float bayer(vec2 p) {
  ivec2 i = ivec2(mod(p, 4.));
  int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[i.y * 4 + i.x]) + .5) / 16.;
}
vec4 look(vec2 uv) {
  float gros = max(3., floor(uRes.y / 230.));
  vec2 case_ = floor(uv * uRes / gros);
  vec2 q = (case_ + .5) * gros / uRes;
  Px x = lire(q);
  float seuil = bayer(case_) - .5;
  vec3 teinte;
  if (x.fam == 0) {
    float h = x.vers.y + seuil * .09;
    teinte = h < .02 ? vec3(.99, .68, .5) : h < .09 ? vec3(.93, .5, .6) : h < .18 ? vec3(.63, .42, .7) : h < .3 ? vec3(.39, .36, .68) : vec3(.22, .25, .52);
    float n = fbm(floor(vec2(atan(x.vers.x, x.vers.z) * 90., x.vers.y * 160.)) / vec2(24., 9.) + vec2(uTemps * .02, 0.));
    if (n > .58 + seuil * .06 && x.vers.y > .03) teinte = mix(teinte, vec3(1., .86, .8), .7);
  } else {
    float lit = eclaire(x);
    float t = smoothstep(-.12, .12, x.s) * step(.5, x.vis);
    teinte = t + seuil * .5 > .5 ? x.clair : x.ombre;
    if (x.perso && rasant(x) > .72 && dot(x.n, uDroite) > .2) teinte = mix(teinte, vec3(1., .75, .55), .55);
    if (!x.perso) teinte = mix(teinte, mix(vec3(.62, .45, .7), vec3(.19, .13, .36), uNuit), smoothstep(10., 70., x.dist) * .7);
    teinte = floor(clamp(saturer(teinte, 1.15), 0., 1.) * 7. + .5 + seuil * .6) / 7.;
    if (x.fam == DESSIN) teinte = x.clair;
  }
  // Un trait d'un gros pixel, du côté de ce qui est derrière.
  float bord = 0.;
  for (int i = 0; i < 4; i++) {
    vec2 d = (i < 2 ? vec2(1., 0.) : vec2(0., 1.)) * (i % 2 == 0 ? 1. : -1.) * gros / uRes;
    Px y = lire(q + d);
    if (abs(y.num - x.num) > 1.5 && y.dist < x.dist - .02 && y.fam != DESSIN && y.perso) bord = 1.;
    if (!y.perso && y.dist < x.dist - max(.15, x.dist * .03)) bord = max(bord, .7);
  }
  if (uTrait > 0.) teinte = mix(teinte, vec3(.08, .05, .14), bord);
  return vec4(teinte, 0.);
}`


/** \`apres\` : 0 rien, 1 un halo autour de ce qui brille, 2 un coup de pinceau qui lisse, 3 le flou d'un objectif. */
export const LOOKS = [
  { nom: 'Jeu actuel', dit: 'Deux aplats, contour à l\'encre, points de manga à l\'ombre.', code: JEU, apres: 0 },
  { nom: 'Manga', dit: 'Noir, blanc et trames. Seul son orange reste.', code: MANGA, apres: 0 },
  { nom: 'Comics', dit: 'Couleurs franches, points d\'imprimeur, impression décalée.', code: COMICS, apres: 0 },
  { nom: 'Crayon', dit: 'Un carnet de croquis, hachures et trait qui tremble.', code: CRAYON, apres: 0 },
  { nom: 'Encre de Chine', dit: 'Lavis sur papier, coups de pinceau, une touche de rouge.', code: ENCRE, apres: 0 },
  { nom: 'Anime', dit: 'Ombres douces, contre-jour, cheveux brillants, ciel peint.', code: ANIME, apres: 1 },
  { nom: 'Gouache', dit: 'Peint à la brosse, lumière de fin de journée, presque sans trait.', code: GOUACHE, apres: 2 },
  { nom: 'Néon', dit: 'Nuit, deux lumières de couleur, sol mouillé.', code: NEON, apres: 1 },
  { nom: 'Figurine', dit: 'Lumière réaliste et douce, sans trait, comme un jouet photographié.', code: FIGURINE, apres: 3 },
  { nom: 'Pixels', dit: 'Gros pixels et couleurs comptées, comme une console d\'avant.', code: PIXELS, apres: 0 },
  { nom: 'My Hero', dit: 'Façon My Hero Academia : lumière franche, contre-jour sur les bords, ombres nettes, lampes et néons la nuit.', code: HEROS, apres: 1, saNuit: true },
]

/** Les looks sur papier gardent leur papier : pas de lumière dorée dessus. */
export const PAPIER = ['Manga', 'Crayon', 'Encre de Chine']
/** Les looks dont le ciel ne s'éteint pas tout seul la nuit. */
export const CIELS_A_ETEINDRE = ['Jeu actuel', 'Comics', 'Anime', 'Gouache', 'Figurine', 'Pixels']
