void main() {
  if (bande() == 0) discard;
  // Son visage et ses cheveux sont de la matière, pas de la lumière : le même trait que ses mèches.
  couleur = vTeinte.a > 1.5 && dot(vTeinte.rgb, vec3(.33)) > .4 ? marquer(normalize(vVers), 150., 201.) : marquerEffet();
}
