in vec2 coin;

uniform vec3 uOu;
uniform float uTaille;

out vec2 vCoin;

void main() {
  vCoin = coin;
  // Toujours face à la caméra, un peu devant les corps qui se touchent. De loin, elle rapetisse moins vite qu'eux : elle reste lisible.
  vec4 place = viewMatrix * vec4(uOu, 1.);
  float loin = length(place.xyz);
  place.xyz *= 1. - .45 / max(1., loin);
  place.xy += coin * uTaille * max(1., loin / 8.);
  gl_Position = projectionMatrix * place;
}
