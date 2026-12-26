// Elle se déchire : partagé par ses couleurs et ses contours. Se met après `brulant.glsl`.

in vec3 vLocal;
in vec3 vNormale;
in vec3 vVersOeil;
in float vDevant;
flat in vec3 vEtat;
flat in vec4 vFoyer;

out vec4 couleur;

/** Ce qui reste d'elle ici : en dessous de 0, plus rien. Des trous s'ouvrent derrière elle, puis il n'en reste que des lambeaux. */
float reste() {
  vec3 q = vLocal * 2.1 + vEtat.y * 60.;
  float tissu = grain(q) * .6 + grain(q * 2.6) * .4;
  return tissu + .22 * vDevant + .3 - 1.25 * smoothstep(.3, 1., vEtat.x);
}
