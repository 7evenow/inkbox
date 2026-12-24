in vec2 vImage;
in vec3 vNormale;

uniform sampler2D uMot;
uniform float uNumero;

out vec4 couleur;

void main() {
  vec3 m = texture(uMot, vImage).rgb;
  if (max(m.r, max(m.g, m.b)) < .5) discard;
  couleur = marquer(normalize(vNormale), mod(uNumero, 256.), 1. + floor(uNumero / 256.));
}
