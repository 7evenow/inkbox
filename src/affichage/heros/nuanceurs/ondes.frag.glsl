// L'air tordu par une explosion : la toute dernière passe, seulement quand il y en a une.

in vec2 vUv;

uniform sampler2D uImage;
uniform vec2 uRes;
uniform vec4 uOndes[3];   // où est l'anneau à l'écran, son rayon en hauteurs d'image, et sa force
uniform int uNbOndes;

out vec4 sortie;

void main() {
  vec2 la = vUv;
  float clair = 0., rapport = uRes.x / uRes.y;
  for (int i = 0; i < uNbOndes; i++) {
    vec4 onde = uOndes[i];
    vec2 ecart = (vUv - onde.xy) * vec2(rapport, 1.);
    float r = length(ecart), bande = exp(-pow((r - onde.z) / (onde.z * .16 + .004), 2.));
    la -= ecart / max(r, 1e-4) / vec2(rapport, 1.) * bande * onde.w * min(.05, onde.z * .28);
    clair += bande * onde.w * .13;
  }
  sortie = vec4(textureLod(uImage, la, 0.).rgb + clair, 1.);
}
