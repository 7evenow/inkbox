// Le dessin d'un choc : partagé par ses couleurs et son trait.

in vec2 vLa;
flat in vec4 vEtat;

out vec4 couleur;

float tirer(float n) { return fract(sin(n * 91.7 + vEtat.y * 57.3) * 4375.85); }

/**
 * Des pointes séparées, inégales, plus longues dans le sens du coup. Rien au milieu : on voit le poing, ou le pied, qui a touché.
 * 0 : rien, 1 : le coeur vif, 2 : sa couleur, 3 : le bout de la pointe, 4 : son fin liseré.
 */
int eclat() {
  float part = vEtat.x, r = length(vLa);
  float angle = atan(vLa.y, vLa.x) - vEtat.w;
  float pointes = vEtat.z > .5 ? 7. : 11.;
  float tour = (angle / 6.28318 + 1.) * pointes + tirer(3.);
  float n = mod(floor(tour), pointes);
  // Aucune n'est tout à fait au milieu de sa part, ni aussi large que l'autre.
  float travers = fract(tour) - mix(.35, .65, tirer(n + 60.));
  float la = abs(travers) / mix(.2, .34, tirer(n + 80.));
  float debut = mix(.12, .34, tirer(n + 40.));
  float bout = mix(.5, 1., tirer(n)) * (.8 + .25 * cos(angle));
  // Sur la fin, elles se déchirent : leur bout part devant.
  float dechire = smoothstep(.38, 1., part);
  bout *= 1. + .22 * dechire;
  // Elles s'en vont par le milieu.
  debut = mix(debut, bout, smoothstep(.3, 1.08, part));
  float ou = (r - debut) / max(bout - debut, .01);
  // Un pourtour déchiqueté, pas un contour tiré à la règle.
  float large = min(1., ou * 6. + .35) * (1. - ou) * (1. + .3 * (abs(fract(ou * 4. + tirer(n + 9.)) - .5) - .25));
  if (ou <= 0. || ou >= 1. || la >= large) return 0;
  // La déchirure : de biais, aux lèvres en dents, elle s'élargit jusqu'à ne laisser que des lambeaux.
  float coupe = mix(.3, .55, tirer(n + 100.)) + travers * .7 + .05 * abs(fract(travers * 11.) - .5);
  if (dechire > 0. && abs(ou - coupe) < .24 * dechire) return 0;
  if (la > large * .8) return 4;
  if (ou > .82) return 3;
  return la > large * .42 || ou > .64 ? 2 : 1;
}
