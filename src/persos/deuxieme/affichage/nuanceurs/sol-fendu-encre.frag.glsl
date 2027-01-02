in vec3 vPosition;
flat in vec3 vEtat;
in float vTravers;

out vec4 couleur;

void main() {
  // Toutes les fentes ne font qu'un seul trait.
  if (vEtat.x > .5) {
    couleur = marquer(vec3(0., 1., 0.), 99., 200.);
    return;
  }
  couleur = marquer(normalize(cross(dFdx(vPosition), dFdy(vPosition))), 100. + mod(vEtat.z, 60.), 200.);
}
