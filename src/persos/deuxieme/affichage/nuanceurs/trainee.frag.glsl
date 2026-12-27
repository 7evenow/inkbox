in vec2 vTrait;

out vec4 couleur;

const vec3 BLANC = vec3(1., .995, .93), JAUNE = vec3(1., .86, .2), ORANGE = vec3(1., .45, .04);

void main() {
  // Blanche au milieu, puis jaune, puis orange. Elle s'éteint du bord vers le milieu.
  float b = abs(vTrait.x) + .7 * (1. - vTrait.y);
  if (b > 1.) discard;
  vec3 teinte = mix(BLANC, JAUNE, smoothstep(.22, .34, b));
  couleur = vec4(mix(teinte, ORANGE, smoothstep(.5, .72, b)), .95 * smoothstep(1., .75, b));
}
