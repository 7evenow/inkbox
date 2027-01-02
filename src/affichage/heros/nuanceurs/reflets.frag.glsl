// Ce que le sol mouillé reflète, en petit : un point sur deux dans chaque sens suffit à un reflet.
// Le décor et les lumières se suivent dans l'image ; les persos ont leur miroir à part (miroir.ts), qui part de leurs pieds.
// Rien n'est tiré au sort d'un point à l'autre : ce qui est tramé se voit, et tremble d'une image à la suivante.
// `etirer.frag.glsl` l'adoucit, puis `situation.frag.glsl` le remet à la taille de l'image, sans déborder sur ce qui est devant.

// Se place après COMMUN (partage.js) et flaques.glsl.

uniform sampler2D uImage;     // l'image du look
uniform float uPluie;
uniform vec4 uLampes[LAMPES];
uniform vec3 uTeintes[LAMPES], uVers[LAMPES];
uniform sampler2D uMiroir, uMiroirProf;   // les persos vus à l'envers, retournés de gauche à droite
uniform vec3 uPieds[PIEDS];               // là où se tiennent ceux qui s'y voient
uniform int uNbPieds;

const vec3 AIR_NUIT = vec3(.04, .026, .088);

/** Les ronds que font les gouttes dans une flaque. */
vec2 ronds(vec2 p) {
  vec2 pente = vec2(0.);
  for (int k = 0; k < 2; k++) {
    vec2 q = p * (1.6 + float(k) * .9) + float(k) * 17.3;
    vec2 place = floor(q);
    float t = uTemps * 1.3 + hacher(place + 3.) * 7.;
    vec2 centre = vec2(hacher(place + floor(t)), hacher(place + 41. + floor(t))) * .6 + .2;
    vec2 d = fract(q) - centre;
    float r = length(d), large = fract(t) * .5;
    pente += d / max(r, .01) * sin((r - large) * 60.) * smoothstep(.07, .0, abs(r - large)) * (1. - fract(t));
  }
  return pente;
}

/** Ce point de l'image est à un perso : son numéro est petit, celui du décor est grand, celui d'un effet négatif. */
bool corps(vec2 e) {
  float numero = textureLod(uT1, e, 0.).a;
  return numero > .5 && numero < 599.;
}
bool dedans(vec2 e) { return e.x >= 0. && e.x <= 1. && e.y >= 0. && e.y <= 1.; }

/**
 * Suit un rayon dans l'image jusqu'à ce qu'il entre dans quelque chose. Les persos ne l'arrêtent pas :
 * on les prendrait pour un mur posé très loin derrière eux. Alpha : 1 s'il a trouvé, et `longueur` dit à quelle distance.
 */
vec4 suivre(vec3 p, vec3 r, out float longueur) {
  longueur = 1e5;
  float pas = .16, loin = pas, devant = 0.;
  bool derriere = false;
  for (int i = 0; i < 40; i++) {
    vec4 q = uVP * vec4(p + r * loin, 1.);
    if (q.w <= 0.) break;
    vec2 e = q.xy / q.w * .5 + .5;
    if (!dedans(e)) break;
    if (!corps(e)) {
      bool passe = q.w > distanceDe(textureLod(uProf, e, 0.).r);
      if (passe && !derriere) {
        // Entre ce pas et le dernier qui était devant, on cherche le bord exact.
        float a = devant, b = loin;
        for (int k = 0; k < 6; k++) {
          float m = (a + b) * .5;
          q = uVP * vec4(p + r * m, 1.);
          e = q.xy / q.w * .5 + .5;
          if (!corps(e) && q.w > distanceDe(textureLod(uProf, e, 0.).r)) b = m; else a = m;
        }
        q = uVP * vec4(p + r * b, 1.);
        e = q.xy / q.w * .5 + .5;
        // Le rayon touche la surface. S'il en est loin, il est seulement passé derrière quelque chose : il continue.
        if (!corps(e) && q.w - distanceDe(textureLod(uProf, e, 0.).r) < .2 + .015 * q.w) {
          longueur = b;
          vec2 marge = smoothstep(vec2(0.), vec2(.06), e) * smoothstep(vec2(0.), vec2(.06), 1. - e);
          vec3 vu = textureLod(uImage, e, 0.).rgb;
          return vec4(min(vu * vu, vec3(4.)), marge.x * marge.y);
        }
      }
      derriere = passe;
      if (!passe) devant = loin;
    }
    pas *= 1.12;
    loin += pas;
  }
  return vec4(0.);
}

/**
 * Le perso que ce point du sol renvoie. Le miroir donne le point à l'envers, sous le sol ; on le remet à l'endroit et on
 * prend sa couleur dans l'image, là où elle le montre. `onde` : de combien l'eau le déforme, d'autant plus qu'on est loin des pieds.
 */
