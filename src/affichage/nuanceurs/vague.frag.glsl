out vec4 couleur;

void main() {
  int encre = peindre();
  if (encre == 0) discard;
  couleur = vec4(encre == 1 ? vec3(.085, .07, .115) : encre == 2 ? vec3(.98, .97, .95) : vec3(.65, .53, .98), 1.);
}
