
in vec3 vPosition;
flat in vec2 vEtat;

out vec4 couleur;

void main() {
  couleur = marquer(normalize(cross(dFdx(vPosition), dFdy(vPosition))), 160. + vEtat.y, 200.);
}
