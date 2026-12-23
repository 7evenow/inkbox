in vec2 surface;   // position sur la face, en mètres
in float matiere;
in float numero;
in float fenetres; // largeur d'une travée de fenêtres, ou 0
in float loin;     // de 0 (tout près) à 1 (noyé dans l'air)

out vec3 vPosition;
out vec3 vNormale;
out vec2 vSurface;
flat out int vMatiere;
flat out float vNumero;
flat out float vFenetres;
flat out float vLoin;

void main() {
  vPosition = position;
  vNormale = normal;
  vSurface = surface;
  vMatiere = int(matiere);
  vNumero = numero;
  vFenetres = fenetres;
  vLoin = loin;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
