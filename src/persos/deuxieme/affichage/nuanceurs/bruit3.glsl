// Un nuage de hasard dans l'espace, de 0 à 1 : sans couture autour d'un dôme ou d'un tube.

float piquer(vec3 p) {
  p = fract(p * vec3(.1031, .1103, .0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float nuee(vec3 p) {
  vec3 i = floor(p), f = p - i;
  f = f * f * (3. - 2. * f);
  vec2 e = vec2(0., 1.);
  return mix(
    mix(mix(piquer(i), piquer(i + e.yxx), f.x), mix(piquer(i + e.xyx), piquer(i + e.yyx), f.x), f.y),
    mix(mix(piquer(i + e.xxy), piquer(i + e.yxy), f.x), mix(piquer(i + e.xyy), piquer(i + e.yyy), f.x), f.y), f.z);
}
