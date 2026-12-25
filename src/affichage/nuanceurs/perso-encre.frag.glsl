in vec3 vPosition;
in vec3 vNormale;
flat in float vNumero;
in vec2 vMeche;

out vec4 couleur;

#ifndef MANNEQUIN
uniform float uPossede;
#endif

void main() {
  fondre(vPosition);
  // Famille 200 : le perso. Famille 201 : ses cheveux, au trait brun et plus fin.
  float piece = mod(vNumero, 256.), famille = 200. + step(256., vNumero);
#ifndef MANNEQUIN
  // Famille 210 : lui dans son territoire. De 211 à 235 : sa crinière, selon où on en est le long de la mèche. Chaque mèche est une pièce.
  if (uPossede > .5) famille = 210.;
  if (vMeche.x > 0.) {
    famille = 211. + floor(min(vMeche.x, 1.) * 24.);
    piece = 100. + floor(vMeche.y * 64.);
  }
#endif
  couleur = marquer(normalize(vNormale) * (gl_FrontFacing ? 1. : -1.), piece, famille);
}
