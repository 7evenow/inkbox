// Ce qu'un coup fait à l'air, là où il touche. Le jeu n'en écrit que la naissance.

in vec2 coin;
in vec3 ou;
in vec4 sens;     // où va le coup, et son hasard
in vec4 vie;      // sa naissance, sa durée, sa taille en mètres, et 1 sur une garde

uniform float uTemps;

out vec2 vLa;
flat out vec3 vEtat;   // son âge, de 0 à 1, son hasard, 1 sur une garde

void main() {
  float part = (uTemps - vie.x) / vie.y;
  vLa = coin;
  vEtat = vec3(part, sens.w, vie.w);
  if (part < 0. || part >= 1.) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
#ifdef ANNEAU
  // À plat, en travers du coup : on voit dans quel sens il est parti.
  vec3 vers = normalize(sens.xyz + vec3(1e-4));
  vec3 un = normalize(cross(vers, abs(vers.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.))), deux = cross(vers, un);
  vec3 la = ou + (un * coin.x + deux * coin.y) * vie.z * (.25 + .85 * (1. - pow(1. - part, 3.))) + vers * .35 * part;
#else
  vec3 droite = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 haut = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 la = ou + (droite * coin.x + haut * coin.y) * vie.z * 1.5;
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(la, 1.);
}
