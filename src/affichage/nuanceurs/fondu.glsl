// Le perso fond dans l'encre et en ressort : par longs filets, dans le sens de sa course.

uniform float uNoirceur;  // 0 : ses couleurs, 1 : tout en encre
uniform float uVide;      // 0 : entier, 1 : disparu
uniform vec3 uSens;
uniform float uPeint;     // 1 : il n'est plus qu'une vague d'encre, dessinée à part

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
  if (uVide > 0. && filet(p) < uVide * 1.02) discard;
}

/** Son corps laisse la place à sa vague. Son ombre, elle, court toujours. */
void seCacher(vec3 p) {
  if (uPeint > 0. && filet(p) < uPeint * 1.02) discard;
}

/** L'encre recouvre ses couleurs, puis s'en va par taches. */
vec3 encrer(vec3 teinte, vec3 p) {
  if (uNoirceur <= 0.) return teinte;
  float tache = filet(p + 7.);
  return mix(teinte, vec3(.085, .07, .115), smoothstep(tache - .08, tache + .08, uNoirceur * 1.16 - .08));
}
