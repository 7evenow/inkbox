in vec2 vCoin;
flat in float vPart;

out vec4 couleur;

void main() {
  // Effilé aux deux bouts, plus large vers la tête.
  float x = vCoin.x * .5 + .5;
  float reste = min(x / .75, (1. - x) / .25) - abs(vCoin.y);
  if (reste < 0.) discard;
  couleur = reste > .4 && vPart < .5 ? vec4(1., .99, .92, .3) : reste > .2 && vPart < .75 ? vec4(1., .84, .22, .65) : vec4(1., .47, .05, .6);
}
