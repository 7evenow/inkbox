// L'encre au sol : la même que celle de sa course, noire et luisante. Les coups de pinceau y tournent en spirale autour du milieu, et ses pas y font des ronds.

uniform float uImage;  // le dessin change douze fois par seconde
uniform vec4 uPas;     // là où il a les pieds, le temps, et leur force

out vec4 couleur;

void main() {
  if (horsDuTrait()) discard;
  vec3 s = enSpirale(.12);
  // De longs filets, qui se tordent et changent de largeur comme un pinceau qui se vide.
  vec3 q = vec3(s.xy * (.9 + .32 * s.z), s.z * 2.1);
  q += (vec3(grain(q * .8 + 3.), grain(q * .8 + 11.), grain(q * .7 + 23.)) - .5) * 1.9;
  float vide = grain(vec3(s.xy * 3., s.z * 5. + uImage * .15));
  float plume = .012 + .085 * vide * vide;
  vec3 teinte = NOIR;
  float g = grain(q), h = grain(q * vec3(1.3, 1.3, 1.) + 31.);
  // Au loin, un filet plus fin qu'un pixel ne ferait que des pointillés.
  if (abs(h - .56) < plume * 1.5 && plume * 1.5 > fwidth(h) * .7) teinte = VIOLET;
  if (abs(g - .5) < plume * .6 && plume * .6 > fwidth(g) * .7) teinte = PAPIER;

  float loin = distance(vPosition.xz, uPas.xy);
  float rond = abs(fract(loin * 1.7 - uTemps * 2.4) - .5);
  if (loin > .22 && loin < 1.5 && rond < .16 * uPas.w * (1.5 - loin)) teinte = PAPIER;
  couleur = vec4(teinte, 1.);
}
