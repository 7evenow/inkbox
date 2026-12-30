// Le rendu commun des effets de pouvoirs, à part de celui des objets : ce sont de la lumière.
// Aucun trait d'encre autour, et la nuit ne les éteint pas (leurs couleurs s'écrivent avec un alpha sous 1).
// Se place après encre.glsl, dans le nuanceur du trait de chaque effet.

vec4 marquerEffet() {
  return marquer(vec3(0., 0., 1.), 60., 203.);
}
