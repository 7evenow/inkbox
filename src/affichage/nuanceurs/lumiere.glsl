// Soleil, ombres portées et trame de manga : partagé par tout ce qui est dessiné.

uniform vec3 uSoleil;                 // direction du soleil
uniform float uNuit;                  // de 0, le jour, à 1, la nuit
uniform float uTrame;                 // force de la trame
uniform float uPoints;                // écart entre deux points de trame, en pixels
uniform mat4 uVersDecor;              // de la ville à chaque carte d'ombre
uniform mat4 uVersLoin;
uniform mat4 uVersPerso;
uniform sampler2DShadow uOmbreDecor;  // le décor autour de lui, en détail
uniform sampler2DShadow uOmbreLoin;   // toute la ville
uniform sampler2DShadow uOmbrePerso;  // le perso, qui bouge
uniform float uDouceur;               // 0 : ombres nettes ; 1 : la pénombre s'élargit loin de ce qui fait l'ombre

float hacher(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

/** Lit une carte d'ombre : 1 au soleil, 0 à l'ombre, avec un bord net et lisse. */
float lireOmbre(sampler2DShadow carte, vec3 c, float parPixel) {
  float texel = 1. / float(textureSize(carte, 0).x);
  float somme = 0.;
  for (int i = 0; i < 4; i++) {
    vec2 ecart = vec2(i & 1, i >> 1) * 1.6 - .8;
    somme += textureLod(carte, vec3(c.xy + ecart * texel, c.z), 0.);
  }
  float flou = clamp(.3 * parPixel / texel, .1, .5);
  return smoothstep(.5 - flou, .5 + flou, somme * .25);
}

bool dansLaCarte(vec3 c) {
  return max(abs(c.x - .5), abs(c.y - .5)) < .497 && c.z < 1.;
}

/** 1 en plein soleil, 0 dans une ombre portée. */
float ensoleillement(vec3 p, vec3 n) {
  vec3 q = p + n * .035;
  vec3 pres = (uVersDecor * vec4(q, 1.)).xyz;
  vec3 loin = (uVersLoin * vec4(p + n * .4, 1.)).xyz;
  vec3 perso = (uVersPerso * vec4(p + n * .012, 1.)).xyz;
  float pasPres = length(fwidth(pres.xy));
  float pasLoin = length(fwidth(loin.xy));
  float pasPerso = length(fwidth(perso.xy));
  float soleil = 1.;
  if (dansLaCarte(pres)) soleil = lireOmbre(uOmbreDecor, pres, pasPres);
  else if (dansLaCarte(loin)) soleil = lireOmbre(uOmbreLoin, loin, pasLoin);
  if (dansLaCarte(perso)) soleil = min(soleil, lireOmbre(uOmbrePerso, perso, pasPerso));
  return soleil;
}

/**
 * Une ombre portée qui naît nette au pied de ce qui la fait et s'adoucit en s'éloignant. Trois lectures, la référence avancée
 * vers le soleil, disent à peu près à quelle distance est l'obstacle ; seize autres, en spirale, floutent à la largeur voulue.
 */
float lireDoux(sampler2DShadow carte, mat4 vers, vec3 c, float parPixel) {
  float uvParMetre = length(vec3(vers[0][0], vers[1][0], vers[2][0]));
  float zParMetre = length(vec3(vers[0][2], vers[1][2], vers[2][2]));
  float cherche = .3 * uvParMetre;
  float cache = 0., haut = 0., loinDessus = 0.;
  for (int i = 0; i < 4; i++) {
    vec2 q = c.xy + (vec2(i & 1, i >> 1) * 2. - 1.) * cherche;
    cache += 1. - textureLod(carte, vec3(q, c.z), 0.);
    haut += 1. - textureLod(carte, vec3(q, c.z - 2.5 * zParMetre), 0.);
    loinDessus += 1. - textureLod(carte, vec3(q, c.z - 8. * zParMetre), 0.);
  }
  float net = lireOmbre(carte, c, parPixel);
  if (cache < .01) return net;
  float distance = .8 + 4. * haut / cache + 8. * loinDessus / cache;
  float rayon = clamp(distance * .022 * uDouceur, 0., .35) * uvParMetre;
  float texel = 1. / float(textureSize(carte, 0).x);
  if (rayon < 2. * texel) return net;
  float somme = 0.;
  for (int i = 0; i < 16; i++) {
    float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 16.) * rayon;
    somme += textureLod(carte, vec3(c.xy + vec2(cos(a), sin(a)) * r, c.z), 0.);
  }
  return somme / 16.;
}

/** L'ensoleillement du décor, avec ses ombres douces. */
float ensoleillementDoux(vec3 p, vec3 n) {
  if (uDouceur <= 0.) return ensoleillement(p, n);
  vec3 pres = (uVersDecor * vec4(p + n * .09, 1.)).xyz;
  vec3 loin = (uVersLoin * vec4(p + n * .4, 1.)).xyz;
  vec3 perso = (uVersPerso * vec4(p + n * .02, 1.)).xyz;
  float pasPres = length(fwidth(pres.xy));
  float pasLoin = length(fwidth(loin.xy));
  float pasPerso = length(fwidth(perso.xy));
  float soleil = 1.;
  if (dansLaCarte(pres)) soleil = lireDoux(uOmbreDecor, uVersDecor, pres, pasPres);
  else if (dansLaCarte(loin)) soleil = lireOmbre(uOmbreLoin, loin, pasLoin);
  if (dansLaCarte(perso)) soleil = min(soleil, lireDoux(uOmbrePerso, uVersPerso, perso, pasPerso));
  return soleil;
}

/**
 * Points de manga collés à la surface. Leur taille à l'écran reste stable :
 * quand on s'approche, de nouveaux points poussent entre les anciens.
 * `densite` : part de la surface couverte d'encre.
 */
float trame(vec2 surface, float densite) {
  vec2 p = mat2(.70711, .70711, -.70711, .70711) * surface;
  vec2 dx = dFdx(p), dy = dFdy(p);
  float parPixel = sqrt(max(abs(dx.x * dy.y - dx.y * dy.x), 1e-12));
  float niveau = log2(uPoints * parPixel);
  float grille = exp2(floor(niveau));
  float part = fract(niveau);
  float rayon2 = densite * grille * grille / 3.14159;
  float encre = 0.;
  for (int i = 0; i < 4; i++) {
    vec2 v = (fract((p / grille - vec2(i & 1, i >> 1)) * .5 + .5) - .5) * 2. * grille;
    float d = length(v);
    vec2 sens = v / max(d, 1e-6);
    float flou = .6 * (abs(dot(dx, sens)) + abs(dot(dy, sens))) + 1e-6;
    float rayon = sqrt(rayon2 * (i == 0 ? 1. + 3. * part : 1. - part));
    encre = max(encre, smoothstep(rayon + flou, rayon - flou, d));
  }
  // Vus de trop biais, les points se touchent : un aplat de la même force les remplace.
  float biais = parPixel / sqrt(dot(dx, dx) + dot(dy, dy));
  return mix(densite, encre, smoothstep(.26, .42, biais));
}
