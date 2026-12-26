in vec2 vMeche;

uniform vec3 uClair[MATIERES];
uniform vec3 uOmbre[MATIERES];
uniform vec2 uReglage[MATIERES];  // où commence l'ombre, et force du liseré
uniform float uLiquide;  // 1 : l'encre qui le recouvre est celle de sa course
uniform float uPossede;

void main() {
  fondre(vPosition);
  vec3 n = versDehors();
  bool noir = sousLEncre();
  vec2 reglage = uReglage[vMatiere];
  float soleil = auSoleil(n, reglage.x);
  // Sur l'encre de son territoire, son liseré est plus vif.
  vec3 reflet = mix(vec3(.24, .19, .36), vec3(.42, .33, .7), uPossede);
  vec3 teinte = (noir ? mix(vec3(.02, .016, .031), vec3(.085, .07, .115), soleil) : mix(uOmbre[vMatiere], uClair[vMatiere], soleil)) + lisere(n) * (noir ? 1. : reglage.y) * reflet;
  if (vMeche.x > 0.) {
    // Le bout de ses mèches trempe dans l'encre, comme celui d'un pinceau : chaque poil en a bu plus ou moins.
    float poil = filetFixe(vec3(vMeche.y * 64. * 5., vMeche.x * 1.6, 4.)) * .7 + filetFixe(vec3(vMeche.y * 64. * 13., vMeche.x * 3., 9.)) * .3;
    float bu = vMeche.x + (poil - .5) * .5;
    if (bu > .7) teinte = mix(vec3(.4, .27, .72), VIOLET, soleil);
    if (bu > .93) teinte = mix(vec3(.2, .13, .36), vec3(.34, .2, .54), soleil);
  }
  if (noir && vLequel > 1.5) {
    // Ses jambes sont faites de la même encre que lui quand il court : des filets blancs et violets y coulent.
    vec3 q = vMembre.xyz * vec3(7., 2.2, 7.) + vec3(0., uCoule * 1.6, 0.);
    q.xz += (vec2(filetFixe(q + 3.), filetFixe(q + 11.)) - .5) * 1.4;
    if (abs(filetFixe(q) - .5) < .024) teinte = PAPIER;
    else if (abs(filetFixe(q * vec3(1.6, 1., 1.6) + 31.) - .56) < .02) teinte = VIOLET;
  }
  vec3 encre = NOIR;
  if (uLiquide > 0.) {
    vec3 q = vMembre.xyz * vec3(4.6, 1.9, 4.6) + vec3(0., uCoule * 2.2, 0.);
    q.xz += (vec2(grain(q * .8 + 3.), grain(q * .8 + 11.)) - .5) * 1.6;
    encre = encreLiquide(n, normalize(vVersOeil), q, .03 * grain(vMembre.xyz * 9. + floor(uCoule * 12.)) + .012, 0.);
  }
  float rang = filet(vPosition + 7., uSens);
  if (vMeche.x > 0.) rang = mix(1. - vMeche.x, rang, .25);  // elle monte dans ses mèches par la pointe, et en repart par là
  couleur = vec4(encrer(teinte, encre, rang), 1.);
}
