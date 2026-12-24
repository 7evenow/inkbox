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
  float l = dot(n, uSoleil);
  float debut = uReglage[vMatiere].x;
  float soleil = smoothstep(debut, debut + .03, l);
  soleil *= ensoleillement(vPosition, n);
  // Un liseré clair détache les pièces sombres du décor.
  float bord = 1. - abs(dot(n, normalize(vVersOeil)));
  float lisere = smoothstep(.66, .72, bord) * step(.12, l) * uReglage[vMatiere].y;
  vec3 teinte = mix(uOmbre[vMatiere], uClair[vMatiere], soleil) + lisere * vec3(.24, .19, .36);
  couleur = vec4(encrer(teinte, vPosition), 1.);
  // En encre, un bord violet le garde lisible, même devant une façade sombre.
  couleur.rgb = mix(couleur.rgb, vec3(.65, .53, .98), uCourant * smoothstep(.5, .56, bord));
}
