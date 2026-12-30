in vec2 vEcran;
out vec4 sortie;
uniform sampler2D uImage;
uniform vec2 uPas;
void main() {
  vec4 s = vec4(0.);
  float poids = 0.;
  for (int i = -7; i <= 7; i++) {
    float w = exp(-.5 * float(i * i) / 7.8);
    s += textureLod(uImage, vEcran + uPas * float(i), 0.) * w;
    poids += w;
  }
  sortie = s / poids;
}
