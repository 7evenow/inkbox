in vec3 vPosition;
in vec3 vNormale;
in vec2 vSurface;
flat in int vMatiere;
flat in float vNumero;
flat in float vFenetres;
flat in float vLoin;

uniform vec3 uClair[MATIERES];
uniform vec3 uOmbre[MATIERES];
uniform vec3 uAir;

out vec4 couleur;

/** Un trait tous les `pas` mètres, jamais plus fin qu'un pixel. */
float quadrillage(vec2 p, float pas, float epaisseur) {
  vec2 pixel = fwidth(p);
  vec2 d = abs(fract(p / pas + .5) - .5) * pas;
  vec2 demi = max(vec2(epaisseur * .5), pixel * .5);
  vec2 trait = (1. - smoothstep(demi - pixel * .5, demi + pixel * .5, d)) * min(vec2(1.), epaisseur / pixel);
  return max(trait.x, trait.y);
}

/** Le sol : des dalles d'un mètre, de teintes à peine différentes, et un trait plus fort tous les 5 m. */
vec3 dallage(vec3 teinte) {
  vec2 p = vPosition.xz;
  float dalle = hacher(floor(p) + 7.);
  teinte *= 1. - .035 * step(.62, dalle) - .035 * step(.86, dalle);
  teinte = mix(teinte, teinte * vec3(.86, .84, .93), quadrillage(p, 1., .022));
  return mix(teinte, teinte * vec3(.76, .72, .88), quadrillage(p, 5., .06));
}

/** Des rangées de fenêtres tracées à l'encre. */
void percerFenetres(inout vec3 clair, inout vec3 ombre) {
  const float ETAGE = 3.5;
  vec2 travee = vec2(vFenetres, ETAGE);
  vec2 p = vec2(vSurface.x, -vSurface.y - 1.1);
  vec2 place = floor(p / travee);
  if (place.y < 0.) return;
  vec2 d = (fract(p / travee) - .5) * travee;
  vec2 demi = vec2(.29 * vFenetres, 1.02);
  vec2 pixel = fwidth(vSurface);
  float maille = max(pixel.x, pixel.y);
  float bord = max(abs(d.x) - demi.x, abs(d.y) - demi.y);
  float vitre = 1. - smoothstep(-maille * .5, maille * .5, bord);
  float cadre = .07 + maille * .55;
  float trait = (1. - smoothstep(cadre - maille * .6, cadre + maille * .4, abs(bord))) * min(1., .16 / maille);
  float montant = (1. - smoothstep(cadre * .5, cadre * .5 + maille, abs(d.x))) * vitre * min(1., .1 / maille) * .7;
  float tirage = hacher(place + vNumero * 3.7);
  float reflet = step(.62, fract((d.x + d.y) * .36 + tirage)) * .5;
  float store = step(.72, tirage) * step(-.25, d.y * (tirage > .86 ? 1. : -1.));
  vec3 verreClair = mix(vec3(.72, .73, .9), vec3(.86, .87, .97), max(reflet, store));
  vec3 verreOmbre = mix(vec3(.52, .49, .74), vec3(.6, .57, .8), max(reflet, store));
  // De très loin, les fenêtres se fondent dans la façade au lieu de scintiller.
  float net = 1. - smoothstep(.45, 1.1, maille);
  vec3 encre = vec3(.12, .1, .17);
  clair = mix(mix(clair, vec3(.85, .85, .93), .3), mix(mix(clair, verreClair, vitre), encre, max(trait, montant)), net);
  ombre = mix(mix(ombre, vec3(.6, .57, .8), .3), mix(mix(ombre, verreOmbre, vitre), encre, max(trait, montant)), net);
}

void main() {
  vec3 n = normalize(vNormale);
  vec3 clair = uClair[vMatiere];
  vec3 ombre = uOmbre[vMatiere];
  if (vMatiere == SOL && n.y > .5) {
    clair = dallage(clair);
    ombre = dallage(ombre);
  }
  if (vFenetres > 0.) percerFenetres(clair, ombre);

  float face = smoothstep(.0, .02, dot(n, uSoleil));
  float soleil = face * ensoleillement(vPosition, n);
  // La trame se serre vers le bas des murs, comme sur une planche.
  float bas = n.y > .5 ? .26 : mix(.36, .15, smoothstep(0., 7., vPosition.y));
  float points = trame(vSurface, vMatiere == IMMEUBLE ? .22 : bas);
  ombre *= 1. - points * uTrame * vec3(.2, .21, .1);
  vec3 teinte = mix(ombre, clair, soleil);
  couleur = vec4(mix(teinte, uAir, vLoin), 1.);
}
