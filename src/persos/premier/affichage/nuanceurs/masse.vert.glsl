out vec3 vPosition;
out vec3 vNormale;
out vec3 vVersOeil;

void main() {
  vPosition = position;
  vNormale = normal;
  vVersOeil = cameraPosition - position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
