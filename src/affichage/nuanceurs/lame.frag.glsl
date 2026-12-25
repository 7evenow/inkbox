// La lame : un corps d'encre veiné, et un fil clair, brossé au pinceau, où passe un éclat.

in vec3 vNormale;
in vec3 vVersOeil;
in vec3 vPlat;

uniform float uEclat;  // où passe la lumière sur le fil, de 0 à 1
uniform float uCoule;
uniform float uCharge; // touche gardée : l'encre monte le long du fil, de 0 à 1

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
    // Le fil : net et clair, un mince biseau gris, quelques entailles.
    vec3 teinte = u < .2 + .18 * grain(vec2(s * 60., 3.)) ? GRIS : PAPIER;
    if (s < uCharge * 1.05) teinte = mix(teinte, uCharge < 1. ? VIOLET : vec3(.86, .8, 1.), .85);
    if (abs(s - uEclat - (u - .5) * .05) < .05) teinte = vec3(1.);
    couleur = vec4(teinte, 1.);
    return;
  }
  // Le corps : noir et calme. De longs filaments fins filent vers la pointe, plus vifs près du bras, comme si l'encre y battait.
  vec2 q = vec2(s * 6. - uCoule * .3, u * 7. + 1.2 * grain(vec2(s * 5., 4.)));
  q.y += (grain(q * vec2(1.3, .6) + 11.) - .5) * 1.6;
  float h = grain(q * vec2(.8, 1.3) + 31.);
  float vif = 1. - smoothstep(.35, .8, s);
  // Un filament ne descend pas sous un pixel, sinon il pointille. Trop loin, il s'efface.
  float pas = fwidth(h) * .8;
  vec3 teinte = NOIR;
  if (abs(h - .52) < .05 * vif) teinte = SOMBRE;
  if (abs(h - .52) < max(.013, pas) * step(pas, .06) * step(.15, vif)) teinte = VIOLET;
  // La lumière tient sur l'arête, en un trait de pinceau qui se vide.
  float reflet = dot(n, normalize(oeil + vec3(.25, 1.1, .2)));
  float arete = abs(u - .36 - .03 * grain(vec2(s * 9., 2.)));
  float plein = grain(vec2(s * 11., 5.)) * smoothstep(.45, .8, reflet);
  if (arete < .075 * plein) teinte = SOMBRE;
  if (arete < .05 * plein - .012) teinte = PAPIER;
  couleur = vec4(teinte, 1.);
}
