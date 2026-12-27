// Un trait qui file. Le jeu n'en écrit que la naissance : son mouvement se calcule ici.

in vec2 coin;
in vec3 depart;
in vec3 lancee;   // jusqu'où il va, depuis là
in vec4 vie;      // sa naissance, sa durée, son épaisseur, et sa teinte, ou -1

uniform float uTemps;

out vec2 vCoin;
flat out float vTeinte;
flat out float vPart;  // son âge, de 0 à 1

void main() {
  float part = (uTemps - vie.x) / vie.y;
  vCoin = coin;
  vPart = part;
  vTeinte = vie.w;
  if (part < 0. || part >= 1.) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  // Il jaillit d'un coup, puis sa queue rattrape sa tête.
  vec3 tete = lancee * (1. - pow(1. - part, 4.)), queue = lancee * (.12 + .88 * part * part);
  vec3 cote = normalize(cross(lancee, cameraPosition - depart) + vec3(1e-5));
  // Tout près de la caméra, il s'efface : il ne bouche jamais la vue.
  float large = vie.z * (1. - part * part) * smoothstep(.8, 2.8, distance(depart, cameraPosition));
  gl_Position = projectionMatrix * viewMatrix * vec4(depart + mix(queue, tete, coin.x * .5 + .5) + cote * coin.y * large, 1.);
}
