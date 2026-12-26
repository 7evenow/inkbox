uniform vec3 uClair[MATIERES];
uniform vec3 uOmbre[MATIERES];
uniform vec2 uReglage[MATIERES];  // où commence l'ombre, et force du liseré

const vec3 REFLET = vec3(.24, .19, .36);

void main() {
  vec3 n = versDehors();
  vec2 reglage = uReglage[vMatiere];
  couleur = vec4(mix(uOmbre[vMatiere], uClair[vMatiere], auSoleil(n, reglage.x)) + lisere(n) * reglage.y * REFLET, 1.);
}
