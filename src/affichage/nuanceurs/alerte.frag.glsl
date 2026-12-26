// L'aura de celui qui va frapper : une lueur transparente autour de sa tête, qui se perd dans l'air en volutes lentes.

in vec2 vCoin;  // de -1 à 1

uniform vec3 uTeinte;
uniform float uTemps;
uniform float uSorti;   // de 0 à 1
uniform float uPresse;  // de 0 à 1 : c'est maintenant
uniform float uOnde;    // de 0 à 1 : l'anneau qui s'ouvre à cet instant

out vec4 couleur;

float volute(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hacher(i), hacher(i + vec2(1., 0.)), f.x), mix(hacher(i + vec2(0., 1.)), hacher(i + 1.), f.x), f.y);
}

void main() {
  // Elle monte : plus longue au-dessus de lui qu'en dessous.
  vec2 p = vec2(vCoin.x, vCoin.y * (vCoin.y > 0. ? .82 : 1.25));
  vec2 q = p * 3.2 - vec2(0., uTemps * 1.1);
  float air = volute(q + 7.) * .65 + volute(q * 2.1 + 19.) * .35;
  float r = length(p) + (air - .5) * .34 * smoothstep(.2, .7, length(p));
  float etendue = mix(.55, 1., uSorti) * mix(.84, 1., uPresse);
  float voile = 1. - smoothstep(.1, 1. * etendue, r);
  float coeur = 1. - smoothstep(.2, .52, r);
  float force = (pow(voile, 1.6) * .84 + coeur * .22) * mix(.88, 1., uPresse);
  float anneau = smoothstep(.17, 0., abs(length(vCoin) - mix(.3, .92, uOnde))) * (1. - uOnde) * step(.001, uOnde);
  // Rien ne touche jamais le bord du carré.
  force = clamp(force + anneau * .4, 0., .96) * uSorti * smoothstep(1., .86, length(vCoin));
  couleur = vec4(mix(uTeinte, vec3(1.), .3 * coeur * coeur + anneau * .3), force);
}
