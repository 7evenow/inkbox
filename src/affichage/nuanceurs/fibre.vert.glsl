in float chemin;  // distance le long de la fibre, en mètres
in vec3 brin;     // son numéro, la place autour d'elle, 1 si elle est violette, 2 si elle est claire

out vec3 vNormale;
out vec3 vVersOeil;
out float vChemin;
flat out vec2 vBrin;

void main() {
  vNormale = normal;
  vVersOeil = cameraPosition - position;
  vChemin = chemin;
  vBrin = brin.xz;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
