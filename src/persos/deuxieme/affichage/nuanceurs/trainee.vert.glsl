// La lumière que ses mains laissent derrière elles : un ruban toujours tourné vers la caméra.

in vec3 position_;
in vec3 sens;    // vers où allait la main
in vec2 trait;   // de quel côté du ruban, -1 ou 1, et ce qu'il en reste, de 1 à 0

out vec2 vTrait;

const float LARGE = .062;

void main() {
  vTrait = trait;
  vec3 cote = normalize(cross(sens, cameraPosition - position_) + vec3(1e-5));
  gl_Position = projectionMatrix * viewMatrix * vec4(position_ + cote * trait.x * LARGE * trait.y, 1.);
}
