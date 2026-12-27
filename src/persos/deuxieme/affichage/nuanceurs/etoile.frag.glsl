
const vec3 BLANC = vec3(1., .995, .93), JAUNE = vec3(1., .88, .2), ORANGE = vec3(1., .5, .04), ROUGE = vec3(.97, .24, .05);
const vec3 SOMBRE = vec3(.45, .06, .04), PALE = vec3(1., .96, .68);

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
  if (vAllure.w > 6.5) {
    // Trois aplats d'un gris chaud, cerné de sombre ; à sa naissance, une langue de feu court encore dedans.
    teinte = couches[1] > 1.5 ? vec3(.62, .54, .52) : couches[1] > .5 ? vec3(.43, .36, .38) : vec3(.27, .21, .25);
    if (b > .9) teinte = vec3(.13, .08, .11);
    float x = vLa.x / .6, ecart = abs(vLa.y - .03 * sin(vLa.x * 19. + vAge.y * 40.));
    float large = .085 * (1. - x) * (1. - part / .38) * (.55 + .45 * abs(sin(vLa.x * 37. + vAge.y * 9.)));
    if (x > 0. && x < 1. && part < .38 && ecart < large) teinte = ecart < .35 * large ? JAUNE : ecart < .72 * large ? ORANGE : ROUGE;
  } else if (vAllure.w > 5.5) {
    teinte = b < .45 ? ORANGE : ROUGE;
  } else if (vAllure.w > 4.5) {
    teinte = b < .35 && vLa.x > -.2 ? JAUNE : b < .7 ? ORANGE : SOMBRE;
  } else if (vAllure.w > 3.5) {
    teinte = part < .6 ? (b < .45 ? BLANC : b < .82 ? JAUNE : ORANGE) : (b < .82 ? BLANC : JAUNE);
  } else if (vAllure.w > 2.5) {
    // Des aplats francs, posés l'un sur l'autre : un rouge sombre au bord, puis de plus en plus clair vers le coeur.
    teinte = couches[4] < 1. ? PALE : couches[3] < 1. ? JAUNE : couches[2] < 1. ? ORANGE : couches[1] < 1. ? ROUGE : SOMBRE;
  }
  float halo = clamp(1. - (b - 1.) / .34, 0., 1.);
  float opaque = b < 1. ? 1. : .8 * halo * halo;
  // Autour de son coeur, l'air s'embrase.
  float r = length(vLa / vec2(max(vAllure.y, .3), 1.));
  if (vAllure.w > 2.5) opaque = b < 1. ? 1. : 0.;
  if (vAllure.w < .5) opaque = max(opaque, .6 * exp(-7. * r * r) * (1. - part));
  if (opaque < .01) discard;
  couleur = vec4(teinte, opaque);
}
