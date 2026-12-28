// L'indicateur d'esquive : une lueur au-dessus d'une tête, un losange clair en son cœur. Quand c'est le moment, le cœur jaunit et un anneau jaune s'ouvre.

in vec2 vCoin;  // de -1 à 1

uniform vec3 uTeinte;
uniform vec3 uMaintenant;
uniform float uTemps;
uniform float uSorti;   // de 0 à 1
uniform float uPresse;  // de 0 à 1 : c'est maintenant
uniform float uOnde;    // de 0 à 1 : l'anneau qui s'ouvre à cet instant

out vec4 couleur;

void main() {
  // Elle jaillit, respire, et enfle au moment d'esquiver.
  float etendue = mix(.5, 1., uSorti) * (1. + .05 * sin(uTemps * 8.) + .2 * uPresse);
  vec2 p = vCoin / etendue;
  float halo = pow(1. - smoothstep(.1, .9, length(p)), 1.7);
  float losange = 1. - smoothstep(.34, .42, abs(p.x) * 1.25 + abs(p.y) * .92);
  float anneau = smoothstep(.13, 0., abs(length(vCoin) - mix(.34, .9, uOnde))) * (1. - uOnde) * step(.001, uOnde);
  // Tant que c'est le moment, un cercle jaune reste autour du cœur.
  float cercle = smoothstep(.07, 0., abs(length(p) - .62)) * uPresse;
  float force = halo * .7 + losange * .95 + anneau * .8 + cercle * .75;
  // Rien ne touche jamais le bord du carré.
  force = clamp(force, 0., .97) * uSorti * smoothstep(1., .9, length(vCoin));
  vec3 teinte = mix(uTeinte, uMaintenant, clamp(anneau + cercle + losange * uPresse, 0., 1.));
  couleur = vec4(mix(teinte, vec3(1.), .42 * losange), force);
}
