in vec2 coin;

uniform vec3 uOu;
uniform vec2 uSens;    // le long du trait, dans l'image
uniform vec2 uTaille;  // la moitié de sa longueur et de sa largeur, en mètres

out vec2 vCoin;

void main() {
  vCoin = coin;
  // Toujours face à la caméra, et devant les corps qui se touchent.
  vec4 place = viewMatrix * vec4(uOu, 1.);
  place.xyz *= 1. - .55 / max(1.1, length(place.xyz));
  place.xy += uSens * coin.x * uTaille.x + vec2(-uSens.y, uSens.x) * coin.y * uTaille.y;
  gl_Position = projectionMatrix * place;
}
