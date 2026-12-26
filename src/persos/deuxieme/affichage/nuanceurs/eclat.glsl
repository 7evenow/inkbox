// Une explosion de bande dessinée : des pointes nettes, quatre dessins, et plus rien. Jamais de flamme, jamais de fumée.

in vec2 vCoin;
flat in float vCerne;
flat in vec4 vEtat;

out vec4 couleur;

/** Jusqu'où va une étoile de ce côté : de longues pointes, d'autres courtes entre elles. */
float etoile(float angle, float n, float graine) {
  float a = angle / 6.28318 * n;
  float i = mod(floor(a), n);
  float longue = mod(i, 2.) < .5 ? .72 + .28 * hacher(vec2(i, graine)) : .5 + .2 * hacher(vec2(i, graine));
  float pointe = 1. - abs(fract(a) - .5) * 2.;
  return mix(.36, longue, pointe * pointe * (.5 + .5 * pointe));
}

/** 0 : rien. De 1, le bord rouge, à 4, le coeur blanc. */
int dessiner() {
  float part = vEtat.x, graine = floor(vEtat.y * 91.);
  if (vEtat.z < .5) {
    float r = length(vCoin) * 1.2;
    float angle = atan(vCoin.y, vCoin.x) + 3.14159;
    int dessin = part < .14 ? 0 : part < .42 ? 1 : part < .72 ? 2 : 3;
    // D'un dessin à l'autre, elle tourne et change : elle claque, elle ne glisse pas.
    float tourne = angle + graine + float(dessin) * .35;
    float loin = etoile(mod(tourne, 6.28318), 16., graine + float(dessin));
    loin *= mix(1., .7 + .3 * abs(cos(angle)), vEtat.w);
    loin *= dessin == 0 ? .62 : dessin == 1 ? 1. : dessin == 2 ? 1.1 : 1.18;
    float u = r / loin;
    if (u > 1.) return 0;
    if (dessin == 0) return u < .8 ? 4 : 3;
    if (dessin == 1) return u < .42 ? 4 : u < .68 ? 3 : u < .9 ? 2 : 1;
    // Son coeur se vide : il n'en reste que des morceaux, qui s'écartent.
    float vide = etoile(mod(tourne * 1. + .2, 6.28318), 16., graine + 7.) * (dessin == 2 ? .78 : 1.02);
    if (r < vide) return 0;
    return dessin == 2 ? (u < .8 ? 3 : u < .94 ? 2 : 1) : u < .92 ? 2 : 1;
  }
  if (vEtat.z < 1.5) {
    float angle = atan(vCoin.y, vCoin.x);
    // Plus épais par endroits, coupé à d'autres, comme d'un coup de pinceau.
    float fin = .085 * vEtat.w * (1. - part) * (.5 + .4 * sin(angle * 2. + graine) + .35 * sin(angle * 5. - graine * 2.));
    float d = abs(length(vCoin) - .86);
    if (d > fin || fin < .009) return 0;
    return d < fin * .5 ? 4 : 3;
  }
  // Effilé aux deux bouts, plus large vers la tête.
  float x = vCoin.x * .5 + .5;
  float reste = min(x / .75, (1. - x) / .25) - abs(vCoin.y);
  if (reste < 0.) return 0;
  return reste > .4 && part < .5 ? 4 : reste > .2 && part < .75 ? 3 : 2;
}
