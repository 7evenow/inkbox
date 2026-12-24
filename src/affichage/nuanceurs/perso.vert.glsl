#include <common>
#include <skinning_pars_vertex>

in float matiere;
in float numero;

out vec3 vPosition;
out vec3 vNormale;
out vec3 vVersOeil;
flat out int vMatiere;
flat out float vNumero;

void main() {
  #include <skinbase_vertex>
  vec3 objectNormal = normal;
  #include <skinnormal_vertex>
  vec3 transformed = position;
  #include <skinning_vertex>
  vPosition = transformed;
  vNormale = objectNormal;
  vVersOeil = cameraPosition - transformed;
  vMatiere = int(matiere);
  vNumero = numero;
  gl_Position = projectionMatrix * viewMatrix * vec4(transformed, 1.);
}
