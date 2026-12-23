in vec3 vPosition;
in vec3 vNormale;
in vec2 vSurface;
in vec2 vImage;
flat in int vMatiere;
flat in vec3 vCanal;

uniform vec3 uClair[MATIERES];
uniform vec3 uOmbre[MATIERES];
uniform sampler2D uPlanche;

out vec4 couleur;

void main() {
  // Un bord toujours net, même quand on colle le nez au mur.
  float force = dot(texture(uPlanche, vImage).rgb, vCanal);
  vec2 points = fwidth(vImage) * vec2(textureSize(uPlanche, 0));
  float flou = clamp(max(points.x, points.y) * .5, .07, .5);
  float peint = smoothstep(.5 - flou, .5 + flou, force);
  if (peint < .004) discard;

  vec3 n = normalize(vNormale);
  float soleil = smoothstep(.0, .02, dot(n, uSoleil)) * ensoleillement(vPosition, n);
  vec3 ombre = uOmbre[vMatiere] * (1. - trame(vSurface, .24) * uTrame * vec3(.2, .21, .1));
  couleur = vec4(mix(ombre, uClair[vMatiere], soleil), peint);
}
