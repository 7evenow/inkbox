in vec2 vTrait;

uniform float uIrise;

out vec4 couleur;

const vec3 BLANC = vec3(1., .995, .93), JAUNE = vec3(1., .86, .2), ORANGE = vec3(1., .45, .04);

void main() {
  if (uIrise > .5) {
    // Une déchirure de lumière : blanche au milieu, elle change de couleur en s'éloignant de la main, et ses bords s'effilochent.
    float loin = 1. - vTrait.y;
    float effiloche = .5 + .5 * sin(loin * 46. + 3. * sin(loin * 17. + 4. * vTrait.x));
    float b = abs(vTrait.x) * (1. + .55 * effiloche * loin) + .5 * loin;
    if (b > 1.) discard;
    vec3 arc = arcEnCiel(uIrise + 1.15 * loin + .16 * vTrait.x);
    couleur = vec4(mix(vec3(1.), arc, smoothstep(.16, .5, b)), .95 * smoothstep(1., .7, b));
    return;
  }
  // Blanche au milieu, puis jaune, puis orange. Elle s'éteint du bord vers le milieu.
  float b = abs(vTrait.x) + .7 * (1. - vTrait.y);
  if (b > 1.) discard;
  vec3 teinte = mix(BLANC, JAUNE, smoothstep(.22, .34, b));
  couleur = vec4(mix(teinte, ORANGE, smoothstep(.5, .72, b)), .95 * smoothstep(1., .75, b));
}
