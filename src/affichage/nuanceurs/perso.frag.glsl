in vec3 vPosition;
in vec3 vNormale;
in vec3 vVersOeil;
flat in int vMatiere;
flat in float vNumero;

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
const vec3 REFLET = vec3(.24, .19, .36);
uniform float uPossede;  // 0 : comme d'habitude, 1 : dans son territoire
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
#ifndef MANNEQUIN
  if (uPossede > .5) {
    // Dans son territoire, tout s'inverse : de la lumière, où coulent des coups de pinceau noirs, et des yeux d'encre.
    vec3 q = vMembre.xyz * vec3(5.4, 1.7, 5.4) - vec3(0., uCoule * 2.4, 0.);
    q.xz += (vec2(filetFixe(q + 3.), filetFixe(q + 11.)) - .5) * 1.6;
    float vide = filetFixe(vMembre.xyz * vec3(6., 3., 6.) + 17.);
    teinte = mix(vec3(.74, .65, .99), PAPIER, soleil);
    if (abs(filetFixe(q * vec3(1.5, 1., 1.5) + 31.) - .55) < .04 * vide) teinte = VIOLET;
    if (abs(filetFixe(q) - .5) < .09 * vide * vide) teinte = NOIR;
    if (vMatiere == YEUX) teinte = vec3(.3, .1, .8);
  }
#endif
  vec3 encre = NOIR;
  if (uLiquide > 0.) {
    vec3 q = vMembre.xyz * vec3(4.6, 1.9, 4.6) + vec3(0., uCoule * 2.2, 0.);
    q.xz += (vec2(grain(q * .8 + 3.), grain(q * .8 + 11.)) - .5) * 1.6;
    encre = encreLiquide(n, normalize(vVersOeil), q, .03 * grain(vMembre.xyz * 9. + floor(uCoule * 12.)) + .012, 0.);
  }
  couleur = vec4(encrer(teinte, encre, vPosition), 1.);
}
