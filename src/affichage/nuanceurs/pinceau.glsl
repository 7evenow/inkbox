// Le grain d'un coup de pinceau, partagé par tout ce qui se peint à l'encre.

float hacherTrait(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float grainTrait(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hacherTrait(i), hacherTrait(i + vec2(1, 0)), f.x), mix(hacherTrait(i + vec2(0, 1)), hacherTrait(i + vec2(1, 1)), f.x), f.y);
}
