out vec4 couleur;

void main() {
  if (horsDuTrait()) discard;
  couleur = marquer(vec3(0., 1., 0.), 77., 200.);
}
