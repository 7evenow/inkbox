// Ce que tout corps a en commun pour ses couleurs : il est au soleil ou à l'ombre, et un liseré clair détache du décor ses pièces les plus sombres.

in vec3 vPosition;
in vec3 vNormale;
in vec3 vVersOeil;
flat in int vMatiere;

out vec4 couleur;

vec3 versDehors() {
  return normalize(vNormale) * (gl_FrontFacing ? 1. : -1.);
}

/** 1 au soleil, 0 à l'ombre. `debut` : jusqu'où une face peut se tourner avant d'être à l'ombre. */
float auSoleil(vec3 n, float debut) {
  return smoothstep(debut, debut + .03, dot(n, uSoleil)) * ensoleillement(vPosition, n);
}

float lisere(vec3 n) {
  float bord = 1. - abs(dot(n, normalize(vVersOeil)));
  return smoothstep(.66, .72, bord) * step(.12, dot(n, uSoleil));
}
