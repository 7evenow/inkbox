
in vec3 vNormale;
in vec3 vPlace;
in vec3 vVersOeil;
flat in vec4 vEtat;

out vec4 couleur;

/** À la fin, elle se troue et se déchire. */
void trouer() {
  float reste = volume(vPlace * 3.1) * .7 + volume(vPlace * 7.3) * .3;
  if (reste < smoothstep(.5, 1., vEtat.x) * .86) discard;
}
