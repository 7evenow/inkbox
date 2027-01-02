// Range ce que la ville et les persos ont dessiné dans les quatre images que le look attend (voir partage.js), comme la page des looks
// les dessine elle-même. Le soleil est vu d'ici : ombres douces près de lui, plus simples au loin, sans marche entre les deux.

in vec2 vUv;
layout(location = 0) out highp vec4 sClair;   // au soleil, et la famille. Sa part après la virgule, pour un corps : ce que le décor laisse passer du soleil
layout(location = 1) out highp vec4 sOmbre;   // à l'ombre, et le numéro. En négatif : un effet
layout(location = 2) out highp vec4 sForme;   // la normale, le soleil de face, et vu ou caché
layout(location = 3) out highp vec4 sRepos;   // un corps : le point au repos. Le décor : le soleil en douceur. Et combien les lampes éclairent là

uniform sampler2D uClairs, uOmbres_, uLueur, uNature, uEncre, uForme;
uniform highp sampler2D uProf;
uniform mat4 uInvVP;
uniform vec3 uSoleil, uOeil;
uniform float uNuit, uDouces, uDouceur, uLeger;

// Ce que voit le soleil : le décor tout près, le quartier, toute la ville, puis ceux qui bougent. Pour les ombres douces, les distances aussi.
uniform highp sampler2DShadow uOmbreDecor, uOmbreMoyen, uOmbreLoin, uOmbrePersos;
uniform highp sampler2D uDistDecor, uDistMoyen, uDistPersos;
uniform mat4 uVersDecor, uVersMoyen, uVersLoin, uVersPersos, uVersOmbreP;
/** Pour chaque carte : la largeur couverte, puis la profondeur, en mètres. */
uniform vec2 uMesDecor, uMesMoyen, uMesLoin, uMesPersos;

#ifdef LAMPES
uniform vec4 uLampes[LAMPES];
uniform vec3 uTeintes[LAMPES], uVers[LAMPES];
uniform int uNombre;
uniform highp usampler2D uCarreaux;   // les lampes qui touchent chaque carreau de l'image, un bit chacune
#endif

const int PEAU = 1, CHEVEUX = 2, TISSU = 3, DESSIN = 4, SOL = 5, MUR = 6;

vec3 deplier(vec2 e) {
  vec2 p = e * 2. - 1.;
  vec3 n = vec3(p, 1. - abs(p.x) - abs(p.y));
  float t = max(-n.z, 0.);
  n.xy -= t * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.);
  return normalize(n);
}
vec2 enDisque(int i, int n) {
  float f = sqrt((float(i) + .5) / float(n)), a = float(i) * 2.39996;
  return vec2(cos(a), sin(a)) * f;
}
/** De 0, au milieu d'une carte, à 1, à son bord. */
float versLeBord(vec3 c) { return c.z > 1. || c.z < 0. ? 2. : max(abs(c.x - .5), abs(c.y - .5)) * 2.; }

/** Une ombre douce : nette au contact, de plus en plus large loin de ce qui la porte. Les mesures sont celles de la page des looks. */
float douce(highp sampler2DShadow carte, highp sampler2D dist, vec3 c, vec2 mesures, float marge) {
  float parMetre = 1. / mesures.x, texel = 1. / float(textureSize(dist, 0).x);
  float net = max(.7 * texel, .006 * parMetre), rayon = net;
  int nf = uLeger > .5 ? 16 : 48;
  if (uDouces > .5) {
    float somme = 0., n = 0., cherche = max(.3 * uDouceur, .03) * parMetre;
    int nc = uLeger > .5 ? 10 : 24;
    for (int i = 0; i < nc; i++) {
      float v = textureLod(dist, c.xy + enDisque(i, nc) * cherche, 0.).r;
      if (v > 0. && v < c.z - (marge + .016) / mesures.y) { somme += v; n += 1.; }
    }
    if (n < .5) return 1.;
    // Pas plus large que ce qu'on a cherché : au-delà, son bord s'arrêterait d'un coup.
    rayon = clamp((c.z - somme / n) * mesures.y * .04 * uDouceur * parMetre, net, cherche);
  } else nf = 16;
  float vu = 0.;
  for (int i = 0; i < nf; i++) vu += textureLod(carte, vec3(c.xy + enDisque(i, nf) * rayon, c.z - marge / mesures.y), 0.);
  return vu / float(nf);
}
/** De loin, une ombre simple au bord lisse. */
float simple(highp sampler2DShadow carte, vec3 c, float parMetre, float large) {
  float texel = 1. / float(textureSize(carte, 0).x), vu = 0.;
  for (int i = 0; i < 12; i++) vu += textureLod(carte, vec3(c.xy + enDisque(i, 12) * max(large * parMetre, 1.2 * texel), c.z), 0.);
  return vu / 12.;
}
/** 1 si le décor laisse voir le soleil depuis ce point. */
float soleilDuDecor(vec3 p, vec3 n) {
  vec3 pres = (uVersDecor * vec4(p + n * .025, 1.)).xyz;
  float bord = smoothstep(.86, .97, versLeBord(pres)), vu = 1.;
  if (bord < 1.) vu = douce(uOmbreDecor, uDistDecor, pres, uMesDecor, .032);
  if (bord <= 0.) return vu;
  vec3 moyen = (uVersMoyen * vec4(p + n * .07, 1.)).xyz;
  float loin_ = smoothstep(.88, .98, versLeBord(moyen)), autre = 1.;
  if (loin_ < 1.) autre = douce(uOmbreMoyen, uDistMoyen, moyen, uMesMoyen, .06);
  if (loin_ > 0.) {
    vec3 loin = (uVersLoin * vec4(p + n * .4, 1.)).xyz;
    float b = smoothstep(.9, 1., versLeBord(loin));
    autre = mix(autre, mix(b < 1. ? simple(uOmbreLoin, loin, 1. / uMesLoin.x, .3) : 1., 1., b), loin_);
  }
  return mix(vu, autre, bord);
}
/** 1 si personne n'est entre ce point et le soleil. */
float soleilDesPersos(vec3 p, vec3 n, float ecart) {
  vec3 c = (uVersPersos * vec4(p + n * ecart, 1.)).xyz;
  float bord = smoothstep(.92, .99, versLeBord(c));
  return bord < 1. ? mix(douce(uOmbrePersos, uDistPersos, c, uMesPersos, .02), 1., bord) : 1.;
}

