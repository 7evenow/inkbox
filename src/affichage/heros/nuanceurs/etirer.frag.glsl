// Adoucit le reflet du sol mouillé et l'allonge de haut en bas, sans mélanger ce qui est près et loin (l'alpha est une distance).

in vec2 vUv;
out vec4 sortie;
uniform sampler2D uImage;
uniform float uPas;

void main() {
  vec4 ici = textureLod(uImage, vUv, 0.);
  if (ici.a <= 0.) { sortie = ici; return; }
  vec3 somme = vec3(0.);
  float total = 0.;
  for (int k = -4; k <= 4; k++) {
    vec4 c = textureLod(uImage, vUv + vec2(0., float(k) * uPas), 0.);
    float poids = exp(-float(k * k) / 8.) * step(abs(c.a - ici.a), ici.a * .15);
    somme += c.rgb * poids;
    total += poids;
  }
  sortie = vec4(somme / total, ici.a);
}
