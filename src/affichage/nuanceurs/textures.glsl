// Quelle texture porte chaque face du décor, et son relief. Partagé par les aplats et par le trait :
// les deux doivent voir la même matière, l'un pour la couleur, l'autre pour la lumière des lampes.

in vec3 vPosition;
in vec2 vSurface;
flat in int vMatiere;
flat in float vNumero;

uniform mediump sampler2DArray uMatieres;
uniform float uTextures;            // 0 : le décor comme avant

// Les couches de `textures.ts`, et ce que chacune couvre en mètres.
const int PEINT = 0, CARRELAGE = 1, PANNEAUX = 2, TOIT = 3, PAVES = 4, BRIQUES = 5;
const vec2 MESURES[6] = vec2[6](vec2(8.), vec2(1.92), vec2(7.2, 7.), vec2(6.), vec2(1.6), vec2(4.96, 3.84));

/** Un tirage propre à un élément : un immeuble garde partout la même façade. */
float tirageDe(float numero, float sel) {
  return fract(sin(numero * 12.9898 + sel * 78.233) * 43758.5453);
}

bool estUnMurDImmeuble(int m) {
  return m == IMMEUBLE || (m >= BRIQUE && m <= CREPI);
}

/** La couche d'une face, ou -1 si elle n'en a pas. */
int coucheDe(int m, vec3 n, float hauteur) {
  if (uTextures < .5) return -1;
  if (n.y > .7) {
    if (m == TROTTOIR && hauteur < .6 && hauteur > -.6) return PAVES;
    if ((estUnMurDImmeuble(m) || m == VERRE) && hauteur > 2.) return TOIT;
    return -1;
  }
  if (abs(n.y) > .5) return -1;
  if (m == BRIQUE || m == BRIQUE_SOMBRE) return BRIQUES;
  if (m == IMMEUBLE) {
    float t = tirageDe(vNumero, 1.);
    return t < .42 ? CARRELAGE : t < .74 ? PANNEAUX : PEINT;
  }
  if (m == CREPI) return PEINT;
  // Au rez-de-chaussée, chaque immeuble a son parement. Plus haut (blocs des toits, parking), de simples panneaux.
  if (m == BETON) {
    float t = hauteur < 4. ? tirageDe(vNumero, 1.) : 0.;
    return t < .5 ? PANNEAUX : t < .75 ? CARRELAGE : PEINT;
  }
  return -1;
}

/** Les deux directions de la face, dans la ville : celle où `surface` croît en long, puis en haut. */
void repere(vec3 n, out vec3 t, out vec3 b) {
  vec3 p1 = dFdx(vPosition), p2 = dFdy(vPosition);
  vec2 s1 = dFdx(vSurface), s2 = dFdy(vSurface);
  float sens = sign(s1.x * s2.y - s1.y * s2.x);
  t = normalize((p1 * s2.y - p2 * s1.y) * sens + 1e-9);
  b = normalize((p2 * s1.x - p1 * s2.x) * sens + 1e-9);
}

/** Ce que dit la texture ici : le relief, la peinture et le joint. */
vec4 lireMatiere(int couche) {
  return texture(uMatieres, vec3(vSurface / MESURES[couche], float(couche)));
}

/** La normale de la texture, dans le repère de la face. */
vec3 reliefDe(vec4 lu) {
  vec2 p = lu.rg * 2. - 1.;
  return vec3(p, sqrt(max(0., 1. - dot(p, p))));
}
