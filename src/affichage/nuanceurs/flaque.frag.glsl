// L'encre au sol : violette et profonde, cernée de noir. Des veines noires y coulent lentement, et chaque pas y fait des ronds.

in vec3 vPosition;
in float vBord;

uniform float uTemps;
uniform vec4 uPas;  // là où il a les pieds, depuis quand, et de quelle force

out vec4 couleur;

const vec3 NOIR = vec3(.085, .07, .115), PAPIER = vec3(.98, .97, .95), VIOLET = vec3(.6, .48, .93), PROFOND = vec3(.34, .24, .62);

/** 1 dans la bande, avec un bord net et lisse. */
float bande(float valeur, float milieu, float demi) {
  float pixel = fwidth(valeur) + 1e-4;
  return 1. - smoothstep(demi - pixel, demi + pixel, abs(valeur - milieu));
}

void main() {
  vec2 p = vPosition.xz, v = p * 1.15;
  for (int i = 0; i < 3; i++) v += .62 * sin(v.yx * 1.45 + float(i) * 1.9 + uTemps * .55);
  float veine = sin(v.x) + sin(v.y * 1.2);
  vec3 teinte = mix(PROFOND, VIOLET, bande(veine, 1.35, .22));
  teinte = mix(teinte, NOIR, bande(veine, -.7, .3));

  float loin = distance(p, uPas.xy);
  float rond = sin(loin * 11. - uTemps * 16.);
  teinte = mix(teinte, VIOLET, uPas.w * step(loin, 1.5) * step(.25, loin) * bande(rond, .95, .35 * (1.6 - loin)));

  // Le bord est noir, plus large par endroits, avec un reflet de papier qui s'interrompt.
  float marge = .13 + .05 * sin(v.x * 1.7);
  float pixel = fwidth(vBord) + 1e-4;
  teinte = mix(teinte, NOIR, smoothstep(1. - marge - pixel, 1. - marge + pixel, vBord));
  teinte = mix(teinte, PAPIER, bande(vBord, .945, .011) * step(.35, sin(v.y * 1.6 + 1.)));
  couleur = vec4(teinte, 1.);
}
