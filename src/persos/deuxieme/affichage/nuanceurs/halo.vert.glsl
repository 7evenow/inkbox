// Un halo rond, face à la caméra, posé un peu devant ce qu'il entoure.

in vec2 coin;
in vec3 ou;
in vec3 vie;      // sa naissance, sa durée, son rayon en mètres
in vec3 teinte;

uniform float uTemps;

out vec2 vLa;
flat out vec4 vTeinte;   // sa couleur, et où il en est de 0 à 1

void main() {
  float part = (uTemps - vie.x) / vie.y;
  vLa = coin;
  vTeinte = vec4(teinte, part);
  if (part < 0. || part >= 1.) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  vec3 droite = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 haut = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 oeil = cameraPosition - ou;
  float loin = length(oeil), rayon = vie.z;
  vec3 la = ou + (droite * coin.x + haut * coin.y) * rayon * (.7 + .3 * part) * smoothstep(.8, 2.6, loin);
  gl_Position = projectionMatrix * viewMatrix * vec4(la, 1.);
  vec4 avant = projectionMatrix * viewMatrix * vec4(la + oeil / loin * min(rayon * .4, loin * .5), 1.);
  gl_Position.z = avant.z / avant.w * gl_Position.w;
}
