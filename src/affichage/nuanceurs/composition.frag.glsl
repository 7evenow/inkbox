// Pose les contours à l'encre sur l'image coloriée.
// Autour de chaque pixel, on regarde un petit cercle : si une partie du cercle tombe sur une
// autre pièce, plus loin, ou sur une face tournée autrement, on est au bord de quelque chose.

uniform sampler2D uCouleur;
uniform sampler2D uEncre;
uniform sampler2D uProfondeur;
uniform vec2 uPlans;       // distances visibles, au plus près et au plus loin
uniform float uMaille;     // taille d'un pixel vu à un mètre, en mètres
uniform float uTrait;      // demi-épaisseur du trait du décor, en pixels
uniform float uTraitPerso;
uniform float uGrain;
uniform mat4 uVersMonde;   // de l'écran à la direction de chaque pixel, dans la ville
uniform vec2 uBrume;       // hauteurs où la brume commence, et où elle cache tout
uniform float uHauteur;    // hauteur de la caméra
uniform vec3 uAir;
uniform float uOmbre;      // de 0 à 1 : la ville s'assombrit autour de lui
uniform vec3 uOrage;       // le ciel d'un boss : sa force de 0 à 1, l'heure de la pluie, et l'éclair de 0 à 1
#ifdef NUIT
uniform vec3 uAirNuit;
#endif

out vec4 couleur;

const vec3 ENCRE = vec3(.085, .07, .115);
const vec3 ENCRE_LOIN = vec3(.44, .41, .66);
const vec3 ENCRE_CHEVEUX = vec3(.27, .22, .2);
const vec3 ENCRE_CLAIRE = vec3(.47, .42, .58);
const vec3 ENCRE_CRINIERE = vec3(.17, .11, .31);
const vec3 CONTOUR = vec3(.72, .62, 1.);  // autour d'un corps tout en encre

vec3 normale(vec2 plat) {
  vec2 p = plat * 2. - 1.;
  vec3 n = vec3(p, 1. - abs(p.x) - abs(p.y));
  float t = max(-n.z, 0.);
  n.xy -= t * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.);
  return normalize(n);
}

// Les familles de traits, de 200 à 255. Un perso demande les siennes : `trait` dans ses teintes, ou `tracer` dans ses nuanceurs.
/** 201 : des cheveux, au trait brun. */
vec2 cheveu(vec2 familles) { return step(vec2(200.5), familles) * step(familles, vec2(201.5)); }
/** 203 : de la lumière, et les effets de pouvoirs. 198 : l'éclair d'un coup. Aucun trait autour d'eux. */
vec2 brillant(vec2 familles) { return step(vec2(202.5), familles) * step(familles, vec2(203.5)) + step(vec2(197.5), familles) * step(familles, vec2(198.5)); }
/** À partir de 205 : un corps tout en encre, cerné de clair pour se voir sur le noir. */
vec2 possede(vec2 familles) { return step(vec2(205.), familles); }
/** De 211 à 235 : une crinière d'encre. Où on en est le long de la mèche, de 0 à 1. Ailleurs : 1. */
vec2 avance(vec2 familles) { return mix(vec2(1.), (familles - 211.) / 24., step(vec2(210.5), familles)); }

float distanceDe(float profondeur) {
  return uPlans.x * uPlans.y / (uPlans.y - profondeur * (uPlans.y - uPlans.x));
}

//MOUILLE

/** La rue se perd dans la brume : de 0 à 1 selon la hauteur de ce qu'on voit à cette distance. */
float brume(float distance) {
  vec4 loin = uVersMonde * vec4(vEcran * 2. - 1., 1., 1.);
  float hauteur = uHauteur + loin.y / loin.w * distance / uPlans.y;
  return smoothstep(uBrume.x, uBrume.y, hauteur);
}

/**
 * La pluie d'encre : de longues gouttes noires qui tombent de travers, en trois plans, et un éclair brisé dans le ciel.
 */
