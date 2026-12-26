in vec2 surface;   // position sur la face, en mètres
in float matiere;
in float numero;
in float fenetres; // largeur d'une travée de fenêtres, ou 0
in vec3 loin;      // milieu de l'élément, vu d'en haut, et 1 s'il se fond dans l'air avec la distance

out vec3 vPosition;
out vec3 vNormale;
out vec2 vSurface;
flat out int vMatiere;
flat out float vNumero;
flat out float vFenetres;
flat out float vLoin;

/** Un élément garde la même teinte partout : c'est la distance de son milieu qui compte. */
float brumeDeLoin() {
  return loin.z * clamp((distance(loin.xy, cameraPosition.xz) - 80.) / 260., 0., .72);
}

void main() {
  // La ville ne bouge pas. Une voiture ou un parapluie, si.
  vPosition = (modelMatrix * vec4(position, 1.)).xyz;
  vNormale = mat3(modelMatrix) * normal;
  vSurface = surface;
  vMatiere = int(matiere);
  vNumero = numero;
  vFenetres = fenetres;
  vLoin = brumeDeLoin();
  gl_Position = projectionMatrix * viewMatrix * vec4(vPosition, 1.);
}
