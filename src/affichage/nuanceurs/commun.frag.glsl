uniform vec3 uClair[MATIERES];
uniform vec3 uOmbre[MATIERES];
uniform vec2 uReglage[MATIERES];  // où commence l'ombre, et force du liseré
uniform sampler2D uHabitsAuSoleil;
uniform sampler2D uHabitsALOmbre;

in vec2 vUv;
flat in vec2 vTissu;

const vec3 REFLET = vec3(.24, .19, .36);

void main() {
  vec3 n = versDehors();
  vec2 reglage = uReglage[vMatiere];
  vec3 clair = uClair[vMatiere], ombre = uOmbre[vMatiere];
  // Lues partout, même là où elles ne servent pas : sinon l'image se brouille au bord des pièces peintes.
  vec3 soleil = texture(uHabitsAuSoleil, vUv).rgb, nuit = texture(uHabitsALOmbre, vUv).rgb;
  if (vTissu.x > .5) { clair = soleil; ombre = nuit; }
  if (!gl_FrontFacing && vTissu.y > .5) {
    int envers = int(vTissu.y + .5) - 1;
    clair = uClair[envers];
    ombre = uOmbre[envers];
  }
  couleur = vec4(mix(ombre, clair, auSoleil(n, reglage.x)) + lisere(n) * reglage.y * REFLET, 1.);
}
