// Une marque de brûlure, posée à plat sur la ville.

in vec3 centre;
in vec3 face;
in vec3 droite;
in vec4 bornes;  // ce qu'il y a de cette face autour d'elle : à gauche, à droite, en bas, en haut
in vec4 vie;     // sa naissance, sa durée, sa taille, son hasard

uniform float uTemps;

out vec2 vLa;           // en mètres, depuis son centre
flat out vec4 vBornes;
flat out vec3 vEtat;    // son âge et sa durée, en secondes, et son hasard
flat out float vTaille;

const float DEVANT = .012;

void main() {
  float age = uTemps - vie.x;
  vEtat = vec3(age, vie.y, vie.w);
  vBornes = bornes;
  vTaille = vie.z;
  vLa = position.xy * vie.z;
  vec3 p = centre + droite * vLa.x + cross(droite, face) * vLa.y + face * DEVANT;
  gl_Position = age < vie.y ? projectionMatrix * viewMatrix * vec4(p, 1.) : vec4(2., 2., 2., 1.);
}
