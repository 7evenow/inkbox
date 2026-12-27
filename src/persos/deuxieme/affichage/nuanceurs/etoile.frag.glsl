
const vec3 BLANC = vec3(1., .995, .93), JAUNE = vec3(1., .88, .2), ORANGE = vec3(1., .5, .04), ROUGE = vec3(.97, .24, .05);

void main() {
  float b = bord(), part = vAge.x;
  // En vieillissant, son coeur blanc se referme, et l'orange gagne.
  float froid = .14 * part;
  vec3 teinte = mix(BLANC, JAUNE, smoothstep(.72 - froid, .8 - froid, b));
  teinte = mix(teinte, ORANGE, smoothstep(.93 - froid, .985 - froid, b));
  teinte = mix(teinte, ROUGE, smoothstep(1., 1.25, b));
  if (vAllure.w < -.5) {
    // Une croix rouge, ou rose.
    vec3 vive = mix(vec3(1., .26, .16), vec3(1., .24, .5), step(.5, fract(vAge.y * 7.)));
    teinte = mix(vec3(1., .93, .88), vive, smoothstep(.5 - froid, .85 - froid, b));
  }
  if (vAllure.w > 4.5) {
    // Blanche à la tête, orange au milieu, rouge au bout de la traîne ; toute refroidit.
    float chaud = smoothstep(-.7, .8, vLa.x) - .75 * part - .25 * min(abs(vLa.y), 1.);
    teinte = chaud > .6 ? BLANC : chaud > .3 ? JAUNE : chaud > -.1 ? ORANGE : ROUGE;
  } else if (vAllure.w > 3.5) {
    teinte = part < .6 ? (b < .45 ? BLANC : b < .82 ? JAUNE : ORANGE) : (b < .82 ? BLANC : JAUNE);
  } else if (vAllure.w > 2.5) {
    // Des aplats francs : blanc au coeur, puis jaune, orange, et un rouge au bord.
    teinte = b < .42 - .3 * part ? BLANC : b < .68 - .25 * part ? JAUNE : b < .9 - .1 * part ? ORANGE : ROUGE;
  }
  float halo = clamp(1. - (b - 1.) / .34, 0., 1.);
  float opaque = b < 1. ? 1. : .8 * halo * halo;
  // Autour de son coeur, l'air s'embrase.
  float r = length(vLa / vec2(max(vAllure.y, .3), 1.));
  if (vAllure.w > 2.5) opaque = b < 1. ? 1. : 0.;
  // Une braise rougeoie autour d'elle.
  if (vAllure.w > 4.5 && b >= 1.) opaque = .5 * clamp(1. - (b - 1.) / .9, 0., 1.) * (1. - part);
  if (vAllure.w < .5) opaque = max(opaque, .6 * exp(-7. * r * r) * (1. - part));
  if (opaque < .01) discard;
  couleur = vec4(teinte, opaque);
}
