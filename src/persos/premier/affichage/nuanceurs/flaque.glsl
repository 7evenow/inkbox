// L'encre au sol, partagée par ses couleurs et ses contours. Se met après `liquide.glsl`.

in vec3 vPosition;
in float vBord;

uniform vec3 uMilieu;
uniform float uTemps;
uniform vec4 uTrou;            // là où il n'y a pas de sol : d'où à où, en x puis z. Tout à zéro : nulle part.

/** Autour du milieu : le chemin sur le cercle, et la distance, hauteur comprise. Tout tourne lentement, en spirale. */
vec3 enSpirale(float vite) {
  vec2 p = vPosition.xz - uMilieu.xz;
  float loin = length(p) + 1.4 * max(0., vPosition.y - uMilieu.y);
  float angle = atan(p.x, p.y) + loin * .34 - uTemps * vite;
  return vec3(cos(angle), sin(angle), loin);
}

/** Son bord est celui d'un coup de pinceau : des poils secs qui dépassent, et des trous entre eux. */
bool horsDuTrait() {
  if (vPosition.x > uTrou.x && vPosition.x < uTrou.z && vPosition.z > uTrou.y && vPosition.z < uTrou.w) return true;
  vec3 s = enSpirale(0.);
  float poil = grain(vec3(s.xy * 14., s.z * .5)) * .6 + grain(vec3(s.xy * 40., s.z * .9)) * .4;
  return vBord > .9 + .19 * poil;
}
