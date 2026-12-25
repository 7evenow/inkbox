// L'image d'un coup de grâce : le temps de quelques dessins, la ville s'efface. Du papier, des traits qui partent du choc, et eux en encre pleine.

in vec2 vEcran;

uniform vec2 uPixel;       // taille d'un pixel
uniform vec4 uEclair;      // d'où partent les traits, sa force, et lequel de ses dessins

float hacher(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

/** Un trait de pinceau par part de cercle : de 0 à 1, loin du centre et vers le bord de l'image. */
float rayons(vec2 p, float parts, float vide, float graine) {
  float angle = (atan(p.y, p.x) / 6.2831853 + .5) * parts, n = floor(angle);
  float ici = hacher(vec2(n, graine)), debut = vide + .5 * hacher(vec2(n, graine + 7.));
  float large = (.15 + .75 * ici) * smoothstep(debut, debut + .7, length(p));
  float bord = abs(fract(angle) - .5) * 2.;
  float fin = fwidth(angle) * 2.;
  return ici < .3 || large <= 0. ? 0. : (1. - smoothstep(large - fin, large + fin, bord)) * min(1., large / fin);
}

/** `famille` et `piece` : ce qu'on voit là, comme dans encre.glsl, et à quelle distance, en mètres. `teinte` et `trait` : l'image de tous les jours. */
vec3 eclair(float famille, float piece, float loin, vec3 teinte, float trait) {
  const vec3 PAPIER = vec3(.975, .96, .93), NOIR = vec3(.05, .035, .075), VIOLET = vec3(.65, .53, .98);
  float clarte = dot(teinte, vec3(.3, .5, .2));
  // L'étoile du choc reste telle quelle.
  if (famille > 197.5 && famille < 198.5) return piece > 6.5 && piece < 7.5 ? teinte : NOIR;
  // Eux : tout noir, et ce qui est clair chez eux reste blanc. Un trait blanc les détache l'un de l'autre.
  if (famille > 198.5) return mix(NOIR, PAPIER, clarte > .6 ? 1. - trait : .8 * trait);
  vec2 p = (vEcran - uEclair.xy) * vec2(uPixel.y / uPixel.x, 1.);
  float graine = 3. + 11. * uEclair.w;
  vec3 fond = mix(PAPIER, VIOLET, .8 * rayons(p, 46., .3, graine + 50.));
  // L'encre qui gicle autour d'eux reste noire.
  fond = mix(fond, NOIR, max(trait * .28, step(clarte, .16) * step(loin, 14.)));
  return mix(fond, NOIR, rayons(p, 90., .42, graine));
}
