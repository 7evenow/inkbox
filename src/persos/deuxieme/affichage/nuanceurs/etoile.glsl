// Le dessin d'une étoile : partagé par ses couleurs et son trait.

in vec2 vLa;
flat in vec4 vAllure;
flat in vec2 vAge;
flat in float vEpais;

out vec4 couleur;

/** 0 au coeur, 1 à son bord, plus au-delà. */
float bord() {
  float part = vAge.x;
  if (vAllure.w > 4.5) {
    // Une tête ronde devant, une traîne qui s'effile en ondulant derrière.
    float x = vLa.x, large = smoothstep(-1., .65, x);
    float y = vLa.y + .3 * sin(x * 5. + vAge.y * 40. + part * 30.) * max(.6 - x, 0.);
    if (x < -1.) return 9.;
    return length(vec2(max(x - .6, 0.) / .4, y / max(large * large * .85 + large * .15, .02)));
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
    // Des langues courtes et inégales tout autour, puis le milieu se vide : il n'en reste qu'une couronne déchirée.
    float angle = atan(vLa.y, vLa.x), graine = vAge.y * 90., r = length(vLa);
    // Pointues, jamais rondes : des bosses feraient un nuage.
    float langues = pow(1. - abs(sin(angle * 3.5 + graine)), 2.), courtes = pow(1. - abs(sin(angle * 6.5 - graine * 2. + part * 3.)), 2.);
    float bords = .76 + .5 * langues + .28 * courtes;
    float trou = (part - .4) * 1.75;
    if (part > .4 && length(vLa - .18 * vec2(cos(graine), sin(graine))) < trou) return 9.;
    // Orientée : longue devant, courte derrière.
    float ou = dot(vLa / max(r, 1e-4), vAllure.xy);
    bords *= 1. + .9 * max(ou, 0.) * max(ou, 0.) * (.6 + .8 * langues) - .35 * max(-ou, 0.);
    return r / bords;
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
