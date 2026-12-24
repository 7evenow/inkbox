// Le signe d'un danger : des traits qui ondulent en rayons autour de sa tête, plus longs et plus gras du côté d'où vient le coup.

in vec2 vCoin;  // de -1 à 1, la première vers le danger

uniform float uDessin;  // il change plusieurs fois par seconde, comme animé à la main
uniform float uSorti;   // de 0 à 1

float hacherSigne(float x) {
  return fract(sin(x * 71.3 + uDessin * 7.7) * 3817.7);
}

/** 0 : rien, 1 : le trait, 2 : son bord d'encre. */
int signe() {
  const float RAYONS = 13.;
  float r = length(vCoin);
  float tour = atan(vCoin.y, vCoin.x) / 6.2831853;
  // Chaque rayon ondule.
  float n = tour * RAYONS + .1 * sin(r * 26. + uDessin * 2.1);
  float ici = floor(n + .5);
  float angle = ici / RAYONS * 6.2831853;
  float vers = .5 + .5 * cos(angle);
  // Rien du côté opposé.
  if (vers < .3) return 0;
  float debut = .4 + .05 * hacherSigne(ici);
  float fin = debut + (mix(.1, .5, vers * vers) + .07 * hacherSigne(ici + 40.)) * uSorti;
  float place = (r - debut) / (fin - debut);
  if (place < 0. || place > 1.) return 0;
  // Un coup de pinceau : gras près de la tête, en pointe au bout.
  float large = mix(.018, .042, vers) * sqrt(1. - place) * smoothstep(0., .12, place);
  float ecart = abs(n - ici) / RAYONS * 6.2831853 * r;
  return ecart < large ? 1 : ecart < large + .017 ? 2 : 0;
}
