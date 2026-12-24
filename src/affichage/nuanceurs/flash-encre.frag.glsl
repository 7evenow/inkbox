out vec4 couleur;

void main() {
  if (eclair() == 0) discard;
  couleur = marquer(vec3(0., 0., 1.), 7., 198.);
}
