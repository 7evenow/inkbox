// Un mannequin : tout en encre, et deux yeux blancs.

in vec3 vRepos;

uniform float uCoule;   // le temps, pour que son encre vive
uniform float uMenace;  // de 0 à 1 : il va frapper
uniform vec3 uAura;     // la couleur de son aura, qui le borde

const int YEUX = 1;  // la deuxième de ses teintes
const vec3 PAPIER = vec3(.98, .97, .95), VIOLET = vec3(.65, .53, .98);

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
    lueur = vec3(.45 * uNuit);
    return;
  }
  vec3 n = versDehors();
  colorier(vec3(.085, .07, .115), vec3(.02, .016, .031), 0.);
  // Son bord est vif : deux silhouettes noires l'une devant l'autre se distinguent.
  float bord = smoothstep(.66, .72, 1. - abs(dot(n, normalize(vVersOeil)))) * step(.12, dot(n, uSoleil));
  lueur = bord * mix(vec3(.4, .31, .66) * .7, uAura, uMenace);
  // Des filets blancs et violets y coulent. Aucun près de ses yeux.
  vec3 q = vRepos * vec3(7., 2.2, 7.) + vec3(0., uCoule * 1.6, 0.);
  q *= .62;
  float trait = (.4 + .5 * uMenace) * (1. - smoothstep(1.02, 1.22, vRepos.y));
  q.xz += (vec2(filetFixe(q + 3.), filetFixe(q + 11.)) - .5) * 1.4;
  if (abs(filetFixe(q) - .5) < .024 * trait) couleur.rgb = aLOmbre = PAPIER;
  else if (abs(filetFixe(q * vec3(1.6, 1., 1.6) + 31.) - .56) < .02 * trait) couleur.rgb = aLOmbre = mix(VIOLET, uAura, uMenace);
}
