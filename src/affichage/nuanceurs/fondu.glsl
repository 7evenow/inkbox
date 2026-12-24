// Le perso fond dans l'encre et en ressort : par longs filets, dans le sens de sa course.

uniform float uNoirceur;  // 0 : ses couleurs, 1 : tout en encre
uniform float uVide;      // 0 : entier, 1 : disparu
uniform vec3 uSens;
uniform float uCourant;   // 1 : il court en encre, et s'effile derrière lui
uniform float uCoule;   // 1 : ses jambes ne sont plus qu'une coulée
uniform float uEtire;   // 1 : ce qui traîne derrière lui s'étire
uniform float uTemps;
in float vJambe;
in float vRetard;

float hacherFilet(vec3 p) {
  p = fract(p * vec3(.1031, .1030, .0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

/** De 0 à 1, au hasard, étiré dans le sens de la course. */
float filet(vec3 p) {
  float avance = dot(p, uSens);
  vec3 q = (p - uSens * avance) * 15. + uSens * avance * 2.6;
  vec3 i = floor(q), f = fract(q);
  f = f * f * (3. - 2. * f);
  vec4 bas = vec4(hacherFilet(i), hacherFilet(i + vec3(1, 0, 0)), hacherFilet(i + vec3(0, 1, 0)), hacherFilet(i + vec3(1, 1, 0)));
  vec4 haut = vec4(hacherFilet(i + vec3(0, 0, 1)), hacherFilet(i + vec3(1, 0, 1)), hacherFilet(i + vec3(0, 1, 1)), hacherFilet(i + vec3(1, 1, 1)));
  vec4 a = mix(bas, haut, f.z);
  vec2 b = mix(a.xz, a.yw, f.x);
  return mix(b.x, b.y, f.y);
}

/** Troue ce qui a déjà disparu. */
void fondre(vec3 p) {
  float vide = uVide * 1.02;
  if (uCoule > 0. && vJambe > 1. - uCoule * .62) discard;
  if (vide > 0. && filet(p) < vide) discard;
}

/** L'encre recouvre ses couleurs. Quand il court en encre, elle le gagne par l'arrière, d'un bord net qui ondule. */
vec3 encrer(vec3 teinte, vec3 p) {
  const vec3 ENCRE = vec3(.085, .07, .115), VIOLET = vec3(.65, .53, .98);
  if (uCourant > 0.) {
    float bord = vRetard - (.34 + .05 * sin(p.y * 17. + p.x * 11. + uTemps * 14.) + .03 * sin(p.z * 23. - uTemps * 19.));
    if (vJambe > .5) bord = 1.;
    teinte = mix(teinte, VIOLET, uCourant * step(-.035, bord));
    teinte = mix(teinte, ENCRE, uCourant * step(0., bord));
  }
  if (uNoirceur <= 0.) return teinte;
  float tache = filet(p + 7.);
  return mix(teinte, ENCRE, smoothstep(tache - .08, tache + .08, uNoirceur * 1.16 - .08));
}
