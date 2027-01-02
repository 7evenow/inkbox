in vec2 vLa;

uniform float uTemps;
uniform float uPlein;  // de 0 à 1 : près d'éclater, il se hérisse

out vec4 couleur;

const vec3 BLANC = vec3(1., .995, .95), PALE = vec3(1., .95, .62), JAUNE = vec3(1., .82, .2), ORANGE = vec3(1., .5, .06);

void main() {
  float r = length(vLa), a = atan(vLa.y, vLa.x), d = floor(uTemps * 15.) * 2.399;
  float pique = .09 * sin(a * 5. + d) + .07 * sin(a * 9. - d * 1.7) + uPlein * .16 * pow(abs(sin(a * 4. + d * .6)), 9.);
  float b = r / (1. + pique);
  if (b < 1.) {
    couleur = vec4(b < .62 ? BLANC : b < .8 ? PALE : b < .93 ? JAUNE : ORANGE, 1.);
    return;
  }
  float bord = smoothstep(4.1, 1., r);
  float force = .5 * bord * bord * bord;
  vec3 teinte = mix(ORANGE, JAUNE, bord);
  // Des arcs fins se referment sur lui, l'un après l'autre.
  float tour = (r - 1.) * .62 + uTemps * 3.4, rang = floor(tour);
  float trait = abs(fract(tour) - .5), ouvert = sin(a * 2. + rang * 2.7) + .5 * sin(a * 3. - rang * 4.1);
  if (trait < .035 * bord + .008 && ouvert > .25) {
    teinte = PALE;
    force = .95 * smoothstep(0., .35, bord);
  }
  if (force < .01) discard;
  couleur = vec4(teinte, force);
}
