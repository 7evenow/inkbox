// Les dix looks. Chacun est un nuanceur plein écran qui relit les trois images de matieres.js.
// Pour en ajouter un : écrire `vec4 look(vec2 uv)` et l'ajouter à LOOKS. L'alpha rendu sert au traitement d'après (`apres`).

export const COMMUN = /* glsl */ `
in vec2 vUv;
out vec4 sortie;
uniform sampler2D uT0, uT1, uT2, uProf;
uniform mat4 uVP, uInvVP;
uniform vec3 uOeil, uSoleil, uDroite, uAvant;
uniform vec2 uRes, uPlans;
uniform float uTemps, uTrait, uEch, uMaille;
uniform vec3 uCentre;   // les pieds de celui qu'on regarde
uniform float uScene;   // 1 : l'image vient de la scène du jeu, pas du toit d'essai
uniform float uNuit;    // 0 le jour, 1 la nuit : la brume du lointain et les ciels en papier s'éteignent avec
uniform vec3 uLampe, uTete;   // la tête du réverbère du toit d'essai, et le milieu de la tête du perso

#define PEAU 1
#define CHEVEUX 2
#define TISSU 3
#define DESSIN 4
#define SOL 5
#define MUR 6
#define VILLE 7
#define ACCENT 8
#define FENETRE 9
#define ENSEIGNE 10
#define ALLUMEE 11

struct Px { vec3 clair; vec3 ombre; int fam; float num; vec3 n; float s; float vis; float d; float dist; vec3 p; vec3 vers; bool perso; };

float hacher(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float bruit(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hacher(i), hacher(i + vec2(1., 0.)), u.x), mix(hacher(i + vec2(0., 1.)), hacher(i + 1.), u.x), u.y);
}
float fbm(vec2 p) { float s = 0., f = .5; for (int i = 0; i < 4; i++) { s += f * bruit(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; f *= .5; } return s; }
float bruit3(vec3 p) { return (bruit(p.xy + p.z * 1.7) + bruit(p.yz + 11.3) + bruit(p.zx + 27.1)) / 3.; }
float lum(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
vec3 saturer(vec3 c, float f) { return clamp(mix(vec3(lum(c)), c, f), 0., 1.); }

vec3 deplier(vec2 e) {
  vec2 p = e * 2. - 1.;
  vec3 n = vec3(p, 1. - abs(p.x) - abs(p.y));
  float t = max(-n.z, 0.);
  n.xy -= t * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.);
  return normalize(n);
}
float distanceDe(float d) { return uPlans.x * uPlans.y / (uPlans.y - d * (uPlans.y - uPlans.x)); }
vec3 mondeDe(vec2 uv, float d) { vec4 w = uInvVP * vec4(uv * 2. - 1., d * 2. - 1., 1.); return w.xyz / w.w; }

Px lire(vec2 uv) {
  Px x;
  vec4 a = textureLod(uT0, uv, 0.), b = textureLod(uT1, uv, 0.), c = textureLod(uT2, uv, 0.);
  x.clair = a.rgb; x.ombre = b.rgb; x.fam = int(a.a + .5); x.num = b.a;
  x.n = deplier(c.xy); x.s = c.z; x.vis = c.w;
  x.d = textureLod(uProf, uv, 0.).r; x.dist = distanceDe(x.d);
  x.p = mondeDe(uv, x.d);
  x.vers = normalize(mondeDe(uv, .99999) - uOeil);
  x.perso = x.fam >= PEAU && x.fam <= DESSIN;
  return x;
}

/** 1 au soleil, 0 à l'ombre, au bord net. */
float eclaire(Px x) { return smoothstep(0., .03, x.s) * smoothstep(.35, .65, x.vis); }
/** De 0 à 1 près du bord d'une forme. */
float rasant(Px x) { return 1. - abs(dot(x.n, x.vers)); }
/** Orange ou corail : la couleur qui signe ce perso. */
bool chaud(vec3 c) { return c.r > .6 && c.g < c.r * .68 && c.b < c.r * .45; }

/** Le contour : de 0 à 1. \`demi\` : demi-épaisseur en pixels. */
float contour(vec2 uv, float demi) {
  if (demi <= 0.) return 0.;
  Px ici = lire(uv);
  float rayon = max(demi + .5, 1.);
  float bords = 0.;
  for (int i = 0; i < 8; i++) {
    float angle = 3.14159265 * (float(i) + .25) / 8.;
    vec2 pas = vec2(cos(angle), sin(angle)) * rayon / uRes;
    vec4 a1 = textureLod(uT1, uv + pas, 0.), b1 = textureLod(uT1, uv - pas, 0.);
    int fa = int(textureLod(uT0, uv + pas, 0.).a + .5), fb = int(textureLod(uT0, uv - pas, 0.).a + .5);
    float da = textureLod(uProf, uv + pas, 0.).r, db = textureLod(uProf, uv - pas, 0.).r;
    bool perso = ici.perso || (fa >= PEAU && fa <= DESSIN) || (fb >= PEAU && fb <= DESSIN);
    vec2 autre = step(vec2(1.5), abs(vec2(a1.a, b1.a) - ici.num));
    if (ici.fam == DESSIN) autre = vec2(0.);
    if (fa == DESSIN) autre.x = 0.;
    if (fb == DESSIN) autre.y = 0.;
    float pres = min(ici.d, min(da, db)), z = distanceDe(pres);
    float ecart = abs(da + db - 2. * ici.d) / max(1. - pres, 1e-6) * z;
    float portee = rayon * uMaille * z;
    float seuil = perso ? max(.01, 2.6 * portee) * (ici.fam == CHEVEUX ? 2.4 : 1.) : max(.07, .014 * z);
    float saut = smoothstep(seuil, seuil * 1.7, ecart);
    vec2 pli = vec2(0.);
    if (ici.fam != 0 && ici.fam != DESSIN && ici.fam != CHEVEUX) {
      if (fa != 0 && fa != DESSIN) pli.x = 1. - dot(ici.n, deplier(textureLod(uT2, uv + pas, 0.).xy));
      if (fb != 0 && fb != DESSIN) pli.y = 1. - dot(ici.n, deplier(textureLod(uT2, uv - pas, 0.).xy));
      pli = ici.perso ? smoothstep(vec2(.62), vec2(.8), pli) * .7 * smoothstep(.014, .005, portee) : smoothstep(vec2(.12), vec2(.2), pli);
    }
    vec2 trouve = max(autre, max(vec2(saut), pli * (1. - autre)));
    bords += trouve.x + trouve.y;
  }
  bords /= 16.;
  vec2 lim = acos(clamp(vec2(demi + .5, demi - .5) / rayon, 0., 1.)) / 3.14159265;
  return smoothstep(lim.x, max(lim.y, lim.x + .06), bords);
}

/** Une grille de points tournée. \`part\` : la surface couverte d'encre. */
float points(vec2 pix, float pas, float part) {
  vec2 p = mat2(.7071, .7071, -.7071, .7071) * pix / pas;
  float d = length(fract(p) - .5), r = sqrt(clamp(part, 0., 1.) / 3.14159);
  return smoothstep(r + .8 / pas, r - .8 / pas, d);
}
/** Des hachures à \`angle\`, tous les \`pas\` pixels, larges de \`part\`. */
float hachures(vec2 pix, float angle, float pas, float part) {
  float v = dot(pix, vec2(cos(angle), sin(angle))) / pas;
  float d = abs(fract(v) - .5) * 2.;
  return smoothstep(part + 1.2 / pas, part - 1.2 / pas, d);
}
`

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

