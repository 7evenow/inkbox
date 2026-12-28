// La bande au sol d'une grosse attaque : un voile léger et deux bords fins, qui clignotent doucement et se remplissent à mesure qu'elle se prépare.
// Elle ne bouge plus : sur le point de partir, elle presse.

in vec2 vCoin;

uniform float uTemps;
uniform vec2 uTaille;  // longueur, largeur
uniform float uLa;
uniform float uPrete;
uniform float uFront;

out vec4 couleur;

void main() {
  float loin = vCoin.x * uTaille.x;
  float travers = (1. - abs(vCoin.y)) * uTaille.y * .5;  // en mètres depuis le bord le plus proche
  // Le clignotement : lent d'abord, plus pressé au moment de partir.
  float imminent = smoothstep(.62, .8, uPrete);
  float bat = .5 + .5 * sin(uTemps * 7. + imminent * uTemps * 9.);
  float bord = 1. - smoothstep(.04, .11, travers);
  float voile = .13 + .05 * bat;
  // Ce qui est prêt se remplit depuis lui.
  float rempli = (1. - smoothstep(uPrete - .015, uPrete, vCoin.x)) * .12;
  // Des chevrons qui filent dans le sens de l'attaque.
  float chevron = fract((loin + abs(vCoin.y) * uTaille.y * .35) / 1.6 - uTemps * 1.6);
  float trait = smoothstep(.0, .05, chevron) * (1. - smoothstep(.12, .17, chevron)) * .12;
  float force = max(bord * (.55 + .2 * bat + .2 * imminent), voile + rempli + trait + .08 * imminent);
  // Passée, elle s'efface derrière l'attaque.
  force *= smoothstep(uFront - 1.4, uFront + .2, loin) * .72 + .28 * step(uFront, 0.);
  // Ses bouts se fondent.
  force *= smoothstep(0., .5, loin) * smoothstep(0., .6, uTaille.x - loin);
  vec3 teinte = mix(vec3(.93, .2, .36), vec3(1., .34, .26), imminent);
  couleur = vec4(mix(teinte, vec3(1.), bord * .22 * bat), clamp(force, 0., .92) * uLa);
}
