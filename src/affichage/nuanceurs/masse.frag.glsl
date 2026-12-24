// De l'encre liquide : noire et luisante, parcourue de coups de pinceau qui coulent vers l'arrière.

in vec3 vPosition;
in vec3 vNormale;
in vec3 vVersOeil;

uniform vec3 uTete;    // là où l'on devine ses yeux
uniform mat3 uRepere;  // de la ville à lui : sa gauche, son dessus, sa route
uniform float uYeux;
uniform float uCoule;  // le chemin parcouru
uniform float uImage;  // le dessin change douze fois par seconde

out vec4 couleur;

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

/** Deux yeux blancs en pointe, qui remontent vers l'arrière. */
bool oeil(vec3 p) {
  float s = (atan(abs(p.x), p.z + .12) - .2) / 1.15;
  if (s < 0. || s > 1.) return false;
  float milieu = .01 + .16 * s, epais = .15 * pow(s, .45) * pow(1. - s, .8);
  return abs(p.y - milieu) < epais;
}

void main() {
  vec3 n = normalize(vNormale), oeilVers = normalize(vVersOeil);
  if (dot(n, oeilVers) < 0.) n = -n;
  vec3 p = uRepere * (vPosition - uTete);
  if (uYeux > .5 && oeil(p)) {
    couleur = vec4(PAPIER, 1.);
    return;
  }
  // Rien ne se peint sur son visage : on n'y voit que ses yeux.
  float calme = smoothstep(-.75, -.15, p.z) * uYeux;
  // Les filets suivent la route, se tordent, et glissent vers l'arrière.
  vec3 q = vec3(p.xy * 3.1, (p.z + uCoule) * .75);
  q.xy += (vec2(grain(q * .8 + 3.), grain(q * .8 + 11.)) - .5) * 1.6;
  float g = grain(q), h = grain(q * vec3(1.7, 1.7, 1.) + 31.);
  float plume = (.03 * grain(vec3(p.xy * 9., p.z * 2. + uImage)) + .004) * (1. - calme) - calme * .01;
  vec3 teinte = NOIR;
  if (abs(g - .5) < plume) teinte = PAPIER;
  else if (abs(h - .56) < plume * .9) teinte = VIOLET;
  // Un reflet net sur le dessus : c'est mouillé.
  float reflet = dot(n, normalize(oeilVers + vec3(.25, 1.1, .2)));
  if (reflet > .975 + .02 * calme) teinte = PAPIER;
  else if (reflet > .955 + .025 * calme) teinte = VIOLET;
  couleur = vec4(teinte, 1.);
}
