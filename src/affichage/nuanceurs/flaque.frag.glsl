// L'encre au sol : la même que celle de sa course, noire et luisante. Elle est calme au milieu ; les coups de pinceau tournent surtout vers le bord. Des cercles disent qui il peut y prendre.

uniform float uImage;          // le dessin change douze fois par seconde
uniform vec4 uPas;             // là où il a les pieds, et leur force
uniform vec3 uOndes[2];        // là où il plonge, puis là où il surgit, et depuis quand
uniform vec4 uEux[NOMBRE];     // là où ils ont les leurs, à quel point on les voit, et 1 pour celui qu'il vise

out vec4 couleur;

/** Un cercle tracé d'un coup de pinceau : il s'épaissit, puis il manque d'encre. */
float cercle(vec2 p, float rayon, float epais, float tourne) {
  float tour = fract(atan(p.x, p.y) / 6.28318 + tourne);
  return step(abs(length(p) - rayon), epais * smoothstep(0., .25, tour) * smoothstep(1., .8, tour));
}

void main() {
  if (horsDuTrait()) discard;
  vec3 s = enSpirale(.1);
  // De longs filets, qui se tordent et changent de largeur comme un pinceau qui se vide.
  vec3 q = vec3(s.xy * (.8 + .2 * s.z), s.z * 1.15);
  q += (vec3(grain(q * .8 + 3.), grain(q * .8 + 11.), grain(q * .7 + 23.)) - .5) * 1.7;
  float vide = grain(vec3(s.xy * 3., s.z * 3. + uImage * .15));
  float vers = smoothstep(.3, .95, vBord);
  float plume = (.006 + .07 * vide * vide) * mix(.12, 1., vers);
  vec3 teinte = NOIR;
  float g = grain(q), h = grain(q * vec3(1.3, 1.3, 1.) + 31.);
  // Au loin, un filet plus fin qu'un pixel ne ferait que des pointillés.
  if (abs(h - .56) < plume * 1.3 && plume * 1.3 > fwidth(h) * .7) teinte = VIOLET;
  if (abs(g - .5) < plume * .5 * vers && plume * .5 * vers > fwidth(g) * .7) teinte = PAPIER;

  for (int i = 0; i < NOMBRE; i++) {
    vec4 lui = uEux[i];
    if (lui.z <= 0.) continue;
    vec2 p = vPosition.xz - lui.xy;
    if (cercle(p, .62 * lui.z, lui.w > .5 ? .075 : .04, uTemps * (lui.w > .5 ? .9 : .25) + float(i) * .3) > 0.) teinte = lui.w > .5 ? PAPIER : VIOLET;
    if (lui.w > .5 && cercle(p, .84 * lui.z, .03, -uTemps * .6) > 0.) teinte = PAPIER;
  }

  // L'encre se referme sur lui, ou s'ouvre : deux ronds s'en vont.
  for (int i = 0; i < 2; i++) {
    float age = uOndes[i].z / .55, d = distance(vPosition.xz, uOndes[i].xy);
    if (age >= 1.) continue;
    float front = 2.6 * (1. - (1. - age) * (1. - age));
    if (abs(d - front) < .17 * (1. - age) || d < .55 * (1. - age * 2.)) teinte = PAPIER;
    else if (abs(d - front * .62) < .13 * (1. - age)) teinte = VIOLET;
  }

  float loin = distance(vPosition.xz, uPas.xy);
  float rond = abs(fract(loin * 1.7 - uTemps * 2.4) - .5);
  if (loin > .22 && loin < 1.4 && rond < .1 * uPas.w * (1.4 - loin)) teinte = VIOLET;
  couleur = vec4(teinte, 1.);
}
