// L'air qu'un tir pousse devant lui : des anneaux, un dôme, et l'aiguille du tir. Le jeu n'en écrit que la naissance.

in vec2 coin;
in vec3 ou;       // son centre, ou la pointe de l'aiguille
in vec4 vie;      // sa naissance, sa durée, son rayon ou la longueur de l'aiguille, et son hasard
in vec4 sens;     // où va le tir, et sa sorte : 0 un anneau en travers, 1 un dôme face à l'oeil, 2 une aiguille

uniform float uTemps;

out vec2 vLa;
flat out vec4 vEtat;   // son âge, de 0 à 1, son hasard, sa sorte, et de combien elle s'épaissit de loin

void main() {
  float age = uTemps - vie.x, part = age / vie.y;
  vLa = coin;
  vEtat = vec4(part, vie.w, sens.w, 0.);
  if (part < 0. || part >= 1.) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  vec3 oeil = cameraPosition - ou, la;
  float loin = length(oeil), reste = 1. - part;
  vEtat.w = smoothstep(3., 22., loin);
  if (sens.w > 1.5) {
    vec3 cote = normalize(cross(sens.xyz, oeil) + vec3(1e-5));
    la = ou + sens.xyz * (coin.x * .5 - .42) * vie.z + cote * coin.y * vie.z * .2;
  } else {
    vec3 a, b;
    if (sens.w > .5) {
      a = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
      b = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    } else {
      a = normalize(abs(sens.y) > .9 ? cross(sens.xyz, vec3(1, 0, 0)) : cross(sens.xyz, vec3(0, 1, 0)));
      b = cross(sens.xyz, a);
    }
    // Il claque : presque tout de suite à sa taille, puis il traîne.
    la = ou + (a * coin.x + b * coin.y) * vie.z * (.25 + .75 * (1. - pow(reste, 4.)));
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(la, 1.);
}
