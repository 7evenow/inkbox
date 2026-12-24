in vec3 trait;   // chemin parcouru, en mètres ; du pied à la crête, de 0 à 1 ; âge, de 0 à 1
in float voile;

out vec3 vTrait;
flat out float vVoile;

void main() {
  vTrait = trait;
  vVoile = voile;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
