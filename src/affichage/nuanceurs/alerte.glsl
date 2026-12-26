// L'aura de celui qui va frapper : une couronne de flammes au pinceau autour de sa tête, plus haute au-dessus.

in vec2 vCoin;  // de -1 à 1

uniform float uDessin;  // il change plusieurs fois par seconde, comme animé à la main
uniform float uSorti;   // de 0 à 1
uniform float uPresse;  // de 0 à 1 : c'est maintenant

float hacherAlerte(float x) {
  return fract(sin(x * 71.3 + uDessin * 7.7) * 3817.7);
}

/** 0 : rien, 1 : la flamme, 2 : son bord d'encre. */
int alerte() {
  const float FLAMMES = 11.;
  float r = length(vCoin);
  // De 0, tout en haut, à 1, sous son menton, et le même en négatif à gauche.
  float tour = atan(vCoin.x, vCoin.y) / 3.14159265;
  float bas = abs(tour);
  if (bas > .8) return 0;
  // Comme un feu, toutes montent : plus elles sont sur le côté, plus elles se couchent vers le haut.
  float n = (tour + sign(tour) * bas * max(0., r - .45) * .55) * FLAMMES * .5 + .1 * sin(r * 13. + uDessin * 2.1);
  float ici = floor(n + .5);
  float pointe = 1. - 2. * abs(n - ici);
  float hasard = hacherAlerte(ici);
  float haut = mix(.4, .1, smoothstep(0., .75, bas)) * mix(.45, 1.15, hasard) * mix(1., 1.35, uPresse);
  float dedans = .45;
  float dehors = dedans + (mix(.045, .08, uPresse) + haut * pointe * sqrt(pointe)) * uSorti * smoothstep(.8, .55, bas);
  if (r > dedans && r < dehors) return 1;
  return r > dedans - .03 && r < dehors + .03 ? 2 : 0;
}
