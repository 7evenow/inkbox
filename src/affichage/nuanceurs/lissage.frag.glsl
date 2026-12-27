// Efface les marches d'escalier des traits presque droits (méthode FXAA).
// Sur chaque bord, on cherche où la marche commence et où elle finit, puis on mélange
// le pixel avec son voisin d'autant plus qu'il est près du bout.

in vec2 vEcran;

uniform sampler2D uImage;
uniform vec2 uPixel;
// L'air tordu par une explosion : où est l'anneau à l'écran, son rayon en hauteurs d'image, et sa force.
uniform vec4 uOndes[3];
uniform int uNbOndes;

out vec4 couleur;

const int ETAPES = 9;
const float AVANCES[ETAPES] = float[](1., 1., 1., 1.5, 2., 2., 2., 4., 8.);

float clarte(vec3 teinte) { return dot(teinte, vec3(.299, .587, .114)); }
float lire(vec2 p) { return clarte(textureLod(uImage, p, 0.).rgb); }

void main() {
  vec2 la = vEcran;
  float clair = 0.;
  float rapport = uPixel.y / uPixel.x;
  for (int i = 0; i < uNbOndes; i++) {
    vec4 onde = uOndes[i];
    vec2 ecart = (vEcran - onde.xy) * vec2(rapport, 1.);
    float r = length(ecart);
    float bande = exp(-pow((r - onde.z) / (onde.z * .16 + .004), 2.));
    la -= ecart / max(r, 1e-4) / vec2(rapport, 1.) * bande * onde.w * min(.05, onde.z * .28);
    clair += bande * onde.w * .13;
  }
  vec3 ici = textureLod(uImage, la, 0.).rgb;
  float m = clarte(ici);
  float n = lire(la + vec2(0., uPixel.y)), s = lire(la - vec2(0., uPixel.y));
  float e = lire(la + vec2(uPixel.x, 0.)), o = lire(la - vec2(uPixel.x, 0.));
  float fort = max(m, max(max(n, s), max(e, o)));
  float contraste = fort - min(m, min(min(n, s), min(e, o)));
  // La trame et le grain sont peu contrastés : on n'y touche pas.
  if (contraste < max(.1, fort * .16)) {
    couleur = vec4(ici + clair, 1.);
    return;
  }
  float ne = lire(la + uPixel), so = lire(la - uPixel);
  float no = lire(la + vec2(-uPixel.x, uPixel.y)), se = lire(la + vec2(uPixel.x, -uPixel.y));

  float couche = abs(ne + se - 2. * e) + 2. * abs(n + s - 2. * m) + abs(no + so - 2. * o);
  float debout = abs(ne + no - 2. * n) + 2. * abs(e + o - 2. * m) + abs(se + so - 2. * s);
  bool horizontal = couche >= debout;

  // De quel côté du pixel se trouve le bord.
  float avant = horizontal ? s : o, apres = horizontal ? n : e;
  bool versAvant = abs(avant - m) >= abs(apres - m);
  float seuil = .25 * max(abs(avant - m), abs(apres - m));
  float milieu = .5 * (m + (versAvant ? avant : apres));
  vec2 travers = (horizontal ? vec2(0., uPixel.y) : vec2(uPixel.x, 0.)) * (versAvant ? -1. : 1.);
  vec2 sens = horizontal ? vec2(uPixel.x, 0.) : vec2(0., uPixel.y);

  // On suit le bord des deux côtés, jusqu'au bout de la marche.
  vec2 depart = la + travers * .5;
  float loinA = 0., loinB = 0., finA = 0., finB = 0.;
  bool boutA = false, boutB = false;
  for (int i = 0; i < ETAPES && !(boutA && boutB); i++) {
    if (!boutA) {
      loinA += AVANCES[i];
      finA = lire(depart - sens * loinA) - milieu;
      boutA = abs(finA) >= seuil;
    }
    if (!boutB) {
      loinB += AVANCES[i];
      finB = lire(depart + sens * loinB) - milieu;
      boutB = abs(finB) >= seuil;
    }
  }
  bool prochesDeA = loinA < loinB;
  bool bonCote = ((prochesDeA ? finA : finB) < 0.) != (m < milieu);
  float part = bonCote ? .5 - min(loinA, loinB) / (loinA + loinB) : 0.;

  // Un point isolé se fond un peu dans ce qui l'entoure.
  float autour = (2. * (n + s + e + o) + ne + no + se + so) / 12.;
  float isole = smoothstep(0., 1., clamp(abs(autour - m) / contraste, 0., 1.));
  part = max(part, isole * isole * .45);
  couleur = vec4(textureLod(uImage, la + travers * part, 0.).rgb + clair, 1.);
}
