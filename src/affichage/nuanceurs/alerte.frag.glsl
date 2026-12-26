uniform vec3 uTeinte;

out vec4 couleur;

void main() {
  int quoi = alerte();
  if (quoi == 0) discard;
  couleur = vec4(quoi == 2 ? vec3(.085, .07, .115) : mix(uTeinte, vec3(1.), .55 * smoothstep(.56, .47, length(vCoin))), 1.);
}
