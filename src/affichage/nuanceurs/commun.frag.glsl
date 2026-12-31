// Ses habits peints, et l'envers de ses tissus : deux tons comme toute matière, que le look éclaire.
uniform sampler2D uHabitsAuSoleil;
uniform sampler2D uHabitsALOmbre;

in vec2 vUv;
flat in vec2 vTissu;

void main() {
  vec3 clair = uClair[vMatiere], ombre = uOmbre[vMatiere];
  // Lues partout, même là où elles ne servent pas : sinon l'image se brouille au bord des pièces peintes.
  vec3 soleil = texture(uHabitsAuSoleil, vUv).rgb, nuit = texture(uHabitsALOmbre, vUv).rgb;
  if (vTissu.x > .5) { clair = soleil; ombre = nuit; }
  if (!gl_FrontFacing && vTissu.y > .5) {
    int envers = int(vTissu.y + .5) - 1;
    clair = uClair[envers];
    ombre = uOmbre[envers];
  }
  colorier(clair, ombre, uReglage[vMatiere].x);
}
