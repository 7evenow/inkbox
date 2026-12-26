in vec2 coin;

uniform vec3 uOu;
uniform vec2 uSens;    // la direction du coup, dans l'image
uniform float uTaille;

out vec2 vCoin;

void main() {
  vCoin = coin;
  // Toujours face à la caméra, et un peu devant les corps qui se touchent.
  vec4 place = viewMatrix * vec4(uOu, 1.);
  place.xyz *= 1. - .45 / max(1., length(place.xyz));
  place.xy += (uSens * coin.x + vec2(-uSens.y, uSens.x) * coin.y) * uTaille;
  gl_Position = projectionMatrix * place;
}
