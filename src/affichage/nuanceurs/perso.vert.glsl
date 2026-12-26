#include <common>
#include <skinning_pars_vertex>

in float matiere;
in float numero;
in vec4 membre;  // sa place au repos, et à quelle distance du poignet, vers le coude : la gauche, puis la droite 10 m plus loin. Une jambe : 20 m, et sa hauteur

in vec2 meche;  // sur sa crinière : où, le long de la mèche, de 0 à 1, puis en travers. Ailleurs, zéro

uniform vec4 uMasse;  // le cœur de la masse d'encre, et de 0 à 1 à quel point il s'y est fondu
uniform float uPieds;
uniform float uDecolle;  // un motif du deuxième perso : de combien il passe devant la pièce qui le porte, en mètres

out vec3 vPosition;
out vec3 vNormale;
out vec3 vVersOeil;
flat out int vMatiere;
flat out float vNumero;
out vec4 vMembre;
flat out float vLequel;  // 0 : son bras gauche, 1 : le droit, 2 : une jambe, 3 : le reste. Le même pour tout un triangle : à l'épaule, entre deux, rien ne se troue
out vec2 vMeche;

void main() {
  #include <skinbase_vertex>
  vec3 objectNormal = normal;
  #include <skinnormal_vertex>
  vec3 transformed = position;
  #include <skinning_vertex>
  if (uMasse.w > 0.) {
    // Il coule dans la masse, les pieds d'abord, la tête en dernier.
    float haut = clamp((transformed.y - uPieds) / 1.8, 0., 1.);
    transformed = mix(transformed, uMasse.xyz, smoothstep(haut * .45, haut * .45 + .5, uMasse.w));
  }
  vPosition = transformed;
  vNormale = objectNormal;
  vVersOeil = cameraPosition - transformed;
  vMatiere = int(matiere);
  vNumero = numero;
  vMembre = membre;
  vLequel = min(floor((membre.w + 5.) / 10.), 3.);
  vMeche = meche;
  gl_Position = projectionMatrix * viewMatrix * vec4(transformed, 1.);
  if (uDecolle > 0.) {
    vec4 devant = projectionMatrix * viewMatrix * vec4(transformed + normalize(vVersOeil) * uDecolle, 1.);
    gl_Position.z = devant.z / devant.w * gl_Position.w;
  }
}
