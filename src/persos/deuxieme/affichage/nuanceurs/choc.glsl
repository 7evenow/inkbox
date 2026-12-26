// Le dessin d'un choc : partagé par ses couleurs et son trait.

in vec2 vLa;
flat in vec4 vEtat;

out vec4 couleur;

float tirer(float n) { return fract(sin(n * 91.7 + vEtat.y * 57.3) * 4375.85); }

/** Des pointes séparées, inégales, plus longues dans le sens du coup. Rien au milieu : on voit le poing, ou le pied, qui a touché. */
bool dedans() {
  float part = vEtat.x, r = length(vLa);
  float angle = atan(vLa.y, vLa.x) - vEtat.w;
  float pointes = vEtat.z > .5 ? 7. : 11.;
  float tour = (angle / 6.28318 + 1.) * pointes + tirer(3.);
  float n = mod(floor(tour), pointes);
  // Aucune n'est tout à fait au milieu de sa part, ni aussi large que l'autre.
  float la = abs(fract(tour) - mix(.35, .65, tirer(n + 60.))) / mix(.2, .34, tirer(n + 80.));
  float debut = mix(.12, .34, tirer(n + 40.));
  float bout = mix(.5, 1., tirer(n)) * (.8 + .25 * cos(angle));
  // Elles s'en vont par le milieu.
  debut = mix(debut, bout, smoothstep(.15, 1., part));
  float ou = (r - debut) / max(bout - debut, .01);
  return ou > 0. && ou < 1. && la < min(1., ou * 6. + .35) * (1. - ou);
}
