// Ce qui claque autour du feu : l'étoile du départ, le cercle du souffle, et les étincelles.

in vec2 coin;
in vec3 depart;
in vec3 lancee;   // d'une étincelle, sa vitesse ; de l'étoile et du cercle, le sens du souffle
in vec4 vie;      // sa naissance, sa durée, sa taille, son hasard
in float genre;   // 0 une étoile, 1 un cercle, 2 une étincelle

uniform float uTemps;

out vec2 vCoin;
flat out float vCerne;  // assez grande à l'écran pour un trait : sinon, il la noircirait
flat out vec4 vEtat;  // son âge, de 0 à 1, son hasard, son genre, de combien le souffle l'étire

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
  vCerne = step(.17, vie.z / distance(depart, cameraPosition)) * step(genre, 1.5);
  float pres = smoothstep(.6, 2.2, distance(depart, cameraPosition));
  vec3 la = depart;
  if (genre < .5) {
    vec2 sens = vec2(dot(lancee, droite), dot(lancee, haut));
    float long_ = length(sens);
    vEtat.w = long_;
    vec2 e = long_ > .05 ? sens / long_ : vec2(1., 0.);
    vec2 q = coin * vie.z * pres;
    la += droite * (q.x * e.x - q.y * e.y) + haut * (q.x * e.y + q.y * e.x);
    // Devant le feu : elle est ce qu'on voit en premier.
    la += normalize(cameraPosition - la) * vie.z * .35;
  } else if (genre < 1.5) {
    vec3 a = normalize(abs(lancee.y) > .9 ? cross(lancee, vec3(1, 0, 0)) : cross(lancee, vec3(0, 1, 0)));
    float rayon = vie.z * (1. - pow(1. - part, 3.)) * pres;
    la += (a * coin.x + cross(lancee, a) * coin.y) * rayon + lancee * part * .5;
  } else {
    float f = exp(-FREIN * age);
    la += lancee * (1. - f) / FREIN;
    la.y -= POIDS * age * age * .5;
    vec3 vitesse = lancee * f - vec3(0., POIDS * age, 0.);
    vec3 vers = normalize(cameraPosition - la);
    vec3 cote = normalize(cross(vitesse, vers) + vec3(1e-5));
    float reste = 1. - part * part;
    la += cote * coin.y * vie.z * reste + normalize(vitesse) * coin.x * min(.55, length(vitesse) * .028) * reste;
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(la, 1.);
}
