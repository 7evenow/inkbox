in vec3 peau;  // son angle autour de lui, sa hauteur le long de la coulée (0 à 1), et sa distance à la déchirure (0 à 1)

out vec3 vNormale;
out vec3 vVersOeil;
out vec3 vPeau;

void main() {
  vNormale = normal;
  vVersOeil = cameraPosition - position;
  vPeau = peau;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
