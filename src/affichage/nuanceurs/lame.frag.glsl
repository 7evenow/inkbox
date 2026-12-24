// La lame : un corps d'encre veiné, et un fil clair, brossé au pinceau, où passe un éclat.

in vec3 vNormale;
in vec3 vVersOeil;
in vec3 vPlat;

uniform float uEclat;  // où passe la lumière sur le fil, de 0 à 1
uniform float uCoule;

out vec4 couleur;

const vec3 NOIR = vec3(.085, .07, .115), PAPIER = vec3(.98, .97, .95), VIOLET = vec3(.65, .53, .98), SOMBRE = vec3(.27, .17, .5), GRIS = vec3(.72, .69, .84);

float hacher(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float grain(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hacher(i), hacher(i + vec2(1, 0)), f.x), mix(hacher(i + vec2(0, 1)), hacher(i + vec2(1, 1)), f.x), f.y);
}

void main() {
  vec3 n = normalize(vNormale), oeil = normalize(vVersOeil);
  if (dot(n, oeil) < 0.) n = -n;
  float s = vPlat.x, u = vPlat.y;
  if (vPlat.z > .5) {
    // Le fil : clair, l'encre y bave depuis le corps par longues dents de pinceau, et des poils secs le rayent.
    float dent = .06 + .34 * pow(grain(vec2(s * 26., 3.)), 2.5) + .1 * grain(vec2(s * 90., 9.));
    vec3 teinte = u < dent ? NOIR : u < dent + .14 ? GRIS : PAPIER;
    if (u > dent && grain(vec2(s * 5. + 2., u * 16.)) > .74) teinte = GRIS;
    if (abs(s - uEclat - (u - .5) * .05) < .05) teinte = vec3(1.);
    couleur = vec4(teinte, 1.);
    return;
  }
  // Le corps : des veines qui filent vers la pointe.
  vec2 q = vec2(s * 5.5 - uCoule * .25, u * 5.);
  q += (vec2(grain(q + 3.), grain(q + 11.)) - .5) * 1.3;
  float g = grain(q), h = grain(q * vec2(1.4, 1.6) + 31.);
  // De loin, une veine ne descend pas sous un pixel : elle resterait en pointillés.
  vec2 fin = min(fwidth(vec2(g, h)) * .6, .024);
  vec3 teinte = NOIR;
  if (abs(h - .55) < .045) teinte = SOMBRE;
  if (abs(h - .55) < max(.014, fin.y)) teinte = VIOLET;
  if (abs(g - .5) < max(.016, fin.x) * smoothstep(.0, .3, u)) teinte = PAPIER;
  float reflet = dot(n, normalize(oeil + vec3(.25, 1.1, .2)));
  // Mouillée : la lumière y glisse en longs coups de pinceau.
  float poils = grain(vec2(s * 4. + 7., u * 22.));
  if (reflet > .95 + .06 * poils) teinte = PAPIER;
  else if (reflet > .9 + .1 * poils) teinte = mix(SOMBRE, VIOLET, step(.5, poils));
  couleur = vec4(teinte, 1.);
}
