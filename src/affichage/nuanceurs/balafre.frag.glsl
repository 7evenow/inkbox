out vec4 couleur;

void main() {
  int quoi = balafre();
  if (quoi == 0) discard;
  couleur = vec4(quoi == 1 ? vec3(.99, .98, .96) : quoi == 2 ? vec3(.65, .53, .98) : vec3(.085, .07, .115), 1.);
}
