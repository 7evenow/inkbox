// Le rayon de son canon : trois tubes l'un dans l'autre, qui ondulent en filant.

in float coque;  // 0 son coeur, 1 sa lumière, 2 ce qui l'entoure

uniform vec3 uOu;
uniform vec3 uSens;
uniform vec4 uRayon;  // jusqu'où il va et sa demi-largeur, en mètres, sa force, de 0 à 1, et d'où il part encore
uniform float uTemps;

out vec3 vSur;  // autour de lui, et le long de lui, en mètres
out vec3 vOu;
out vec3 vFace;
flat out float vCoque;

void main() {
  vCoque = coque;
  float z = mix(uRayon.w, uRayon.x, position.z);
  float a = atan(position.y, position.x);
  vec3 cote = normalize(cross(vec3(0., 1., 0.), uSens) + vec3(1e-5, 0., 0.)), haut = cross(uSens, cote);
  float large = coque < .5 ? .3 : coque < 1.5 ? .66 : 1.;
  // Étroit entre ses mains, il s'ouvre d'un coup, et son bout est rond.
  float ouvre = mix(.2, 1., 1. - pow(1. - clamp(z / 2.4, 0., 1.), 2.4));
  float bout = clamp((uRayon.x - z) / 1.1, 0., 1.);
  // Rompu, sa queue s'effile.
  if (uRayon.w > 0.) ouvre *= smoothstep(0., 1., (z - uRayon.w) / 3.5);
  float onde = 1. + .08 * sin(z * 1.9 - uTemps * 44.) + .06 * sin(z * 4.3 - uTemps * 71. + a * 2.) + .05 * sin(a * 3. + uTemps * 25.);
  float r = uRayon.y * large * ouvre * sqrt(1. - (1. - bout) * (1. - bout)) * onde * uRayon.z;
  vFace = cote * position.x + haut * position.y;
  vSur = vec3(position.xy, z);
  vOu = uOu + uSens * z + vFace * r;
  gl_Position = projectionMatrix * viewMatrix * vec4(vOu, 1.);
}
