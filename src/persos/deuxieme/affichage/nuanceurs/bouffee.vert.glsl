// Tout son mouvement se calcule ici : le jeu ne l'écrit qu'une fois, à sa naissance.

in vec3 depart;
in vec3 lancee;    // sa vitesse au départ, en m/s : l'air la freine aussitôt
in vec4 vie;       // sa naissance, sa durée, sa taille, son hasard
in vec3 nature;    // ce qu'elle a de feu, de 0, toute en fumée, à 1 ; le numéro de son explosion ; de combien elle s'étire dans son sens

uniform float uTemps;

out vec3 vNormale;
out vec3 vPlace;   // sur elle, pour ses taches et ses trous
out vec3 vVersOeil;
flat out vec4 vEtat;  // son âge, de 0 à 1, son hasard, son feu, son numéro

const float FREIN = 6.;
const float MONTE = .7;

/** De gros bourgeons ronds, serrés les uns contre les autres. */
float relief(vec3 n, float dessin) {
  float gros = abs(volume(n * 1.7 + vie.w * 37. + dessin * .13) * 2. - 1.);
  float fins = abs(volume(n * 3.9 + vie.w * 71. - dessin * .21) * 2. - 1.);
  return 1. + .3 * gros + .13 * fins - .1;
}

void main() {
  float age = uTemps - vie.x;
  float part = age / vie.y;
  if (part < 0. || part >= 1.) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  // Dessiné à la main : ses bourgeons changent quinze fois par seconde.
  float dessin = floor(uTemps * 15.);
  vec3 n = normalize(position);
  vec3 a = normalize(abs(n.y) > .9 ? cross(n, vec3(1, 0, 0)) : cross(n, vec3(0, 1, 0)));
  vec3 b = cross(n, a);
  float r = relief(n, dessin);
  const float PAS = .09;
  vec3 u = normalize(n + a * PAS) * relief(normalize(n + a * PAS), dessin) - n * r;
  vec3 v = normalize(n + b * PAS) * relief(normalize(n + b * PAS), dessin) - n * r;

  vec3 centre = depart + lancee * (1. - exp(-FREIN * age)) / FREIN;
  centre.y += MONTE * age * age * (1.5 - nature.x * .5);
  // Elle éclate presque d'un coup, gonfle encore un peu, puis se défait.
  float taille = vie.z * (1. - pow(1. - min(1., part * 3.4), 4.)) * (1. + .3 * part) * (1. - .35 * smoothstep(.7, 1., part));
  // Tout près de la caméra, elle s'efface : elle ne bouche jamais la vue.
  taille *= smoothstep(.7, 3.1, distance(centre, cameraPosition));

  vec3 sens = lancee / max(length(lancee), .001);
  vec3 la = centre + (n * r + sens * dot(n, sens) * r * nature.z) * taille;
  // Étirée, ses faces se tournent en travers.
  vNormale = normalize(cross(u, v));
  if (dot(vNormale, n) < 0.) vNormale = -vNormale;
  vPlace = n * r * (1.2 + vie.z) + vie.w * 19.;
  vVersOeil = cameraPosition - la;
  vNormale = normalize(vNormale - sens * dot(vNormale, sens) * nature.z / (1. + nature.z));
  vEtat = vec4(part, vie.w, nature.xy);
  gl_Position = projectionMatrix * viewMatrix * vec4(la, 1.);
}
