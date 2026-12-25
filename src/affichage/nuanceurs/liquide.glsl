// Son encre liquide, la même partout : noire et luisante, parcourue de coups de pinceau blancs et violets.

const vec3 NOIR = vec3(.085, .07, .115), PAPIER = vec3(.98, .97, .95), VIOLET = vec3(.65, .53, .98);

float hacher(vec3 p) {
  p = fract(p * vec3(.1031, .1030, .0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

float grain(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  vec4 bas = vec4(hacher(i), hacher(i + vec3(1, 0, 0)), hacher(i + vec3(0, 1, 0)), hacher(i + vec3(1, 1, 0)));
  vec4 haut = vec4(hacher(i + vec3(0, 0, 1)), hacher(i + vec3(1, 0, 1)), hacher(i + vec3(0, 1, 1)), hacher(i + vec3(1, 1, 1)));
  vec4 a = mix(bas, haut, f.z);
  vec2 b = mix(a.xz, a.yw, f.x);
  return mix(b.x, b.y, f.y);
}

/** `q` : là où passent ses filets. `plume` : leur largeur. `calme` : de 0 à 1, un reflet plus discret. */
vec3 encreLiquide(vec3 n, vec3 oeil, vec3 q, float plume, float calme) {
  float g = grain(q), h = grain(q * vec3(1.7, 1.7, 1.) + 31.);
  vec3 teinte = NOIR;
  if (abs(g - .5) < plume) teinte = PAPIER;
  else if (abs(h - .56) < plume * .9) teinte = VIOLET;
  // Un reflet net sur le dessus : c'est mouillé.
  float reflet = dot(n, normalize(oeil + vec3(.25, 1.1, .2)));
  if (reflet > .975 + .02 * calme) teinte = PAPIER;
  else if (reflet > .955 + .025 * calme) teinte = VIOLET;
  return teinte;
}
