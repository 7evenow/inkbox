void main() {
  float r = reste();
  if (r < 0.) discard;
  vec3 oeil = normalize(vVersOeil);
  vec3 n = normalize(vNormale);
  bool dedans = !gl_FrontFacing;
  if (dot(n, oeil) < 0.) n = -n;
  float part = vEtat.x;
  // Elle coule vers l'arrière, en longs filets.
  vec3 q = vLocal * 2.1 + vEtat.y * 60. + part * .8;
  q += (vec3(grain(q * 1.3 + 3.), grain(q * 1.3 + 11.), grain(q * 1.3 + 23.)) - .5) * 1.5;
  float g = grain(q), h = grain(q * 1.5 + 31.);
  // Plus on regarde près de son foyer, plus il y a de matière derrière : c'est là qu'elle est la plus chaude.
  float loin = length(cross(oeil, vFoyer.xyz - cameraPosition)) / vFoyer.w;
  float chaud = 1.13 - .85 * part - 1.05 * loin + .6 * (dot(n, oeil) - .6) + .5 * (g - .5);
  if (dedans) chaud = .75 - .7 * part;
  chaud += .35 * smoothstep(.1, 0., r);
  int ton = chaud > .92 ? 5 : chaud > .66 ? 4 : chaud > .38 ? 3 : chaud > .14 ? 2 : 1;
  float plume = .035 * grain(vLocal * 7. + vEtat.y * 9.) + .004;
  if (!dedans && abs(h - .5) < plume) ton = ton == 5 ? 3 : min(5, ton + 2);
  couleur = vec4(TONS[ton], ton > 2 ? .4 : .7);
}
