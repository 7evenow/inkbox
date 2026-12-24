in vec3 vNormale;
in vec3 vVersOeil;

out vec4 couleur;

void main() {
  vec3 n = normalize(vNormale);
  couleur = marquer(dot(n, vVersOeil) < 0. ? -n : n, 186., 200.);
}
