
void main() {
  if (!dedans()) discard;
  // Blanc cassé : du papier, pas de la lumière.
  couleur = vec4(mix(vec3(1., .985, .94), vec3(.9, .86, .8), step(.6, vEtat.x)), 1.);
}
