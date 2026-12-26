
in vec2 vLa;
flat in vec4 vBornes;
flat in vec3 vEtat;
flat in float vTaille;

out vec4 couleur;

const vec3 NOIR = vec3(.12, .08, .14), ROUSSI = vec3(.36, .27, .4);
const vec3 BRAISES[3] = vec3[3](vec3(.62, .1, .1), vec3(1., .4, .05), vec3(1., .8, .25));

float nappe(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hacher(i), hacher(i + vec2(1., 0.)), f.x), mix(hacher(i + vec2(0., 1.)), hacher(i + 1.), f.x), f.y);
}

void main() {
  // Elle s'arrête où s'arrête la face qui la porte.
  if (vLa.x < vBornes.x || vLa.x > vBornes.y || vLa.y < vBornes.z || vLa.y > vBornes.w) discard;
  float age = vEtat.x, duree = vEtat.y, graine = floor(vEtat.z * 97.);
  vec2 p = vLa / vTaille;
  float r = length(p);
  // De longues pointes, et d'autres courtes, au bord mangé.
  const float POINTES = 15.;
  float a = (atan(p.y, p.x) + 3.14159) / 6.28319 * POINTES;
  float pointe = 1. - abs(fract(a) - .5) * 2.;
  float loin = mix(.4, .55 + .45 * hacher(vec2(floor(a), graine)), pointe * pointe);
  float grain = nappe(p * 7. + graine);
  float bord = 1. - r / (loin * (.82 + .36 * grain) * min(1., .5 + age * 12.));
  // Elle s'efface par plaques, du bord vers le milieu.
  float efface = smoothstep(duree * .5, duree, age);
  if (bord < 0. || bord * .6 + nappe(p * 4. + graine * 3.) * .5 < efface * 1.15) discard;
  float chaud = 1. - age / (duree * .55);
  float fil = abs(nappe(p * 3.4 + graine * 7.) - .5) + abs(nappe(p * 8. + graine) - .5) * .25;
  if (chaud > 0. && fil < (.03 + .11 * chaud * chaud) * smoothstep(.95, .1, r)) {
    couleur = vec4(BRAISES[chaud > .72 ? 2 : chaud > .3 ? 1 : 0], .35);
    return;
  }
  couleur = vec4(bord < .16 + .2 * grain ? ROUSSI : NOIR, 1.);
}
