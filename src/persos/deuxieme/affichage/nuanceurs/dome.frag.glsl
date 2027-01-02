in vec3 vSur;
in vec3 vOu;
in vec3 vFace;

uniform vec4 uDome;
uniform float uTemps;
uniform vec3 uVie;  // où il en est, de 0 à 1, son hasard, et 1 pour celui du dedans, plus clair

out vec4 couleur;

const vec3 BLANC = vec3(1., .995, .95), PALE = vec3(1., .95, .66), JAUNE = vec3(1., .82, .24), ORANGE = vec3(1., .5, .08);

void main() {
  float part = uVie.x;
  vec3 oeil = cameraPosition - vOu;
  float loin = length(oeil);
  // Il passe sur la caméra sans lui boucher la vue.
  float pres = smoothstep(.8, 4.2, loin);
  float bord = 1. - abs(dot(normalize(vFace), oeil / loin));
  // Sa peau se déchire par plaques, d'abord en haut, et il n'en reste que des lambeaux au ras du sol.
  vec3 q = vSur * vec3(4.6, 7.5, 4.6) + uVie.y * 17.;
  float n = .62 * nuee(q + vec3(0., -uTemps * .9, 0.)) + .38 * nuee(q * 2.6 + vec3(uTemps * 1.3, 0., 0.));
  float trou = smoothstep(.3, .92, part) * 1.05 + .3 * vSur.y * smoothstep(.2, .6, part);
  float reste = n + .18 - trou;
  if (reste < 0.) discard;
  float fondu = 1. - smoothstep(.5, .78, part);
  // De fines nervures d'énergie courent dessus.
  float veine = abs(nuee(vSur * 5.2 + vec3(0., -uTemps * 2.6, uVie.y * 9.)) - .5) + .35 * abs(nuee(vSur * 12. + vec3(0., -uTemps * 3.4, 0.)) - .5);
  // Ses éclats s'amincissent jusqu'à n'être plus que des étincelles.
  float fil = (.012 + .03 * bord + .02 * (1. - part)) * smoothstep(0., .2, reste);
  float pied = smoothstep(.1, 0., vSur.y);
  vec3 teinte = mix(JAUNE, ORANGE, smoothstep(.2, .9, part));
  float force = .05 + .5 * bord * bord * bord + .22 * pied;
  // Vu du dedans, ou au ras du sol, pas de liseré : il barrerait l'image.
  bord *= smoothstep(.02, .14, vSur.y);
  if (bord > .93) {
    teinte = BLANC;
    force = .95;
  } else if (bord > .86) {
    teinte = PALE;
    force = .8;
  } else if (veine < fil) {
    teinte = veine < fil * .45 ? BLANC : PALE;
    force = .55 + .35 * bord;
  }
  couleur = vec4(mix(teinte, BLANC, .5 * uVie.z), force * pres * fondu * mix(1., .7, uVie.z));
}
