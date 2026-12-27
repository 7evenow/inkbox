
const vec3 BLANC = vec3(1., .995, .93), JAUNE = vec3(1., .88, .2), ORANGE = vec3(1., .5, .04), ROUGE = vec3(.97, .24, .05);

void main() {
  float b = bord(), part = vAge.x;
  // En vieillissant, son coeur blanc se referme, et l'orange gagne.
  float froid = .14 * part;
  vec3 teinte = mix(BLANC, JAUNE, smoothstep(.72 - froid, .8 - froid, b));
  teinte = mix(teinte, ORANGE, smoothstep(.93 - froid, .985 - froid, b));
  teinte = mix(teinte, ROUGE, smoothstep(1., 1.25, b));
  if (vIrise > .5) {
    // Lancée à fond, ce n'est plus du feu : un coeur blanc, et chaque étoile passe d'une couleur à l'autre du coeur à ses pointes et en vieillissant.
    float h = vAge.y * 3. + part * .35 + .5 * smoothstep(.55, 1.25, b) + .3 * length(vLa);
    teinte = mix(vec3(1.), arcEnCiel(h), smoothstep(.5 - froid, .86 - froid, b));
  }
  float halo = clamp(1. - (b - 1.) / .34, 0., 1.);
  float opaque = b < 1. ? 1. : .8 * halo * halo;
  // Autour de son coeur, l'air s'embrase.
  float r = length(vLa / vec2(max(vAllure.y, .3), 1.));
  if (vAllure.w < .5) opaque = max(opaque, .6 * exp(-7. * r * r) * (1. - part));
  if (opaque < .01) discard;
  couleur = vec4(teinte, opaque);
}
