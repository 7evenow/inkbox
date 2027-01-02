uniform vec3 uTons[3];

void main() {
  int quoi = file();
  if (quoi == 0) discard;
  // Ses traits de vitesse et son orange sont de la lumière : sinon la nuit, et de dos, on ne verrait rien filer.
  couleur = quoi == 1 ? vec4(1., .97, .88, .65) : vec4(uTons[quoi - 2], quoi == 4 ? .65 : 1.);
}
