// L'éclat sec d'un coup qui porte. Le jeu n'en écrit que la naissance.

in vec2 coin;
in vec3 ou;
in vec4 sens;     // le sens du coup, et son hasard
in vec4 vie;      // sa naissance, sa durée, sa taille en mètres, et 1 sur une garde

uniform float uTemps;

out vec2 vLa;
flat out vec4 vEtat;   // de 0 à 1, son hasard, 1 sur une garde, et l'angle du coup dans l'image

void main() {
  float part = (uTemps - vie.x) / vie.y;
  // Plus large que lui : ses lambeaux partent au-delà.
  vLa = coin * 1.3;
  // Son hasard change à chaque dessin : il crépite comme les étoiles.
  vEtat = vec4(part, fract(sens.w + floor(max(uTemps - vie.x, 0.) * 15.) * .618), vie.w, 0.);
  if (part < 0. || part >= 1.) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  vec3 droite = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 haut = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vEtat.w = atan(dot(sens.xyz, haut) + .02, dot(sens.xyz, droite));
  // Déjà grand dès sa première image, il s'ouvre à peine plus.
  float taille = vie.z * 1.5 * (.8 + .35 * sqrt(part));
  vec3 la = ou + (droite * vLa.x + haut * vLa.y) * taille;
  gl_Position = projectionMatrix * viewMatrix * vec4(la, 1.);
  // Devant les deux corps : vue de dos, elle cacherait ce qu'elle frappe.
  vec3 oeil = cameraPosition - ou;
  vec4 devant = projectionMatrix * viewMatrix * vec4(la + normalize(oeil) * min(.8, length(oeil) * .3), 1.);
  gl_Position.z = devant.z / devant.w * gl_Position.w;
}