vec3 orage(vec3 teinte, float ciel, float perso) {
  float force = uOrage.x, temps = uOrage.y, eclat = uOrage.z;
  // Le décor s'éteint dans un noir violet, le ciel plus encore. Eux restent lisibles.
  teinte = mix(teinte, teinte * mix(mix(vec3(.74, .7, .9), vec3(.46, .4, .66), ciel), vec3(.95, .93, 1.), perso), force);
  float goutte = 0.;
  for (int i = 0; i < 3; i++) {
    float plan = float(i);
    float x = (gl_FragCoord.x + gl_FragCoord.y * .18) * uPixel.y / (.0032 + .0016 * plan);
    float colonne = floor(x);
    float sort = fract(sin(colonne * (12.9898 + plan) + plan * 4.1) * 43758.5453);
    float chute = fract(gl_FragCoord.y * uPixel.y * (1.3 + plan * .5) + temps * (1.7 + plan * .6) + sort * 9.);
    float large = 1. - smoothstep(.16, .34, abs(fract(x) - .5));
    goutte = max(goutte, step(.91, sort) * step(chute, .09) * large * (.55 + .2 * plan));
  }
  teinte = mix(teinte, ENCRE * .25, goutte * force * .38);
  // L'éclair : tout blanchit d'un coup, et une ligne brisée fend le ciel.
  float ligne = .3 + .4 * fract(floor(temps * .7) * .37);
  float brise = ligne + .14 * (abs(fract(vEcran.y * 5.3 + temps) - .5) - .25) + .05 * (abs(fract(vEcran.y * 17.7) - .5) - .25);
  float trait = ciel * smoothstep(.006, .0015, abs(vEcran.x - brise));
  teinte = mix(teinte, teinte * 1.5 + vec3(.2, .18, .34), eclat * mix(1., .35, perso));
  return mix(teinte, vec3(.96, .93, 1.), trait * step(.05, eclat));
}

