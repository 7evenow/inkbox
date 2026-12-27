// Un ruban d'encre, pour le rail et les jets : un trait de pinceau posé dans l'air, sec sur les bords, et l'encre qui en goutte dessous.

in vec3 vTrait;  // chemin parcouru, en mètres ; en travers, de -1 à 1, ou du haut en bas, de 0 à 1 ; ce qui a séché, de 0 à 1
flat in float vVoile;

uniform float uImage;  // le dessin change douze fois par seconde, comme animé à la main
uniform float uClair;  // 1 : le trait d'un poing ou d'un pied, de papier, bordé de violet et d'encre. 2 : celui d'une esquive, sans aucun noir. 3 : de papier, bordé d'orange et d'encre

/** 0 : rien, 1 : encre, 2 : papier, 3 : violet, 4 : orange. */
int peindre() {
  float x = vTrait.x, u = vTrait.y, sec = vTrait.z;
  if (vVoile > .5) {
    // De fines coulures, de longueurs inégales, qui s'étirent et se reprennent.
    float place = grainTrait(vec2(x * 13., 3.)) * (.55 + .45 * smoothstep(.35, .7, grainTrait(vec2(x * 1.6, 9.))));
    float long_ = .06 + .94 * smoothstep(.5, .92, place) * (.75 + .25 * grainTrait(vec2(x * 13., uImage * .12)));
    return u < long_ * (1. - sec) ? 1 : 0;
  }
  float cote = u < 0. ? 3. : 11.;
  // Les poils du pinceau se séparent sur les bords.
  float bord = .74 + .3 * (grainTrait(vec2(x * .8, cote)) - .5) + .3 * (grainTrait(vec2(x * 3.6, cote + 5.)) - .5);
  float poil = grainTrait(vec2(x * 1.1 + 20., u * 19.));
  float reste = bord - abs(u);
  if (reste < 0. && poil < .66 - reste * .9) return 0;
  if (reste < .2 && poil < .3 - reste) return 0;
  if (sec > 0. && grainTrait(vec2(x * 1.7, u * 6.)) * .7 + poil * .3 < sec * 1.1) return 0;
  // Des filets de papier suivent la courbe, et un trait violet.
  float v = u + (grainTrait(vec2(x * .45, 1.)) - .5) * .55;
  if (uClair > 2.5) return abs(v) < .36 ? 2 : abs(v) < .7 ? 4 : 1;
  if (uClair > 1.5) return abs(v) < .5 ? 2 : 3;
  if (uClair > .5) return abs(v) < .4 ? 2 : abs(v) < .62 ? 3 : 1;
  float fin = grainTrait(vec2(x * .7, 31.));
  if (abs(v - .34) < .1 * smoothstep(.35, .8, fin)) return 2;
  if (abs(v + .3) < .085 * smoothstep(.3, .75, grainTrait(vec2(x * .55, 47.)))) return 3;
  return 1;
}
