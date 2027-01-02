// Le dessin du membre qui file, partagé par ses couleurs et son trait : une comète à ses couleurs, ronde devant, déchirée en pointes derrière, et des traits de vitesse.

in vec3 vTrait;   // en travers, de -1 à 1 ; de la tête, 0, à la queue, 1 ; le chemin, en mètres

uniform float uGraine;

out vec4 couleur;

float tirer(float n) { return fract(sin(n * 91.7 + uGraine * 57.3) * 4375.85); }

/** Un trait fin, effilé aux deux bouts, à cette place en travers. */
bool filet(float u, float s, float n, float large) {
  float place = mix(-.9, .9, tirer(n)), debut = .55 * tirer(n + 20.), la = (s - debut) / mix(.3, .55, tirer(n + 40.));
  return la > 0. && la < 1. && abs(u - place) < large * sin(3.1416 * la);
}

/** 0 : rien, 1 : un trait de vitesse, 2 : sa couleur, 3 : son ombre, 4 : l'orange. */
int file() {
  float u = vTrait.x / .68, s = vTrait.y, bord = abs(u);
  // À côté de lui, des traits de vitesse, détachés.
  if (bord > 1.) {
    for (float n = 0.; n < 4.; n++) if (filet(vTrait.x * .62 / .68, s, n + 2., .045) && bord > 1.08) return 1;
    return 0;
  }
  // Ronde devant. Derrière, chaque mèche a sa longueur, et finit en pointe.
  if (s < .1 && bord > sqrt(max(0., 1. - pow(1. - s / .1, 2.)))) return 0;
  float ou = (u * .5 + .5) * 5., n = floor(ou), travers = abs(fract(ou) - .5) * 2.;
  float long_ = mix(.5, 1., tirer(n + 3.)) * (1. - .25 * bord);
  if (s > long_ * (1. - .7 * travers * travers)) return 0;
  // Un fin reflet d'un côté, son ombre de l'autre, et l'orange qui se défait en filets.
  if (u < -.8 && s < .75) return 1;
  if (abs(u - .05) < .38 * (1. - s) && s > .07) return 4;
  for (float k = 0.; k < 3.; k++) if (filet(u, s, k + 70., .07)) return 4;
  return u > .45 ? 3 : 2;
}
