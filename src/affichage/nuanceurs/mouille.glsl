// La nuit dans la composition : le sol mouillé reflète la rue, les néons débordent, et il pleut.

uniform sampler2D uLueur;
uniform sampler2D uLueurLarge;
uniform sampler2D uRefletsDuSol;
uniform vec3 uOeil;
uniform float uTemps;
uniform float uNuit;
uniform float uReflets;
uniform float uPluie;
uniform float uSec;   // 1 : temps sec, rien n'est mouillé

vec3 mondeDe(vec2 ecran, float profondeur) {
  float z = uPlans.x * uPlans.y / (uPlans.y - profondeur * (uPlans.y - uPlans.x));
  vec4 fond = uVersMonde * vec4(ecran * 2. - 1., 1., 1.);
  return uOeil + fond.xyz / fond.w * (z / uPlans.y);
}

vec3 mouiller(vec3 lumiere, vec3 p, float distance) {
  // Sous terre, rien n'est mouillé.
  if (p.y < -.9 || uSec > .5) return lumiere;
  float flaque = flaques(p.xz);
  vec3 v = normalize(p - uOeil);
  vec4 reflet = agrandir(uRefletsDuSol, vEcran, distance, 3);
  float rasant = pow(1. - clamp(-v.y, 0., 1.), 4.);
  float part = mix(.26 + .5 * rasant, .5 + .45 * rasant, flaque) * uReflets * uNuit;
  return lumiere * (1. - .45 * uNuit * mix(.5, 1., flaque)) + mix(uAirNuit * .8, reflet.rgb, reflet.a) * part;
}

/** Trois rideaux de traits obliques, de plus en plus loin. */
float pluie(float distance) {
  vec3 v = normalize(mondeDe(vEcran, 0.9999) - uOeil);
  float tour = atan(v.x, v.z), haut = v.y / max(length(v.xz), .2);
  float somme = 0.;
  for (int i = 0; i < 3; i++) {
    float fond = 3. + float(i) * 5.;
    if (distance < fond) break;
    vec2 q = vec2((tour + haut * .05) * (30. + float(i) * 26.), haut * fond * .34 + uTemps * (5.2 - float(i) * .5));
    float colonne = floor(q.x);
    q.y += hacher(vec2(colonne, float(i) * 9.)) * 13.;
    float la = step(.62, hacher(vec2(colonne, floor(q.y) + float(i) * 37.)));
    vec2 f = fract(q);
    float fin = .055 + .02 * float(i);
    somme += la * smoothstep(fin, 0., abs(f.x - .5)) * smoothstep(0., .1, f.y) * smoothstep(.62, .3, f.y) * (.5 - .11 * float(i));
  }
  return somme * smoothstep(1.7, .7, abs(haut)) * smoothstep(-1.6, .3, uOeil.y);
}

/** De la lumière à la couleur : les plus fortes tirent vers le blanc au lieu d'être coupées. */
vec3 developper(vec3 lumiere) {
  return sqrt(clamp(1. - exp(-lumiere * EXPOSITION), 0., 1.));
}