void main() {
  vec3 teinte = textureLod(uCouleur, vEcran, 0.).rgb;

  vec4 ici = textureLod(uEncre, vEcran, 0.);
  float d = textureLod(uProfondeur, vEcran, 0.).r;
  vec3 air = uAir;
#ifdef NUIT
  float clair = textureLod(uCouleur, vEcran, 0.).a;
  vec3 dessous = normale(ici.xy);
  vec3 la = mondeDe(vEcran, d);
  if (d < 1. && dessous.y > .9 && ici.w * 255. < 199.5) teinte = mix(teinte, mouiller(teinte, la, distanceDe(d)), clair);
  // L'encre du sol (numéros 77 et 78 de la famille 200) reste noire : la lueur des lampes d'à côté la voilait de doré.
  float nappe = step(abs(ici.z * 255. - 77.5), 1.) * step(abs(ici.w * 255. - 200.), .5);
  teinte += (textureLod(uLueur, vEcran, 0.).rgb * .55 + textureLod(uLueurLarge, vEcran, 0.).rgb * .5) * uNuit * (1. - nappe);
  teinte = developper(teinte);
  air = mix(uAir, developper(uAirNuit), uNuit);
#endif
  // Un gros pouvoir : la ville s'assombrit. Les persos, les effets et ce qui brille gardent leurs couleurs, et leur lumière se pose dessus.
  float famille = floor(ici.w * 255. + .5);
  if (uOmbre > 0. && famille < 199.5 && !(famille > 197.5 && famille < 198.5)) {
    float ombre = uOmbre;
#ifdef NUIT
    // Il fait déjà sombre.
    ombre *= .65;
#else
    ombre *= 1. - clamp((1. - textureLod(uCouleur, vEcran, 0.).a) / .28, 0., 1.);
#endif
    teinte = mix(teinte, teinte * mix(vec3(.2, .17, .42), vec3(.3, .27, .6), dot(teinte, vec3(.33))), ombre);
  }
#ifndef NUIT
  // La nuit, elles sont déjà dans l'éclairage.
  if (uAllumes > 0) {
    vec4 fond = uVersMonde * vec4(vEcran * 2. - 1., 1., 1.);
    vec3 rayon = fond.xyz / fond.w * (distanceDe(d) / uPlans.y);
    // Ce qui brille, même en partie, garde ses propres couleurs.
    float mat = clamp((textureLod(uCouleur, vEcran, 0.).a - .72) / .28, 0., 1.);
    vec3 feu = d < 1. ? feuSur(rayon, normale(ici.xy)) * mat : vec3(0.);
    float fort = max(feu.r, max(feu.g, feu.b));
    // En plein jour, une lumière teinte plus qu'elle n'éclaire.
    if (fort > 0.) teinte = mix(teinte, min(vec3(1.), (teinte * (.75 + .5 * feu / fort) + .2) * feu / fort), min(1., fort) * .72);
    vec3 lueur = feuDansLAir(normalize(rayon), length(rayon)) * .38 * mat;
    teinte = 1. - (1. - teinte) * (1. - clamp(lueur, 0., 1.));
  }
#endif
  teinte = mix(teinte, air, brume(distanceDe(d)));
  teinte *= 1. + (hacher(gl_FragCoord.xy) - .5) * .03 * uGrain;
  vec3 n = normale(ici.xy);
  float rayon = max(max(uTrait, uTraitPerso) + .5, 1.);

  float proche = distanceDe(d);
  float bords = 0., dedans = 0.;
  float perso = step(199.5, famille), cheveux = cheveu(vec2(famille)).x, deCheveux = 0.;
  float lui = possede(vec2(famille)).x, crin = step(210.5, famille), deCrin = 0., autour = 0., fond = 1.;

  for (int i = 0; i < 8; i++) {
    float angle = 3.14159265 * (float(i) + .25) / 8.;
    vec2 pas = vec2(cos(angle), sin(angle)) * rayon * uPixel;
    vec4 a = textureLod(uEncre, vEcran + pas, 0.);
    vec4 b = textureLod(uEncre, vEcran - pas, 0.);
    float da = textureLod(uProfondeur, vEcran + pas, 0.).r;
    float db = textureLod(uProfondeur, vEcran - pas, 0.).r;
    vec2 familles = floor(vec2(a.w, b.w) * 255. + .5);
    vec2 cheveuxLa = cheveu(familles), luiLa = possede(familles);
    vec2 autre = step(vec2(.002), abs(vec2(a.z, b.z) - ici.z) + abs(vec2(a.w, b.w) - ici.w) * (1. - lui * luiLa));
    float plusProche = min(d, min(da, db));
    float z = distanceDe(plusProche);
    proche = min(proche, z);

    perso = max(perso, max(step(199.5, familles.x), step(199.5, familles.y)));
    deCheveux += min(1., cheveux + cheveuxLa.x + cheveuxLa.y);
    // Là où il s'arrête : combien de fois, et ce qu'il y a de plus sombre derrière lui.
    if (lui + luiLa.x + luiLa.y > .5) {
      vec2 ailleurs = 1. - luiLa;
      autour += ailleurs.x + ailleurs.y;
      if (ailleurs.x > .5) fond = min(fond, dot(textureLod(uCouleur, vEcran + pas, 0.).rgb, vec3(.33)));
      if (ailleurs.y > .5) fond = min(fond, dot(textureLod(uCouleur, vEcran - pas, 0.).rgb, vec3(.33)));
    }

    // Écart de distance que n'explique pas l'inclinaison de la surface, en mètres.
    // Vu de loin, le cercle couvre plus de matière : seuls les vrais reliefs gardent leur trait.
    float ecart = abs(da + db - 2. * d) / max(1. - plusProche, 1e-6) * z;
    float portee = rayon * uMaille * z;
    float seuil = perso > .5 ? max(.01, 2.6 * portee) * (1. + cheveux * 1.4) : max(.07, .014 * z);
    float saut = smoothstep(seuil, seuil * 1.7, ecart);

    vec2 pli = vec2(1.) - vec2(dot(n, normale(a.xy)), dot(n, normale(b.xy)));
    pli = perso > .5 ? smoothstep(vec2(.62), vec2(.8), pli) * .7 * smoothstep(.014, .005, portee) : smoothstep(vec2(.12), vec2(.2), pli);

    vec2 trouve = max(autre, max(vec2(saut), pli * (1. - autre)));
    // Le trait appartient à ce qui est devant.
    vec2 brille = mix(brillant(vec2(famille)), brillant(familles), step(vec2(da, db), vec2(d)));
    trouve *= 1. - max(brille.x, brille.y);
    // Dans sa crinière, un trait naît et s'épaissit avec la mèche qui le porte : celle de devant.
    if (lui > .5) {
      vec2 porte = mix(avance(vec2(famille)), avance(familles), step(vec2(da, db), vec2(d)));
      trouve *= mix(vec2(1.), smoothstep(vec2(.08), vec2(.4), porte), luiLa);
      deCrin += min(1., crin + step(210.5, familles.x) + step(210.5, familles.y));
    }
    bords += trouve.x + trouve.y;
    dedans += (1. - max(autre.x, autre.y)) * max(saut, max(pli.x, pli.y));
  }
  bords /= 16.;
  // Juste en dedans de son contour clair, pas de second trait : il ferait des pointillés.
  if (lui > .5 && autour < .5 && bords > 0.) {
    for (int i = 0; i < 4; i++) {
      float angle = 3.14159265 * (float(i) + .5) / 4.;
      vec2 pas = vec2(cos(angle), sin(angle)) * rayon * 2. * uPixel;
      vec2 ailleurs = 1. - possede(floor(vec2(textureLod(uEncre, vEcran + pas, 0.).w, textureLod(uEncre, vEcran - pas, 0.).w) * 255. + .5));
      if (ailleurs.x > .5 && dot(textureLod(uCouleur, vEcran + pas, 0.).rgb, vec3(.33)) < .2) bords = 0.;
      if (ailleurs.y > .5 && dot(textureLod(uCouleur, vEcran - pas, 0.).rgb, vec3(.33)) < .2) bords = 0.;
    }
  }

  // Le trait s'affine au loin pour ne pas tout noircir.
  float demi = perso > .5 ? uTraitPerso : uTrait * mix(1., .42, smoothstep(6., 90., proche));
  vec2 limites = acos(clamp(vec2(demi + .5, demi - .5) / rayon, 0., 1.)) / 3.14159265;
  float trait = smoothstep(limites.x, max(limites.y, limites.x + .06), bords);
  float lointain = smoothstep(45., 260., proche);
  trait *= step(.01, perso > .5 ? uTraitPerso : uTrait);

  vec3 plume = mix(ENCRE, ENCRE_LOIN, lointain);
  if (perso > .5) {
    plume = mix(ENCRE * .5, ENCRE_CHEVEUX, clamp(deCheveux / 2., 0., 1.));
    plume = mix(plume, ENCRE_CRINIERE, clamp(deCrin / 2., 0., 1.));
    // Sur une pièce déjà sombre, un trait noir ne se verrait pas : il devient clair.
    // 202 : un tissu anthracite. Le trait noir s'y voit encore, sauf sur ses parties les plus sombres.
    float anthracite = step(201.5, famille) * step(famille, 202.5);
    vec2 noir = mix(vec2(.16, .24), vec2(.03, .06), anthracite);
    float sombre = 1. - smoothstep(noir.x, noir.y, dot(teinte, vec3(.33)));
    plume = mix(plume, ENCRE_CLAIRE, sombre * step(199.5, famille) * clamp(dedans * .8, 0., 1.));
    if (autour > .5) plume = mix(CONTOUR, plume, smoothstep(.16, .3, fond));
  }
#ifdef NUIT
  // La nuit, tout est sombre : un trait clair ou brun serait plus lumineux que le visage. Il reste noir, à peine brun aux cheveux.
  // Le contour clair d'un corps tout en encre ne change pas.
  if (perso > .5 && autour <= .5) plume = mix(plume, mix(ENCRE * .5, ENCRE_CHEVEUX * .45, clamp(deCheveux / 2., 0., 1.)), uNuit * (1. - lui));
  // La nuit, le trait lointain se fond dans la brume au lieu de s'éclaircir.
  plume = mix(plume, perso > .5 ? plume : mix(ENCRE * .4, air * .6, lointain), uNuit);
  trait *= mix(1., mix(.35, 1., clair), uNuit * (1. - perso));
#endif
  float pose = trait * mix(1., .75, lointain) * (1. - brume(proche));
  teinte = mix(teinte, plume, pose);
  if (uEclair.z > 0.) teinte = mix(teinte, eclair(famille, ici.z * 255., proche, teinte, pose), uEclair.z);
#ifdef NUIT
  teinte += pluie(distanceDe(d)) * uPluie * uNuit * (vec3(.2, .24, .34) + teinte * .5);
#endif
  if (uOrage.x > 0.) teinte = orage(teinte, step(1., d), step(199.5, famille));
  couleur = vec4(teinte, 1.);
}