vec4 lui(Px x, vec2 onde, out float longueur) {
  longueur = 1e5;
  if (uNbPieds == 0) return vec4(0.);
  vec2 ou = vUv;
  vec3 q = vec3(0.);
  float h = 0.;
  for (int k = 0; k < 2; k++) {
    float d = textureLod(uMiroirProf, vec2(1. - ou.x, ou.y), 0.).r;
    if (d >= 1.) return vec4(0.);
    q = mondeDe(ou, d);
    h = dot(q - x.p, x.n);
    if (h > .12 || h < -9.) return vec4(0.);
    if (k == 0) ou = vUv + onde * clamp(-h * .8, 0., 1.);
  }
  if (length(q - uOeil) < length(x.p - uOeil) - .2) return vec4(0.);
  vec3 p = q - 2. * h * x.n;
  // Ce sol est-il bien celui sur lequel il se tient ?
  float pres = 1e9, hors = 1e9;
  for (int i = 0; i < uNbPieds; i++) {
    float ecart = distance(uPieds[i].xz, p.xz);
    if (ecart < pres) { pres = ecart; hors = abs(dot(uPieds[i] - x.p, x.n)); }
  }
  if (hors > .35) return vec4(0.);
  longueur = length(q - x.p);
  vec4 w = uVP * vec4(p, 1.);
  vec2 s = w.xy / w.w * .5 + .5;
  // Ce que l'image ne montre pas de lui (ses semelles, l'autre face) garde sa couleur, assombrie.
  vec3 c = w.w > 0. && dedans(s) && corps(s) && abs(distanceDe(textureLod(uProf, s, 0.).r) - w.w) < .3
    ? textureLod(uImage, s, 0.).rgb
    : textureLod(uMiroir, vec2(1. - ou.x, ou.y), 0.).rgb * .4;
  return vec4(min(c * c, vec3(4.)), 1.);
}

/** Ce que le rayon voit des néons quand ils sont hors de l'image. */
vec3 neonsVus(vec3 p, vec3 r) {
  vec3 somme = vec3(0.);
  for (int i = 0; i < LAMPES; i++) {
    if (uLampes[i].w <= 0.) continue;
    vec3 l = uLampes[i].xyz - p;
    float b = dot(l, r);
    if (b <= 0. || b > 45.) continue;
    // Un reflet mouillé s'étire vers celui qui regarde.
    vec3 ecart = l - r * b;
    vec3 travers = normalize(vec3(r.z, 0., -r.x));
    float large = dot(ecart, travers);
    float haut = dot(ecart, ecart) - large * large;
    somme += uTeintes[i] * uTeintes[i] * exp(-large * large * 1.6 - haut * .09) * smoothstep(-.1, .3, dot(-l, uVers[i]));
  }
  return somme * .8;
}

void main() {
  sortie = vec4(0.);   // l'alpha : à quelle distance est ce sol. 0 : pas de sol ici
  Px x = lire(vUv);
  if (x.fam != SOL || x.n.y < .9) return;
  float distance_ = x.dist;
  vec3 p = x.p;
  // Sous terre, le sol est sec.
  if (p.y < -.9) return;
  float flaque = flaques(p.xz);
  vec3 v = normalize(p - uOeil);
  vec2 devant = normalize(v.xz), travers = vec2(-devant.y, devant.x);
  // Des ondes larges, plus fortes dans le sens du regard : le reflet s'allonge et ondule, sans grésiller au loin.
  float long_ = bruit(p.xz * 2.2) - .5, large = bruit(p.xz * 1.3 + 31.) - .5;
  float calme = smoothstep(40., 6., distance_);
  vec2 rides = ronds(p.xz) * .05 * uPluie * flaque * smoothstep(26., 8., distance_)
    + (devant * long_ * .07 + travers * large * .012) * mix(1., .3, flaque) * calme;
  vec3 r = reflect(v, normalize(vec3(rides.x, 1., rides.y)));
  r.y = max(r.y, .02);
  float loinDecor, loinPerso;
  vec4 vu = suivre(p + vec3(0., .03, 0.), r, loinDecor);
  vec3 reflet = vu.rgb * vu.a;
  if (vu.a < .99) reflet += (neonsVus(p, r) + AIR_NUIT * .8) * (1. - vu.a);
  vec4 perso = lui(x, vec2(large, long_) * vec2(.008, .014) * mix(1., .4, flaque) * calme, loinPerso);
  if (perso.a > 0. && loinPerso < loinDecor + .4) reflet = perso.rgb;
  sortie = vec4(reflet, distance_);
}
