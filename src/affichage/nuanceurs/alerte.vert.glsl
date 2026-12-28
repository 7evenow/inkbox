in vec2 coin;

uniform vec3 uOu;
uniform float uTaille;

out vec2 vCoin;

void main() {
  vCoin = coin;
  // Toujours face à la caméra. De loin, elle rapetisse moins vite que lui.
  vec4 place = viewMatrix * vec4(uOu, 1.);
  place.xy += coin * uTaille * max(1., length(place.xyz) / 9.);
  gl_Position = projectionMatrix * place;
}
