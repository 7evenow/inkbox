// Ce que ses mains aspirent : des traits de lumière et de la poussière, qui tournent autour d'elles en y tombant. Le jeu n'en écrit que la naissance.

in vec2 coin;
in vec3 depart;
in vec3 centre;
in vec4 vie;     // sa naissance, sa durée, sa demi-largeur, et de combien il tourne en chemin
in float sorte;  // 0 de la lumière, 1 de la poussière

uniform float uTemps;

out vec2 vLa;
flat out vec2 vSorte;  // sa sorte, et où il en est

vec3 lieu(float t) {
  float u = t * t, a = vie.w * u, c = cos(a), s = sin(a);
  vec3 d = depart - centre;
  return centre + vec3(d.x * c - d.z * s, d.y, d.x * s + d.z * c) * (1. - u);
}

void main() {
  float part = (uTemps - vie.x) / vie.y;
  vLa = vec2(coin.x * .5 + .5, coin.y);
  vSorte = vec2(sorte, part);
  if (part < 0. || part >= 1.) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  vec3 queue = lieu(max(0., part - .24)), tete = lieu(min(1., part + .02));
  vec3 p = mix(queue, tete, vLa.x);
  p += normalize(cross(tete - queue, cameraPosition - p) + vec3(1e-5)) * coin.y * vie.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
