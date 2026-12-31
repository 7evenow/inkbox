// Quelqu'un de la bande : les couleurs de ses habits, comme tout le monde. Son aura le borde quand il va frapper.

in vec3 vRepos;

uniform float uMenace;  // de 0 à 1 : il va frapper
uniform vec3 uAura;     // la couleur de son aura, qui le borde

const vec3 PAPIER = vec3(.98, .97, .95), VIOLET = vec3(.65, .53, .98);

void main() {
  defaire(vPosition);
  // Coupé en deux : dedans, il n'est plus que de l'encre.
  if (uCoupe.xyz != vec3(0.) && dot(vPosition, uCoupe.xyz) - uCoupe.w < .016 || (uCoupe.xyz != vec3(0.) && !gl_FrontFacing)) {
    float veine = abs(filetFixe(vRepos * vec3(16., 9., 16.)) - .5);
    couleur = vec4(gl_FrontFacing || veine > .05 ? PAPIER : VIOLET, 1.);
    return;
  }
  colorier();
  float bord = 1. - abs(dot(versDehors(), normalize(vVersOeil)));
  float aura = uMenace * smoothstep(.35, .85, bord) * smoothstep(.75, 1.25, vRepos.y) * .85;
  couleur.rgb *= 1. - aura;
  aLOmbre *= 1. - aura;
  lueur = uAura * aura;
}
