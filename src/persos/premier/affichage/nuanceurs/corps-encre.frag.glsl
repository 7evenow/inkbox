in vec2 vMeche;

uniform float uPossede;

void main() {
  fondre(vPosition);
  float piece = pieceDe(vNumero), famille = familleDe(vNumero);
  // Famille 210 : lui dans son territoire. De 211 à 235 : sa crinière, selon où on en est le long de la mèche. Chaque mèche est une pièce.
  if (uPossede > .5) famille = 210.;
  if (vMeche.x > 0.) {
    famille = 211. + floor(min(vMeche.x, 1.) * 24.);
    piece = 100. + floor(vMeche.y * 64.);
  }
  tracer(piece, famille);
}
