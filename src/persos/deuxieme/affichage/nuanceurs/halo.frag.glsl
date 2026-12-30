in vec2 vLa;
flat in vec4 vTeinte;

out vec4 couleur;

void main() {
  float part = vTeinte.a, force = pow(max(0., 1. - length(vLa)), 1.6) * (1. - part * part);
  if (force < .005) discard;
  couleur = vec4(vTeinte.rgb, force);
}
