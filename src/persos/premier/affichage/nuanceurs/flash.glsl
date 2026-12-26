// L'éclair d'un coup qui touche : une étoile de papier aux pointes inégales, plus longue dans le sens du coup.

in vec2 vCoin;  // de -1 à 1, la première dans le sens du coup

uniform float uDessin;  // 0, 1, 2 : trois dessins, comme animé à la main
uniform float uHasard;

float hacherFlash(float x) {
  return fract(sin(x * 91.7 + uHasard * 17.3) * 4371.5);
}

/** 0 : rien, 1 : papier, 2 : violet, 3 : encre. */
int eclair() {
  const float POINTES = 11.;
  float angle = atan(vCoin.y, vCoin.x) / 6.2831853 + .5;
  float n = angle * POINTES, ici = floor(n), dans = abs(fract(n) - .5) * 2.;
  float sens = abs(cos(angle * 6.2831853));
  float pointe = (.45 + .55 * hacherFlash(ici + uDessin * 13.)) * mix(.62, 1., sens * sens);
  // Entre deux pointes, le bord rentre en courbe.
  float bord = mix(pointe, .2, pow(dans, .55));
  float r = length(vCoin) / bord;
  if (uDessin < .5) return r < .62 ? 1 : r < .8 ? 2 : r < 1. ? 3 : 0;
  if (uDessin < 1.5) return r > 1. || r < .3 ? 0 : r < .7 ? 1 : r < .86 ? 2 : 3;
  // Il n'en reste que le bout des pointes.
  return r > 1. || length(vCoin) < .42 ? 0 : 1;
}
