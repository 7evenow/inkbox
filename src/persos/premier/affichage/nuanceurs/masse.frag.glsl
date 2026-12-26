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
  float plume = (.03 * grain(vec3(p.xy * 9., p.z * 2. + uImage)) + .004) * (1. - calme) - calme * .01;
  couleur = vec4(encreLiquide(n, oeilVers, q, plume, calme), 1.);
}
