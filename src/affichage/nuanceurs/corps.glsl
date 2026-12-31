// Ce que tout corps a en commun pour ses couleurs : il donne ses deux tons, au soleil et à l'ombre, et le look l'éclaire.

in vec3 vPosition;
in vec3 vNormale;
in vec3 vVersOeil;
flat in int vMatiere;

out vec4 couleur;

uniform vec3 uClair[MATIERES];
uniform vec3 uOmbre[MATIERES];
uniform vec2 uReglage[MATIERES];  // où commence l'ombre, et la famille

vec3 versDehors() {
  return normalize(vNormale) * (gl_FrontFacing ? 1. : -1.);
}

/** Sa matière, telle qu'elle est. Un dessin posé dessus le dit : ses yeux ne prennent pas les ombres. */
void colorier(vec3 clair, vec3 ombre, float debut) {
  couleur = vec4(clair, 1.);
  aLOmbre = ombre;
  nature = vec4(uReglage[vMatiere].y, debut + .5, 0., 0.);
#ifdef POSE
  nature.w = 1.;
#endif
}
void colorier() { colorier(uClair[vMatiere], uOmbre[vMatiere], uReglage[vMatiere].x); }
