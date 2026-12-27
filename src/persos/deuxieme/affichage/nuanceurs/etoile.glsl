// Le dessin d'une étoile : partagé par ses couleurs et son trait.

in vec2 vLa;
flat in vec4 vAllure;
flat in vec2 vAge;
flat in float vEpais;

out vec4 couleur;

/** D'une flamme, à quelle distance on est de chacune de ses couches, du bord (0) au coeur (4). Moins de 1 : dedans. */
float couches[5];

float tire(float n) { return fract(sin(n * 12.9898 + vAge.y * 78.233) * 43758.5453); }

/** Des masses bosselées, serrées, d'où partent des langues effilées. Chaque couche est la même en plus petit, ramassée vers le coeur. */
void flamme(vec2 p, float part) {
  // Orientée : longue devant, courte derrière.
  float sens = dot(p / max(length(p), 1e-4), vAllure.xy);
  p /= 1. + .8 * max(sens, 0.) * max(sens, 0.) - .3 * max(-sens, 0.);
  for (int k = 0; k < 5; k++) couches[k] = 9.;
  for (int i = 0; i < 7; i++) {
    float n = float(i), a = n * 1.047 + tire(n) * .9;
    vec2 c = i == 6 ? vec2(0.) : vec2(cos(a), sin(a)) * (.45 + .22 * tire(n + 7.)) * (.8 + .25 * part);
    float r = i == 6 ? .66 : .32 + .2 * tire(n + 13.);
    for (int k = 0; k < 5; k++) {
      float f = float(k);
      // Le coeur se referme en vieillissant.
      float rayon = r * (1. - .19 * f) * (k > 2 ? 1. - .7 * part : 1.);
      // Chaque bosse garde son propre coeur, un peu de travers : la masse reste faite de bouillons.
      vec2 travers = vec2(tire(n + 51.) - .5, tire(n + 61.)) * .075 * f;
      // Un bord jamais tout à fait rond.
      float ride = 1. + .07 * sin(atan(p.y - c.y, p.x - c.x) * 6. + n * 2.7 + f);
      couches[k] = min(couches[k], length(p - c * (1. - .03 * f) - travers) / max(rayon * ride, .02));
    }
  }
  float angle = atan(p.y, p.x), loin = length(p);
  for (int i = 0; i < 9; i++) {
    float n = float(i), a = n * .698 + tire(n + 21.) * .6;
    float ecart = abs(mod(angle - a + 3.14159, 6.28318) - 3.14159);
    float pointe = max(1. - ecart / (.13 + .12 * tire(n + 31.)), 0.);
    float bout = .35 + (.55 + .85 * tire(n + 41.)) * pointe * sqrt(pointe);
    for (int k = 0; k < 3; k++) if (pointe > 0.) couches[k] = min(couches[k], loin / (bout * (1. - .2 * float(k))));
  }
}

/** 0 au coeur, 1 à son bord, plus au-delà. */
float bord() {
  float part = vAge.x;
  if (vAllure.w > 6.5) {
    // Des bouillons serrés ; leurs deux couches claires se posent en haut, du côté du jour.
    for (int k = 0; k < 3; k++) couches[k] = 9.;
    for (int i = 0; i < 6; i++) {
      float n = float(i), a = n * 1.257 + tire(n) * .8;
      vec2 c = i == 5 ? vec2(0.) : vec2(cos(a), sin(a) * .8) * (.5 + .2 * tire(n + 7.));
      float r = i == 5 ? .66 : .3 + .24 * tire(n + 13.);
      for (int k = 0; k < 3; k++) {
        float f = float(k);
        couches[k] = min(couches[k], length(vLa - c - vec2(-.04, .08) * f) / (r * (1. - .19 * f)));
      }
    }
    // Puis le milieu se vide, de travers : il reste des croissants, qui s'amincissent.
    float graine = vAge.y * 90.;
    if (part > .35) {
      if (length(vLa - .3 * vec2(cos(graine), -abs(sin(graine)))) < (part - .35) * 2.3) return 9.;
      return couches[0] / (1. - .5 * (part - .35));
    }
    return couches[0];
  }
  if (vAllure.w > 5.5) {
    // Un lambeau en croissant, le creux tourné vers d'où il vient.
    vec2 d = vAllure.xy, p = vec2(dot(vLa, d), dot(vLa, vec2(-d.y, d.x)));
    float large = .26 * (1. - p.y * p.y * 2.6) * (1. - .7 * part);
    return large < .015 ? 9. : abs(length(p + vec2(.75, 0.)) - .95) / large;
  }
  if (vAllure.w > 4.5) {
    // Un trait effilé aux deux bouts, qui file.
    float large = 1. - vLa.x * vLa.x;
    return large < .02 ? 9. : abs(vLa.y) / (large * sqrt(large));
  }
  if (vAllure.w > 3.5) {
    // Ni point ni disque : une étoile fine se referme, puis l'éclair part en pointes.
    if (part < .6) {
      vec2 p = pow(abs(vLa) + 1e-4, vec2(.45));
      return p.x + p.y;
    }
    return length(vLa) / (.45 + .85 * pow(1. - abs(sin(atan(vLa.y, vLa.x) * 4. + vAge.y * 90.)), 3.));
  }
  if (vAllure.w > 2.5) {
    // Puis le milieu se vide : il n'en reste que des lambeaux.
    float graine = vAge.y * 90., trou = (part - .45) * 2.;
    if (part > .45 && length(vLa - .22 * vec2(cos(graine), sin(graine))) < trou) return 9.;
    flamme(vLa, part);
    return couches[0];
  }
  if (vAllure.w > 1.5) {
    // Elle s'ouvre tout de suite, puis s'effile jusqu'à sa pointe. En vieillissant, ce n'est plus qu'un trait.
    float large = smoothstep(0., .13, vLa.x) * pow(1. - vLa.x, 1.25) * (1. - .8 * part * part);
    return large < .012 ? 9. : abs(vLa.y) / large;
  }
  if (vAllure.w > .5) {
    float angle = atan(vLa.y, vLa.x), graine = vAge.y * 90.;
    // Plus épais par endroits, coupé à d'autres, comme d'un coup de pinceau.
    float fin = .07 * vEpais * (1. - part) * (.5 + .4 * sin(angle * 2. + graine) + .35 * sin(angle * 5. - graine * 2.));
    return fin < .004 ? 9. : abs(length(vLa) - .84) / fin;
  }
  // Ses branches s'amincissent jusqu'à n'être plus que quatre traits de lumière.
  float creux = vAllure.z * mix(1., .6, part);
  vec2 p = pow(abs(vLa) / vec2(vAllure.y, 1.) + 1e-4, vec2(creux));
  return p.x + p.y;
}
