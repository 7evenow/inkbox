in vec3 vPosition;
in vec3 vNormale;
in vec3 vVersOeil;
flat in int vMatiere;
flat in float vNumero;

uniform vec3 uClair[MATIERES];
uniform vec3 uOmbre[MATIERES];
uniform vec2 uReglage[MATIERES];  // où commence l'ombre, et force du liseré

out vec4 couleur;

void main() {
  fondre(vPosition);
  vec3 n = normalize(vNormale) * (gl_FrontFacing ? 1. : -1.);
  bool noir = sousLEncre();
  float l = dot(n, uSoleil);
  float debut = uReglage[vMatiere].x;
  float soleil = smoothstep(debut, debut + .03, l);
  soleil *= ensoleillement(vPosition, n);
  // Un liseré clair détache les pièces sombres du décor.
  float bord = 1. - abs(dot(n, normalize(vVersOeil)));
  float lisere = smoothstep(.66, .72, bord) * step(.12, l) * (noir ? 1. : uReglage[vMatiere].y);
  vec3 teinte = (noir ? mix(vec3(.02, .016, .031), vec3(.085, .07, .115), soleil) : mix(uOmbre[vMatiere], uClair[vMatiere], soleil)) + lisere * vec3(.24, .19, .36);
  couleur = vec4(encrer(teinte, vPosition), 1.);
}
