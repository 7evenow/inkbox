in vec3 position_;

uniform float uPart;

out float vHaut;

void main() {
  vHaut = position_.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(position_, 1.);
}
