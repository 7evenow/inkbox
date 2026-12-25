in vec3 vPosition;
in vec3 vNormale;
in vec3 vVersOeil;
flat in int vMatiere;
flat in float vNumero;
in vec2 vMeche;

uniform vec3 uClair[MATIERES];
uniform vec3 uOmbre[MATIERES];
uniform float uLiquide;  // 1 : l'encre qui le recouvre est celle de sa course
uniform vec2 uReglage[MATIERES];  // où commence l'ombre, et force du liseré

out vec4 couleur;

#ifdef MANNEQUIN
uniform float uMenace;  // de 0 à 1 : il va frapper, son encre rougit
const vec3 CORAIL = vec3(1., .42, .26);
#define REFLET mix(vec3(.4, .31, .66), CORAIL, uMenace)  // plus vif : deux silhouettes noires l'une devant l'autre se distinguent
#else
uniform float uPossede;
#define REFLET mix(vec3(.24, .19, .36), vec3(.42, .33, .7), uPossede)  // sur l'encre de son territoire, plus vif
#endif

void main() {
  fondre(vPosition);
#ifdef MANNEQUIN
  // Coupé en deux : dedans, son encre est claire, et le fil de la coupe brille.
  if (uCoupe.xyz != vec3(0.) && (!gl_FrontFacing || dot(vPosition, uCoupe.xyz) - uCoupe.w < .016)) {
    float veine = abs(filetFixe(vMembre.xyz * vec3(16., 9., 16.)) - .5);
    couleur = vec4(gl_FrontFacing || veine > .05 ? vec3(.98, .97, .95) : vec3(.65, .53, .98), 1.);
    return;
  }
#endif
  vec3 n = normalize(vNormale) * (gl_FrontFacing ? 1. : -1.);
#ifdef MANNEQUIN
  bool noir = vMatiere != MANNEQUIN, liquide = noir;
#else
  bool noir = sousLEncre(), liquide = noir && vMembre.w > 15.;
#endif
  float l = dot(n, uSoleil);
  float debut = uReglage[vMatiere].x;
  float soleil = smoothstep(debut, debut + .03, l);
  soleil *= ensoleillement(vPosition, n);
  // Un liseré clair détache les pièces sombres du décor.
  float bord = 1. - abs(dot(n, normalize(vVersOeil)));
  float lisere = smoothstep(.66, .72, bord) * step(.12, l) * (noir ? 1. : uReglage[vMatiere].y);
  vec3 teinte = (noir ? mix(vec3(.02, .016, .031), vec3(.085, .07, .115), soleil) : mix(uOmbre[vMatiere], uClair[vMatiere], soleil)) + lisere * REFLET;
#ifndef MANNEQUIN
  if (vMeche.x > 0.) {
    // Le bout de ses mèches trempe dans l'encre, comme celui d'un pinceau : chaque poil en a bu plus ou moins.
    float poil = filetFixe(vec3(vMeche.y * 64. * 5., vMeche.x * 1.6, 4.)) * .7 + filetFixe(vec3(vMeche.y * 64. * 13., vMeche.x * 3., 9.)) * .3;
    float bu = vMeche.x + (poil - .5) * .5;
    if (bu > .7) teinte = mix(vec3(.4, .27, .72), VIOLET, soleil);
    if (bu > .93) teinte = mix(vec3(.2, .13, .36), vec3(.34, .2, .54), soleil);
  }
#endif
  if (liquide) {
#ifdef MANNEQUIN
    vec3 FILET = mix(vec3(.65, .53, .98), CORAIL, uMenace);
#else
    const vec3 FILET = vec3(.65, .53, .98);
#endif
    // Ses jambes, et ses adversaires, sont faits de la même encre que lui quand il court : des filets blancs et violets y coulent.
    vec3 q = vMembre.xyz * vec3(7., 2.2, 7.) + vec3(0., uCoule * 1.6, 0.);
    float trait = 1.;
#ifdef MANNEQUIN
    // Son corps entier en est fait : des filets plus longs et plus rares, et aucun près de ses yeux.
    q *= .62;
    trait = (.4 + .5 * uMenace) * (1. - smoothstep(1.02, 1.22, vMembre.y));
#endif
    q.xz += (vec2(filetFixe(q + 3.), filetFixe(q + 11.)) - .5) * 1.4;
    if (abs(filetFixe(q) - .5) < .024 * trait) teinte = vec3(.98, .97, .95);
    else if (abs(filetFixe(q * vec3(1.6, 1., 1.6) + 31.) - .56) < .02 * trait) teinte = FILET;
  }
  vec3 encre = NOIR;
  if (uLiquide > 0.) {
    vec3 q = vMembre.xyz * vec3(4.6, 1.9, 4.6) + vec3(0., uCoule * 2.2, 0.);
    q.xz += (vec2(grain(q * .8 + 3.), grain(q * .8 + 11.)) - .5) * 1.6;
    encre = encreLiquide(n, normalize(vVersOeil), q, .03 * grain(vMembre.xyz * 9. + floor(uCoule * 12.)) + .012, 0.);
  }
  float rang = filet(vPosition + 7.);
#ifndef MANNEQUIN
  if (vMeche.x > 0.) rang = mix(1. - vMeche.x, rang, .25);  // elle monte dans ses mèches par la pointe, et en repart par là
#endif
  couleur = vec4(encrer(teinte, encre, rang), 1.);
}
