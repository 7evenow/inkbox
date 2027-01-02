in vec3 vSur;
in vec3 vOu;
in vec3 vFace;
flat in float vCoque;

uniform vec4 uRayon;
uniform float uTemps;

out vec4 couleur;

const vec3 BLANC = vec3(1., .995, .95), PALE = vec3(1., .95, .62), JAUNE = vec3(1., .8, .18), ORANGE = vec3(1., .48, .05);

void main() {
  if (!gl_FrontFacing) discard;
  vec3 oeil = normalize(cameraPosition - vOu);
  float bord = 1. - abs(dot(normalize(vFace), oeil));
  float pres = smoothstep(.4, 1.6, distance(cameraPosition, vOu));
  // De longues stries filent dedans, bien plus vite que lui.
  float strie = nuee(vec3(vSur.xy * 3.4, vSur.z * .13 - uTemps * 9.)), fine = nuee(vec3(vSur.xy * 6., vSur.z * .26 - uTemps * 16.));
  if (vCoque < .5) {
    couleur = vec4(fine > .74 ? PALE : BLANC, pres);
    return;
  }
  if (vCoque < 1.5) {
    float v = .6 * strie + .4 * fine;
    couleur = vec4(v > .68 ? BLANC : v > .57 ? PALE : v < .36 ? ORANGE : JAUNE, pres * (v > .5 ? .95 : .85));
    return;
  }
  // Autour, l'air s'enroule en deux rubans, et se déchire en longs traits nets.
  float tour = fract(atan(vSur.y, vSur.x) / 3.14159 + vSur.z * .17 - uTemps * 3.2);
  if (tour < .1) couleur = vec4(tour < .06 ? BLANC : PALE, .9 * pres);
  else if (strie > .63) couleur = vec4(strie > .7 ? JAUNE : ORANGE, .85 * pres);
  else if (bord > .8) couleur = vec4(ORANGE, .5 * pres);
  else couleur = vec4(ORANGE, .12 * pres);
}
