in vec3 vNormale;
in vec3 vVersOeil;

out vec4 couleur;

void main() {
  vec3 n = normalize(vNormale);
  // Numéro 78 de la famille 200 : comme l'encre du sol, la vague ne prend presque pas le halo des lampadaires.
  couleur = marquer(dot(n, vVersOeil) < 0. ? -n : n, 78., 200.);
}