const HEROS = /* glsl */ `
/** Le ciel relevé sur les vidéos : un bleu franc, des nuages blancs bouffants au ventre lavande. La nuit, un bleu marine peint, à nuages sombres. */
vec3 ciel(vec3 v, out float eclat) {
  float h = max(v.y, 0.);
  vec3 jour = mix(vec3(.66, .83, .99), vec3(.21, .46, .89), smoothstep(0., .17, h));
  jour = mix(jour, vec3(.04, .17, .62), smoothstep(.13, .55, h));
  vec3 soir = mix(vec3(.2, .23, .47), vec3(.11, .13, .33), smoothstep(0., .25, h));
  soir = mix(soir, vec3(.05, .07, .21), smoothstep(.22, .75, h));
  vec2 p = v.xz / (h + .2) * 1.15 + vec2(uTemps * .007 + 4.3, 1.7);
  vec2 tord = .75 * vec2(bruit(p * 2.1 + 3.), bruit(p * 2.1 + 17.));
  // Des bords bouffants : de petites boules par-dessus la grande forme.
  float n = fbm(p + tord) + (fbm(p * 6.5 + 2.) - .47) * .13 + (fbm(p * 19. + 5.) - .47) * .07;
  float px = max(fwidth(n), .006);
  float corps = smoothstep(.54 - px, .54 + px, n) * smoothstep(.012, .06, v.y);
  float ventre = smoothstep(.52, .66, fbm(p + vec2(0., .16) + tord) + (fbm(p * 5. + 9.) - .47) * .16);
  vec3 nuageJour = mix(vec3(.99, .99, 1.), vec3(.66, .72, .93), ventre * .9);
  vec3 nuageSoir = mix(vec3(.17, .2, .42), vec3(.08, .09, .24), ventre);
  vec3 teinte = mix(jour, soir, uNuit);
  eclat = 0.;
  if (uNuit > 0.) {
    vec2 q = vec2(atan(v.x, v.z), v.y) * 130.;
    teinte += step(.988, hacher(floor(q))) * smoothstep(.3, .08, length(fract(q) - .5)) * smoothstep(.1, .35, v.y) * uNuit * .55;
    vec3 la = normalize(uAvant * vec3(1., 0., 1.) - uDroite * .38 + vec3(0., .34, 0.));
    float l = length(v - la);
    teinte += vec3(.4, .5, .9) * smoothstep(.2, .03, l) * .3 * uNuit;
    float lune = smoothstep(.045, .042, l) * uNuit;
    teinte = mix(teinte, vec3(.93, .95, 1.), lune);
    eclat = lune * .7;
  }
  // Des nuages hauts, étirés et légers, derrière les gros : le ciel n'est jamais tout uni.
  vec2 q2 = v.xz / (h + .12) * vec2(.55, 1.7) + vec2(uTemps * .004 + 11., 3.);
  float voile = smoothstep(.5, .72, fbm(q2 * 1.4 + 1.3 * vec2(fbm(q2), fbm(q2 + 5.)))) * smoothstep(.02, .14, v.y);
  teinte = mix(teinte, mix(vec3(.82, .9, 1.), vec3(.2, .23, .46), uNuit), voile * .55);
  // Le dessus des cumulus accroche la lumière, une deuxième ombre creuse leur ventre.
  float creux = smoothstep(.6, .7, fbm(p * 1.7 + vec2(.3, .38) + tord) + (fbm(p * 9. + 4.) - .47) * .1);
  nuageJour = mix(nuageJour, vec3(.52, .6, .87), creux * ventre);
  float lisere = corps * (1. - smoothstep(.54, .6, fbm(p - vec2(0., .07) + tord) + (fbm(p * 6.5 + 2.) - .47) * .13));
  nuageJour = mix(nuageJour, vec3(1., .985, .94), lisere);
  teinte = mix(teinte, mix(nuageJour, nuageSoir, uNuit), corps * mix(1., .9, uNuit));
  // Le jour, des rais partent du soleil et traversent le bleu.
  vec3 autour = v - uSoleil * dot(v, uSoleil);
  vec3 u1 = normalize(cross(uSoleil, vec3(0., 1., 0.))), u2 = cross(u1, uSoleil);
  float angle = atan(dot(autour, u2), dot(autour, u1));
  float rais = smoothstep(.5, .75, bruit(vec2(angle * 7., 3.))) + .6 * smoothstep(.55, .8, bruit(vec2(angle * 17., 9.)));
  float pres = max(dot(v, uSoleil), 0.);
  teinte += vec3(.55, .72, 1.) * (rais * .13 * smoothstep(.15, .9, pres) + pow(pres, 12.) * .28) * (1. - uNuit);
  // La touche du pinceau.
  return teinte * (1. + (fbm(vec2(atan(v.x, v.z) * 9., v.y * 26.)) - .47) * .07);
}
int familleEn(vec2 uv) { return int(textureLod(uT0, uv, 0.).a + .5); }
uniform highp sampler2DShadow uOmbreP;   // la profondeur du perso vue du soleil, au millimètre
uniform mat4 uVersOmbreP;
uniform float uOmbreFlou;   // cinq millimètres, à l'échelle de cette carte
uniform float uTextures;    // le jeu a ses murs peints : le look ne pose pas ses taches par-dessus
uniform float uPenombre;    // un gros pouvoir : la ville s'assombrit (le jeu l'a déjà fait sur le décor, pas sur le ciel du look)
/** La vraie ombre portée : 1 au soleil, 0 quand une mèche, la tête ou un habit est entre ce point et le soleil. Bord net. */
float ombrePortee(Px x) {
  vec3 p = x.p + x.n * .004;
  vec4 q = uVersOmbreP * vec4(p, 1.);
  vec3 c = q.xyz / q.w * .5 + .5;
  if (max(abs(c.x - .5), abs(c.y - .5)) > .5 || c.z > 1.) return 1.;
  c.z -= .0009;
  float somme = texture(uOmbreP, c);
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.39996, r = sqrt((float(i) + 1.) / 12.) * uOmbreFlou;
    somme += texture(uOmbreP, vec3(c.xy + vec2(cos(a), sin(a)) * r, c.z));
  }
  return smoothstep(.42, .58, somme / 13.);
}
/** La même ombre vue de plus loin : seules les grandes restent (la frange sur le front, la tête sur le cou, le haut sur la taille). */
float ombreLarge(Px x) {
  vec4 q = uVersOmbreP * vec4(x.p + x.n * .012, 1.);
  vec3 c = q.xyz / q.w * .5 + .5;
  if (max(abs(c.x - .5), abs(c.y - .5)) > .5 || c.z > 1.) return 1.;
  c.z -= .006;
  float somme = 0.;
  for (int i = 0; i < 24; i++) {
    float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 24.) * uOmbreFlou * 6.;
    somme += texture(uOmbreP, vec3(c.xy + vec2(cos(a), sin(a)) * r, c.z));
  }
  return smoothstep(.36, .62, somme / 24.);
}
#ifdef LAMPES_JEU
// Les lampes allumées de la scène, telles que le jeu les donne à sa nuit (nuit.frag).
uniform vec4 uLampesJeu[LAMPES_JEU];   // où elles sont, et jusqu'où elles portent
uniform vec3 uCouleursJeu[LAMPES_JEU], uVersJeu[LAMPES_JEU];
/** Ce que les lampes du jeu envoient en ce point : vers dit d'où ça vient, couleur leur teinte. Rend leur force. */
float lampesDuJeu(vec3 p, out vec3 vers, out vec3 couleur) {
  vec3 somme = vec3(0.), teinte = vec3(0.);
  float total = 0.;
  for (int i = 0; i < LAMPES_JEU; i++) {
    vec3 l = uLampesJeu[i].xyz - p;
    float d = length(l);
    if (d >= uLampesJeu[i].w) continue;
    l /= d;
    float portee = 1. - d / uLampesJeu[i].w;
    float dedans_ = dot(-l, uVersJeu[i]);
    // Les dernières sont les phares des voitures : un faisceau devant elles.
    float force = i < LAMPES_FIXES ? portee * portee * 42. / (6. + d * d * .46) * smoothstep(-.25, .45, dedans_) : portee * 9. / (4. + d * d * .035) * smoothstep(.8, .94, dedans_);
    float eclat_ = force * lum(uCouleursJeu[i]);
    somme += l * eclat_;
    teinte += uCouleursJeu[i] * force;
    total += eclat_;
  }
  vers = total > 0. ? normalize(somme) : vec3(0., 1., 0.);
  couleur = sqrt(teinte / max(max(teinte.r, max(teinte.g, teinte.b)), 1e-5));
  return total;
}
#endif
uniform float uAO;   // 1 : l'occlusion ambiante, les creux et les contacts
uniform float uPBR, uBruit, uGI;   // les effets à essayer : matières, grain calculé, lumière rebondie
uniform float uLeger;   // 1 : les effets les plus lourds prennent moins d'échantillons
uniform sampler2D uT3;             // le point au repos de chaque surface : le grain y reste accroché
uniform float uAOForce, uAOLarge, uPBRForce, uBruitForce, uBruitTaille, uGIForce;   // leurs curseurs
/** Ce qu'un grain de taille mètres garde de sa force à cette distance : plus petit qu'un point d'image, il s'efface au lieu de grouiller. */
float tient(Px x, float taille) { return 1. - smoothstep(taille * .35, taille * .9, x.dist * uMaille / uBruitTaille); }
/** Un bruit en volume : sur un mur comme au sol, des taches rondes et pas des coulures. */
float grain3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  float n = dot(i, vec3(1., 57., 113.));
  vec4 a = fract(sin(n + vec4(0., 1., 57., 58.)) * 43758.5453), b = fract(sin(n + vec4(113., 114., 170., 171.)) * 43758.5453);
  vec4 m = mix(a, b, f.z);
  return mix(mix(m.x, m.y, f.x), mix(m.z, m.w, f.x), f.y);
}
/** Bruit procédural : des taches et un grain sur le béton, une trame sur les tissus, des fibres dans les cheveux. */
vec3 grener(vec2 uv, Px x, vec3 c) {
  vec3 q = textureLod(uT3, uv, 0.).xyz / uBruitTaille;
  float g = 0.;
  if (x.fam == SOL || x.fam == MUR || x.fam == VILLE) {
    float taches = grain3(q * 1.3) * .6 + grain3(q * 4.1 + 3.) * .4;
    g = (smoothstep(.36, .66, taches) - .5) * .17 + (grain3(q * 28.) - .5) * .2 * tient(x, .05) + (step(.72, grain3(q * 11. + 7.)) * -.09) * tient(x, .1);
    // Des fissures fines sur le sol.
    if (x.fam == SOL) {
      float f = abs(bruit(q.xz * 1.7 + 1.4 * vec2(bruit(q.xz * 3.), bruit(q.xz * 3. + 5.))) - .5);
      g -= smoothstep(.012, .003, f) * smoothstep(.45, .62, bruit(q.xz * .6 + 9.)) * .24 * tient(x, .03);
    }
  } else if (x.fam == TISSU) {
    g = (grain3(q * 190.) - .5) * .3 * tient(x, .009) + (grain3(q * 26.) - .5) * .17;
  } else if (x.fam == CHEVEUX) {
    g = (bruit(vec2(atan(q.x, q.z) * 70., q.y * 9.)) - .5) * .22 * tient(x, .012);
  } else if (x.fam == PEAU) {
    g = (grain3(q * 45.) - .5) * .07;
  } else if (x.fam == ACCENT) {
    g = (grain3(q * 9.) - .5) * .12 - step(.7, grain3(q * 23.)) * .08 * tient(x, .04);
  }
  return c * max(1. + g * uBruitForce, 0.);
}
/**
 * Matières PBR, gardées en aplats : chaque matière renvoie la lumière à sa façon (rugosité, reflet du ciel et du sol,
 * éclat net du soleil ou du réverbère). Peau, cheveux, tissu mat, cuir, métal, verre, béton.
 */
vec3 matiere(vec2 uv, Px x, vec3 c) {
  float jour = 1. - uNuit;
  vec3 n = x.n, v = -x.vers;
  vec3 l = uSoleil, lumiere = vec3(1., .96, .88);
  float vu = x.perso ? ombrePortee(x) : smoothstep(.35, .65, x.vis), force = 1.;
  if (uScene < .5 && uNuit > .5) {
    vec3 vers = uLampe - vec3(0., .25, 0.) - x.p;
    float d = length(vers);
    l = vers / d;
    lumiere = vec3(1., .72, .42);
    force = smoothstep(-.02, .62, max(0., 1. - d / 6.8));
    vu = x.perso ? ombreLarge(x) : smoothstep(.35, .65, x.vis);
  }
  float nl = smoothstep(-.02, .06, dot(n, l)) * vu * force;
  float nv = clamp(dot(n, v), 0., 1.), nh = max(dot(n, normalize(l + v)), 0.), rasant_ = pow(1. - nv, 4.);
  vec3 r = reflect(x.vers, n);
  vec3 haut = mix(mix(vec3(.66, .83, .99), vec3(.16, .36, .85), smoothstep(0., .5, r.y)), mix(vec3(.2, .23, .47), vec3(.05, .07, .21), smoothstep(0., .5, r.y)), uNuit);
  vec3 bas = mix(vec3(.62, .57, .68), vec3(.12, .1, .2), uNuit);
  vec3 reflet = mix(bas, haut, smoothstep(-.12, .12, r.y));
  // rugosité, éclat, part de reflet, métal
  float rude = .8, eclat_ = .05, miroir = 0., metal = 0.;
  vec3 q = textureLod(uT3, uv, 0.).xyz;
  if (x.fam == PEAU) { rude = .55; eclat_ = .28; }
  else if (x.fam == CHEVEUX) {
    // L'anneau de lumière des cheveux, cassé mèche par mèche.
    vec3 t = normalize(x.p - uTete);
    float cran = (bruit(vec2(atan(t.x, t.z) * 24., 1.)) - .5) * .28;
    float anneau = smoothstep(.1, .06, abs(t.y - .52 + cran - v.y * .25));
    return c + anneau * lumiere * (.16 + c * .7) * (.35 + .65 * nl) * (1. - .5 * lum(c));
  }
  else if (x.fam == TISSU) {
    bool orange = chaud(x.clair), turquoise = x.clair.g > x.clair.r * 1.2, noir = lum(x.clair) < .24;
    if (turquoise) { rude = .18; eclat_ = .9; miroir = .55; metal = 1.; }
    else if (orange) { rude = .34; eclat_ = .75; miroir = .2; }
    else if (noir && x.p.y < .32) { rude = .28; eclat_ = .8; miroir = .34; }   // le cuir des chaussures
    else {
      // Tissu mat : pas d'éclat, un duvet de lumière sur les bords.
      return c + rasant_ * (haut * .55 + .1) * (.6 + .4 * jour);
    }
  }
  else if (x.fam == ACCENT) { rude = .22; eclat_ = .8; miroir = .4; metal = 1.; }
  else if (x.fam == FENETRE) { rude = .06; eclat_ = 1.; miroir = .8 * (1. - .75 * uNuit); }
  else if (x.fam == SOL) { rude = .7; eclat_ = .14; miroir = .1; }
  else if (x.fam == MUR || x.fam == VILLE) { rude = .85; eclat_ = .06; }
  // L'éclat : une tache au bord net, d'autant plus petite et forte que la matière est lisse.
  float seuil = cos(mix(.05, .55, rude));
  float tache = smoothstep(seuil - .006, seuil + .006, nh) * nl;
  vec3 teint = mix(vec3(1.), x.clair * 1.5 + .15, metal);
  float f = miroir * mix(mix(.12, .5, metal), 1., rasant_);
  if (x.fam == FENETRE) reflet += (bruit(vec2((x.p.x + x.p.z) * .9, x.p.y * .5 + 4.)) - .5) * .25;
  c = mix(c, reflet * teint, f);
  // Le métal est contrasté : sombre là où il ne renvoie rien.
  if (metal > .5) c *= mix(.72, 1.12, smoothstep(-.3, .5, r.y));
  return c + tache * lumiere * teint * eclat_ * (1. - .5 * lum(c));
}
/**
 * Illumination globale, en simplifié : la lumière rebondit. Le sol éclaire le dessous des choses, et chaque surface proche
 * renvoie un peu de sa couleur sur sa voisine.
 */
vec3 rebond(vec2 uv, Px x, vec3 c) {
  float jour = 1. - uNuit;
  float px = clamp(.9 / (x.dist * uMaille), 6., 240. * uEch);
  vec3 recu = vec3(0.);
  int n = uLeger > .5 ? 16 : 40;
  for (int i = 0; i < n; i++) {
    float f = (float(i) + .5) / float(n), a = float(i) * 2.39996;
    vec2 e = uv + vec2(cos(a), sin(a)) * px * f / uRes;
    vec4 a0 = textureLod(uT0, e, 0.), a2 = textureLod(uT2, e, 0.);
    int fam = int(a0.a + .5);
    if (fam == 0) continue;
    vec3 ou = mondeDe(e, textureLod(uProf, e, 0.).r), vers = ou - x.p;
    float d = length(vers);
    vers /= max(d, 1e-4);
    float recoit = max(dot(x.n, vers), 0.), envoie = max(dot(deplier(a2.xy), -vers), 0.);
    float allume = fam == ENSEIGNE || fam == ALLUMEE ? 1.6 : 0.;
    float eclaire_ = mix(smoothstep(0., .1, a2.z) * a2.w, .9 * max(0., 1. - distance(ou, uLampe) / 6.8), uNuit);
    recu += a0.rgb * (eclaire_ + allume) * recoit * envoie / (1. + d * d * 3.) * smoothstep(.02, .08, d);
  }
  recu /= float(n);
  // Le rebond du sol du toit, clair le jour, chaud sous le réverbère la nuit.
  float sous = (.55 - .45 * x.n.y) * exp(-max(x.p.y, 0.) / 1.4) * (x.fam == SOL ? 0. : 1.);
  vec3 sol = mix(vec3(1., .86, .74), vec3(1., .62, .38) * max(0., 1. - distance(x.p, uLampe) / 7.5) + vec3(.06, .07, .16), uNuit);
  vec3 ajoute = sol * sous * mix(.5, .7, uNuit) + recu * 6.;
  // Il se voit dans les ombres, pas sur ce qui est déjà en plein soleil. Un noir reste noir.
  return c + c * ajoute * (1. - .9 * smoothstep(.3, .8, lum(c))) + recu * .3 * smoothstep(.1, .3, lum(c)) * (1. - smoothstep(.4, .75, lum(c)));
}
/** De combien ce qui est à moins de rayon mètres cache le ciel à ce point. Un tirage fixe : pas de grain qui grouille. */
float bouche(vec2 uv, Px x, float rayon) {
  float px = clamp(rayon / (x.dist * uMaille), 3., 110. * uEch), somme = 0.;
  int n = uLeger > .5 ? 20 : 48;
  for (int i = 0; i < n; i++) {
    float f = (float(i) + .5) / float(n), a = float(i) * 2.39996;
    vec2 e = uv + vec2(cos(a), sin(a)) * px * sqrt(f) / uRes;
    vec3 v = mondeDe(e, textureLod(uProf, e, 0.).r) - x.p;
    float l = length(v);
    somme += max(dot(x.n, v / max(l, 1e-4)) - .16, 0.) * (1. - smoothstep(rayon * .7, rayon * 1.3, l));
  }
  return somme / float(n);
}
#ifdef OMBRES_PAGE
// Les ombres à essayer sur le toit d'essai : projetées depuis la tête du réverbère, et douces (nettes au contact,
// floues en s'éloignant de ce qui les porte).
uniform float uOmbresLampe, uDouces, uDouceur, uFlaque;
uniform highp sampler2DShadow uOmbreS, uOmbreL;   // la profondeur vue du soleil, et vue de la lampe
uniform sampler2D uDistS, uDistL;                  // les mêmes distances, à lire telles quelles
uniform mat4 uVersSoleil, uVersLampeM;
#define VUE_LAMPE 2.747   // la tangente de la demi-ouverture de la lampe (140 degrés)
vec2 enDisque(int i, int n) {
  float f = sqrt((float(i) + .5) / float(n)), a = float(i) * 2.39996;
  return vec2(cos(a), sin(a)) * f;
}
/** 1 si le soleil (ou la lune) voit ce point, avec une pénombre qui s'élargit loin de ce qui cache. */
float ombreSoleil(Px x) {
  vec4 q = uVersSoleil * vec4(x.p + x.n * .025, 1.);
  vec3 c = q.xyz / q.w * .5 + .5;
  if (max(abs(c.x - .5), abs(c.y - .5)) > .5 || c.z > 1.) return 1.;
  float metres = 39.9, parMetre = 1. / 18., angle = .04 * uDouceur;
  float somme = 0., n = 0., cherche = max(.3 * uDouceur, .03) * parMetre;
  int nc = uLeger > .5 ? 10 : 24, nf = uLeger > .5 ? 16 : 48;
  for (int i = 0; i < nc; i++) {
    float v = textureLod(uDistS, c.xy + enDisque(i, nc) * cherche, 0.).r;
    if (v > 0. && v < c.z - .0012) { somme += v; n += 1.; }
  }
  if (n < .5) return 1.;
  float rayon = max((c.z - somme / n) * metres * angle * parMetre, .7 / 2048.), vu = 0.;
  for (int i = 0; i < nf; i++) vu += texture(uOmbreS, vec3(c.xy + enDisque(i, nf) * rayon, c.z - .0008));
  return vu / float(nf);
}
/** 1 si la lampe voit ce point : son ombre part d'elle, s'écarte et s'allonge avec la distance. */
float ombreLampe(Px x) {
  vec4 q = uVersLampeM * vec4(x.p + x.n * .025, 1.);
  if (q.w <= 0.) return 1.;
  vec3 c = q.xyz / q.w * .5 + .5;
  if (max(abs(c.x - .5), abs(c.y - .5)) > .5 || c.z > 1.) return 1.;
  float parMetre = 1. / (2. * q.w * VUE_LAMPE), net = 1. / 1024., rayon = net;
  float z = c.z - .0007;
  if (uDouces > .5) {
    float taille = .12 * uDouceur, somme = 0., n = 0., cherche = max(taille * 1.8 * parMetre, net);
    int nc = uLeger > .5 ? 10 : 24;
    for (int i = 0; i < nc; i++) {
      float v = textureLod(uDistL, c.xy + enDisque(i, nc) * cherche, 0.).r;
      if (v > 0. && v < q.w - .06) { somme += v; n += 1.; }
    }
    if (n < .5) return 1.;
    float cache = somme / n;
    rayon = clamp(taille * (q.w - cache) / cache * parMetre, net, .03);
  }
  float vu = 0.;
  int nf = uLeger > .5 ? 20 : 64;
  for (int i = 0; i < nf; i++) vu += texture(uOmbreL, vec3(c.xy + enDisque(i, nf) * rayon, z));
  return vu / float(nf);
}
uniform float uFenetres, uFenForce, uFenPortee;
/** La couleur de la fenêtre dont le milieu est en m, à la case cas du mur numéro num, ou rien si elle est éteinte. */
vec3 fenetreEn(vec3 m, vec2 cas, float num) {
  vec2 k_ = floor(vec2(m.x + m.z, m.y) / vec2(2.1, 3.));
  if (hacher(cas + num) <= .68 && hacher(k_ + 13.) <= .66) return vec3(0.);
  float k = hacher(k_);
  return k < .62 ? vec3(1., .8, .42) : k < .82 ? vec3(.5, .88, 1.) : vec3(1., .5, .76);
}
/**
 * La lumière des fenêtres voisines sur une façade : la même loi que le réverbère, sans palier, avec la couleur de chacune.
 * Les fenêtres sont posées en grille (matieres.js) : on retrouve les neuf qui entourent le point.
 */
vec3 lueurFenetres(Px x) {
  if (abs(x.n.y) > .5) return vec3(0.);
  bool enZ = abs(x.n.x) > .5;
  float le = enZ ? x.p.z : x.p.x, penche = enZ ? x.n.x : x.n.z, etire = 1. / max(abs(penche), .5);
  // Le bandeau noir en haut d'un immeuble porte le numéro d'après : ses fenêtres sont celles du dessous.
  float num = x.num - (distance(x.clair, vec3(.204, .18, .267)) < .03 ? 1. : 0.);
  vec2 ici = floor(vec2(le, x.p.y) / vec2(2.1, 3.));
  vec3 somme = vec3(0.);
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
    vec2 cas = ici + vec2(i, j), milieu = (cas + .5) * vec2(2.1, 3.);
    vec2 ecart = max(abs(vec2(le, x.p.y) - milieu) - vec2(.58, .95), 0.) * vec2(etire, 1.);
    float a = max(0., 1. - length(ecart) / uFenPortee);
    if (a <= 0.) continue;
    float autre = (enZ ? x.p.x : x.p.z) - (enZ ? x.n.z : x.n.x) * (milieu.x - le) / penche;
    vec3 m = enZ ? vec3(autre, milieu.y, milieu.x) : vec3(milieu.x, milieu.y, autre);
    vec3 c = fenetreEn(m, cas, num);
    somme += c * c * a * a;   // au carré : sa teinte reste franche sur le mur au lieu de le blanchir
  }
  // Plusieurs fenêtres voisines s'ajoutent sans que le mur ne vire au clair.
  return somme / (1. + .7 * lum(somme));
}
/** La flaque de la lampe : une lumière qui baisse sans palier, jusqu'à s'éteindre en douceur. */
float flaque(Px x) {
  vec3 l = uLampe - vec3(0., .25, 0.) - x.p;
  float d = length(l), a = max(0., 1. - d / (6.8 * uFlaque));
  return .87 * smoothstep(0., .47, a) * smoothstep(-.04, .28, dot(x.n, l / d));
}
#endif
/** La lisière éclairée : le bord d'une forme, du côté sens de l'écran, sur large mètres. Nette, d'une largeur égale, comme un contre-jour dessiné. */
float lisiere(vec2 uv, Px x, vec2 sens, float large) {
  float px = clamp(large / (x.dist * uMaille), 1.6 * uEch, 15. * uEch);
  vec2 e = uv + sens * px / uRes;
  if (familleEn(e) == 0) return 1.;
  return step(.14, distanceDe(textureLod(uProf, e, 0.).r) - x.dist);
}
/** La lumière d'une lampe : deux paliers francs, seulement sur ce qui lui fait face. */
vec3 lampe(Px x, vec3 ou, vec3 couleur, float portee) {
  vec3 l = ou - x.p;
  float d = length(l), a = max(0., 1. - d / portee);
  float face = smoothstep(-.02, .03, dot(x.n, l / d));
  return couleur * face * (smoothstep(.02, .06, a) * .22 + smoothstep(.2, .25, a) * .3 + smoothstep(.5, .56, a) * .35);
}
/** La seule lampe du toit d'essai : le réverbère posé dans le décor (decor.js). Sa lumière part de sous sa tête, et ce qui la cache fait de l'ombre. */
vec3 lampes(Px x) { return lampe(x, uLampe - vec3(0., .25, 0.), vec3(1., .72, .42), 6.8) * smoothstep(.35, .65, x.vis); }
/** D'où vient le soleil sur l'écran : de ce côté, l'air se charge de lumière. */
float rayon(vec2 uv) {
  vec4 q = uVP * vec4(uOeil + uSoleil * 60., 1.);
  vec2 ou = q.w > 0. ? clamp(q.xy / q.w * .5 + .5, vec2(-.15), vec2(1.15)) : vec2(dot(uSoleil, uDroite) > 0. ? 1.05 : -.05, 1.05);
  vec2 large = vec2(uRes.x / uRes.y, 1.);
  return smoothstep(1.35, .05, distance(uv * large, ou * large));
}
/**
 * Un effet : la lumière d'un coup, d'une explosion, d'un pouvoir. Le jeu la marque dans le tampon de contour : famille 198,
 * ou numéro 60 dans les familles 203 et 211. Tout nouvel effet qui écrit « numéro 60, famille 203 » est reconnu.
 */
bool effet(vec2 uv) {
  if (uScene < .5) return false;
  float k = textureLod(uT1, uv, 0.).a, f = floor(k / 512.), n = floor(mod(k, 512.) / 2.);
  return f == 198. || (n == 60. && (f == 203. || f == 211.));
}
bool presDUnEffet(vec2 uv, float loin) {
  for (int i = 0; i < 8; i++) {
    float a = float(i) * .785398;
    if (effet(uv + vec2(cos(a), sin(a)) * loin / uRes)) return true;
  }
  return false;
}
vec4 look(vec2 uv) {
  Px x = lire(uv);
  vec2 pix = uv * uRes;
  vec3 teinte;
  float eclat = 0.;
  float jour = 1. - uNuit;
  // Un effet n'a ni ombre ni trait noir : sa couleur franche, un très fin liseré de la même teinte, et il rayonne.
  if (effet(uv)) {
    float large = max(1.6, 2.2 * uEch), dedans = 1.;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * .785398;
      if (!effet(uv + vec2(cos(a), sin(a)) * large / uRes)) dedans = 0.;
    }
    float famille = floor(x.num / 512.);
    float vif = max(x.clair.r, max(x.clair.g, x.clair.b)), pale = vif - min(x.clair.r, min(x.clair.g, x.clair.b));
    // La fumée et la poussière des explosions ne sont pas de la lumière : leurs gris, un bord doux dans le même gris, ni
    // liseré de feu ni halo. L'explosion voisine les teinte par sa lueur.
    if (famille > 199. && vif < .8 && pale < .23) return vec4(max(x.clair, vec3(.27, .22, .26)), 0.);
    vec3 c = saturer(x.clair, 1.2);
    // Le jeu cerne certains effets d'encre noire : ici, ce cerne prend la couleur de l'effet.
    if (lum(x.clair) < .13) c = famille < 199. ? vec3(.62, .46, .99) : vec3(.93, .3, .08);
    return vec4(mix(saturer(c, 1.8) * vec3(1., .84, .8), c, dedans), mix(.42, .22, dedans));
  }
  // Le côté de l'écran d'où vient la lumière : la lisière la suit.
  vec3 haut = normalize(cross(uDroite, uAvant));
  float cote = dot(uSoleil, uDroite) >= -.15 ? 1. : -1.;
  vec2 sens = normalize(vec2(cote, .55 + .5 * max(0., dot(uSoleil, haut))));
#ifdef OMBRES_PAGE
  if (uOmbresLampe > .5 && x.perso && uNuit > .5) {
    vec3 vl = normalize(uLampe - x.p);
    sens = normalize(vec2(dot(vl, uDroite) >= -.15 ? 1. : -1., .55 + .5 * max(0., dot(vl, haut))));
  }
#endif
  // Sur le toit, la nuit, un perso est éclairé par les lampes de la scène : leur côté, leur force, leur teinte.
  vec3 versLampe = vec3(0., 1., 0.), couleurLampe = vec3(1.);
  float sousLampe = 0.;
#ifdef LAMPES_JEU
  if (x.perso && uNuit > 0.) {
    sousLampe = smoothstep(.03, .6, lampesDuJeu(x.p, versLampe, couleurLampe));
    sens = normalize(mix(sens, normalize(vec2(dot(versLampe, uDroite), dot(versLampe, haut)) + vec2(0., .15)), uNuit));
  }
#endif
  if (x.fam == 0) {
    teinte = ciel(x.vers, eclat);
    teinte = mix(teinte, teinte * mix(vec3(.2, .17, .42), vec3(.3, .27, .6), lum(teinte)), uPenombre * mix(1., .65, uNuit));
  }
  else if (x.perso) {
    // Ses yeux et ses traits dessinés ne brillent pas tout seuls la nuit.
    if (x.fam == DESSIN) teinte = x.clair * mix(vec3(1.), vec3(.62, .64, .82) + vec3(.3, .2, .1) * smoothstep(-.02, .62, max(0., 1. - distance(x.p, uLampe) / 6.8)), uNuit * (1. - uScene));
    else {
      if (uScene > .5) {
        // Sur le toit, on part de l'image du jeu (ses couleurs, sa nuit, sa pluie) et on y pose une lumière franche.
        float cf = smoothstep(-.01, .01, x.s);
        // La nuit, le jeu a déjà posé ses lampes et leurs ombres : on creuse le même partage. Le côté tourné vers elles monte
        // et chauffe, l'autre tombe dans le bleu sombre, d'autant plus que la lampe est proche.
        float face = smoothstep(-.06, .14, dot(x.n, versLampe));
        // Là où aucune lampe ne porte, c'est la lune : son côté, et ses ombres.
        float portee_ = x.s > 0. ? ombrePortee(x) : 1.;
        vec3 lune = mix(vec3(.7, .76, 1.08), vec3(1.18, 1.14, 1.18), cf) * mix(vec3(.72, .62, .72), vec3(1.), portee_);
        vec3 nuitC = mix(lune, mix(vec3(.46, .5, .88), mix(vec3(1.), couleurLampe, .45) * 1.34, face), sousLampe);
        vec3 jourC = mix(vec3(.64, .57, .86), vec3(1.15, 1.13, 1.11), cf) * mix(vec3(.72, .62, .72), vec3(1.), portee_);
        teinte = saturer(x.clair, 1.12) * mix(nuitC, jourC, jour);
        // Les clairs sous la lampe gardent leur couleur au lieu de virer au blanc.
        teinte /= 1. + max(0., lum(teinte) - .68) * .8 * uNuit;
        // L'encre et les noirs restent noirs, même du côté de la lumière.
        teinte = mix(teinte, min(teinte, x.clair), smoothstep(.26, .12, lum(x.clair)));
      } else {
        // Une ombre au bord net : la surface qui se détourne du soleil, et ce qui le cache. Ses deux couleurs sont les siennes,
        // poussées : le côté au soleil chaud, l'ombre froide et profonde. Un noir reste noir.
        float seuil = x.fam == PEAU ? -.08 : x.fam == CHEVEUX ? -.12 : .14;
        float t = smoothstep(seuil - .008, seuil + .008, x.s) * ombrePortee(x);
        vec3 clair = saturer(x.clair * (x.fam == TISSU ? vec3(1.2, 1.2, 1.21) : vec3(1.03, 1.03, 1.03)), 1.14);
        vec3 ombre = saturer(x.ombre * (x.fam == CHEVEUX ? vec3(.84, .7, .76) : x.fam == PEAU ? vec3(.93, .8, .88) : vec3(.6, .56, .86)), 1.14);
        teinte = mix(ombre, clair, t);
        teinte *= mix(.86, 1.07, smoothstep(0., 1.5, x.p.y - uCentre.y));
        // La nuit, il est éclairé comme le décor : le ciel bleu sombre partout, et le réverbère, depuis sa vraie place.
        if (uNuit > 0.) {
          vec3 vers = uLampe - vec3(0., .25, 0.) - x.p;
          float loin = length(vers);
          vers /= loin;
          // Les cheveux et le visage prennent la forme de la tête entière : une grande ombre, pas une par mèche.
          vec3 n = x.n;
          if (x.fam == CHEVEUX || (x.fam == PEAU && distance(x.p, uTete) < .3)) n = normalize(mix(x.n, normalize(x.p - uTete), x.fam == CHEVEUX ? .7 : .62));
          float niveau = smoothstep(-.02, .62, max(0., 1. - loin / 6.8));
          float face = smoothstep(-.03, .1, dot(n, vers));
          // Sur le visage, la frange pose une ombre sans avaler les yeux.
          float eclaire_ = face > 0. ? face * mix(1., ombreLarge(x), x.fam == PEAU && distance(x.p, uTete) < .3 ? .35 : 1.) : 0.;
          vec3 ciel_ = mix(vec3(.19, .21, .47), vec3(.32, .38, .68), smoothstep(-.6, .8, n.y));
          if (x.fam == PEAU || x.fam == CHEVEUX) ciel_ *= vec3(1.18, 1.1, 1.04);
          vec3 cle = vec3(1., .77, .52) * niveau * eclaire_ * 1.05;
          vec3 nuit = x.clair * ciel_ + saturer(x.clair, 1.1) * cle;
          // Les cheveux clairs sous la lampe gardent leur blond au lieu de virer au blanc.
          nuit /= 1. + max(0., lum(nuit) - .62) * .9;
          teinte = mix(teinte, nuit, uNuit);
        }
      }
      // La lisière : chaude et large au soleil, deux couleurs la nuit (le froid du ciel d'un côté, les lampes de l'autre).
      // Ce qui est plus fin que la lisière (un filament d'encre) n'en reçoit pas : il deviendrait clair d'un bord à l'autre.
      float bord = lisiere(uv, x, sens, mix(.018, .022, uNuit)) * (1. - lisiere(uv, x, -sens, .018));
      vec3 lumiere = mix(vec3(1., .97, .93), vec3(.45, .72, 1.), uNuit);
      // La nuit, sur le toit d'essai, le contre-jour vient de la lampe (chaud, et faible loin d'elle), le bleu du ciel est de l'autre côté.
      if (uScene > .5) lumiere = mix(vec3(1., .97, .93), mix(vec3(.45, .72, 1.), couleurLampe * 1.25, sousLampe), uNuit);
      else lumiere = mix(vec3(1., .97, .93), vec3(1., .74, .46) * 1.3 * smoothstep(-.02, .62, max(0., 1. - distance(x.p, uLampe) / 6.8)), uNuit);
      teinte += bord * lumiere * (.035 + x.clair * mix(.6, .6, uNuit)) * (1. - .55 * lum(teinte));
      float autre = lisiere(uv, x, vec2(-sens.x, sens.y * .3), .011) * (1. - bord);
      teinte += autre * mix(vec3(.55, .62, 1.) * .22, mix(vec3(.4, .55, 1.) * .14, vec3(.5, .45, 1.) * .14, uScene), uNuit) * (.1 + x.clair);
      eclat = (bord * .3) * jour;
    }
  } else {
    float vive = max(x.clair.r, max(x.clair.g, x.clair.b));
    vec3 an = abs(x.n);
    vec2 st = an.y > .6 ? x.p.xz : (an.x > an.z ? x.p.zy : x.p.xy);
    float tache = fbm(st * vec2(.8, 1.2) + 1.6 * vec2(fbm(st * 2.3), fbm(st * 2.3 + 7.)));
    // Une nappe de lumière sur le milieu de la scène, plus sombre vers les bords : l'oeil va à l'action.
    float nappe = smoothstep(17., 3., length(x.p.xz - uCentre.xz));
    if (uScene > .5) {
      teinte = saturer(x.clair, 1.14);
      // Le jour, chaque face est franchement au soleil ou à l'ombre.
      float au = smoothstep(-.015, .015, x.s);
      teinte *= mix(vec3(1.), mix(vec3(.6, .66, .91), vec3(1.01, 1.01, 1.01), au), jour);
      teinte += (1. - teinte) * .2 * au * jour * (1. - uPenombre) * smoothstep(.2, .55, lum(x.clair));
      teinte *= mix(1., mix(.82, 1.03, nappe), jour);
      // La nuit, les lampadaires du jeu font la lumière : on la garde entière et on l'écarte du reste. Ce qu'une lampe
      // atteint monte et chauffe, ce qu'elle n'atteint pas part vers le bleu. Rien n'est écrasé.
      float l = lum(x.clair);
      float eclaire_ = smoothstep(.2, .62, l);
      vec3 creuse = teinte * mix(vec3(.8, .84, 1.14), vec3(1.08, 1., .88), eclaire_);
      // La lune sépare les faces des murs.
      creuse *= mix(vec3(.9, .91, 1.), vec3(1.02, 1.02, 1.03), au);
      // Les très clairs sont retenus : la lumière se lit sans que le sol ou les voitures tournent au blanc.
      creuse /= 1. + max(0., lum(creuse) - .7) * .7;
      // Seules les vraies sources débordent : ce que le jeu marque comme allumé.
      float source = x.fam == ENSEIGNE || x.fam == ALLUMEE ? 1. : 0.;
      vec3 flambe = mix(creuse, saturer(teinte, 1.4) * 1.14, source);
      teinte = mix(teinte, flambe, uNuit);
      eclat = source * smoothstep(.55, .9, l) * .3 * uNuit;
    } else {
      float t = smoothstep(-.012, .012, x.s) * smoothstep(.4, .6, x.vis);
#ifdef OMBRES_PAGE
      if (uDouces > .5) t = smoothstep(-.012, .012, x.s) * ombreSoleil(x);
#endif
      vec3 clair = saturer(x.clair * vec3(.9, .915, .93), 1.18);
      vec3 ombre = saturer(x.ombre * vec3(.66, .7, .9), 1.02);
      vec3 jourT = mix(ombre, clair, t) * mix(.78, 1.03, nappe);
      // La nuit : bleu profond sous la lune, et les lampes qui posent leurs couleurs.
      vec3 nuitT = x.clair * mix(vec3(.07, .08, .23), vec3(.15, .2, .46), t) + saturer(x.clair, 1.2) * lampes(x) * .55;
#ifdef OMBRES_PAGE
      if (uOmbresLampe > .5 && uNuit > 0.) {
        // Sous la lampe c'est elle qui fait les ombres : celle de la lune s'y efface, et reprend hors de la flaque.
        float f = flaque(x), sous = smoothstep(0., .6, f);
        nuitT = x.clair * mix(vec3(.07, .08, .23), vec3(.15, .2, .46), mix(t, .55, sous));
        if (f > 0.) nuitT += saturer(x.clair, 1.2) * vec3(1., .72, .42) * f * ombreLampe(x) * .82;
      }
#endif
      teinte = mix(jourT, nuitT, uNuit);
      // Ce qui éclaire tout seul : la tête du réverbère et les fenêtres allumées. L'enseigne n'a que la légère lueur du jeu.
      if (x.fam == ENSEIGNE) { teinte = mix(teinte, x.clair * .9, .7 * uNuit); eclat = .1 * uNuit; }
      if (distance(x.p, uLampe) < .35) { if (x.fam == ALLUMEE) { teinte = mix(teinte, vec3(1., .9, .66), uNuit); eclat = .9 * uNuit; } }
      else if (x.fam == ALLUMEE || x.fam == FENETRE) {
        vec2 case_ = floor(vec2(x.p.x + x.p.z, x.p.y) / vec2(2.1, 3.));
        float h = hacher(case_ + 13.), k = hacher(case_);
        if (x.fam == ALLUMEE || h > .66) {
          teinte = mix(teinte, k < .62 ? vec3(1., .8, .42) : k < .82 ? vec3(.5, .88, 1.) : vec3(1., .5, .76), uNuit);
          eclat = max(eclat, .45 * uNuit);
        }
      }
    }
#ifdef OMBRES_PAGE
    // Les fenêtres éclairent leur façade. Celles qui sont allumées brillent déjà : elles n'en reçoivent pas.
    if (uFenetres > .5 && uNuit > 0. && uScene < .5 && (x.fam == VILLE || (x.fam == FENETRE && eclat == 0.)))
      teinte += (x.clair * .9 + .06) * lueurFenetres(x) * .24 * uFenForce * uNuit;
#endif
    float peint = smoothstep(.53, .57, tache) * .03 - smoothstep(.43, .39, tache) * .05;
    teinte *= 1. + (1. - uTextures) * peint * mix(1., .5, smoothstep(15., 60., x.dist)) * (an.y > .6 ? mix(.8, .35, uNuit) : 1.);
    teinte = mix(teinte, mix(vec3(.64, .79, .98), vec3(.09, .11, .3), uNuit), smoothstep(26., 120., x.dist) * mix(.66, .4, uNuit));
  }
  // Les effets à essayer sur la surface : son grain, sa matière, puis la lumière qui rebondit.
  if (x.fam != 0 && x.fam != DESSIN && x.fam != ENSEIGNE && x.fam != ALLUMEE) {
    if (uBruit > .5) teinte = grener(uv, x, teinte);
    if (uPBR > .5) teinte = max(mix(teinte, matiere(uv, x, teinte), uPBRForce), 0.);
    if (uGI > .5) teinte = mix(teinte, rebond(uv, x, teinte), uGIForce);
  }
  // L'occlusion ambiante, à la manière d'un dessin : un aplat teinté, net mais léger. Le serré pour le menton, la cape et les
  // plis, le large pour le contact des pieds et le bas des murs. Ni sur les yeux, ni sur ce qui éclaire, ni au loin.
  if (uAO > .5 && x.fam != 0 && x.fam != DESSIN && x.fam != ENSEIGNE && x.fam != ALLUMEE && x.dist < 40.) {
    float serre = smoothstep(.07, .13, bouche(uv, x, .14 * uAOLarge));
    float large = smoothstep(.01, .2, bouche(uv, x, .34 * uAOLarge));
    float ombre_ = max(serre * (x.fam == CHEVEUX ? .35 : 1.), large * (x.perso ? .6 : 1.)) * (1. - smoothstep(25., 40., x.dist));
    teinte *= max(mix(vec3(1.), mix(vec3(.66, .6, .82), vec3(.6, .6, .86), uNuit), ombre_ * uAOForce), 0.);
  }
  // La lumière du soleil qui baigne son côté de l'image : on multiplie, un noir reste noir.
  if (x.fam != 0) {
    teinte *= 1. + rayon(uv) * jour * vec3(.055, .052, .048);
    // Le blanc en plein soleil déborde un peu.
    if (!x.perso) eclat = max(eclat, smoothstep(.96, 1.08, lum(teinte)) * .1 * jour);
  }
  // Les effets (éclairs, éclats) débordent de lumière.
  // Le trait : fin, presque noir sur les persos ; à l'intérieur des cheveux, à peine. Le fond, lui, n'a pas de noir.
  float dedans = 0.;
  if (x.fam == CHEVEUX) {
    float r = 5. * uEch;
    dedans = float(familleEn(uv + vec2(r, 0.) / uRes) == CHEVEUX && familleEn(uv - vec2(r, 0.) / uRes) == CHEVEUX
      && familleEn(uv + vec2(0., r) / uRes) == CHEVEUX && familleEn(uv - vec2(0., r) / uRes) == CHEVEUX);
  }
  // Le trait des captures : fin, de la couleur de ce qu'il cerne, discret sur le décor et absent au loin.
  float demi = (x.perso ? mix(.72, .5, smoothstep(5., 18., x.dist)) * mix(1., .6, dedans) : mix(.55, .35, smoothstep(6., 35., x.dist))) * uTrait * uEch;
  float c = contour(uv, demi);
  if (c > 0. && presDUnEffet(uv, demi + 2.)) c = 0.;
  vec3 trait = x.perso ? saturer(teinte, 1.3) * vec3(.38, .28, .36) : teinte * vec3(.56, .58, .8);
  float force = x.perso ? mix(.92, .65, dedans) : mix(.75, 0., smoothstep(14., 55., x.dist));
  // Au soleil, le haut des murs accroche un filet clair.
  if (!x.perso && x.fam == MUR) teinte = mix(teinte, vec3(.99, .99, .98), lisiere(uv, x, vec2(0., 1.), .05) * .4 * jour * (1. - uPenombre) * (1. - smoothstep(20., 60., x.dist)));
  teinte = mix(teinte, trait, c * force);
  return vec4(teinte, eclat);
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

/**
 * L'heure du jour, de 0 à 24. `azimut` : de combien le soleil a tourné depuis 10 h, en degrés ; `hauteur` en radians
 * (la nuit, c'est la lune) ; `nuit` de 0 à 1 ; `dore` : la lumière rasante du matin et du soir.
 */
export function lHeure(h) {
  const doux = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
  const soleil = Math.max(0, Math.sin((Math.PI * (h - 6)) / 13))
  const nuit = h < 12 ? 1 - doux(5, 7.5, h) : doux(18, 20.5, h)
  return {
    nuit,
    dore: (1 - nuit) * (1 - doux(0.15, 0.65, soleil)),
    azimut: (1 - nuit) * (h - 10) * 14,
    hauteur: Math.max(0.14, soleil) * (1 - nuit) + 0.8 * nuit,
    texte: `${Math.floor(h)} h ${String(Math.round((h % 1) * 60)).padStart(2, '0')}`,
  }
}

/** Ce qui se fait sur l'image déjà dessinée. */
export const APRES = /* glsl */ `
in vec2 vUv;
out vec4 sortie;
uniform sampler2D uImage, uHalo1, uHalo2, uHalo3;
uniform float uRayonne;   // ce qui brille éclaire aussi ce qui est autour
uniform float uNuitApres; // la nuit, pas de voile ajouté : les noirs restent noirs
uniform vec2 uRes;
uniform float uMode, uEch;
uniform sampler2D uT0, uProf;
uniform mat4 uInvVP;
uniform vec3 uOeil;
uniform float uDore, uSombre, uCielSombre;   // l'heure : lumière du soir, nuit à poser sur le perso et le décor, ciel à éteindre
// Les effets à essayer, chacun avec son interrupteur.
uniform float uTone, uEtalonne, uDebord;
uniform sampler2D uDebord1, uDebord2;
uniform float uBrume, uNet, uFoyer, uTemps, uLeger;
// Les curseurs des effets.
uniform float uToneForce, uToneSeuil, uToneExpo, uEtChaud, uEtSatu, uEtContr, uDebordForce;
uniform float uBrumeDens, uBrumeHaut, uBrumeDe, uBrumeLampe, uNetZone;
uniform sampler2D uNet1, uNet2;
uniform vec2 uPlans;
uniform vec3 uLampe;

