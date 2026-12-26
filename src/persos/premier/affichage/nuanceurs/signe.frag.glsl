uniform float uMaintenant;  // 1 : c'est le moment d'esquiver

out vec4 couleur;

void main() {
  int quoi = signe();
  if (quoi == 0) discard;
  couleur = vec4(quoi == 2 ? vec3(.085, .07, .115) : mix(vec3(.99, .98, .96), vec3(1., .81, .25), uMaintenant), 1.);
}
