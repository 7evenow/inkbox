// Le membre qui file : un ruban toujours tourné vers la caméra, le long du chemin qu'il vient de faire.

in vec3 position_;
in vec3 sens;    // vers où il allait
in vec4 trait;   // de quel côté du ruban, -1 ou 1 ; son âge, de 0, là où il est, à 1, là où il n'est plus ; le chemin parcouru, en mètres ; sa demi-largeur

out vec3 vTrait;

void main() {
  vTrait = trait.xyz;
  vec3 cote = normalize(cross(sens, cameraPosition - position_) + vec3(1e-5));
  gl_Position = projectionMatrix * viewMatrix * vec4(position_ + cote * trait.x * trait.w, 1.);
}
