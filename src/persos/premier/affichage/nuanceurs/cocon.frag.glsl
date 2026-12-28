// La coque d'encre qui l'enferme : une seule peau liquide, noire et mouillée, qui coule, avec de longs reflets posés au pinceau.
// À chaque battement, la lumière perce un peu plus le long des déchirures, avant qu'elle éclate.

uniform float uTemps;
uniform float uFissure;  // de 0 à 1 : combien elle est fendue
uniform float uBat;      // le coup de cœur en cours, de 1 à 0

in vec3 vNormale;
in vec3 vVersOeil;
in vec3 vPeau;

out vec4 couleur;

const vec3 NOIR = vec3(.085, .07, .115), PAPIER = vec3(.98, .97, .95), VIOLET = vec3(.65, .53, .98), SOMBRE = vec3(.27, .17, .5);

void main() {
  vec3 n = normalize(vNormale), oeil = normalize(vVersOeil);
  if (dot(n, oeil) < 0.) n = -n;
  float angle = vPeau.x, s = vPeau.y, bord = vPeau.z;
  float coule = sin(angle * 5. + 2.2 * sin(s * 4. + uTemps * 1.6) + s * 3.);
  float reflet = dot(n, normalize(oeil + vec3(.3, 1.05, .2)));
  float cote = dot(n, normalize(vec3(-.9, .25, .5)));
  vec3 teinte = NOIR;
  // Les coulées : de larges traînées plus claires qui descendent.
  if (coule > .84 && sin(s * 9. - uTemps * 2.4 + angle * 2.) > -.1) teinte = SOMBRE * .72;
  if (cote > .86 + .05 * coule) teinte = SOMBRE;
  if (reflet > .975 - .02 * coule) teinte = SOMBRE;
  if (reflet > .992 && coule > -.35) teinte = PAPIER;
  // Les déchirures : un trait brisé, violet puis blanc au cœur, qui ne s'ouvre qu'en bas de chaque coup de cœur.
  float large = uFissure * (.022 + .04 * uBat) * smoothstep(.06, .24, s) * (1. - smoothstep(.82, .98, s));
  float ligne = bord + .012 * sin(s * 61.) + .008 * sin(s * 147.);
  if (ligne < large * 2.) teinte = VIOLET;
  if (ligne < large * uFissure) teinte = PAPIER;
  couleur = vec4(teinte, 1.);
}
