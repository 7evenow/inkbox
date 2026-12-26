// Tout ce qui claque. Le jeu n'en écrit que la naissance : leur mouvement se calcule ici.

in vec2 coin;
in vec3 depart;
in vec3 lancee;   // d'un éclat et du cercle, le sens du souffle ; d'un rayon, jusqu'où il va ; d'une étincelle, sa vitesse
in vec3 elan;     // de combien il l'accompagne, en m/s
in vec4 vie;      // sa naissance, sa durée, sa taille, son hasard
in float genre;   // 0 un éclat, 1 le cercle, 2 une étincelle, 3 un rayon

uniform float uTemps;

out vec2 vCoin;
flat out float vCerne;  // assez grand à l'écran pour un trait : sinon, il le noircirait
flat out vec4 vEtat;    // son âge, de 0 à 1, son hasard, son genre ; d'un éclat, de combien le souffle l'étire ; du cercle, de combien il s'épaissit

const float FREIN = 3.2;
const float POIDS = 11.;

void main() {
  float age = uTemps - vie.x;
  float part = age / vie.y;
  vCoin = coin;
  vCerne = 0.;
  vEtat = vec4(part, vie.w, genre, 0.);
  if (part < 0. || part >= 1.) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  vec3 droite = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 haut = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 la = depart + elan * age;
  float loin = distance(la, cameraPosition);
  // Tout près de la caméra, il s'efface : il ne bouche jamais la vue.
  float pres = smoothstep(.8, 2.8, loin);
  if (genre < .5) {
    pres = smoothstep(.8, 1. + 1.6 * vie.z, loin);
    vCerne = step(.22, vie.z / loin);
    vec2 sens = vec2(dot(lancee, droite), dot(lancee, haut));
    float long_ = length(sens);
    vEtat.w = long_;
    vec2 e = long_ > .05 ? sens / long_ : vec2(1., 0.);
    vec2 q = coin * vie.z * pres;
    la += droite * (q.x * e.x - q.y * e.y) + haut * (q.x * e.y + q.y * e.x);
  } else if (genre < 1.5) {
    vCerne = 1.;
    // Le cercle s'affine à mesure que la caméra le traverse.
    vEtat.w = smoothstep(1., 7., loin);
    vec3 a = normalize(abs(lancee.y) > .9 ? cross(lancee, vec3(1, 0, 0)) : cross(lancee, vec3(0, 1, 0)));
    la += (a * coin.x + cross(lancee, a) * coin.y) * vie.z * (1. - pow(1. - part, 3.)) * pres + lancee * part * .5;
  } else {
    float f = exp(-FREIN * age);
    bool rayon = genre > 2.5;
    // Un rayon jaillit d'un coup, puis sa queue rattrape sa tête.
    vec3 tete = rayon ? lancee * (1. - pow(1. - part, 4.)) : lancee * (1. - f) / FREIN - vec3(0., POIDS * age * age * .5, 0.);
    vec3 vitesse = rayon ? lancee : lancee * f - vec3(0., POIDS * age, 0.);
    vec3 queue = rayon ? lancee * (.12 + .88 * part * part) : tete - normalize(vitesse) * min(.5, length(vitesse) * .025);
    vec3 cote = normalize(cross(vitesse, cameraPosition - la) + vec3(1e-5));
    float large = vie.z * (1. - part * part) * pres;
    vCerne = rayon ? step(.011, large / loin) : 0.;
    la += mix(queue, tete, coin.x * .5 + .5) + cote * coin.y * large;
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(la, 1.);
}
