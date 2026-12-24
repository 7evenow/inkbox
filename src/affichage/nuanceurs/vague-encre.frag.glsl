out vec4 couleur;

void main() {
  if (peindre() == 0) discard;
  couleur = marquer(vec3(0, 1, 0), 193., 199.);
}
