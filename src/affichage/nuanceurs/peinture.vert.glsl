in vec2 surface;
in vec2 image;     // place dans la planche de motifs
in float matiere;
in float couche;   // quel canal de la planche : 0, 1 ou 2

out vec3 vPosition;
out vec3 vNormale;
out vec2 vSurface;
out vec2 vImage;
flat out int vMatiere;
flat out vec3 vCanal;

void main() {
  vPosition = position;
  vNormale = normal;
  vSurface = surface;
  vImage = image;
  vMatiere = int(matiere);
  vCanal = vec3(equal(ivec3(int(couche)), ivec3(0, 1, 2)));
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
