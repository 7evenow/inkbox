// Le dôme de sa déflagration : une moitié de bulle posée au sol, qui s'ouvre autour d'elle.

uniform vec4 uDome;  // son centre au sol, et son rayon, en mètres
uniform float uTemps;

out vec3 vSur;  // où l'on est sur une bulle d'un mètre
out vec3 vOu;
out vec3 vFace;

void main() {
  vSur = position;
  // Un peu plus large que haut, et sa peau ondule.
  float onde = 1. + .018 * sin(position.x * 9. + uTemps * 21.) * sin(position.z * 8. - uTemps * 17.) + .012 * sin(position.y * 15. - uTemps * 30.);
  vFace = normalize(position * vec3(1., 1.3, 1.));
  vOu = uDome.xyz + position * vec3(1., .78, 1.) * uDome.w * onde;
  gl_Position = projectionMatrix * viewMatrix * vec4(vOu, 1.);
}
