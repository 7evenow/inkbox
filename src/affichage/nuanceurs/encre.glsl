// Prépare le tracé des contours : la direction de la surface et le numéro de la pièce.
// La composition trace ensuite l'encre là où l'un des deux change d'un coup.

vec4 marquer(vec3 n, float numero, float famille) {
  n /= abs(n.x) + abs(n.y) + abs(n.z);
  vec2 plat = n.z >= 0. ? n.xy : (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.);
  return vec4(plat * .5 + .5, numero / 255., famille / 255.);
}
