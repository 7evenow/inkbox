// Ce que le tour étire : des bandes toujours tournées vers la caméra, le long du cercle que fait chaque partie d'elle.

in vec3 position_;
in vec3 sens;    // vers où elle tourne
in vec4 trait;   // de quel côté de la bande, -1 ou 1 ; de la tête, 0, à la queue, 1 ; sa graine ; sa demi-largeur, en mètres
in vec4 teinte;  // sa couleur ; 0 une bande de son corps, 1 un trait de vitesse, 2 et plus son visage ou son buste, et à quel point elle file

out vec3 vTrait;
out vec4 vTeinte;
out vec3 vVers;

void main() {
  vTrait = trait.xyz;
  vTeinte = teinte;
  vVers = cameraPosition - position_;
  vec3 cote = normalize(cross(sens, cameraPosition - position_) + vec3(1e-5));
  gl_Position = projectionMatrix * viewMatrix * vec4(position_ + cote * trait.x * trait.w, 1.);
}
