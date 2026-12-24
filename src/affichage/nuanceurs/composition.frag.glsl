// Pose les contours à l'encre sur l'image coloriée.
// Autour de chaque pixel, on regarde un petit cercle : si une partie du cercle tombe sur une
// autre pièce, plus loin, ou sur une face tournée autrement, on est au bord de quelque chose.

in vec2 vEcran;

uniform sampler2D uCouleur;
uniform sampler2D uEncre;
uniform sampler2D uProfondeur;
uniform vec2 uPixel;       // taille d'un pixel
uniform vec2 uPlans;       // distances visibles, au plus près et au plus loin
uniform float uMaille;     // taille d'un pixel vu à un mètre, en mètres
uniform float uTrait;      // demi-épaisseur du trait du décor, en pixels
uniform float uTraitPerso;
uniform float uGrain;
uniform mat4 uVersMonde;   // de l'écran à la direction de chaque pixel, dans la ville
uniform vec2 uBrume;       // hauteurs où la brume commence, et où elle cache tout
uniform float uHauteur;    // hauteur de la caméra
uniform vec3 uAir;

out vec4 couleur;

const vec3 ENCRE = vec3(.085, .07, .115);
const vec3 ENCRE_LOIN = vec3(.44, .41, .66);
const vec3 ENCRE_CHEVEUX = vec3(.27, .22, .2);
const vec3 ENCRE_CLAIRE = vec3(.47, .42, .58);

vec3 normale(vec2 plat) {
  vec2 p = plat * 2. - 1.;
  vec3 n = vec3(p, 1. - abs(p.x) - abs(p.y));
  float t = max(-n.z, 0.);
  n.xy -= t * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.);
  return normalize(n);
}

float distanceDe(float profondeur) {
  return uPlans.x * uPlans.y / (uPlans.y - profondeur * (uPlans.y - uPlans.x));
}

float hacher(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

/** La rue se perd dans la brume : de 0 à 1 selon la hauteur de ce qu'on voit à cette distance. */
float brume(float distance) {
  vec4 loin = uVersMonde * vec4(vEcran * 2. - 1., 1., 1.);
  float hauteur = uHauteur + loin.y / loin.w * distance / uPlans.y;
  return smoothstep(uBrume.x, uBrume.y, hauteur);
}

void main() {
  vec3 teinte = textureLod(uCouleur, vEcran, 0.).rgb;

  vec4 ici = textureLod(uEncre, vEcran, 0.);
  float d = textureLod(uProfondeur, vEcran, 0.).r;
  teinte = mix(teinte, uAir, brume(distanceDe(d)));
  teinte *= 1. + (hacher(gl_FragCoord.xy) - .5) * .03 * uGrain;
  vec3 n = normale(ici.xy);
  float rayon = max(max(uTrait, uTraitPerso) + .5, 1.);

  float famille = floor(ici.w * 255. + .5);
  float proche = distanceDe(d);
  float bords = 0., dedans = 0.;
  float perso = step(199.5, famille), cheveux = step(200.5, famille), deCheveux = 0.;

  for (int i = 0; i < 8; i++) {
    float angle = 3.14159265 * (float(i) + .25) / 8.;
    vec2 pas = vec2(cos(angle), sin(angle)) * rayon * uPixel;
    vec4 a = textureLod(uEncre, vEcran + pas, 0.);
    vec4 b = textureLod(uEncre, vEcran - pas, 0.);
    float da = textureLod(uProfondeur, vEcran + pas, 0.).r;
    float db = textureLod(uProfondeur, vEcran - pas, 0.).r;
    vec2 autre = step(vec2(.002), vec2(abs(a.z - ici.z) + abs(a.w - ici.w), abs(b.z - ici.z) + abs(b.w - ici.w)));
    float plusProche = min(d, min(da, db));
    float z = distanceDe(plusProche);
    proche = min(proche, z);

    vec2 familles = floor(vec2(a.w, b.w) * 255. + .5);
    perso = max(perso, max(step(199.5, familles.x), step(199.5, familles.y)));
    deCheveux += min(1., cheveux + step(200.5, familles.x) + step(200.5, familles.y));

    // Écart de distance que n'explique pas l'inclinaison de la surface, en mètres.
    // Vu de loin, le cercle couvre plus de matière : seuls les vrais reliefs gardent leur trait.
    float ecart = abs(da + db - 2. * d) / max(1. - plusProche, 1e-6) * z;
    float portee = rayon * uMaille * z;
    float seuil = perso > .5 ? max(.01, 2.6 * portee) * (1. + cheveux * 1.4) : max(.07, .014 * z);
    float saut = smoothstep(seuil, seuil * 1.7, ecart);

    vec2 pli = vec2(1.) - vec2(dot(n, normale(a.xy)), dot(n, normale(b.xy)));
    pli = perso > .5 ? smoothstep(vec2(.62), vec2(.8), pli) * .7 * smoothstep(.014, .005, portee) : smoothstep(vec2(.12), vec2(.2), pli);

    vec2 trouve = max(autre, max(vec2(saut), pli * (1. - autre)));
    bords += trouve.x + trouve.y;
    dedans += (1. - max(autre.x, autre.y)) * max(saut, max(pli.x, pli.y));
  }
  bords /= 16.;

  // Le trait s'affine au loin pour ne pas tout noircir.
  float demi = perso > .5 ? uTraitPerso : uTrait * mix(1., .42, smoothstep(6., 90., proche));
  vec2 limites = acos(clamp(vec2(demi + .5, demi - .5) / rayon, 0., 1.)) / 3.14159265;
  float trait = smoothstep(limites.x, max(limites.y, limites.x + .06), bords);
  float lointain = smoothstep(45., 260., proche);
  trait *= step(.01, perso > .5 ? uTraitPerso : uTrait);

  vec3 plume = mix(ENCRE, ENCRE_LOIN, lointain);
  if (perso > .5) {
    plume = mix(ENCRE * .5, ENCRE_CHEVEUX, clamp(deCheveux / 2., 0., 1.));
    // Sur une pièce déjà sombre, un trait noir ne se verrait pas : il devient clair.
    float sombre = 1. - smoothstep(.16, .24, dot(teinte, vec3(.33)));
    plume = mix(plume, ENCRE_CLAIRE, sombre * step(199.5, famille) * clamp(dedans * .8, 0., 1.));
  }
  couleur = vec4(mix(teinte, plume, trait * mix(1., .75, lointain) * (1. - brume(proche))), 1.);
}
