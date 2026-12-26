// Les lumières de la nuit, partagées par l'éclairage et par les reflets du sol mouillé.

uniform vec4 uLampes[LAMPES];     // où elles sont, et jusqu'où elles portent
uniform vec3 uCouleurs[LAMPES];
uniform vec3 uVers[LAMPES];       // vers où elles éclairent
uniform float uBrumeNuit;

float bruit(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hacher(i), hacher(i + vec2(1., 0.)), u.x), mix(hacher(i + vec2(0., 1.)), hacher(i + 1.), u.x), u.y);
}
