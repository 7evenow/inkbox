// Le rendu My Hero : le même code pour le jeu et pour la page des looks (outils/looks). Ce que Théo règle là-bas est ce qu'on voit ici.
// Toute la lumière et toutes les ombres se calculent dans ces nuanceurs, à partir de quatre images :
//   uT0 : la couleur au soleil, et la famille (peau, tissu, sol, mur…)
//   uT1 : la couleur à l'ombre, et le numéro de la pièce (pour les contours)
//   uT2 : la normale, de combien la surface est tournée vers le soleil, et si le soleil la voit
//   uT3 : le point au repos, où le grain s'accroche
// La page les dessine directement (matieres.js). Le jeu les tire de ses propres images (formes.frag.glsl), et définit JEU :
// plusieurs lampes au lieu d'une, plusieurs persos, et une ville au lieu d'un toit.

export const COMMUN = /* glsl */ `
in vec2 vUv;
out vec4 sortie;
uniform sampler2D uT0, uT1, uT2, uProf;
uniform mat4 uVP, uInvVP;
uniform vec3 uOeil, uSoleil, uDroite, uAvant;
uniform vec2 uRes, uPlans;
uniform float uTemps, uTrait, uEch, uMaille;
uniform vec3 uCentre;   // les pieds de celui qu'on regarde
uniform float uNuit;    // 0 le jour, 1 la nuit : la brume du lointain et les ciels en papier s'éteignent avec
#ifdef JEU
  vec3 uTete;               // la tête de celui qu'on dessine en ce point (choisirTete)
  float uPied;              // la hauteur de ses pieds
#else
  uniform vec3 uLampe, uTete;   // la tête du réverbère du toit d'essai, et le milieu de la tête du perso
#endif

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

export const HEROS = /* glsl */ `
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
#ifdef JEU
    // Dans la ville la lune a sa place : du côté d'où viennent ses ombres, et assez basse pour se voir entre les toits.
    vec3 la = normalize(vec3(uSoleil.x, length(uSoleil.xz) * clamp(uSoleil.y / length(uSoleil.xz), .26, .4), uSoleil.z));
#else
    vec3 la = normalize(uAvant * vec3(1., 0., 1.) - uDroite * .38 + vec3(0., .34, 0.));
#endif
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
#ifdef JEU
uniform sampler2D uLueur;    // la lumière que les effets et les fenêtres ajoutent par-dessus
uniform sampler2D uNature;   // y : ce qui brille ; z : ce qui se fond dans l'air au loin
uniform sampler2D uForme;    // a : 1 où le décor porte déjà une texture peinte
uniform vec3 uTetes[TETES];  // la tête de chacun, dans la ville
uniform int uNbTetes;
uniform vec3 uVersMelee;     // d'où vient la lumière qui fait la grande ombre du perso, la nuit
/** De combien le décor laisse passer le soleil jusqu'à un corps, en douceur (formes.frag.glsl le range avec la famille). */
float abri(vec2 uv) { return clamp((textureLod(uT0, uv, 0.).a - floor(textureLod(uT0, uv, 0.).a + .5)) / .4, 0., 1.); }
void choisirTete(vec3 p) {
  float mieux = 1e9;
  uTete = uCentre + vec3(0., 1.41, 0.);
  for (int i = 0; i < uNbTetes; i++) {
    float d = distance(p, uTetes[i]);
    if (d < mieux) { mieux = d; uTete = uTetes[i]; }
  }
  uPied = uTete.y - 1.41;
}
float principale(vec3 p, out vec3 vers, out vec3 teinte);
#endif
#ifdef JEU
  #define DANS_LA_CARTE(q) (q.xyz / q.w)
#else
  #define DANS_LA_CARTE(q) (q.xyz / q.w * .5 + .5)
#endif
uniform highp sampler2DShadow uOmbreP;   // la profondeur du perso vue du soleil, au millimètre
uniform mat4 uVersOmbreP;
uniform float uOmbreFlou;   // cinq millimètres, à l'échelle de cette carte
#ifdef JEU
  #define SANS_TEXTURE (1. - textureLod(uForme, uv, 0.).a)   // le jeu a ses murs peints : le look ne pose pas ses taches par-dessus
#else
  uniform float uTextures;
  #define SANS_TEXTURE (1. - uTextures)
#endif
uniform float uPenombre;    // un gros pouvoir : la ville s'assombrit (le jeu l'a déjà fait sur le décor, pas sur le ciel du look)
/** La vraie ombre portée : 1 au soleil, 0 quand une mèche, la tête ou un habit est entre ce point et le soleil. Bord net. */
float ombrePortee(Px x) {
  vec3 p = x.p + x.n * .004;
  vec4 q = uVersOmbreP * vec4(p, 1.);
  vec3 c = DANS_LA_CARTE(q);
  if (max(abs(c.x - .5), abs(c.y - .5)) > .5 || c.z > 1.) {
#ifdef JEU
    return abri(vUv);   // hors de la carte serrée sur celui qu'on suit : son ombre est déjà avec celle du décor
#endif
    return 1.;
  }
  c.z -= .0009;
  float somme = texture(uOmbreP, c);
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.39996, r = sqrt((float(i) + 1.) / 12.) * uOmbreFlou;
    somme += texture(uOmbreP, vec3(c.xy + vec2(cos(a), sin(a)) * r, c.z));
  }
  float vu = smoothstep(.42, .58, somme / 13.);
#ifdef JEU
  vu *= abri(vUv);
#endif
  return vu;
}
/** La même ombre vue de plus loin : seules les grandes restent (la frange sur le front, la tête sur le cou, le haut sur la taille). */
float ombreLarge(Px x) {
  vec4 q = uVersOmbreP * vec4(x.p + x.n * .012, 1.);
  vec3 c = DANS_LA_CARTE(q);
  if (max(abs(c.x - .5), abs(c.y - .5)) > .5 || c.z > 1.) return 1.;
  c.z -= .006;
  float somme = 0.;
  for (int i = 0; i < 24; i++) {
    float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 24.) * uOmbreFlou * 6.;
    somme += texture(uOmbreP, vec3(c.xy + vec2(cos(a), sin(a)) * r, c.z));
  }
  return smoothstep(.36, .62, somme / 24.);
}
uniform float uAO;   // 1 : l'occlusion ambiante, les creux et les contacts
uniform float uPBR, uBruit, uGI;   // les effets à essayer : matières, grain calculé, lumière rebondie
uniform float uLeger;   // 1 : les effets les plus lourds prennent moins d'échantillons
#ifdef JEU
  uniform float uSol;     // la hauteur du sol où il se tient
