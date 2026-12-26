in vec3 vNormale;
in vec3 vVersOeil;
flat in vec2 vBrin;

out vec4 couleur;

void main() {
  vec3 n = normalize(vNormale);
  // Un numéro par fibre : là où elles se croisent, un trait les sépare.
  couleur = marquer(dot(n, vVersOeil) < 0. ? -n : n, 90. + mod(vBrin.x * 7., 90.), 200.);
}
