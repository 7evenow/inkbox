// De longs filets d'encre : ce qui coule dans un corps d'encre, et ce par quoi il se défait.

float hacherFilet(vec3 p) {
  p = fract(p * vec3(.1031, .1030, .0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

/** De 0 à 1, au hasard. */
float filetFixe(vec3 q) {
  vec3 i = floor(q), f = fract(q);
  f = f * f * (3. - 2. * f);
  vec4 bas = vec4(hacherFilet(i), hacherFilet(i + vec3(1, 0, 0)), hacherFilet(i + vec3(0, 1, 0)), hacherFilet(i + vec3(1, 1, 0)));
  vec4 haut = vec4(hacherFilet(i + vec3(0, 0, 1)), hacherFilet(i + vec3(1, 0, 1)), hacherFilet(i + vec3(0, 1, 1)), hacherFilet(i + vec3(1, 1, 1)));
  vec4 a = mix(bas, haut, f.z);
  vec2 b = mix(a.xz, a.yw, f.x);
  return mix(b.x, b.y, f.y);
}

/** Le même, étiré dans ce sens. */
float filet(vec3 p, vec3 sens) {
  float avance = dot(p, sens);
  vec3 q = (p - sens * avance) * 15. + sens * avance * 2.6;
  return filetFixe(q);
}
