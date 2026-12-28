// Une flaque ou une traînée de cinématique : de l'encre épaisse, presque noire, cernée d'un reflet qui en suit le bord.
// La nuit éclaircit les noirs : il faut partir de très sombre pour qu'elle ne vire pas au gris.

uniform float uImage;          // le dessin change douze fois par seconde

out vec4 couleur;

const vec3 PROFOND = vec3(.012, .008, .026), MAUVE = vec3(.12, .06, .24);

void main() {
  if (horsDuTrait()) discard;
  vec3 s = enSpirale(.08);
  float g = grain(vec3(s.xy * 2.2, s.z * 2.6 + uImage * .12));
  float h = grain(vec3(s.xy * 5. + 7., s.z * 3.5));
  vec3 teinte = PROFOND;
  // De larges moires violettes, puis le liseré brillant d'un liquide, rompu par endroits.
  if (g > .6 && h > .42) teinte = MAUVE;
  float lisere = abs(vBord - .76 - .08 * (g - .5));
  if (lisere < .045 * smoothstep(.45, .75, h)) teinte = VIOLET;
  if (lisere < .02 * smoothstep(.62, .82, h)) teinte = PAPIER;
  couleur = vec4(teinte, 1.);
}
