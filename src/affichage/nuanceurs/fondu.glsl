// Le perso fond dans l'encre et en ressort : par longs filets, dans le sens de sa course.

uniform float uNoirceur;  // 0 : ses couleurs, 1 : tout en encre
uniform float uVive;      // 1 : cette encre est violette, parcourue de filets blancs. Noire, elle se perdrait sur celle d'un mannequin
uniform float uVide;      // 0 : entier, 1 : disparu
uniform vec3 uSens;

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

/** Le même, étiré dans le sens de la course. */
float filet(vec3 p) {
  float avance = dot(p, uSens);
  vec3 q = (p - uSens * avance) * 15. + uSens * avance * 2.6;
  return filetFixe(q);
}

in vec4 vMembre;
uniform vec2 uSansBras;  // jusqu'où chaque bras a laissé place à une forme d'encre, en mètres depuis le poignet : le gauche, le droit
uniform float uSol;  // sous ses jambes éclatées, rien ne se voit

/** Troue ce qui a déjà disparu. */
void fondre(vec3 p) {
  if (p.y < uSol) discard;
  if (vMembre.w < 15. && (vMembre.w > 5. ? vMembre.w - 10. < uSansBras.y : vMembre.w < uSansBras.x)) discard;
  if (uVide > 0. && filet(p) < uVide * 1.02) discard;
}

/** L'encre recouvre ses couleurs, puis s'en va par taches. */
vec3 encrer(vec3 teinte, vec3 p) {
  if (uNoirceur <= 0.) return teinte;
  float tache = filet(p + 7.);
  vec3 encre = vec3(.085, .07, .115);
  if (uVive > 0.) {
    float coule = abs(filet(p * .75 + 19.) - .5);
    encre = mix(encre, coule < .03 ? vec3(.98, .97, .95) : coule < .1 ? vec3(.65, .53, .98) : vec3(.4, .25, .74), uVive);
  }
  return mix(teinte, encre, smoothstep(tache - .08, tache + .08, uNoirceur * 1.16 - .08));
}

uniform vec2 uManche;   // jusqu'où l'encre est montée sur chaque bras, en mètres depuis le poignet : le gauche, le droit
uniform float uJambes;  // la même chose sur ses jambes, en mètres depuis la semelle
uniform float uCoule;   // le temps, pour qu'elle vive

/** L'encre de son pouvoir couvre sa main et grimpe sur sa manche, ou couvre ses jambes, par langues. */
bool sousLEncre() {
  if (vMembre.w > 50.) return false;
  bool jambe = vMembre.w > 15., droit = !jambe && vMembre.w > 5.;
  float monte = jambe ? uJambes : droit ? uManche.y : uManche.x;
  vec3 p = vMembre.xyz * vec3(26., 5., 26.) + vec3(0., -uCoule * .9, 0.);
  float langue = filetFixe(p) * .13 + filetFixe(p * 2.3 + 5.) * .045;
  return vMembre.w - (jambe ? 20. : droit ? 10. : 0.) < monte - langue;
}
