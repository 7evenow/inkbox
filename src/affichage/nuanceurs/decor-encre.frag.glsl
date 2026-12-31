in vec3 vNormale;

out vec4 couleur;

void main() {
  vec3 n = normalize(vNormale);
  int couche = coucheDe(vMatiere, n, vPosition.y);
  // La face lisse reçoit les ombres. Et le look ne pose pas ses taches sur un mur déjà peint.
  forme = vec4(n, couche >= 0 ? 1. : 0.);
  // La normale en relief, pour la lumière des lampes.
  // Penchée de 13° au plus : au-delà, chaque joint se cernerait d'un trait d'encre.
  vec3 t, b;
  repere(n, t, b);
  vec2 pente = reliefDe(lireMatiere(max(couche, 0))).xy;
  if (couche >= 0) n = normalize(n + (t * pente.x + b * pente.y) * min(1., .22 / max(length(pente), 1e-6)));
  // Les familles 1 à 199 sont au décor : elles portent le début du numéro.
  couleur = marquer(n, mod(vNumero, 256.), 1. + floor(vNumero / 256.));
}
