in vec3 vNormale;

out vec4 couleur;

void main() {
  vec3 n = normalize(vNormale);
  // La normale en relief va dans la même image que la normale lisse : les lampes de la nuit la lisent sans rien savoir.
  // Penchée de 13° au plus : au-delà, chaque joint se cernerait d'un trait d'encre.
  vec3 t, b;
  repere(n, t, b);
  int couche = coucheDe(vMatiere, n, vPosition.y);
  vec2 pente = reliefDe(lireMatiere(max(couche, 0))).xy;
  if (couche >= 0) n = normalize(n + (t * pente.x + b * pente.y) * min(1., .22 / max(length(pente), 1e-6)));
  // Les familles 1 à 199 sont au décor : elles portent le début du numéro.
  couleur = marquer(n, mod(vNumero, 256.), 1. + floor(vNumero / 256.));
}
