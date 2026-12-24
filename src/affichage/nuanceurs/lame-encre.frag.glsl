in vec3 vNormale;
in vec3 vVersOeil;
in vec3 vPlat;

out vec4 couleur;

void main() {
  vec3 n = normalize(vNormale);
  couleur = marquer(dot(n, vVersOeil) < 0. ? -n : n, vPlat.z > .5 ? 188. : 186., 200.);
}
