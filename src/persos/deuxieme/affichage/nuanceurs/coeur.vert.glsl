// La lumière qui grossit entre ses mains, toujours tournée vers l'oeil.

in vec2 coin;

uniform vec4 uCoeur;  // où il est, et son rayon, en mètres

out vec2 vLa;  // compté en rayons

const float LARGE = 4.2;

void main() {
  vLa = coin * LARGE;
  vec3 droite = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), haut = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 vers = normalize(cameraPosition - uCoeur.xyz);
  // Un peu devant : ses doigts ne le coupent pas en deux.
  gl_Position = projectionMatrix * viewMatrix * vec4(uCoeur.xyz + (droite * vLa.x + haut * vLa.y) * uCoeur.w + vers * uCoeur.w * .6, 1.);
}
