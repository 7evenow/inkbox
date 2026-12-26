in vec2 coin;

uniform vec3 uOu;
uniform float uTaille;

out vec2 vCoin;

void main() {
  vCoin = coin;
  // Toujours face à la caméra, juste derrière lui : sa tête et ses épaules se découpent dessus. De loin, elle rapetisse moins vite que lui.
  vec4 place = viewMatrix * vec4(uOu, 1.);
  float loin = length(place.xyz);
  place.xyz *= 1. + .22 / max(1., loin);
  place.xy += coin * uTaille * max(1., loin / 9.);
  gl_Position = projectionMatrix * place;
}
