// Une fibre d'encre : noire et mouillée, un reflet posé au pinceau sur le dessus. Celles du cœur sont violettes.

in vec3 vNormale;
in vec3 vVersOeil;
in float vChemin;
flat in vec2 vBrin;

out vec4 couleur;

const vec3 NOIR = vec3(.085, .07, .115), PAPIER = vec3(.98, .97, .95), VIOLET = vec3(.65, .53, .98), SOMBRE = vec3(.27, .17, .5);

float hacher(float n) { return fract(sin(n * 12.9898) * 43758.5453); }

/** De 0 à 1, au hasard, sans à-coup. */
float suite(float x, float brin) {
  float i = floor(x), f = fract(x);
  return mix(hacher(i + brin * 17.), hacher(i + 1. + brin * 17.), f * f * (3. - 2. * f));
}

void main() {
  vec3 n = normalize(vNormale), oeil = normalize(vVersOeil);
  if (dot(n, oeil) < 0.) n = -n;
  float reflet = dot(n, normalize(oeil + vec3(.25, 1.1, .2)));
  // Le reflet s'interrompt et change de largeur, comme un trait de pinceau qui se vide.
  float plein = suite(vChemin * 7., vBrin.x);
  vec3 teinte = vBrin.y > .5 ? mix(SOMBRE, VIOLET, step(.46, dot(n, normalize(vec3(.3, 1., .3))) * .5 + .5)) : NOIR;
  if (vBrin.y > 1.5) {
    couleur = vec4(dot(n, normalize(vec3(.3, 1., .3))) > .1 + .5 * plein ? PAPIER : mix(VIOLET, PAPIER, .25), 1.);
    return;
  }
  if (reflet > .995 - .05 * plein * step(.42, plein)) teinte = PAPIER;
  else if (vBrin.y < .5 && reflet > .95 - .05 * plein) teinte = SOMBRE;
  couleur = vec4(teinte, 1.);
}
