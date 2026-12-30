// Le rendu My Hero : on repart de l'image composée par le jeu (ses couleurs, ses ombres, ses lampes, sa pluie) et on
// y pose une lumière franche, un ciel peint, un trait fin et de la couleur de ce qu'il cerne.
// Tiré de outils/looks, tel que Théo l'a réglé (voir effets.ts).
in vec2 vEcran;
out vec4 sortie;
uniform sampler2D uImage;     // l'image composée par le jeu, sans son trait
uniform sampler2D uCouleur;   // les aplats : l'alpha dit ce qui brille
uniform sampler2D uEncre;     // normale, numéro de pièce et famille de trait
uniform sampler2D uProf;
uniform mat4 uVP, uInvVP;
uniform vec3 uOeil, uSoleil, uDroite, uAvant;
uniform vec2 uRes, uPlans;
uniform float uTemps, uTrait, uEch, uMaille;
uniform vec3 uCentre;   // les pieds de celui qu'on regarde
const float uScene = 1.;
uniform float uNuit;    // 0 le jour, 1 la nuit
uniform vec3 uTete;     // le milieu de la tête de celui qu'on suit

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

/** La famille de trait et le numéro de pièce que le jeu a écrits en ce point. */
vec2 marque(vec2 uv) { vec4 e = textureLod(uEncre, uv, 0.); return vec2(floor(e.w * 255. + .5), floor(e.z * 255. + .5)); }
/** Les deux éclats des coups (éclair d'encre 198, choc 211 numéro 60) sont de la lumière. */
bool lueurDeCoup(vec2 m) { return abs(m.x - 198.) < .5 || (abs(m.y - 60.) < .5 && (abs(m.x - 203.) < .5 || abs(m.x - 211.) < .5)); }
/** La famille du look, sans distinguer ce que le contour confond : la peau du tissu, les murs entre eux. */
int familleEn(vec2 uv) {
  if (textureLod(uProf, uv, 0.).r >= 1.) return 0;
  vec2 m = marque(uv);
  if (lueurDeCoup(m)) return DESSIN;
  if (m.x < 199.5) return MUR;
  if (abs(m.x - 201.) < .5 || m.x > 210.5) return CHEVEUX;
  return abs(m.x - 203.) < .5 ? DESSIN : TISSU;
}
/** Une peau : un brun chaud, ni trop vif ni trop sombre. */
bool peau(vec3 c) {
  float v = c.g / max(c.r, .01), w = c.b / max(c.r, .01);
  return c.r > .22 && v > .5 && v < .86 && w > .3 && w < .75 && c.r - c.b > .1;
}
/** Sa couleur, et sa famille entière. */
vec4 T0(vec2 uv) {
  vec3 teinte = textureLod(uImage, uv, 0.).rgb;
  float d = textureLod(uProf, uv, 0.).r;
  if (d >= 1.) return vec4(teinte, 0.);
  vec4 aplat = textureLod(uCouleur, uv, 0.), e = textureLod(uEncre, uv, 0.);
  vec2 m = floor(e.wz * 255. + .5);
  if (lueurDeCoup(m)) return vec4(aplat.rgb, float(DESSIN));
  int fam;
  if (m.x > 199.5) fam = abs(m.x - 201.) < .5 || m.x > 210.5 ? CHEVEUX : abs(m.x - 203.) < .5 ? DESSIN : peau(aplat.rgb) ? PEAU : TISSU;
  else if (aplat.a < .9) fam = max(teinte.r, max(teinte.g, teinte.b)) - min(teinte.r, min(teinte.g, teinte.b)) > .35 ? ENSEIGNE : ALLUMEE;
  else fam = deplier(e.xy).y > .7 ? SOL : distanceDe(d) > 45. ? VILLE : MUR;
  return vec4(teinte, float(fam));
}
/** Deux fois le numéro : on ne cerne que deux pièces qui diffèrent d'au moins 2. */
float numeroEn(vec2 uv) {
  if (textureLod(uProf, uv, 0.).r >= 1.) return 0.;
  vec2 m = marque(uv);
  return 2. * m.y + 512. * m.x;
}
vec4 T2(vec2 uv) {
  vec2 n = textureLod(uEncre, uv, 0.).xy;
  return vec4(n, dot(deplier(n), uSoleil) - .04, 1.);
}

