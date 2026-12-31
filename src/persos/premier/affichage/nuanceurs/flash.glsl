// L'éclair d'un coup qui touche : une étoile de papier aux pointes inégales, plus longue dans le sens du coup.

in vec2 vCoin;  // de -1 à 1, la première dans le sens du coup

uniform float uDessin;  // 0, 1, 2 : trois dessins, comme animé à la main
uniform float uHasard;

float hacherFlash(float x) {
  return fract(sin(x * 91.7 + uHasard * 17.3) * 4371.5);
}

/** 0 : rien, 1 : clair, 2 : violet, 3 : son fin liseré, 4 : le coeur vif. */
int eclair() {
  const float POINTES = 11.;
  float angle = atan(vCoin.y, vCoin.x) / 6.2831853 + .5;
  float n = angle * POINTES, ici = floor(n), dans = abs(fract(n) - .5) * 2.;
  float sens = abs(cos(angle * 6.2831853));
  float pointe = (.45 + .55 * hacherFlash(ici + uDessin * 13.)) * mix(.62, 1., sens * sens);
  // Entre deux pointes, le bord rentre en courbe. Un pourtour déchiqueté.
  float bord = mix(pointe, .2, pow(dans, .55)) * (1. + .2 * (abs(fract(n * 3.) - .5) - .25));
  float r = length(vCoin) / bord;
  if (uDessin < .5) return r < .46 ? 4 : r < .66 ? 1 : r < .9 ? 2 : r < 1. ? 3 : 0;
  if (uDessin < 1.5) return r > 1. || r < .3 ? 0 : r < .52 ? 4 : r < .7 ? 1 : r < .9 ? 2 : 3;
  // Il se déchire : chaque pointe casse de biais, et son bout se détache.
  float coupe = .66 + (fract(n) - .5) * .35 + .14 * (hacherFlash(ici + 41.) - .5) + .03 * abs(fract(n * 6.) - .5);
  if (r > 1. || length(vCoin) < .42 || abs(r - coupe) < .09) return 0;
  return r < coupe ? 1 : r < .9 ? 2 : 3;
}
