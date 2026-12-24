in vec3 vNormale;

out vec4 couleur;

void main() {
  couleur = marquer(normalize(vNormale), 193., 199.);
}
