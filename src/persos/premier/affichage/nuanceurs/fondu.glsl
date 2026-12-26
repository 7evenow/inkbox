// Il fond dans l'encre et en ressort : par longs filets, dans le sens de sa course.

uniform float uNoirceur;  // 0 : ses couleurs, 1 : tout en encre
uniform float uVide;      // 0 : entier, 1 : disparu
uniform vec3 uSens;

in vec4 vMembre;
flat in float vLequel;
uniform vec2 uSansBras;  // jusqu'où chaque bras a laissé place à une forme d'encre, en mètres depuis le poignet : le gauche, le droit
uniform float uSol;  // sous ses jambes éclatées, rien ne se voit

/** Troue ce qui a déjà disparu. */
void fondre(vec3 p) {
  if (p.y < uSol) discard;
  if (vLequel < 1.5 && vMembre.w - 10. * vLequel < (vLequel > .5 ? uSansBras.y : uSansBras.x)) discard;
  if (uVide > 0. && filet(p, uSens) < uVide * 1.02) discard;
}

/** L'encre recouvre ses couleurs, puis s'en va par taches. `rang` : de 0 à 1, quand elle arrive là. */
vec3 encrer(vec3 teinte, vec3 encre, float rang) {
  if (uNoirceur <= 0.) return teinte;
  return mix(teinte, encre, smoothstep(rang - .08, rang + .08, uNoirceur * 1.16 - .08));
}

uniform vec2 uManche;   // jusqu'où l'encre est montée sur chaque bras, en mètres depuis le poignet : le gauche, le droit
uniform float uJambes;  // la même chose sur ses jambes, en mètres depuis la semelle
uniform float uCoule;   // le temps, pour qu'elle vive

/** L'encre de son pouvoir couvre sa main et grimpe sur sa manche, ou couvre ses jambes, par langues. */
bool sousLEncre() {
  if (vLequel > 2.5) return false;
  float monte = vLequel > 1.5 ? uJambes : vLequel > .5 ? uManche.y : uManche.x;
  vec3 p = vMembre.xyz * vec3(26., 5., 26.) + vec3(0., -uCoule * .9, 0.);
  float langue = filetFixe(p) * .13 + filetFixe(p * 2.3 + 5.) * .045;
  return vMembre.w - 10. * vLequel < monte - langue;
}
