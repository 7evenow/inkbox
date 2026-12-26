// Des aplats nets, du blanc au charbon : le feu est au coeur, la fumée gagne par les bords.

uniform vec3 uSoleil;

const vec3 BLANC = vec3(1., .98, .86);
const vec3 JAUNE = vec3(1., .83, .27);
const vec3 ORANGE = vec3(1., .5, .07);
const vec3 ROUGE = vec3(.83, .2, .06);
const vec3 BRAISE = vec3(.42, .1, .07);
const vec3 FUMEE = vec3(.4, .35, .37);
const vec3 FUMEE_SOMBRE = vec3(.24, .2, .235);

void main() {
  trouer();
  vec3 n = normalize(vNormale);
  float face = dot(n, normalize(vVersOeil));
  float taches = volume(vPlace * 2.6) * .65 + volume(vPlace * 6.1) * .35;
  float chaud = vEtat.z * 1.16 - vEtat.x * 1.7 + (face - .55) * .75 + (taches - .5) * .8;
  vec3 teinte;
  // La nuit, il brille, sans que ses couleurs se noient dans le blanc.
  float brille = .3;
  if (chaud > .93) { teinte = BLANC; brille = .6; }
  else if (chaud > .66) teinte = JAUNE;
  else if (chaud > .36) teinte = ORANGE;
  else if (chaud > .12) { teinte = ROUGE; brille = .55; }
  else if (chaud > .02) { teinte = BRAISE; brille = .4; }
  else {
    teinte = dot(n, uSoleil) + (taches - .5) * .5 > .22 ? FUMEE : FUMEE_SOMBRE;
    brille = 0.;
  }
  couleur = vec4(teinte, 1. - brille);
}
