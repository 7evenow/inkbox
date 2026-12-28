out vec4 couleur;

void main() {
  if (horsDuTrait()) discard;
  // La nuit éclaire les bords d'un corps noir vus en biais : au sol, toute la flaque virerait au gris. Elle se dit tournée
  // vers l'œil, et reste noire. Un corps, donc : le sol mouillé ne la recouvre pas non plus.
  couleur = marquer(normalize(cameraPosition - vPosition), 77., 200.);
}
