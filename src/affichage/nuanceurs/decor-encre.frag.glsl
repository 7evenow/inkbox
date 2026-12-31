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
  // Un sol fait de plusieurs morceaux est un seul sol : à la même hauteur, ils ont le même numéro, et pas de trait entre eux.
  bool plat = forme.y > .99 && (vMatiere == SOL || vMatiere == ASPHALTE || vMatiere == TROTTOIR);
  float numero = plat ? 40000. + mod(floor(vPosition.y * 25. + .3), 10000.) : vNumero;
  // Les familles 1 à 199 sont au décor : elles portent le début du numéro.
  couleur = marquer(n, mod(numero, 256.), 1. + floor(numero / 256.));
}
