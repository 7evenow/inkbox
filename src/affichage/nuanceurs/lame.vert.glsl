in vec3 plat;  // le long de la lame, en travers, et 1 sur le fil

out vec3 vNormale;
out vec3 vVersOeil;
out vec3 vPlat;

void main() {
  vNormale = normal;
  vVersOeil = cameraPosition - position;
  vPlat = plat;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
