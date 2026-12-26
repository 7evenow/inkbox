// L'éclat des néons déborde autour d'eux : on garde ce qui est très lumineux, puis on l'étale.

in vec2 vEcran;

uniform sampler2D uImage;
uniform vec2 uPas;       // d'un point lu au suivant, en part de l'image
uniform float uSeuil;    // en dessous, rien ne déborde. À 0, on ne fait qu'étaler.

out vec4 couleur;

vec3 lire(vec2 p) {
  vec3 c = textureLod(uImage, p, 0.).rgb;
  float fort = max(c.r, max(c.g, c.b));
  return min(c * smoothstep(uSeuil * .7, uSeuil * 1.5 + .0001, fort + step(uSeuil, 0.)), vec3(6.));
}

void main() {
  vec3 somme = lire(vEcran) * .227;
  somme += (lire(vEcran + uPas * 1.385) + lire(vEcran - uPas * 1.385)) * .316;
  somme += (lire(vEcran + uPas * 3.231) + lire(vEcran - uPas * 3.231)) * .0703;
  couleur = vec4(somme, 1.);
}
