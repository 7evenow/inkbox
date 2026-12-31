// Ses habits peints, et l'envers de ses tissus : deux tons comme toute matière, que le look éclaire.
uniform sampler2D uHabitsAuSoleil;
uniform sampler2D uHabitsALOmbre;
uniform sampler2D uMatieresHabits;  // le creux, la rugosité, le métal
uniform vec4 uCartes;               // le poids du relief, des creux et des liserés, des matières ; et 1 si ses habits ont leurs cartes

in vec2 vUv;
flat in vec2 vTissu;
in vec3 vCuit;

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
  // Peint et cartographié : point par point. Sinon, ce qui est noté sur ses sommets.
  vec3 cuit = texture(uMatieresHabits, vUv).rgb;
  if (vTissu.x < .5 || uCartes.w < .5) cuit = vCuit;
  // Les creux s'assombrissent, surtout à l'ombre : au soleil, la couleur reste franche.
  // Au-delà de 100 %, le réglage ne force que les habits peints : la peau et les cheveux gardent leurs couleurs.
  float creux = (1. - cuit.r) * (vTissu.x > .5 ? uCartes.y : min(uCartes.y, 1.));
  clair *= 1. - min(.55 * creux, .9);
  ombre *= 1. - min(.75 * creux, .9);
  // Le liseré clair d'une couture ou d'un pli : sur un noir, c'est lui qui dessine l'habit, de jour comme de nuit.
  float lisere = (cuit.b < .5 ? cuit.b * 2. : 0.) * uCartes.y;
  clair = mix(clair, vec3(.55, .62, .85), min(.3 * lisere, .6));
  ombre = mix(ombre, vec3(.34, .4, .66), min(.24 * lisere, .5));
  colorier(clair, ombre, uReglage[vMatiere].x);
  // La rugosité et le métal vont au look : voir `matiere` dans heros/partage.js. 0 : il juge lui-même.
  if (cuit.g >= 0. && uCartes.z > .5) nature.z = 1. + .9 * clamp(cuit.g, 0., 1.) + 2. * step(.5, cuit.b);
}
