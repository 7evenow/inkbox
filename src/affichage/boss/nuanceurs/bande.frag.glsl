// Ce qui se lit au sol face à un boss. La bande ou le disque d'une grosse attaque : un voile léger et des bords fins, qui clignotent
// doucement et se remplissent à mesure qu'elle se prépare ; sur le point de partir, ils pressent. Et sous lui quand il est à découvert, un anneau doré.

in vec2 vCoin;

uniform float uForme;  // 0 : une bande ; 1 : un disque ; 2 : l'anneau doré
uniform float uTemps;
uniform vec2 uTaille;  // longueur, largeur
uniform float uLa;
uniform float uPrete;
uniform float uFront;

out vec4 couleur;

void main() {
  // Le clignotement : lent d'abord, plus pressé au moment de partir.
  float imminent = smoothstep(.62, .8, uPrete);
  float bat = .5 + .5 * sin(uTemps * 7. + imminent * uTemps * 9.);
  float loin, travers, part, avant;
  if (uForme < .5) {
    loin = vCoin.x * uTaille.x;
    travers = (1. - abs(vCoin.y)) * uTaille.y * .5;  // en mètres depuis le bord le plus proche
    part = vCoin.x;
    avant = loin + abs(vCoin.y) * uTaille.y * .35;
  } else {
    float r = length(vec2(vCoin.x * 2. - 1., vCoin.y));
    if (r > 1.) discard;
    loin = r * uTaille.x * .5;
    travers = (1. - r) * uTaille.x * .5;
    part = r;
    avant = loin;
  }
  if (uForme > 1.5) {
    // L'anneau doré bat vite, et des ondes s'y resserrent vers lui : c'est là qu'il faut frapper.
    float onde = fract(loin / .55 + uTemps * 2.2);
    // Un bord épais, cerné de sombre pour se lire sur un sol clair, et un voile dedans.
    float bord = (1. - smoothstep(.24, .34, travers)) * (.82 + .18 * sin(uTemps * 11.));
    float cerne = 1. - smoothstep(.05, .07, travers);
    float force = max(bord, .2 + smoothstep(.0, .3, onde) * (1. - smoothstep(.3, .45, onde)) * .34 * smoothstep(.25, .7, part));
    couleur = vec4(mix(vec3(1., .66, .04), vec3(.14, .07, .02), cerne), clamp(force, 0., .95) * uLa);
    return;
  }
  float bord = 1. - smoothstep(.04, .11, travers);
  float voile = .13 + .05 * bat;
  // Ce qui est prêt se remplit depuis lui.
  float rempli = (1. - smoothstep(uPrete - .015, uPrete, part)) * .12;
  // Des chevrons qui filent dans le sens de l'attaque.
  float chevron = fract(avant / 1.6 - uTemps * 1.6);
  float trait = smoothstep(.0, .05, chevron) * (1. - smoothstep(.12, .17, chevron)) * .12;
  float force = max(bord * (.55 + .2 * bat + .2 * imminent), voile + rempli + trait + .08 * imminent);
  // Passée, elle s'efface derrière l'attaque.
  force *= smoothstep(uFront - 1.4, uFront + .2, loin) * .72 + .28 * step(uFront, 0.);
  // Les bouts d'une bande se fondent.
  if (uForme < .5) force *= smoothstep(0., .5, loin) * smoothstep(0., .6, uTaille.x - loin);
  vec3 teinte = mix(vec3(.93, .2, .36), vec3(1., .34, .26), imminent);
  couleur = vec4(mix(teinte, vec3(1.), bord * .22 * bat), clamp(force, 0., .92) * uLa);
}
