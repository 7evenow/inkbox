in vec3 vNormale;
flat in float vNumero;

out vec4 couleur;

void main() {
  // Les familles 1 à 199 sont au décor : elles portent le début du numéro.
  couleur = marquer(normalize(vNormale), mod(vNumero, 256.), 1. + floor(vNumero / 256.));
}
