in vec2 vEcran;
out vec4 sortie;
uniform sampler2D uImage, uProf;
uniform vec2 uPlans, uPas;
uniform float uFoyer, uNetZone;
void main() {
  float d = textureLod(uProf, vEcran, 0.).r, dist = uPlans.x * uPlans.y / (uPlans.y - d * (uPlans.y - uPlans.x));
  float w = clamp(abs(dist - uFoyer) / (uFoyer * 1.7) - uNetZone, 0., 1.) + .002;
  vec3 s = vec3(0.);
  for (int i = 0; i < 4; i++) s += textureLod(uImage, vEcran + uPas * vec2(i % 2 * 2 - 1, i / 2 * 2 - 1), 0.).rgb;
  sortie = vec4(s * .25 * w, w);
}
