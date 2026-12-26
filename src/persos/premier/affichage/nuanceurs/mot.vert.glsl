out vec2 vImage;
out vec3 vNormale;

void main() {
  vImage = uv;
  vNormale = normal;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
