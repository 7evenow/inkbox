// Le dessin d'une étoile : partagé par ses couleurs et son trait.

in vec2 vLa;
flat in vec4 vAllure;
flat in vec2 vAge;
flat in float vIrise;
flat in float vEpais;

out vec4 couleur;

/** 0 au coeur, 1 à son bord, plus au-delà. */
float bord() {
  float part = vAge.x;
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
