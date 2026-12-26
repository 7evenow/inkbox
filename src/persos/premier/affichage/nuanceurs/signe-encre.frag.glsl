out vec4 couleur;

void main() {
  if (signe() == 0) discard;
  couleur = marquer(vec3(0., 0., 1.), 8., 198.);
}
