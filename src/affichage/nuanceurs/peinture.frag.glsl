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

  couleur = vec4(uClair[vMatiere], peint);
  aLOmbre = uOmbre[vMatiere];
#ifdef NEON
  // Un mot en néon : allumé la nuit, il éclaire.
  nature = vec4(11., .5, 0., step(.5, peint));
#endif
}
