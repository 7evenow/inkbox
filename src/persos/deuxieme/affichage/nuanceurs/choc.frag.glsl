void main() {
  int quoi = eclat();
  if (quoi == 0) discard;
  // Un coeur blanc, du jaune, un bout orange, un fin liseré. Sur une garde, plus froid : le coup n'est pas passé.
  bool garde = vEtat.z > .5;
  vec3 teinte = quoi == 1 ? vec3(1., .995, .93) : quoi == 2 ? (garde ? vec3(.86, .88, 1.) : vec3(1., .87, .22))
    : quoi == 3 ? (garde ? vec3(.66, .68, .94) : vec3(1., .55, .05)) : (garde ? vec3(.52, .52, .9) : vec3(1., .34, .04));
  // Une lumière, pas un objet : la nuit ne l'éteint pas.
  couleur = vec4(teinte, .65);
}
