
void main() {
  if (reste() < 0.) discard;
  couleur = marquer(normalize(vNormale), 60. + vEtat.z + (gl_FrontFacing ? 0. : 97.), 200.);
}
