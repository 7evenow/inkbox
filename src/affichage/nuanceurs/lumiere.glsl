// L'heure et le soleil, pour ce qui change de couleur avec eux. Les ombres et la lumière se calculent plus tard, dans le look (heros/partage.js).

uniform vec3 uSoleil;   // direction du soleil
uniform float uNuit;    // de 0, le jour, à 1, la nuit

float hacher(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
