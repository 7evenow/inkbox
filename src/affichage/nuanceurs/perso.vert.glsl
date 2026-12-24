#include <common>
#include <skinning_pars_vertex>

in float matiere;
in float numero;
in float jambe;

uniform vec3 uSens;
uniform vec3 uMilieu;
uniform float uEtire;
uniform float uTemps;

out vec3 vPosition;
out vec3 vNormale;
out vec3 vVersOeil;
flat out int vMatiere;
flat out float vNumero;
out float vJambe;
out float vRetard;

void main() {
  #include <skinbase_vertex>
  vec3 objectNormal = normal;
  #include <skinnormal_vertex>
  vec3 transformed = position;
  #include <skinning_vertex>
  float retard = max(0., -dot(transformed - uMilieu, uSens));
  vRetard = retard;
  if (uEtire > 0.) {
    vec3 axe = uMilieu - uSens * retard;
    float loin = uEtire * retard * retard;
    transformed = axe + (transformed - axe) * (1. - .55 * uEtire * smoothstep(.2, 1., retard)) - uSens * loin * 1.5;
    vec3 cote = normalize(cross(uSens, abs(uSens.y) > .8 ? vec3(1, 0, 0) : vec3(0, 1, 0)));
    transformed += (cote * sin(retard * 6. - uTemps * 24.) + cross(cote, uSens) * cos(retard * 5. - uTemps * 19.)) * .09 * loin;
  }
  vJambe = jambe;
  vPosition = transformed;
  vNormale = objectNormal;
  vVersOeil = cameraPosition - transformed;
  vMatiere = int(matiere);
  vNumero = numero;
  gl_Position = projectionMatrix * viewMatrix * vec4(transformed, 1.);
}
