// Un mannequin : tout en encre, de la même que celle du premier perso quand il court, et deux yeux blancs.

in vec3 vRepos;

uniform float uCoule;   // le temps, pour que son encre vive
uniform float uMenace;  // de 0 à 1 : il va frapper, son encre rougit

const int YEUX = 1;  // la deuxième de ses teintes
const vec3 PAPIER = vec3(.98, .97, .95), VIOLET = vec3(.65, .53, .98), CORAIL = vec3(1., .42, .26);

void main() {
  defaire(vPosition);
  // Coupé en deux : dedans, son encre est claire, et le fil de la coupe brille.
  if (uCoupe.xyz != vec3(0.) && (!gl_FrontFacing || dot(vPosition, uCoupe.xyz) - uCoupe.w < .016)) {
    float veine = abs(filetFixe(vRepos * vec3(16., 9., 16.)) - .5);
    couleur = vec4(gl_FrontFacing || veine > .05 ? PAPIER : VIOLET, 1.);
    return;
  }
  if (vMatiere == YEUX) {
    couleur = vec4(1.);
    return;
  }
  vec3 n = versDehors();
  // Son liseré est vif : deux silhouettes noires l'une devant l'autre se distinguent.
  vec3 teinte = mix(vec3(.02, .016, .031), vec3(.085, .07, .115), auSoleil(n, .06)) + lisere(n) * mix(vec3(.4, .31, .66), CORAIL, uMenace);
  // Des filets blancs et violets y coulent. Aucun près de ses yeux.
  vec3 q = vRepos * vec3(7., 2.2, 7.) + vec3(0., uCoule * 1.6, 0.);
  q *= .62;
  float trait = (.4 + .5 * uMenace) * (1. - smoothstep(1.02, 1.22, vRepos.y));
  q.xz += (vec2(filetFixe(q + 3.), filetFixe(q + 11.)) - .5) * 1.4;
  if (abs(filetFixe(q) - .5) < .024 * trait) teinte = PAPIER;
  else if (abs(filetFixe(q * vec3(1.6, 1., 1.6) + 31.) - .56) < .02 * trait) teinte = mix(VIOLET, CORAIL, uMenace);
  couleur = vec4(teinte, 1.);
}
