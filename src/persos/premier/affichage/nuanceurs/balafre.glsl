// La balafre que laisse une lame : un trait effilé aux deux bouts, à peine courbe. Il s'ouvre d'un bout à l'autre, puis se referme.

in vec2 vCoin;  // le long, puis en travers, de -1 à 1

uniform float uAge;  // de 0 à 1

/** 0 : rien, 1 : papier, 2 : violet, 3 : encre. */
int balafre() {
  float x = vCoin.x, bombe = 1. - x * x;
  // Sa pointe file d'un bout à l'autre, puis il se referme en partant du début.
  float pointe = -1. + 2.6 * smoothstep(0., .22, uAge);
  if (x > pointe) return 0;
  float reste = smoothstep(0., .6, pointe - x) * (1. - smoothstep(.3, .85, uAge - .16 * x));
  float large = pow(max(bombe, 0.), .75) * reste * .72;
  float r = abs(vCoin.y - .26 * bombe + .2) / max(large, 1e-4);
  return r > 1. ? 0 : r < .5 ? 1 : r < .74 ? 2 : 3;
}
