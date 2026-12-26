// La matière de ses explosions, la même partout : un cœur blanc, puis jaune, orange et rouge, en aplats nets, parcourue de coups de pinceau.

const vec3 TONS[6] = vec3[6](vec3(.17, .05, .1), vec3(.56, .06, .12), vec3(.93, .2, .06), vec3(1., .5, .04), vec3(1., .85, .2), vec3(1., .985, .9));

uniform highp sampler3D uNuage;  // des nombres au hasard, qui se répètent tous les 32

/** Un nuage lisse, de 0 à 1. */
float grain(vec3 p) {
  vec3 i = floor(p), f = p - i;
  return textureLod(uNuage, (i + f * f * (3. - 2. * f) + .5) / 32., 0.).r;
}
