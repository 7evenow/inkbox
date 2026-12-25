out vec4 couleur;

void main() {
  if (balafre() == 0) discard;
  couleur = marquer(vec3(0., 0., 1.), 8., 199.);
}