void main() {
  vec4 clair = textureLod(uClairs, vUv, 0.), ombre = textureLod(uOmbres_, vUv, 0.);
  float d = textureLod(uProf, vUv, 0.).r;
  sForme = sRepos = vec4(0.);
  if (d >= 1.) {
    // Le ciel : le look le peint. Un grillage posé devant l'y laisse voir.
    sClair = vec4(clair.rgb, 0.);
    sOmbre = vec4(ombre.rgb, 0.);
    return;
  }
  vec4 encre = textureLod(uEncre, vUv, 0.), forme = textureLod(uForme, vUv, 0.), nature = textureLod(uNature, vUv, 0.);
  int genre = int(encre.w * 255. + .5), piece = int(encre.z * 255. + .5);
  vec3 n = deplier(encre.xy);
  // Un effet de pouvoir est de la lumière : le look le garde tel quel. Ce qui a été posé dessus par transparence est à lui.
  if (genre == 198 || genre == 203) {
    vec4 lueur = textureLod(uLueur, vUv, 0.);
    sClair = vec4(clair.rgb * lueur.a + lueur.rgb, float(TISSU));
    sOmbre = vec4(sClair.rgb, -float(genre));
    sForme = vec4(encre.xy, 1., 1.);
    return;
  }
  vec4 w = uInvVP * vec4(vUv * 2. - 1., d * 2. - 1., 1.);
  vec3 p = w.xyz / w.w, face = n;
  bool corps = genre >= 199 && forme.a > .5;
  int famille = int(nature.x + .5);
  float debut = 0., numero;
  if (corps) {
    int dessous = int(forme.a + .5);
    // Un dessin sur la peau ou dans les cheveux : ses yeux, sa bouche. Sur un habit, c'est de l'étoffe.
    if (nature.w > .5) famille = dessous <= CHEVEUX ? DESSIN : TISSU;
    if (famille < 1 || famille > DESSIN) famille = dessous;
    debut = nature.y - .5;
    // Pas de trait entre deux morceaux d'une même chose : son cou et sa tête, toutes ses mèches.
    int deQui = piece / 128 * 128;
    numero = float((dessous == PEAU ? 1 : dessous == CHEVEUX ? 2 : 4 + piece % 128) + deQui);
  } else if (genre >= 199) {
    // De l'encre, une lame, un débris. L'encre répandue au sol (77 et 78) est un sol.
    famille = famille > 0 ? famille : piece == 77 || piece == 78 ? SOL : TISSU;
    numero = float(300 + piece);
  } else {
    famille = famille > 0 ? famille : MUR;
    if (dot(forme.xyz, forme.xyz) > .5) face = normalize(forme.xyz);
    numero = float(600 + (genre * 256 + piece) % 420);
  }

  float versLui = dot(face, uSoleil) - debut;
  bool vivant = famille <= DESSIN;
  float abri = 1., soleil = 1.;
  // Ce qui tourne le dos au soleil est à l'ombre de toute façon.
  if (versLui > -.03) {
    abri = soleilDuDecor(p, face);
    if (!vivant) soleil = min(abri, soleilDesPersos(p, face, .025));
    else {
      // Celui qu'on suit a sa propre carte, au millimètre. Les autres ont celle-ci.
      vec4 q = uVersOmbreP * vec4(p, 1.);
      if (max(abs(q.x - .5), abs(q.y - .5)) > .5 || q.z > 1. || q.z < 0.) abri = min(abri, soleilDesPersos(p, face, .03));
      soleil = abri;
    }
  } else soleil = abri = 0.;

  float niveau = 0.;
#ifdef LAMPES
  uvec2 ici = uNombre > 0 ? texelFetch(uCarreaux, ivec2(gl_FragCoord.xy) / CARREAU, 0).xy : uvec2(0u);
  while ((ici.x | ici.y) != 0u) {
    bool bas = ici.x != 0u;
    uint mot = bas ? ici.x : ici.y, bit = mot & (~mot + 1u);
    if (bas) ici.x ^= bit; else ici.y ^= bit;
    int i = (bas ? 0 : 32) + int(floatBitsToUint(float(bit)) >> 23) - 127;
    vec3 l = uLampes[i].xyz - p;
    float loin = length(l), sens = dot(-l, uVers[i]) / loin;
    if (loin >= uLampes[i].w) continue;
    float force = max(uTeintes[i].r, max(uTeintes[i].g, uTeintes[i].b)) * (i < FIXES ? smoothstep(-.25, .45, sens) : smoothstep(.8, .94, sens));
    niveau = max(niveau, (1. - loin / uLampes[i].w) * force);
  }
#endif
  sClair = vec4(clair.rgb, float(famille) + (vivant ? .4 * abri : 0.));
  sOmbre = vec4(ombre.rgb, 2. * numero);
  sForme = vec4(encre.xy, versLui, soleil);
  sRepos = vec4(vivant ? forme.xyz : vec3(soleil), niveau);
}
