
void main() {
  int la = dessiner();
  if (la == 0) discard;
  vec3 coeur = vEtat.z > 1.5 ? vec3(1., .9, .5) : vec3(1., .99, .93);
  vec3 bord = vEtat.z > 1.5 && vEtat.x > .5 ? vec3(1., .42, .06) : vec3(1., .74, .16);
  couleur = vec4(la == 2 ? coeur : bord, la == 2 ? .15 : .5);
}
