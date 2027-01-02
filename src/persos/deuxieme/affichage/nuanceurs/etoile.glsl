// Le dessin d'une étoile : partagé par ses couleurs et son trait.

in vec2 vLa;
flat in vec4 vAllure;
flat in vec2 vAge;
flat in float vEpais;
flat in float vDessin;

out vec4 couleur;

/** D'une flamme, à quelle distance on est de chacune de ses couches, du bord (0) au coeur (4). Moins de 1 : dedans. */
float couches[5];

float tire(float n) { return fract(sin(n * 12.9898 + vAge.y * 78.233) * 43758.5453); }
/** Pareil, mais retiré à chaque dessin. */
float retire(float n) { return fract(sin(n * 12.9898 + vDessin * 78.233) * 43758.5453); }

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
      // Le coeur, large et presque uni, se referme en vieillissant.
      float rayon = r * (k == 0 ? 1. : k == 1 ? .84 : k == 2 ? .72 : k == 3 ? .6 : .3) * (k > 2 ? 1. - .7 * part : 1.);
      // Chaque bosse garde son propre coeur, un peu de travers : la masse reste faite de bouillons.
      vec2 travers = vec2(tire(n + 51.) - .5, tire(n + 61.)) * .075 * f;
      // Un bord jamais tout à fait rond.
      float ride = 1. + .07 * sin(atan(p.y - c.y, p.x - c.x) * 6. + n * 2.7 + f);
      couches[k] = min(couches[k], length(p - c * (1. - .03 * f) - travers) / max(rayon * ride, .02));
    }
  }
  float angle = atan(p.y, p.x), loin = length(p);
  for (int i = 0; i < 9; i++) {
    float n = float(i), a = n * .698 + retire(n + 21.) * .6;
    float ecart = abs(mod(angle - a + 3.14159, 6.28318) - 3.14159);
    float pointe = max(1. - ecart / (.13 + .12 * retire(n + 31.)), 0.);
    float bout = .35 + (.55 + .85 * retire(n + 41.)) * pointe * sqrt(pointe);
    for (int k = 0; k < 3; k++) if (pointe > 0.) couches[k] = min(couches[k], loin / (bout * (1. - .2 * float(k))));
  }
}

/** 0 au coeur, 1 à son bord, plus au-delà. */
float bord() {
  float part = vAge.x;
  if (vAllure.w > 6.5) {
    // x : de sa naissance (0) à sa tête (1) ; y : en travers. Des traits à la base, puis des bouillons de plus en plus gros, poussés les uns devant les autres.
    vec2 p = vLa, d = vAllure.xy;
    // Le jour vient d'en haut : les aplats clairs se posent de ce côté.
    vec2 jour = normalize(vec2(d.y, d.x) + vec2(.25, 0.));
    float graine = vAge.y * 40.;
    // En vieillissant il se défait : les bouillons se séparent et fondent.
    float fond = smoothstep(.35, 1., part);
    float bord = 9., ton = 0.;
    // La traîne : trois traits effilés aux deux bouts.
    for (int i = 0; i < 3; i++) {
      float n = float(i) - 1., x = (p.x - .25 * part) / .62;
      if (x > 0. && x < 1.) {
        float large = (.02 + .022 * (1. - abs(n))) * sin(x * 3.14159) * (1. + x) * (1. - part);
        float ici = abs(p.y - n * (.02 + .15 * x * x)) / max(large, .003);
        if (ici < bord) bord = ici;
        if (ici < 1.) ton = 1.;
      }
    }
    for (int i = 0; i < 15; i++) {
      float n = float(i), ou = .27 + .051 * n + .05 * tire(n) + .1 * fond;
      float cote = mod(n, 2.) * 2. - 1.;
      vec2 c = vec2(ou, cote * (.015 + .2 * ou * ou * tire(n + 7.)) * (1. + .9 * fond));
      c.y += .03 * sin(ou * 9. - part * 6. + graine);
      float r = (.025 + .16 * ou * (.5 + .7 * tire(n + 13.))) * (i == 14 ? .8 : 1.) * (1. - .72 * fond);
      vec2 q = p - c;
      // Plus long que haut : le souffle les étire.
      // Jamais rond : de travers, avec un bord qui boucle.
      float tour = atan(q.y, q.x);
      r *= 1. + .11 * sin(tour * 3. + n * 2.3 + graine) + .09 * abs(sin(tour * 2.5 + n + graine));
      float ici = length(q * vec2(.66, 1.)) / max(r, .004);
      // Un bouillon sur trois laisse une pointe rabattue en arrière, par le flanc.
      float le = -q.x / (2.6 * r);
      if (i % 3 == 1 && le > 0. && le < 1.) {
        float fil = q.y - cote * r * (.5 + .9 * le * le);
        float pointe = abs(fil) / max(r * .5 * (1. - le), .003);
        if (pointe < bord) bord = pointe;
        if (pointe < 1. && ton < .5) ton = 1.;
      }
      // Sur la fin, un creux les mange par-derrière : il reste des croissants.
      if (part > .5 && length(q + vec2(r * (1.9 - 3.6 * (part - .5)), 0.)) < r) ici = 9.;
      if (ici < bord) bord = ici;
      if (ici < 1.) ton = length((q - jour * r * .36) * vec2(.66, 1.)) < r * .68 ? 2. : length((q - jour * r * .18) * vec2(.66, 1.)) < r * .92 ? 1. : 0.;
    }
    // La base s'efface la première, en dents pointues.
    if (part > .3 && p.x < (part - .3) * 1.3 + .1 * abs(sin(p.y * 21. + graine)) - .25 * abs(p.y)) return 9.;
    couches[1] = ton;
    return bord;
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
  // Quatre branches inégales, retirées à chaque dessin.
  vec2 inegal = .78 + .5 * vec2(retire(vLa.x > 0. ? 61. : 67.), retire(vLa.y > 0. ? 71. : 73.));
  vec2 p = pow(abs(vLa) / (vec2(vAllure.y, 1.) * inegal) + 1e-4, vec2(creux));
  return p.x + p.y;
}
