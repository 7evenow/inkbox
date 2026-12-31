// Ce que tout corps a en commun : chaque sommet suit son squelette.
#include <common>
#include <skinning_pars_vertex>

in float matiere;
in float numero;

uniform mat4 uAuRepos;   // du fichier aux mètres

out vec3 vPosition;
out vec3 vNormale;
out vec3 vVersOeil;
out vec3 vAuRepos;
flat out int vMatiere;
flat out float vNumero;

/** Où est ce sommet, dans la pose du moment. */
vec3 suivre() {
  #include <skinbase_vertex>
  vec3 objectNormal = normal;
  #include <skinnormal_vertex>
  vec3 transformed = position;
  #include <skinning_vertex>
  vNormale = objectNormal;
  return transformed;
}

/** Le place à l'écran, avec ce qu'il faut pour le colorier. */
void poser(vec3 la) {
  vPosition = la;
  vVersOeil = cameraPosition - la;
  vAuRepos = (uAuRepos * vec4(position, 1.)).xyz;
  vMatiere = int(matiere);
  vNumero = numero;
  gl_Position = projectionMatrix * viewMatrix * vec4(la, 1.);
}
