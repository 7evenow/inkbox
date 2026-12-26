
in vec2 vCoin;
flat in float vCerne;
flat in vec4 vEtat;

out vec4 couleur;

float pointe(float angle, float n, float graine) {
  float a = angle / 6.28318 * n;
  float i = floor(a);
  float longueur = .42 + .58 * hacher(vec2(mod(i, n), graine));
  float bord = abs(fract(a) - .5) * 2.;
  return mix(longueur, .2, pow(bord, .65));
}

/** 0 : rien. 1 : le bord. 2 : le coeur. */
int dessiner() {
  float part = vEtat.x, graine = floor(vEtat.y * 91.);
  float r = length(vCoin);
  if (vEtat.z < .5) {
    // Trois dessins : elle claque, elle s'ouvre, elle se vide.
    float dessin = floor(part * 3.);
    float angle = atan(vCoin.y, vCoin.x) + 3.14159;
    float loin = pointe(angle, 13., graine + dessin) * (dessin < .5 ? .72 : 1.);
    // Le souffle l'étire de son côté.
    loin *= mix(1., .62 + .38 * abs(cos(angle)), vEtat.w);
    if (r > loin) return 0;
    if (dessin > 1.5 && r < loin * .62) return 0;
    return r < loin * .66 - .02 ? 2 : 1;
  }
  if (vEtat.z < 1.5) {
    float angle = atan(vCoin.y, vCoin.x);
    // Plus épais par endroits, coupé à d'autres, comme d'un coup de pinceau.
    float fin = .13 * (1. - part) * (.5 + .4 * sin(angle * 2. + graine) + .35 * sin(angle * 5. - graine * 2.));
    float d = abs(r - .86);
    if (d > fin || fin < .012) return 0;
    return d < fin * .5 ? 2 : 1;
  }
  float effile = 1. - abs(vCoin.y) - max(0., vCoin.x) * .15 - smoothstep(.1, 1., -vCoin.x);
  return effile < 0. ? 0 : effile > .45 && part < .6 ? 2 : 1;
}
