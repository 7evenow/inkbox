in vec2 vSurface;
flat in int vMatiere;

uniform vec3 uClair[MATIERES];

out vec4 couleur;

void main() {
  // Une maille en losanges, au trait. De loin, elle s'efface au lieu de scintiller.
  vec2 p = mat2(.70711, .70711, -.70711, .70711) * vSurface;
  vec2 pixel = fwidth(p);
  vec2 d = abs(fract(p / .38) - .5) * .38;
  vec2 demi = max(vec2(.011), pixel * .55);
  vec2 fil = (1. - smoothstep(demi - pixel * .5, demi + pixel * .5, d)) * min(vec2(1.), .026 / pixel);
  float force = max(fil.x, fil.y) * (1. - smoothstep(.05, .19, max(pixel.x, pixel.y)));
  couleur = vec4(uClair[vMatiere], force * .75);
}
