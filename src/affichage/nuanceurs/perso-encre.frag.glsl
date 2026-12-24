in vec3 vPosition;
in vec3 vNormale;
flat in float vNumero;

out vec4 couleur;

void main() {
  fondre(vPosition);
  seCacher(vPosition);
  // Famille 200 : le perso. Famille 201 : ses cheveux, au trait brun et plus fin.
  float cheveux = step(256., vNumero);
  couleur = marquer(normalize(vNormale) * (gl_FrontFacing ? 1. : -1.), mod(vNumero, 256.), 200. + cheveux);
}
