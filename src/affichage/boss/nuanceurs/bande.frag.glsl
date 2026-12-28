// Ce qui se lit au sol face à un boss. La bande ou le disque d'une grosse attaque : un voile léger et des bords fins, qui clignotent
// doucement et se remplissent à mesure qu'elle se prépare ; sur le point de partir, ils pressent. Et sous lui quand il est à découvert, un anneau doré, discret.

in vec2 vCoin;

uniform float uForme;  // 0 : une bande ; 1 : un disque ; 2 : l'anneau doré ; 3 : un arc
uniform vec3 uArc;  // d'où il part, de combien il tourne, de quel côté
uniform vec2 uCentre;  // d'un rond ou d'un arc : son milieu, en x et en z
uniform vec4 uBords;  // le toit : x0, x1, z0, z1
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
  if (uForme > 2.5) {
    // Ce qu'il va balayer : un secteur, qu'on lit par l'angle depuis son départ. Du sol sous lui jusqu'au bout.
    vec2 ou = vec2(vCoin.x * 2. - 1., -vCoin.y) * uTaille.x * .5;  // en x et en z, depuis lui
    float r = length(ou);
    float tourne = mod(uArc.z * (atan(ou.x, ou.y) - uArc.x), 6.2831853);
    float rayon = uTaille.x * .5;
    vec2 ici = uCentre + ou;
    if (r > rayon || r < 1. || tourne > uArc.y || ici.x < uBords.x || ici.x > uBords.y || ici.y < uBords.z || ici.y > uBords.w) discard;
    float bord = 1. - smoothstep(.04, .11, min(min(rayon - r, r - 1.), min(tourne, uArc.y - tourne) * r));
    // Son bord de dehors, plus épais : c'est lui qu'on voit de loin.
    bord = max(bord, (1. - smoothstep(.16, .24, rayon - r)) * step(tourne, uArc.y));
    float voile = .15 + .05 * bat;
    float rempli = (1. - smoothstep(uPrete - .015, uPrete, tourne / uArc.y)) * .14;
    // Des chevrons qui filent dans le sens du balayage.
    float chevron = fract((tourne * 6. - abs(r - rayon * .6) * .35) / 1.6 - uTemps * 1.6);
    float trait = smoothstep(.0, .05, chevron) * (1. - smoothstep(.12, .17, chevron)) * .12;
    float force = max(bord * (.55 + .2 * bat + .2 * imminent), voile + rempli + trait + .08 * imminent);
    force *= smoothstep(uFront - .3, uFront + .05, tourne) * .72 + .28 * step(uFront, 0.);
    vec3 teinte = mix(vec3(.93, .2, .36), vec3(1., .34, .26), imminent);
    couleur = vec4(mix(teinte, vec3(1.), bord * .22 * bat), clamp(force, 0., .92) * uLa);
    return;
  }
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
    // Un anneau doré fin, cerné de sombre pour se lire sur un sol clair, qui respire : assez pour dire que c'est le moment, sans remplir le sol.
    float bord = (1. - smoothstep(.09, .14, travers)) * (.6 + .12 * sin(uTemps * 7.));
    float cerne = 1. - smoothstep(.025, .045, travers);
    couleur = vec4(mix(vec3(1., .66, .04), vec3(.14, .07, .02), cerne), bord * uLa);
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
