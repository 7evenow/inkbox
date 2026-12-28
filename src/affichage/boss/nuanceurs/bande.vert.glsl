in vec2 coin;  // le long, de 0 à 1 ; en travers, de -1 à 1

out vec2 vCoin;

void main() {
  vCoin = coin;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
}
