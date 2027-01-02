
const vec3 BLANC = vec3(1., .995, .93), JAUNE = vec3(1., .88, .2), ORANGE = vec3(1., .5, .04), ROUGE = vec3(.97, .24, .05);
const vec3 PALE = vec3(1., .96, .68), LISERE = vec3(1., .62, .12), BRAISE = vec3(.93, .2, .03);
/** Jusqu'où rayonne la masse d'une explosion, en fois son bord. */
const float HALO = 1.4;

float grain(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * (3. - 2. * f);
  float n = i.x + i.y * 57.;
  return mix(mix(tire(n), tire(n + 1.), f.x), mix(tire(n + 57.), tire(n + 58.), f.x), f.y);
}

void main() {
  float part = vAge.x;
  float b = bord();
  // En vieillissant, son coeur blanc se referme, et l'orange gagne. Une étoile vire plus vite.
  float froid = .14 * part + (vAllure.w < .5 ? .22 * part * part : 0.);
  vec3 teinte = mix(BLANC, JAUNE, smoothstep(.72 - froid, .8 - froid, b));
  teinte = mix(teinte, ORANGE, smoothstep(.93 - froid, .985 - froid, b));
  teinte = mix(teinte, ROUGE, smoothstep(1., 1.25, b));
  if (vAllure.w < -.5) {
    // Une croix rouge, ou rose.
    vec3 vive = mix(vec3(1., .26, .16), vec3(1., .24, .5), step(.5, fract(vAge.y * 7.)));
    teinte = mix(vec3(1., .93, .88), vive, smoothstep(.5 - froid, .85 - froid, b));
  }
  if (vAllure.w > 6.5) {
    // Trois aplats d'un gris chaud, sans contour ; à sa naissance, une langue de feu court encore dedans.
    teinte = couches[1] > 1.5 ? vec3(.76, .63, .56) : couches[1] > .5 ? vec3(.6, .46, .44) : vec3(.47, .34, .36);
    float x = vLa.x / .6, ecart = abs(vLa.y - .03 * sin(vLa.x * 19. + vAge.y * 40.));
    float large = .085 * (1. - x) * (1. - part / .38) * (.55 + .45 * abs(sin(vLa.x * 37. + vAge.y * 9.)));
    if (vAllure.z < .5 && x > 0. && x < 1. && part < .38 && ecart < large) teinte = ecart < .35 * large ? JAUNE : ecart < .72 * large ? ORANGE : ROUGE;
  } else if (vAllure.w > 5.5) {
    teinte = b < .45 ? ORANGE : ROUGE;
  } else if (vAllure.w > 4.5) {
    teinte = b < .35 && vLa.x > -.2 ? JAUNE : b < .7 ? ORANGE : ROUGE;
  } else if (vAllure.w > 3.5) {
    teinte = part < .6 ? (b < .45 ? BLANC : b < .82 ? JAUNE : ORANGE) : (b < .82 ? BLANC : JAUNE);
  } else if (vAllure.w > 2.5) {
    // Des aplats francs : un coeur jaune large, de l'orange vers le bord, un pourtour rouge orangé au fin liseré plus vif.
    teinte = couches[4] < 1. ? PALE : couches[2] < 1. ? JAUNE : couches[1] < 1. ? ORANGE : b < .93 ? BRAISE : LISERE;
    // Et des taches orange, aux bords nets et de toutes les formes, qui bouillonnent dans le jaune.
    vec2 p = vLa * 3.4 + vDessin * 40. - vLa * part * 1.2;
    float tache = .65 * grain(p) + .35 * grain(p * 2.3 + 7.);
    if (couches[4] >= 1. && couches[1] < 1. && tache > .6 - .12 * part) teinte = ORANGE;
  }
  float halo = clamp(1. - (b - 1.) / .34, 0., 1.);
  float opaque = b < 1. ? 1. : .8 * halo * halo;
  // Autour de son coeur, l'air s'embrase.
  float r = length(vLa / vec2(max(vAllure.y, .3), 1.));
  // La masse d'une explosion rayonne de sa couleur, doucement, tout autour.
  if (vAllure.w > 2.5 && vAllure.w < 3.5) {
    float rayonne = clamp((HALO - b) / (HALO - 1.), 0., 1.);
    if (b >= 1.) teinte = ROUGE;
    opaque = b < 1. ? 1. : .5 * rayonne * rayonne * (1. - part);
  } else if (vAllure.w > 3.5) opaque = b < 1. ? 1. : 0.;
  if (vAllure.w < .5) opaque = max(opaque, .6 * exp(-7. * r * r) * (1. - part));
  if (opaque < .01) discard;
  couleur = vec4(teinte, opaque);
}
