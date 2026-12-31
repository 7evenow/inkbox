out vec4 couleur;

void main() {
  int quoi = eclair();
  if (quoi == 0) discard;
  vec3 teinte = quoi == 4 ? vec3(1.) : quoi == 1 ? vec3(.88, .83, 1.) : quoi == 2 ? vec3(.66, .5, 1.) : vec3(.5, .28, 1.);
  // De la lumière : la nuit ne l'éteint pas.
  couleur = vec4(teinte, .65);
}