#endif
uniform sampler2D uT3;             // le point au repos de chaque surface : le grain y reste accroché
uniform float uAOForce, uAOLarge, uPBRForce, uBruitForce, uBruitTaille, uGIForce;   // leurs curseurs
uniform float uHabits;   // la force des tenues de qui a ses cartes (le jeu seulement)
/** Ce qu'un grain de taille mètres garde de sa force à cette distance : plus petit qu'un point d'image, il s'efface au lieu de grouiller. */
float tient(Px x, float taille) { return 1. - smoothstep(taille * .35, taille * .9, x.dist * uMaille / uBruitTaille); }
/** Un bruit en volume : sur un mur comme au sol, des taches rondes et pas des coulures. */
float grain3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
#ifdef JEU
  i -= 512. * floor(i / 512. + .5);   // loin du milieu de la ville, les grands nombres feraient des rayures
#endif
  f = f * f * (3. - 2. * f);
  float n = dot(i, vec3(1., 57., 113.));
  vec4 a = fract(sin(n + vec4(0., 1., 57., 58.)) * 43758.5453), b = fract(sin(n + vec4(113., 114., 170., 171.)) * 43758.5453);
  vec4 m = mix(a, b, f.z);
  return mix(mix(m.x, m.y, f.x), mix(m.z, m.w, f.x), f.y);
}
/** Bruit procédural : des taches et un grain sur le béton, une trame sur les tissus, des fibres dans les cheveux. */
vec3 grener(vec2 uv, Px x, vec3 c) {
#ifdef JEU
  // Le décor ne bouge pas : sa place dans la ville suffit, et elle est plus précise que l'image.
  vec3 q = (x.perso ? textureLod(uT3, uv, 0.).xyz : x.p) / uBruitTaille;
#else
  vec3 q = textureLod(uT3, uv, 0.).xyz / uBruitTaille;
#endif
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
/** De combien la matière pèse à ce point : son curseur, ou nettement plus pour le satin et le métal de qui a ses cartes (elles disent vrai, et à 20 % elles ne se voient pas). */
float doseMatiere;
vec3 matiere(vec2 uv, Px x, vec3 c) {
  doseMatiere = uPBRForce;
  float jour = 1. - uNuit;
  vec3 n = x.n, v = -x.vers;
  vec3 l = uSoleil, lumiere = vec3(1., .96, .88);
  float vu = x.perso ? ombrePortee(x) : smoothstep(.35, .65, x.vis), force = 1.;
  if (uNuit > .5) {
#ifdef JEU
    force = principale(x.p, l, lumiere);
#else
    vec3 vers = uLampe - vec3(0., .25, 0.) - x.p;
    float d = length(vers);
    l = vers / d;
    lumiere = vec3(1., .72, .42);
    force = smoothstep(-.02, .62, max(0., 1. - d / 6.8));
#endif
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
  float carte = 0.;
#ifdef JEU
  // Un perso qui a ses cartes dit lui-même ce que ce point renvoie : 1 + 0,9 × rugosité, et 2 de plus pour le métal (nuanceurs/commun.frag.glsl).
  if (x.perso && x.fam != CHEVEUX) carte = textureLod(uNature, uv, 0.).z;
#endif
  if (carte > .5) {
    metal = step(2.5, carte);
    rude = clamp((carte - 1. - 2. * metal) / .9, 0., 1.);
    if (metal > .5) { eclat_ = .8; miroir = .45; }
    else if (rude > .74) return x.fam == PEAU ? c : c + rasant_ * (haut * .55 + .1) * (.6 + .4 * jour);   // mat : un duvet de lumière sur les bords
    else { eclat_ = .9 * smoothstep(.85, .25, rude); miroir = .4 * smoothstep(.55, .2, rude); }
    doseMatiere = min(.85 * uHabits, 1.);   // ce qui brille : le satin et le métal
  }
  else if (x.fam == PEAU) { rude = .55; eclat_ = .28; }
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
    #ifdef JEU
    else if (noir && q.y < .32) {
#else
    else if (noir && x.p.y < .32) {
#endif
      rude = .28; eclat_ = .8; miroir = .34; }   // le cuir des chaussures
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
vec3 rebondRecu(vec2 uv, Px x) {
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
    #ifdef JEU
    float pres_ = textureLod(uT3, e, 0.).a;
#else
    float pres_ = max(0., 1. - distance(ou, uLampe) / 6.8);
#endif
    float eclaire_ = mix(smoothstep(0., .1, a2.z) * a2.w, .9 * pres_, uNuit);
    recu += a0.rgb * (eclaire_ + allume) * recoit * envoie / (1. + d * d * 3.) * smoothstep(.02, .08, d);
  }
  return recu / float(n);
}
vec3 rebondPose(vec2 uv, Px x, vec3 c, vec3 recu) {
  // Le rebond du sol du toit, clair le jour, chaud sous le réverbère la nuit.
#ifdef JEU
  float hauteur_ = x.p.y - (x.perso ? uPied : uSol), pres_ = textureLod(uT3, uv, 0.).a;
#else
  float hauteur_ = x.p.y, pres_ = max(0., 1. - distance(x.p, uLampe) / 7.5);
#endif
  float sous = (.55 - .45 * x.n.y) * exp(-max(hauteur_, 0.) / 1.4) * (x.fam == SOL ? 0. : 1.);
  vec3 sol = mix(vec3(1., .86, .74), vec3(1., .62, .38) * pres_ + vec3(.06, .07, .16), uNuit);
  vec3 ajoute = sol * sous * mix(.5, .7, uNuit) + recu * 6.;
  // Il se voit dans les ombres, pas sur ce qui est déjà en plein soleil. Un noir reste noir.
  return c + c * ajoute * (1. - .9 * smoothstep(.3, .8, lum(c))) + recu * .3 * smoothstep(.1, .3, lum(c)) * (1. - smoothstep(.4, .75, lum(c)));
}
vec3 rebond(vec2 uv, Px x, vec3 c) { return rebondPose(uv, x, c, rebondRecu(uv, x)); }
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
#ifdef DOUX
// La lumière rebondie et les creux du décor, calculés un point sur deux dans chaque sens (DOUCEUR), puis remis à la taille de l'image
// sans déborder d'une surface sur une autre : la distance et la normale de chaque point disent s'il est de la même.
uniform sampler2D uDoux, uDoux2;
vec3 recuDoux;
vec2 creuxDoux;
void lireLeDoux(vec2 uv, Px x) {
  ivec2 taille = textureSize(uDoux, 0);
  vec2 q = gl_FragCoord.xy * .5 - .5, f = fract(q);
  ivec2 coin = ivec2(floor(q));
  vec4 recu = vec4(0.);
  vec2 creux = vec2(0.);
  // De biais, deux points voisins d'un même sol sont loin l'un de l'autre : l'écart permis en tient compte.
  float permis = x.dist * uMaille * 4. / max(-dot(x.n, x.vers), .05) + .01;
  for (int i = 0; i < 4; i++) {
    ivec2 k = ivec2(i & 1, i >> 1), ou = clamp(coin + k, ivec2(0), taille - 1);
    vec4 a = texelFetch(uDoux, ou, 0), b = texelFetch(uDoux2, ou, 0);
    vec2 p = mix(1. - f, f, vec2(k));
    float ecart = (a.a - x.dist) / permis, tourne = max(dot(x.n, deplier(b.zw)), 0.);
    float poids = (p.x * p.y + .02) * (1e-5 + step(.001, a.a) * exp(-ecart * ecart) * tourne * tourne * tourne * tourne);
    recu += vec4(a.rgb, 1.) * poids;
    creux += b.xy * poids;
  }
  recuDoux = recu.rgb / recu.a;
  creuxDoux = creux / recu.a;
}
#endif
#ifdef OMBRES_PAGE
// Les ombres à essayer sur le toit d'essai : projetées depuis la tête du réverbère, et douces (nettes au contact,
// floues en s'éloignant de ce qui les porte).
uniform float uOmbresLampe, uDouces, uDouceur, uFlaque;
vec2 enDisque(int i, int n) {
  float f = sqrt((float(i) + .5) / float(n)), a = float(i) * 2.39996;
  return vec2(cos(a), sin(a)) * f;
}
#ifdef JEU
// Les lampes de la ville. Chacune suit la loi du réverbère de la page, à l'échelle de sa portée.
uniform vec4 uLampes[LAMPES];        // où elles sont, et jusqu'où elles portent
uniform vec3 uTeintes[LAMPES];       // leur couleur à l'écran, et leur force dedans
uniform vec3 uVers[LAMPES];          // vers où elles éclairent
uniform mat4 uVersLampe[LAMPES];     // de la ville à ce que voit chacune
uniform highp sampler2DShadow uOmbres, uOmbresVives;   // ce qu'elles voient : le décor, et ceux qui bougent
uniform highp sampler2D uDistO, uDistV;                // les mêmes distances, en mètres
uniform int uVives[VIVES], uNombre;
uniform float uSimples[LAMPES];        // 1 : une enseigne lointaine, aux ombres simples
uniform highp usampler2D uCarreaux;   // pour chaque carreau de l'image, les lampes qui le touchent : un bit chacune (carreaux.frag.glsl)
uvec2 lampesIci;                       // celles du carreau où est ce point
void choisirLampes() { lampesIci = uNombre > 0 ? texelFetch(uCarreaux, ivec2(gl_FragCoord.xy) / CARREAU, 0).xy : uvec2(0u); }
bool enReste(uvec2 m) { return (m.x | m.y) != 0u; }
/** La prochaine lampe de la liste, et l'en retire. */
int prochaine(inout uvec2 m) {
  bool bas = m.x != 0u;
  uint mot = bas ? m.x : m.y, bit = mot & (~mot + 1u);
  if (bas) m.x ^= bit; else m.y ^= bit;
  return (bas ? 0 : 32) + int(floatBitsToUint(float(bit)) >> 23) - 127;
}
#define VUE_LAMPE 2.904   // la tangente de la demi-ouverture d'une lampe (142 degrés)
#define VUE_PHARE 1.192   // et celle d'un phare (100 degrés)
#define PRES_LAMPE .12    // elles voient à partir de là, en mètres
/** Le soleil, calculé avec les formes : décor et persos ensemble. */
float ombreSoleil(Px x) { return textureLod(uT3, vUv, 0.).x; }
/** Une enseigne éclaire toute la rue, un phare seulement devant lui. */
float devant_(int i, vec3 l) { float d = dot(-l, uVers[i]); return i < FIXES ? smoothstep(-.25, .45, d) : smoothstep(.8, .94, d); }
float forte(vec3 c) { return max(c.r, max(c.g, c.b)); }
/** Une case d'une planche d'ombres : 1 si la lampe voit ce point, avec une pénombre qui s'élargit. */
float ombreCase(highp sampler2DShadow ombre, highp sampler2D dist, vec2 rang, vec2 cases, vec4 q, float portee, float ouverte) {
  vec3 c = q.xyz / q.w;
  if (max(abs(c.x - .5), abs(c.y - .5)) > .5 || c.z > 1.) return 1.;
  float parMetre = 1. / (2. * q.w * ouverte), net = cases.x / float(textureSize(dist, 0).x), rayon = net;
  // Quatre centimètres de marge, à la profondeur de ce point : une surface ne se fait pas d'ombre à elle-même.
  float z = c.z - .04 * PRES_LAMPE / (q.w * q.w);
  if (uDouces > .5) {
    float taille = .12 * uDouceur * portee / 6.8, somme = 0., n = 0., cherche = max(taille * 1.8 * parMetre, net);
    int nc = uLeger > .5 ? 10 : 24;
    for (int i = 0; i < nc; i++) {
      float v = textureLod(dist, (rang + clamp(c.xy + enDisque(i, nc) * cherche, .002, .998)) / cases, 0.).r;
      if (v > 0. && v < q.w - .06 * portee / 6.8) { somme += v; n += 1.; }
    }
    if (n < .5) return 1.;
    float cache = somme / n;
    rayon = clamp(taille * (q.w - cache) / cache * parMetre, net, .03);
  }
  float vu = 0.;
  // Un point sur quatre d'abord : tout en pleine lumière ou tout à l'ombre, les autres ne diraient rien de plus.
  for (int i = 3; i < 64; i += 4) vu += textureLod(ombre, vec3((rang + clamp(c.xy + enDisque(i, 64) * rayon, .002, .998)) / cases, z), 0.);
  if (vu < .001) return 0.;
  if (vu > 15.999) return 1.;
  vu = 0.;
  int nf = uLeger > .5 ? 20 : 64;
  for (int i = 0; i < nf; i++) vu += textureLod(ombre, vec3((rang + clamp(c.xy + enDisque(i, nf) * rayon, .002, .998)) / cases, z), 0.);
  return vu / float(nf);
}
/** La même en quatre lectures, au bord toujours aussi doux : une enseigne ne traverse ni un mur ni un auvent. */
float ombreSimple(vec2 rang, vec4 q) {
  vec3 c = q.xyz / q.w;
  if (max(abs(c.x - .5), abs(c.y - .5)) > .5 || c.z > 1.) return 1.;
  float z = c.z - .06 * PRES_LAMPE / (q.w * q.w), texel = float(COTE) / float(textureSize(uDistO, 0).x), vu = 0.;
  for (int i = 0; i < 4; i++) vu += textureLod(uOmbres, vec3((rang + clamp(c.xy + (vec2(i & 1, i >> 1) * 2. - 1.) * texel, .002, .998)) / float(COTE), z), 0.);
  return vu * .25;
}
/** 1 si la lampe i voit ce point. vivants : 1 pour compter aussi l'ombre de ceux qui bougent. */
float ombreLampe(int i, Px x, bool vivants) {
  vec4 q = uVersLampe[i] * vec4(x.p + x.n * .025, 1.);
  if (q.w <= 0.) return 1.;
  vec2 rang = vec2(i % COTE, i / COTE);
  float simple = uSimples[i], vu = 1.;
  if (simple > 0.) vu = ombreSimple(rang, q);
  if (simple >= 1.) return vu;
  float vraie = i < FIXES ? ombreCase(uOmbres, uDistO, rang, vec2(COTE), q, uLampes[i].w, VUE_LAMPE) : 1.;
  if (vivants) for (int k = 0; k < VIVES; k++) if (uVives[k] == i) vraie = min(vraie, ombreCase(uOmbresVives, uDistV, vec2(k, 0), vec2(VIVES, 1), q, uLampes[i].w, i < FIXES ? VUE_LAMPE : VUE_PHARE));
  vu = mix(vraie, vu, simple);
  return vu;
}
/** Plusieurs lampes s'ajoutent sans brûler ce qu'elles éclairent : une seule garde toute sa force. */
vec3 retenir(vec3 c, float libre) { float m = forte(c); return m > libre ? c * (libre + (m - libre) / (1. + (m - libre) * 1.6)) / m : c; }
/** Ce que les lampes posent sur le décor. total : de combien ce point est dans une flaque. */
vec3 flaques_(Px x, out float total) {
  vec3 somme = vec3(0.);
  total = 0.;
  for (uvec2 m = lampesIci; enReste(m);) {
    int i = prochaine(m);
    vec3 l = uLampes[i].xyz - x.p;
    float d = length(l);
    if (d >= uLampes[i].w * uFlaque) continue;
    l /= d;
    float f = .87 * smoothstep(0., .47, 1. - d / (uLampes[i].w * uFlaque)) * smoothstep(-.04, .28, dot(x.n, l)) * devant_(i, l);
    if (f * forte(uTeintes[i]) < .004) continue;
    total = 1. - (1. - total) * (1. - min(1., f * forte(uTeintes[i])));
    somme += uTeintes[i] * f * (uOmbresLampe > .5 ? ombreLampe(i, x, true) : 1.);
  }
  return retenir(somme, .87);
}
/** La lumière franche des lampes sur un corps : la même que celle de la page, pour chacune. large : la grande ombre de la tête et des habits. */
vec3 cles(Px x, vec3 n, float large) {
  vec3 somme = vec3(0.);
  for (uvec2 m = lampesIci; enReste(m);) {
    int i = prochaine(m);
    vec3 l = uLampes[i].xyz - x.p;
    float d = length(l);
    if (d >= uLampes[i].w * 1.02) continue;
    l /= d;
    float f = smoothstep(-.02, .62, max(0., 1. - d / uLampes[i].w)) * smoothstep(-.03, .1, dot(n, l)) * devant_(i, l);
    if (f * forte(uTeintes[i]) < .004) continue;
    somme += mix(uTeintes[i], vec3(forte(uTeintes[i])), .18) * f * mix(1., large, smoothstep(.4, .85, dot(l, uVersMelee))) * ombreLampe(i, x, false);
  }
  return retenir(somme, 1.);
}
float principale(vec3 p, out vec3 vers, out vec3 teinte) {
  vec3 somme = vec3(0.), ton = vec3(0.);
  float niveau = 0.;
  for (uvec2 m = lampesIci; enReste(m);) {
    int i = prochaine(m);
    vec3 l = uLampes[i].xyz - p;
    float d = length(l);
    if (d >= uLampes[i].w * 1.02) continue;
    l /= d;
    float f = smoothstep(-.02, .62, max(0., 1. - d / uLampes[i].w)) * devant_(i, l);
    somme += l * f * forte(uTeintes[i]);
    ton += uTeintes[i] * f;
    niveau = max(niveau, f * forte(uTeintes[i]));
  }
  vers = dot(somme, somme) > 1e-6 ? normalize(somme) : vec3(0., 1., 0.);
  teinte = ton / max(forte(ton), 1e-4);
  return niveau;
}
#else
uniform highp sampler2DShadow uOmbreS, uOmbreL;   // la profondeur vue du soleil, et vue de la lampe
uniform sampler2D uDistS, uDistL;                  // les mêmes distances, à lire telles quelles
uniform mat4 uVersSoleil, uVersLampeM;
#define VUE_LAMPE 2.747   // la tangente de la demi-ouverture de la lampe (140 degrés)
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
#ifdef JEU
vec3 lampes(Px x) {
  vec3 somme = vec3(0.);
  for (uvec2 m = lampesIci; enReste(m);) {
    int i = prochaine(m);
    somme += lampe(x, uLampes[i].xyz, uTeintes[i], uLampes[i].w) * devant_(i, normalize(uLampes[i].xyz - x.p));
  }
  return retenir(somme, .87);
}
#else
vec3 lampes(Px x) { return lampe(x, uLampe - vec3(0., .25, 0.), vec3(1., .72, .42), 6.8) * smoothstep(.35, .65, x.vis); }
#endif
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
#ifdef JEU
  return textureLod(uT1, uv, 0.).a < -1.;   // le jeu a déjà fait le tri (formes.frag.glsl)
#else
  return false;
#endif
}
bool presDUnEffet(vec2 uv, float loin) {
  for (int i = 0; i < 8; i++) {
    float a = float(i) * .785398;
    if (effet(uv + vec2(cos(a), sin(a)) * loin / uRes)) return true;
  }
  return false;
}
vec4 look(vec2 uv) {
#ifdef PARTIE
  // Le jeu peint le décor, les corps et le ciel l'un après l'autre : chacun n'a que son calcul à faire (heros.ts).
  int famille_ = familleEn(uv);
  if ((famille_ == 0 ? 2 : famille_ <= DESSIN ? 1 : 0) != PARTIE) discard;
#endif
  Px x = lire(uv);
#if defined(PARTIE) && PARTIE == 2
  x.fam = 0;
#endif
#ifdef PARTIE
  x.perso = PARTIE == 1;
#endif
  vec2 pix = uv * uRes;
#ifdef JEU
  choisirLampes();
  if (x.perso) choisirTete(x.p);
  vec3 versP = vec3(0., 1., 0.), teinteP = vec3(1.);
  float niveauP = x.perso && uNuit > 0. ? principale(x.p, versP, teinteP) : 0.;
#endif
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
#ifdef JEU
    float famille = -x.num;
#else
    float famille = floor(x.num / 512.);
#endif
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
#ifdef JEU
    vec3 vl = niveauP > .01 ? versP : uSoleil;
#else
    vec3 vl = normalize(uLampe - x.p);
#endif
    sens = normalize(vec2(dot(vl, uDroite) >= -.15 ? 1. : -1., .55 + .5 * max(0., dot(vl, haut))));
  }
#endif
#if !defined(PARTIE) || PARTIE == 2
  if (x.fam == 0) {
    teinte = ciel(x.vers, eclat);
#ifdef JEU
    // Un grillage ou une lueur devant le ciel : ce qu'il en laisse passer, et sa couleur.
    teinte = teinte * clamp(x.ombre - x.clair, 0., 1.) + x.clair * mix(1., .35, uNuit);
#endif
    teinte = mix(teinte, teinte * mix(vec3(.2, .17, .42), vec3(.3, .27, .6), lum(teinte)), uPenombre * mix(1., .65, uNuit));
  } else
#endif
  if (x.perso) {
    // Ses yeux et ses traits dessinés ne brillent pas tout seuls la nuit.
#ifdef JEU
    if (x.fam == DESSIN) teinte = x.clair * mix(vec3(1.), vec3(.62, .64, .82) + mix(teinteP, vec3(.65), .2) * .3 * niveauP, uNuit);
#else
    if (x.fam == DESSIN) teinte = x.clair * mix(vec3(1.), vec3(.62, .64, .82) + vec3(.3, .2, .1) * smoothstep(-.02, .62, max(0., 1. - distance(x.p, uLampe) / 6.8)), uNuit);
#endif
    else {
      {
        // Une ombre au bord net : la surface qui se détourne du soleil, et ce qui le cache. Ses deux couleurs sont les siennes,
        // poussées : le côté au soleil chaud, l'ombre froide et profonde. Un noir reste noir.
        float seuil = x.fam == PEAU ? -.08 : x.fam == CHEVEUX ? -.12 : .14;
        float t = smoothstep(seuil - .008, seuil + .008, x.s) * ombrePortee(x);
        vec3 clair = saturer(x.clair * (x.fam == TISSU ? vec3(1.2, 1.2, 1.21) : vec3(1.03, 1.03, 1.03)), 1.14);
        vec3 ombre = saturer(x.ombre * (x.fam == CHEVEUX ? vec3(.84, .7, .76) : x.fam == PEAU ? vec3(.93, .8, .88) : vec3(.6, .56, .86)), 1.14);
        teinte = mix(ombre, clair, t);
#ifdef JEU
        teinte *= mix(.86, 1.07, smoothstep(0., 1.5, x.p.y - uPied));
#else
        teinte *= mix(.86, 1.07, smoothstep(0., 1.5, x.p.y - uCentre.y));
#endif
        // La nuit, il est éclairé comme le décor : le ciel bleu sombre partout, et le réverbère, depuis sa vraie place.
        if (uNuit > 0.) {
#ifndef JEU
          vec3 vers = uLampe - vec3(0., .25, 0.) - x.p;
          float loin = length(vers);
          vers /= loin;
#endif
          // Les cheveux et le visage prennent la forme de la tête entière : une grande ombre, pas une par mèche.
          vec3 n = x.n;
          if (x.fam == CHEVEUX || (x.fam == PEAU && distance(x.p, uTete) < .3)) n = normalize(mix(x.n, normalize(x.p - uTete), x.fam == CHEVEUX ? .7 : .62));
#ifndef JEU
          float niveau = smoothstep(-.02, .62, max(0., 1. - loin / 6.8));
          float face = smoothstep(-.03, .1, dot(n, vers));
          // Sur le visage, la frange pose une ombre sans avaler les yeux.
          float eclaire_ = face > 0. ? face * mix(1., ombreLarge(x), x.fam == PEAU && distance(x.p, uTete) < .3 ? .35 : 1.) : 0.;
#endif
          vec3 ciel_ = mix(vec3(.19, .21, .47), vec3(.32, .38, .68), smoothstep(-.6, .8, n.y));
          if (x.fam == PEAU || x.fam == CHEVEUX) ciel_ *= vec3(1.18, 1.1, 1.04);
#ifdef JEU
          vec3 cle = cles(x, n, mix(1., ombreLarge(x), x.fam == PEAU && distance(x.p, uTete) < .3 ? .35 : 1.)) * 1.05;
#else
          vec3 cle = vec3(1., .77, .52) * niveau * eclaire_ * 1.05;
#endif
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
#ifdef JEU
      lumiere = mix(vec3(1., .97, .93), mix(teinteP, vec3(1.), .06) * 1.3 * niveauP, uNuit);
#else
      lumiere = mix(vec3(1., .97, .93), vec3(1., .74, .46) * 1.3 * smoothstep(-.02, .62, max(0., 1. - distance(x.p, uLampe) / 6.8)), uNuit);
#endif
      teinte += bord * lumiere * (.035 + x.clair * mix(.6, .6, uNuit)) * (1. - .55 * lum(teinte));
      float autre = lisiere(uv, x, vec2(-sens.x, sens.y * .3), .011) * (1. - bord);
      teinte += autre * mix(vec3(.55, .62, 1.) * .22, vec3(.4, .55, 1.) * .14, uNuit) * (.1 + x.clair);
      eclat = (bord * .3) * jour;
    }
  } else {
    float vive = max(x.clair.r, max(x.clair.g, x.clair.b));
    vec3 an = abs(x.n);
    vec2 st = an.y > .6 ? x.p.xz : (an.x > an.z ? x.p.zy : x.p.xy);
    float tache = fbm(st * vec2(.8, 1.2) + 1.6 * vec2(fbm(st * 2.3), fbm(st * 2.3 + 7.)));
    // Une nappe de lumière sur le milieu de la scène, plus sombre vers les bords : l'oeil va à l'action.
    float nappe = smoothstep(17., 3., length(x.p.xz - uCentre.xz));
    {
      float t = smoothstep(-.012, .012, x.s) * smoothstep(.4, .6, x.vis);
#ifdef OMBRES_PAGE
      if (uDouces > .5) t = smoothstep(-.012, .012, x.s) * ombreSoleil(x);
#endif
      vec3 clair = saturer(x.clair * vec3(.9, .915, .93), 1.18);
      vec3 ombre = saturer(x.ombre * vec3(.66, .7, .9), 1.02);
      vec3 jourT = mix(ombre, clair, t) * mix(.78, 1.03, nappe);
      // La nuit : bleu profond sous la lune, et les lampes qui posent leurs couleurs.
#ifdef OMBRES_PAGE
      vec3 nuitT = vec3(0.);
      if (uNuit > 0. && uOmbresLampe <= .5) nuitT = x.clair * mix(vec3(.07, .08, .23), vec3(.15, .2, .46), t) + saturer(x.clair, 1.2) * lampes(x) * .55;
      else if (uNuit > 0.) {
        // Sous la lampe c'est elle qui fait les ombres : celle de la lune s'y efface, et reprend hors de la flaque.
#ifdef JEU
        float f;
        vec3 lampes_ = flaques_(x, f);
#else
        float f = flaque(x);
        vec3 lampes_ = f > 0. ? vec3(1., .72, .42) * f * ombreLampe(x) : vec3(0.);
#endif
        float sous = smoothstep(0., .6, f);
        nuitT = x.clair * mix(vec3(.07, .08, .23), vec3(.15, .2, .46), mix(t, .55, sous)) + saturer(x.clair, 1.2) * lampes_ * .82;
      }
#else
      vec3 nuitT = x.clair * mix(vec3(.07, .08, .23), vec3(.15, .2, .46), t) + saturer(x.clair, 1.2) * lampes(x) * .55;
#endif
      teinte = mix(jourT, nuitT, uNuit);
      // Ce qui éclaire tout seul : la tête du réverbère et les fenêtres allumées. L'enseigne n'a que la légère lueur du jeu.
      if (x.fam == ENSEIGNE) { teinte = mix(teinte, x.clair * .9, .7 * uNuit); eclat = .1 * uNuit; }
#ifdef JEU
      if (x.fam == ALLUMEE) {
        // Les couleurs des fenêtres et des néons sont les leurs. Une lampe ou un néon rayonne plus qu'une fenêtre.
        teinte = mix(teinte, x.clair, uNuit);
        eclat = mix(.45, .8, smoothstep(.6, .95, textureLod(uNature, uv, 0.).y)) * uNuit;
      }
#else
      if (distance(x.p, uLampe) < .35) { if (x.fam == ALLUMEE) { teinte = mix(teinte, vec3(1., .9, .66), uNuit); eclat = .9 * uNuit; } }
      else if (x.fam == ALLUMEE || x.fam == FENETRE) {
        vec2 case_ = floor(vec2(x.p.x + x.p.z, x.p.y) / vec2(2.1, 3.));
        float h = hacher(case_ + 13.), k = hacher(case_);
        if (x.fam == ALLUMEE || h > .66) {
          teinte = mix(teinte, k < .62 ? vec3(1., .8, .42) : k < .82 ? vec3(.5, .88, 1.) : vec3(1., .5, .76), uNuit);
          eclat = max(eclat, .45 * uNuit);
        }
      }
#endif
    }
#if defined(OMBRES_PAGE) && !defined(JEU)
    // Les fenêtres éclairent leur façade. Celles qui sont allumées brillent déjà : elles n'en reçoivent pas.
    if (uFenetres > .5 && uNuit > 0. && (x.fam == VILLE || (x.fam == FENETRE && eclat == 0.)))
      teinte += (x.clair * .9 + .06) * lueurFenetres(x) * .24 * uFenForce * uNuit;
#endif
    float peint = smoothstep(.53, .57, tache) * .03 - smoothstep(.43, .39, tache) * .05;
    teinte *= 1. + SANS_TEXTURE * peint * mix(1., .5, smoothstep(15., 60., x.dist)) * (an.y > .6 ? mix(.8, .35, uNuit) : 1.);
    float auLoin = smoothstep(26., 120., x.dist) * mix(.66, .4, uNuit);
#ifdef JEU
    auLoin = max(auLoin, textureLod(uNature, uv, 0.).z);   // les immeubles du bout de la ville se fondent dans l'air
#endif
    teinte = mix(teinte, mix(vec3(.64, .79, .98), vec3(.09, .11, .3), uNuit), auLoin);
  }
  // Les effets à essayer sur la surface : son grain, sa matière, puis la lumière qui rebondit.
#ifdef DOUX
  lireLeDoux(uv, x);
#endif
  if (x.fam != 0 && x.fam != DESSIN && x.fam != ENSEIGNE && x.fam != ALLUMEE) {
    if (uBruit > .5) teinte = grener(uv, x, teinte);
    if (uPBR > .5) { vec3 faite = matiere(uv, x, teinte); teinte = max(mix(teinte, faite, doseMatiere), 0.); }
#ifdef DOUX
    if (uGI > .5) teinte = mix(teinte, rebondPose(uv, x, teinte, recuDoux), uGIForce);
#else
    if (uGI > .5) teinte = mix(teinte, rebond(uv, x, teinte), uGIForce);
#endif
  }
  // L'occlusion ambiante, à la manière d'un dessin : un aplat teinté, net mais léger. Le serré pour le menton, la cape et les
  // plis, le large pour le contact des pieds et le bas des murs. Ni sur les yeux, ni sur ce qui éclaire, ni au loin.
  if (uAO > .5 && x.fam != 0 && x.fam != DESSIN && x.fam != ENSEIGNE && x.fam != ALLUMEE && x.dist < 40.) {
#ifdef DOUX
    vec2 creux_ = creuxDoux;
#else
    vec2 creux_ = vec2(bouche(uv, x, .14 * uAOLarge), bouche(uv, x, .34 * uAOLarge));
#endif
    float serre = smoothstep(.07, .13, creux_.x), large = smoothstep(.01, .2, creux_.y);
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
#if defined(PARTIE) && PARTIE == 2
  float c = 0.;
#else
  float c = contour(uv, demi);
#endif
  if (c > 0. && presDUnEffet(uv, demi + 2.)) c = 0.;
  vec3 trait = x.perso ? saturer(teinte, 1.3) * vec3(.38, .28, .36) : teinte * vec3(.56, .58, .8);
  float force = x.perso ? mix(.92, .65, dedans) : mix(.75, 0., smoothstep(14., 55., x.dist));
  // Au soleil, le haut des murs accroche un filet clair.
  if (!x.perso && x.fam == MUR) teinte = mix(teinte, vec3(.99, .99, .98), lisiere(uv, x, vec2(0., 1.), .05) * .4 * jour * (1. - uPenombre) * (1. - smoothstep(20., 60., x.dist)));
  teinte = mix(teinte, trait, c * force);
#ifdef JEU
  // La lumière des effets et des fenêtres, posée par-dessus : l'alpha dit ce qu'elle laisse voir de la surface.
  vec4 lueur = textureLod(uLueur, uv, 0.);
  teinte = teinte * lueur.a + lueur.rgb;
  eclat = max(eclat * lueur.a, smoothstep(.25, .8, lum(lueur.rgb)) * .42);
#endif
  return vec4(teinte, eclat);
}`

/** Le jeu seulement : ce que le look relit avec DOUX. Se place après COMMUN et HEROS. Les corps n'y sont pas, ils gardent leur calcul fin. */
export const DOUCEUR = /* glsl */ `
layout(location = 1) out highp vec4 sortie2;
void main() {
  // Un vrai point de l'image, et pas un mélange de quatre.
  vec2 uv = (floor(gl_FragCoord.xy) * 2. + 1.5) / uRes;
  sortie = sortie2 = vec4(0.);
  int famille_ = familleEn(uv);
  if (famille_ <= DESSIN) return;
  Px x = lire(uv);
  sortie2.zw = textureLod(uT2, uv, 0.).xy;
  sortie.a = x.dist;
  if (famille_ == ENSEIGNE || famille_ == ALLUMEE) return;
  if (uGI > .5) sortie.rgb = rebondRecu(uv, x);
  if (uAO > .5 && x.dist < 40.) sortie2.xy = vec2(bouche(uv, x, .14 * uAOLarge), bouche(uv, x, .34 * uAOLarge));
}`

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
#ifdef JEU
  // En jeu, le flou commence à tant de mètres derrière le perso. Sous zéro : celui de la page, pour les scènes.
  uniform float uNetDe;
#endif
// Les curseurs des effets.
uniform float uToneForce, uToneSeuil, uToneExpo, uEtChaud, uEtSatu, uEtContr, uDebordForce;
uniform float uBrumeDens, uBrumeHaut, uBrumeDe, uBrumeLampe, uNetZone;
uniform sampler2D uNet1, uNet2;
uniform vec2 uPlans;
#ifdef JEU
  uniform float uSol;                  // la hauteur du sol où il se tient
  uniform float uBrumeBas, uBrumeSommet, uBrumePlafond;   // la nappe : entre quelles hauteurs, et ce qu'elle cache au plus
  uniform vec4 uCones[CONES];          // les lampes dont la lumière se voit dans l'air : où, et leur échelle (1 : le réverbère de la page)
  uniform vec3 uConesTeinte[CONES], uConesVers[CONES];
  uniform int uNbCones;
#else
  uniform vec3 uLampe;
  const float uSol = 0.;
#endif

/** De 0 (net) à 1 : de combien un point est flou quand l'objectif fait le point sur le perso. */
float flouEn(vec2 uv) {
#ifdef JEU
  int fam = int(textureLod(uT0, uv, 0.).a + .5);
  if (fam >= 1 && fam <= 4) return 0.;   // lui et ses adversaires sont toujours nets
#endif
  float d = textureLod(uProf, uv, 0.).r, dist = uPlans.x * uPlans.y / (uPlans.y - d * (uPlans.y - uPlans.x));
#ifdef JEU
  if (uNetDe >= 0.) return clamp((dist - uFoyer - uNetDe) / (uNetDe * 1.5 + 10.), 0., 1.);
#endif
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
#ifdef JEU
/** xyz : ce que les lampes laissent passer de l'image, par couleur ; w : ce que la nappe en cache. */
vec4 voiler(vec2 uv) {
  vec4 voile_ = vec4(1., 1., 1., 0.);
  #define ICI uv
#else
vec3 brumer(vec3 c) {
  #define ICI vUv
#endif
  float d = textureLod(uProf, ICI, 0.).r;
  vec4 w = uInvVP * vec4(ICI * 2. - 1., min(d, .99999) * 2. - 1., 1.);
  vec3 v = w.xyz / w.w - uOeil;
  float loin = length(v);
  v /= loin;
  int n = uLeger > .5 ? 12 : 24;
  float nuit = uNuitApres, epais = 0.;
  vec3 teinte = mix(vec3(.76, .84, .99), vec3(.2, .21, .44), nuit);
#ifdef JEU
  // Une nappe entre deux hauteurs, comptées depuis la rue (sous terre, depuis le sol où il se tient) : elle ne voile que ce
  // qui la traverse. Au ras du sol si elle commence à zéro, sinon ses deux bords sont doux.
  float rue = uSol < -1. ? uSol : 0.;
  float bas = rue + uBrumeBas, haut = rue + max(uBrumeSommet, uBrumeBas + .5), mou = clamp((haut - bas) * .3, .25, 3.);
  float posee = step(uBrumeBas, .25);
  // La part du regard qui est dans la nappe. Le ciel est compté comme un mur à 250 m.
  float de = uBrumeDe, a = min(loin, d < .99999 ? 500. : 250.);
  float t0 = (mix(bas - mou, -1e4, posee) - uOeil.y) / (abs(v.y) < 1e-4 ? 1e-4 : v.y), t1 = (haut + mou - uOeil.y) / (abs(v.y) < 1e-4 ? 1e-4 : v.y);
  de = max(de, min(t0, t1));
  a = min(a, max(t0, t1));
  if (a > de) {
    float pas = (a - de) / float(n);
    for (int i = 0; i < n; i++) {
      float t = de + (float(i) + .5) * pas;
      vec3 q = uOeil + v * t;
      float nappe = mix(smoothstep(bas - mou, bas + mou, q.y), 1., posee) * (1. - smoothstep(haut - mou, haut + mou, q.y));
      // De près, des bouffées qui dérivent ; au loin, leur moyenne.
      float pres = smoothstep(60., 25., t);
      float gros = pres > 0. ? .35 + 1.3 * smoothstep(.38, .68, bouffee(q * vec3(.55, 1.3, .55) + vec3(uTemps * .22, 0., uTemps * .1))) : 1.;
      epais += nappe * mix(1., gros, pres) * pas;
    }
    // Elle arrive en douceur à la distance choisie.
    epais *= smoothstep(uBrumeDe - .5, uBrumeDe + 4., min(loin, a));
  }
  voile_.w = uBrumePlafond * (1. - exp(-epais * uBrumeDens * mix(.016, .02, nuit)));
#else
  float bout = min(loin, 48.), debut = min(uBrumeDe, bout), pas = (bout - debut) / float(n);
  for (int i = 0; i < n; i++) {
    vec3 q = uOeil + v * (debut + (float(i) + .5) * pas);
    float nappe = exp(-max(q.y - uSol, 0.) / (.95 * uBrumeHaut));
    if (nappe > .02) epais += nappe * smoothstep(.38, .68, bouffee(q * vec3(.55, 1.3, .55) + vec3(uTemps * .22, 0., uTemps * .1))) * pas;
  }
  float voile = 1. - exp(-(epais * mix(.11, .22, nuit) + max(loin - debut, 0.) * mix(.006, .009, nuit) * step(d, .99999)) * uBrumeDens);
  c = mix(c, teinte, voile * .85);
#endif
#ifdef JEU
  for (int k = 0; k < uNbCones; k++) {
    float e = uCones[k].w, bout_ = loin / e;
    vec3 o = (uOeil - uCones[k].xyz) / e;
    float b = dot(o, v), delta = b * b - dot(o, o) + 30.;
    if (delta <= 0.) continue;
    float de = max(-b - sqrt(delta), 0.), a = min(-b + sqrt(delta), bout_);
    if (a <= de) continue;
    float p2 = (a - de) / float(n + n / 6), lueur = 0.;
    for (int i = 0; i < n + n / 6; i++) {
      vec3 q = o + v * (de + (float(i) + .5) * p2);
      float l = length(q);
      lueur += smoothstep(.72, .9, dot(q, uConesVers[k]) / max(l, 1e-3)) / (1. + l * l * .3) * (.75 + .5 * bouffee(q * 1.6 + vec3(0., uTemps * .25, 0.))) * p2;
    }
    voile_.rgb *= 1. - uConesTeinte[k] * min(lueur * .42 * uBrumeLampe, .85) * nuit;
  }
  return voile_;
#else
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
#endif
}
#ifdef JEU
#ifdef DOUX
uniform sampler2D uVoile;
/** Le voile, calculé un point sur deux dans chaque sens : chaque point reprend ceux qui sont à sa distance. */
vec4 voileIci() {
  ivec2 taille = textureSize(uVoile, 0), pleine = textureSize(uProf, 0) - 1;
  vec2 q = gl_FragCoord.xy * .5 - .5, f = fract(q);
  ivec2 coin = ivec2(floor(q));
  float d = textureLod(uProf, vUv, 0.).r, ici = uPlans.y - d * (uPlans.y - uPlans.x);
  vec4 somme = vec4(0.);
  float poids = 0.;
  for (int i = 0; i < 4; i++) {
    ivec2 k = ivec2(i & 1, i >> 1), ou = clamp(coin + k, ivec2(0), taille - 1);
    float la = uPlans.y - texelFetch(uProf, min(ou * 2 + 1, pleine), 0).r * (uPlans.y - uPlans.x);
    vec2 p = mix(1. - f, f, vec2(k));
    // Le rapport des deux distances.
    float ecart = (max(la, ici) / max(min(la, ici), 1e-6) - 1.) * 12., w = (p.x * p.y + .02) * (1e-4 + exp(-ecart * ecart));
    somme += texelFetch(uVoile, ou, 0) * w;
    poids += w;
  }
  return somme / poids;
}
#else
vec4 voileIci() { return voiler(vUv); }
#endif
vec3 brumer(vec3 c) {
  vec4 voile_ = voileIci();
  c = mix(c, mix(vec3(.76, .84, .99), vec3(.2, .21, .44), uNuitApres), voile_.w);
  return 1. - (1. - c) * voile_.rgb;
}
#endif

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

#ifdef VOILE
void main() { sortie = voiler((floor(gl_FragCoord.xy) * 2. + 1.5) / uRes); }
#else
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
#endif
`

/** Profondeur de champ, premier temps : chaque point pèse dans le flou autant qu'il est flou lui-même. */
export const NET_PRE = /* glsl */ `
in vec2 vUv;
out vec4 sortie;
uniform sampler2D uImage, uProf;
#ifdef JEU
  uniform sampler2D uT0;
  uniform float uNetDe;
#endif
uniform vec2 uPlans, uPas;
uniform float uFoyer, uNetZone;
void main() {
  float d = textureLod(uProf, vUv, 0.).r, dist = uPlans.x * uPlans.y / (uPlans.y - d * (uPlans.y - uPlans.x));
  float w = clamp(abs(dist - uFoyer) / (uFoyer * 1.7) - uNetZone, 0., 1.) + .002;
#ifdef JEU
  if (uNetDe >= 0.) w = clamp((dist - uFoyer - uNetDe) / (uNetDe * 1.5 + 10.), 0., 1.) + .002;
  int fam = int(textureLod(uT0, vUv, 0.).a + .5);
  if (fam >= 1 && fam <= 4) w = .002;
#endif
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
/**
 * Les particules : des pétales et des poussières qui flottent. Tout leur mouvement est calculé par la carte graphique, dans les sommets.
 * Dans le jeu, elles suivent celui qu'on regarde, et chaque lampe proche les éclaire.
 */
export const GRAINS_SOMMETS = /* glsl */ `in vec4 graine;
uniform float uTemps, uEch, uNuit, uTaille, uPetales; uniform vec2 uRes;
#ifdef JEU
  uniform vec4 uCones[CONES];
  uniform vec3 uConesVers[CONES], uCentre;
  uniform int uNbCones;
  uniform float uSol;
#else
  uniform vec3 uLampe;
  const vec3 uCentre = vec3(0.);
  const float uSol = 0.;
#endif
out float vPetale, vTourne, vLampe;
void main() {
  vPetale = step(1. - uPetales, graine.w);
  vec3 boite = vec3(10., 3.2, 10.), ici = vec3(uCentre.x, 0., uCentre.z);
  vec3 allure = vec3(.3 + .3 * graine.w, mix(.05 * (graine.y - .5), -.24, vPetale), .07);
  vec3 p = fract(graine.xyz + (allure * uTemps - ici) / boite) * boite - vec3(5., 0., 5.) + ici + vec3(0., uSol, 0.);
  p += vec3(sin(uTemps * .9 + graine.w * 40.), sin(uTemps * 1.3 + graine.x * 40.), cos(uTemps * .7 + graine.z * 40.)) * vec3(.18, .12, .18);
  vec4 vue = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * vue;
  gl_PointSize = clamp(mix(.032, .11, vPetale) * uTaille * projectionMatrix[1][1] * uRes.y * .5 / -vue.z, 2.5 * uEch * uTaille, 30. * uEch * uTaille);
  vTourne = uTemps * (1. + 2. * graine.x) + graine.z * 20.;
#ifdef JEU
  vLampe = 0.;
  for (int k = 0; k < uNbCones; k++) {
    vec3 q = (p - uCones[k].xyz) / uCones[k].w;
    vLampe = max(vLampe, smoothstep(.55, .9, dot(q, uConesVers[k]) / max(length(q), 1e-3)) / (1. + dot(q, q) * .12) * uNuit);
  }
#else
  vec3 q = p - uLampe;
  vLampe = smoothstep(.55, .9, -q.y / max(length(q), 1e-3)) / (1. + dot(q, q) * .12) * uNuit;
#endif
}`
export const GRAINS = /* glsl */ `uniform sampler2D uProf; uniform vec2 uRes; uniform float uNuit;
in float vPetale, vTourne, vLampe;
out vec4 sortie;
void main() {
  // Cachée par ce qui est devant.
  if (textureLod(uProf, gl_FragCoord.xy / uRes, 0.).r < gl_FragCoord.z) discard;
  vec2 p = gl_PointCoord * 2. - 1.;
  p = mat2(cos(vTourne), sin(vTourne), -sin(vTourne), cos(vTourne)) * p;
  if (vPetale > .5) {
    // Un pétale qui tourne sur lui-même : plus ou moins de face.
    p.y *= 1.9 + .9 * sin(vTourne * 1.7);
    float a = smoothstep(1., .75, length(p));
    vec3 c = mix(vec3(1., .5, .42), vec3(1., .74, .66), step(0., p.x));
    c = mix(c, c * vec3(.4, .38, .7), uNuit * (1. - min(vLampe * 2.5, 1.)));
    sortie = vec4(c, a);
  } else {
    float a = smoothstep(1., .2, length(p));
    vec3 c = mix(vec3(1., .97, .86), mix(vec3(.55, .66, 1.), vec3(1., .78, .42), min(vLampe * 2.5, 1.)), uNuit);
    sortie = vec4(c, a * mix(.75, .35 + min(vLampe * 2., .6), uNuit));
  }
}`
/** Des grains tirés au sort, toujours les mêmes : quatre nombres chacun, de 0 à 1. */
export function semer(combien) {
  let graine = 11
  return Float32Array.from({ length: combien * 4 }, () => (graine = (graine * 16807) % 2147483647) / 2147483647)
}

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
