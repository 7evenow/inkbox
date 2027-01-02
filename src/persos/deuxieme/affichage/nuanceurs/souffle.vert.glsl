// Le souffle d'un coup, toujours tourné vers la caméra. Le jeu n'en écrit que la naissance.

in vec2 coin;
in vec4 ou;       // où ça touche, et son hasard
in vec4 vie;      // sa naissance, sa durée, son rayon en mètres, et son poids, de 0 à 1
in vec3 sens;     // où va le coup

uniform float uTemps;

out vec2 vLa;
flat out vec3 vEtat;   // son âge, de 0 à 1, son hasard, son poids
flat out vec2 vSens;   // où va le coup, dans l'image

void main() {
  float part = (uTemps - vie.x) / vie.y;
  vLa = coin;
  vEtat = vec3(part, fract(ou.w + floor(max(uTemps - vie.x, 0.) * 24.) * .618), vie.w);
  if (part < 0. || part >= 1.) {
    vSens = vec2(0.);
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  vec3 droite = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 haut = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vSens = vec2(dot(sens, droite), dot(sens, haut)) / max(length(sens), .01);
  vec3 la = ou.xyz + (droite * coin.x + haut * coin.y) * vie.z * (.85 + .25 * sqrt(part));
  gl_Position = projectionMatrix * viewMatrix * vec4(la, 1.);
  // Devant les murs et le sol, mais derrière eux deux : ils s'y découpent.
  vec3 vers = normalize(cameraPosition - ou.xyz);
  vec4 fond = projectionMatrix * viewMatrix * vec4(ou.xyz - vers * .55, 1.);
  gl_Position.z = fond.z / fond.w * gl_Position.w;
}
