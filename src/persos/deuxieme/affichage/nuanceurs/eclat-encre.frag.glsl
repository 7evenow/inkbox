
void main() {
  if (vCerne < .5 || dessiner() == 0) discard;
  couleur = marquer(vec3(0., 0., 1.), 60. + vEtat.z + floor(vEtat.y * 24.) * 4., 200.);
}