Px lire(vec2 uv) {
  Px x;
  vec4 a = T0(uv), c = T2(uv);
  x.clair = a.rgb; x.ombre = a.rgb * vec3(.84, .8, .9); x.fam = int(a.a + .5); x.num = numeroEn(uv);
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
    vec2 num = vec2(numeroEn(uv + pas), numeroEn(uv - pas));
    int fa = familleEn(uv + pas), fb = familleEn(uv - pas);
    float da = textureLod(uProf, uv + pas, 0.).r, db = textureLod(uProf, uv - pas, 0.).r;
    bool perso = ici.perso || (fa >= PEAU && fa <= DESSIN) || (fb >= PEAU && fb <= DESSIN);
    vec2 autre = step(vec2(1.5), abs(num - ici.num));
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
      if (fa != 0 && fa != DESSIN) pli.x = 1. - dot(ici.n, deplier(textureLod(uEncre, uv + pas, 0.).xy));
      if (fb != 0 && fb != DESSIN) pli.y = 1. - dot(ici.n, deplier(textureLod(uEncre, uv - pas, 0.).xy));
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
uniform highp sampler2DShadow uOmbreP;   // la profondeur du perso vue du soleil, au millimètre
uniform mat4 uVersOmbreP;
uniform float uOmbreFlou;   // cinq millimètres, à l'échelle de cette carte
uniform float uTextures;    // le jeu a ses murs peints : le look ne pose pas ses taches par-dessus
uniform float uPenombre;    // un gros pouvoir : la ville s'assombrit (le jeu l'a déjà fait sur le décor, pas sur le ciel du look)
/** La vraie ombre portée : 1 au soleil, 0 quand une mèche, la tête ou un habit est entre ce point et le soleil. Bord net. */
float ombrePortee(Px x) {
  vec3 p = x.p + x.n * .004;
  vec4 q = uVersOmbreP * vec4(p, 1.);
  vec3 c = q.xyz / q.w;
  if (max(abs(c.x - .5), abs(c.y - .5)) > .5 || c.z > 1.) return 1.;
  c.z -= .0009;
  float somme = texture(uOmbreP, c);
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.39996, r = sqrt((float(i) + 1.) / 12.) * uOmbreFlou;
    somme += texture(uOmbreP, vec3(c.xy + vec2(cos(a), sin(a)) * r, c.z));
  }
  return smoothstep(.42, .58, somme / 13.);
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
uniform float uPluie, uOrage;      // l'averse du moment et le ciel d'un boss : le ciel du jeu les porte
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
  // Le grain tient à la ville : sur un corps, il glisserait quand il bouge.
  if (x.perso) return c;
  vec3 q = x.p / uBruitTaille;
  float g = 0.;
  if (x.fam == SOL || x.fam == MUR || x.fam == VILLE) {
    float taches = grain3(q * 1.3) * .6 + grain3(q * 4.1 + 3.) * .4;
    g = (smoothstep(.36, .66, taches) - .5) * .17 + (grain3(q * 28.) - .5) * .2 * tient(x, .05) + (step(.72, grain3(q * 11. + 7.)) * -.09) * tient(x, .1);
    // Des fissures fines sur le sol.
    if (x.fam == SOL) {
      float f = abs(bruit(q.xz * 1.7 + 1.4 * vec2(bruit(q.xz * 3.), bruit(q.xz * 3. + 5.))) - .5);
      g -= smoothstep(.012, .003, f) * smoothstep(.45, .62, bruit(q.xz * .6 + 9.)) * .24 * tient(x, .03);
    }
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
  float nl = smoothstep(-.02, .06, dot(n, l)) * vu * force;
  float nv = clamp(dot(n, v), 0., 1.), nh = max(dot(n, normalize(l + v)), 0.), rasant_ = pow(1. - nv, 4.);
  vec3 r = reflect(x.vers, n);
  vec3 haut = mix(mix(vec3(.66, .83, .99), vec3(.16, .36, .85), smoothstep(0., .5, r.y)), mix(vec3(.2, .23, .47), vec3(.05, .07, .21), smoothstep(0., .5, r.y)), uNuit);
  vec3 bas = mix(vec3(.62, .57, .68), vec3(.12, .1, .2), uNuit);
  vec3 reflet = mix(bas, haut, smoothstep(-.12, .12, r.y));
  // rugosité, éclat, part de reflet, métal
  float rude = .8, eclat_ = .05, miroir = 0., metal = 0.;
  vec3 q = x.p;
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
    vec4 a0 = T0(e), a2 = T2(e);
    int fam = int(a0.a + .5);
    if (fam == 0) continue;
    vec3 ou = mondeDe(e, textureLod(uProf, e, 0.).r), vers = ou - x.p;
    float d = length(vers);
    vers /= max(d, 1e-4);
    float recoit = max(dot(x.n, vers), 0.), envoie = max(dot(deplier(a2.xy), -vers), 0.);
    float allume = fam == ENSEIGNE || fam == ALLUMEE ? 1.6 : 0.;
    float eclaire_ = smoothstep(0., .1, a2.z) * a2.w * (1. - uNuit);
    recu += a0.rgb * (eclaire_ + allume) * recoit * envoie / (1. + d * d * 3.) * smoothstep(.02, .08, d);
  }
  recu /= float(n);
  // Le rebond du sol du toit, clair le jour, chaud sous le réverbère la nuit.
  float sous = (.55 - .45 * x.n.y) * exp(-max(x.p.y, 0.) / 1.4) * (x.fam == SOL ? 0. : 1.);
  vec3 sol = mix(vec3(1., .86, .74), vec3(.06, .07, .16), uNuit);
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
/** La lisière éclairée : le bord d'une forme, du côté sens de l'écran, sur large mètres. Nette, d'une largeur égale, comme un contre-jour dessiné. */
float lisiere(vec2 uv, Px x, vec2 sens, float large) {
  float px = clamp(large / (x.dist * uMaille), 1.6 * uEch, 15. * uEch);
  vec2 e = uv + sens * px / uRes;
  if (familleEn(e) == 0) return 1.;
  return step(.14, distanceDe(textureLod(uProf, e, 0.).r) - x.dist);
}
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
  float k = numeroEn(uv), f = floor(k / 512.), n = floor(mod(k, 512.) / 2.);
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
    teinte = mix(ciel(x.vers, eclat), x.clair, max(.6 * min(uPluie, 1.) * uNuit, uOrage));
    teinte = mix(teinte, teinte * mix(vec3(.2, .17, .42), vec3(.3, .27, .6), lum(teinte)), uPenombre * mix(1., .65, uNuit));
  }
  else if (x.perso) {
    // Ses yeux et ses traits dessinés ne brillent pas tout seuls la nuit.
    if (x.fam == DESSIN) teinte = x.clair;
    else {
      // On part de l'image du jeu (ses couleurs, sa nuit, sa pluie) et on y pose une lumière franche.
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
      // La lisière : chaude et large au soleil, deux couleurs la nuit (le froid du ciel d'un côté, les lampes de l'autre).
      // Ce qui est plus fin que la lisière (un filament d'encre) n'en reçoit pas : il deviendrait clair d'un bord à l'autre.
      float bord = lisiere(uv, x, sens, mix(.018, .022, uNuit)) * (1. - lisiere(uv, x, -sens, .018));
      vec3 lumiere;
      // La nuit, le contre-jour vient des lampes, et le bleu du ciel est de l'autre côté.
      lumiere = mix(vec3(1., .97, .93), mix(vec3(.45, .72, 1.), couleurLampe * 1.25, sousLampe), uNuit);
      teinte += bord * lumiere * (.035 + x.clair * mix(.6, .6, uNuit)) * (1. - .55 * lum(teinte));
      float autre = lisiere(uv, x, vec2(-sens.x, sens.y * .3), .011) * (1. - bord);
      teinte += autre * mix(vec3(.55, .62, 1.) * .22, vec3(.5, .45, 1.) * .14, uNuit) * (.1 + x.clair);
      eclat = (bord * .3) * jour;
    }
  } else {
    vec3 an = abs(x.n);
    vec2 st = an.y > .6 ? x.p.xz : (an.x > an.z ? x.p.zy : x.p.xy);
    float tache = fbm(st * vec2(.8, 1.2) + 1.6 * vec2(fbm(st * 2.3), fbm(st * 2.3 + 7.)));
    // Une nappe de lumière sur le milieu de la scène, plus sombre vers les bords : l'oeil va à l'action.
    float nappe = smoothstep(17., 3., length(x.p.xz - uCentre.xz));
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
    float peint = smoothstep(.53, .57, tache) * .03 - smoothstep(.43, .39, tache) * .05;
    teinte *= 1. + (1. - uTextures) * peint * mix(1., .5, smoothstep(15., 60., x.dist)) * (an.y > .6 ? mix(.8, .35, uNuit) : 1.);
    teinte = mix(teinte, mix(vec3(.64, .79, .98), vec3(.09, .11, .3), uNuit), smoothstep(26., 120., x.dist) * mix(.66, .4, uNuit));
  }
  // Sur la surface : son grain, sa matière, puis la lumière qui rebondit.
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
  float famille = floor(x.num / 512.);
  if (famille > 204.5 && famille < 235.5) { trait = vec3(.72, .62, 1.); force = .85; }
  teinte = mix(teinte, trait, c * force);
  return vec4(teinte, eclat);
}

void main() { sortie = look(vEcran); }
