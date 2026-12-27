/** Toutes les couleurs, l'une après l'autre, vives sans être criardes. */
vec3 arcEnCiel(float h) {
  vec3 c = clamp(abs(fract(h + vec3(0., .667, .333)) * 6. - 3.) - 1., 0., 1.);
  c = c * c * (3. - 2. * c);
  return mix(vec3(1., .97, 1.), c, .7) * vec3(1., .96, 1.);
}
