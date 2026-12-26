
const vec3 TONS[4] = vec3[4](vec3(.86, .17, .05), vec3(1., .47, .05), vec3(1., .84, .22), vec3(1., .99, .92));
// La nuit, il brille, sans que ses couleurs se noient dans le blanc.
const float BRILLE[4] = float[4](.6, .4, .35, .7);

void main() {
  int la = dessiner();
  if (la == 0) discard;
  couleur = vec4(TONS[la - 1], 1. - BRILLE[la - 1]);
}