/** De 0 (net) à 1 : de combien un point est flou quand l'objectif fait le point sur le perso. */
float flouEn(vec2 uv) {
  float d = textureLod(uProf, uv, 0.).r, dist = uPlans.x * uPlans.y / (uPlans.y - d * (uPlans.y - uPlans.x));
  return clamp(abs(dist - uFoyer) / (uFoyer * 1.7) - uNetZone, 0., 1.);
}
/**
 * Profondeur de champ : ce qui est loin du perso, devant ou derrière, se fond dans deux images floutées en continu (un peu,
 * puis beaucoup). Ce qui est net n'y pèse presque rien : le perso ne bave pas sur le fond.
 */
vec3 objectif(vec3 c) {
  float ici = flouEn(vUv);
  if (ici < .005) return c;
  vec3 brut = textureLod(uImage, vUv, 0.).rgb;
  vec4 a = textureLod(uNet1, vUv, 0.), b = textureLod(uNet2, vUv, 0.);
  vec3 peu = a.rgb / max(a.a, 1e-4), tres = b.rgb / max(b.a, 1e-4);
  vec3 flou = ici < .5 ? mix(brut, peu, ici * 2.) : mix(peu, tres, ici * 2. - 1.);
  return flou + (c - brut);
}
float grainAir(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.5); }
float bouffee(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(mix(grainAir(i), grainAir(i + vec3(1, 0, 0)), f.x), mix(grainAir(i + vec3(0, 1, 0)), grainAir(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(grainAir(i + vec3(0, 0, 1)), grainAir(i + vec3(1, 0, 1)), f.x), mix(grainAir(i + vec3(0, 1, 1)), grainAir(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
/** Brouillard en volume : une nappe qui traîne au ras du toit et dérive, et la nuit le cône de lumière du réverbère dans l'air. */
vec3 brumer(vec3 c) {
  float d = textureLod(uProf, vUv, 0.).r;
  vec4 w = uInvVP * vec4(vUv * 2. - 1., min(d, .99999) * 2. - 1., 1.);
  vec3 v = w.xyz / w.w - uOeil;
  float loin = length(v);
  v /= loin;
  int n = uLeger > .5 ? 12 : 24;
  float nuit = uNuitApres, bout = min(loin, 48.), debut = min(uBrumeDe, bout), pas = (bout - debut) / float(n), epais = 0.;
  for (int i = 0; i < n; i++) {
    vec3 q = uOeil + v * (debut + (float(i) + .5) * pas);
    float nappe = exp(-max(q.y, 0.) / (.95 * uBrumeHaut));
    if (nappe > .02) epais += nappe * smoothstep(.38, .68, bouffee(q * vec3(.55, 1.3, .55) + vec3(uTemps * .22, 0., uTemps * .1))) * pas;
  }
  float voile = 1. - exp(-(epais * mix(.11, .22, nuit) + max(loin - debut, 0.) * mix(.006, .009, nuit) * step(d, .99999)) * uBrumeDens);
  c = mix(c, mix(vec3(.76, .84, .99), vec3(.2, .21, .44), nuit), voile * .85);
  if (nuit > 0.) {
    vec3 tete = uLampe - vec3(0., .22, 0.), o = uOeil - tete;
    // Le rayon ne compte que dans la boule éclairée autour de la lampe.
    float b = dot(o, v), delta = b * b - dot(o, o) + 30.;
    if (delta > 0.) {
      float de = max(-b - sqrt(delta), 0.), a = min(-b + sqrt(delta), loin);
      if (a > de) {
        float p2 = (a - de) / float(n + n / 6), lueur = 0.;
        for (int i = 0; i < n + n / 6; i++) {
          vec3 q = o + v * (de + (float(i) + .5) * p2);
          float l = length(q);
          lueur += smoothstep(.72, .9, -q.y / max(l, 1e-3)) / (1. + l * l * .3) * (.75 + .5 * bouffee(q * 1.6 + vec3(0., uTemps * .25, 0.))) * p2;
        }
        c += (1. - c) * vec3(1., .7, .38) * min(lueur * .42 * uBrumeLampe, .85) * nuit;
      }
    }
  }
  return c;
}

/** Tone mapping : sous le seuil rien ne bouge, au-dessus les très clairs sont repliés au lieu d'être coupés au blanc. */
vec3 courbe(vec3 c) {
  vec3 e = c * uToneExpo;
  float m = max(e.r, max(e.g, e.b)), reste = 1. - uToneSeuil;
  if (m > uToneSeuil) e *= (uToneSeuil + reste * (1. - exp(-(m - uToneSeuil) / reste))) / m;
  return mix(c, e, uToneForce);
}
/** Étalonnage : ombres froides, lumières chaudes, un peu plus de contraste et de couleur. Un noir reste noir. */
vec3 etalonner(vec3 c) {
  float l = dot(c, vec3(.299, .587, .114));
  c = mix(vec3(l), c, uEtSatu);
  vec3 ombres = mix(vec3(.9, .97, 1.1), vec3(.92, 1.01, 1.04), uNuitApres), clairs = mix(vec3(1.04, .995, .93), vec3(1.1, .99, .88), uNuitApres);
  c *= mix(vec3(1.), mix(ombres, clairs, smoothstep(.15, .75, l)), uEtChaud);
  c = clamp(c, 0., 1.);
  return clamp(mix(c, c * c * (3. - 2. * c), uEtContr), 0., 1.);
}

/** La lumière de l'heure, posée de la même façon sur tous les looks. Un noir reste noir. */
vec3 heure(vec3 c) {
  int fam = int(textureLod(uT0, vUv, 0.).a + .5);
  if (textureLod(uProf, vUv, 0.).r >= 1.) {
    vec4 w = uInvVP * vec4(vUv * 2. - 1., .99999 * 2. - 1., 1.);
    float h = max(normalize(w.xyz / w.w - uOeil).y, 0.);
    vec3 soir = mix(vec3(1., .6, .34), vec3(.5, .4, .72), smoothstep(0., .4, h));
    float clarte = dot(c, vec3(.299, .587, .114));
    c = mix(c, soir * mix(.7, 1.3, clarte), uDore * mix(.8, .45, smoothstep(.2, .8, h)));
    return mix(c, c * vec3(.27, .22, .46), uCielSombre);
  }
  c *= mix(vec3(1.), vec3(1.12, .84, .66), uDore);
  if (fam == 10 || fam == 11) return c;   // enseignes et fenêtres allumées percent la nuit
  return c * mix(vec3(1.), fam >= 1 && fam <= 4 ? vec3(.66, .7, .96) : vec3(.46, .53, .82), uSombre);
}

vec4 peindre() {
  // Kuwahara : on garde le quart du voisinage le plus uni. Les bords restent, le détail devient des touches.
  int r = int(clamp(3.5 * uEch, 3., 6.));
  vec3 mieux = vec3(0.); float moins = 1e9;
  for (int k = 0; k < 4; k++) {
    vec2 sens = vec2((k & 1) == 0 ? -1. : 1., (k & 2) == 0 ? -1. : 1.);
    vec3 m = vec3(0.), m2 = vec3(0.); float n = 0.;
    for (int i = 0; i <= r; i++) for (int j = 0; j <= r; j++) {
      vec3 c = textureLod(uImage, vUv + vec2(i, j) * sens / uRes, 0.).rgb;
      m += c; m2 += c * c; n += 1.;
    }
    m /= n;
    float v = dot(m2 / n - m * m, vec3(1.));
    if (v < moins) { moins = v; mieux = m; }
  }
  return vec4(mieux, 1.);
}

void main() {
  vec4 ici = textureLod(uImage, vUv, 0.);
  vec3 c = ici.rgb;
  if (uMode > .5 && uMode < 1.5) {
    c += textureLod(uHalo1, vUv, 0.).rgb * .75 + textureLod(uHalo2, vUv, 0.).rgb * 1.05;
    // La lueur se pose sur le perso et le décor proches : multipliée, un noir reste noir.
    vec3 large = textureLod(uHalo3, vUv, 0.).rgb * uRayonne;
    c += c * large * .7 + large * .08 * (1. - uNuitApres);
  }
  else if (uMode < 2.5 && uMode > 1.5) {
    c = peindre().rgb;
    // Le visage garde sa netteté.
    c = mix(c, ici.rgb, step(.9, ici.a)) ;
    c = mix(c, ici.rgb, .45 * step(.5, ici.a) * step(ici.a, .9));
    c *= 1. + (fract(sin(dot(floor(vUv * uRes / 2.), vec2(12.99, 78.23))) * 43758.5) - .5) * .06;
  } else if (uMode > 2.5) {
    float flou = ici.a;
    if (flou > .02) {
      vec3 somme = c; float poids = 1.;
      for (int i = 0; i < 28; i++) {
        float f = sqrt((float(i) + .5) / 28.), a = float(i) * 2.39996;
        vec4 v = textureLod(uImage, vUv + vec2(cos(a), sin(a)) * f * flou * 14. * uEch / uRes, 0.);
        float p = min(1., v.a / max(flou, .001) + .05);
        somme += v.rgb * p; poids += p;
      }
      c = somme / poids;
    }
    c *= 1. - .35 * pow(length(vUv - .5) * 1.15, 3.);
  }
  if (uNet > .5) c = objectif(c);
  if (uBrume > .5) c = brumer(c);
  // Le débordement des vraies sources : serré, puis large.
  if (uDebord > .5) c += clamp((textureLod(uDebord1, vUv, 0.).rgb * .55 + textureLod(uDebord2, vUv, 0.).rgb * .8) * uDebordForce, 0., 1.) * (1. - clamp(c, 0., 1.));
  if (uTone > .5) c = courbe(c);
  c = clamp(heure(clamp(c, 0., 1.)), 0., 1.);
  if (uEtalonne > .5) c = etalonner(c);
  sortie = vec4(c, 1.);
}
`

/** Profondeur de champ, premier temps : chaque point pèse dans le flou autant qu'il est flou lui-même. */
export const NET_PRE = /* glsl */ `
in vec2 vUv;
out vec4 sortie;
uniform sampler2D uImage, uProf;
uniform vec2 uPlans, uPas;
uniform float uFoyer, uNetZone;
void main() {
  float d = textureLod(uProf, vUv, 0.).r, dist = uPlans.x * uPlans.y / (uPlans.y - d * (uPlans.y - uPlans.x));
  float w = clamp(abs(dist - uFoyer) / (uFoyer * 1.7) - uNetZone, 0., 1.) + .002;
  vec3 s = vec3(0.);
  for (int i = 0; i < 4; i++) s += textureLod(uImage, vUv + uPas * vec2(i % 2 * 2 - 1, i / 2 * 2 - 1), 0.).rgb;
  sortie = vec4(s * .25 * w, w);
}
`
/** Puis un flou doux dans un sens, à pas serrés : ni copies décalées ni traînées. */
export const NET_FLOU = /* glsl */ `
in vec2 vUv;
out vec4 sortie;
uniform sampler2D uImage;
uniform vec2 uPas;
void main() {
  vec4 s = vec4(0.);
  float poids = 0.;
  for (int i = -7; i <= 7; i++) {
    float w = exp(-.5 * float(i * i) / 7.8);
    s += textureLod(uImage, vUv + uPas * float(i), 0.) * w;
    poids += w;
  }
  sortie = s / poids;
}
`
/** Un flou dans un sens, pour le halo. Au premier passage, on ne garde que ce qui brille. */
export const FLOU = /* glsl */ `
in vec2 vUv;
out vec4 sortie;
uniform sampler2D uImage;
uniform vec2 uPas;
uniform float uTri;
// À 2, pour le débordement des sources : seules les vraies, pas les contre-jours ni la lueur de l'enseigne.
vec3 lire(vec2 p) { vec4 c = textureLod(uImage, p, 0.); return uTri > 1.5 ? c.rgb * smoothstep(.32, .45, c.a) : uTri > .5 ? c.rgb * c.a : c.rgb; }
void main() {
  vec3 s = lire(vUv) * .227;
  s += (lire(vUv + uPas * 1.385) + lire(vUv - uPas * 1.385)) * .316;
  s += (lire(vUv + uPas * 3.231) + lire(vUv - uPas * 3.231)) * .0703;
  sortie = vec4(s, 1.);
}
`
