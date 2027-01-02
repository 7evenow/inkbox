// Une copie du membre : un aplat, qui s'en va en bandes nettes.

in float vHaut;

uniform float uPart;   // ce qu'il en reste, de 1 à 0
uniform vec3 uTeinte;

out vec4 couleur;

bool absente() { return fract(vHaut * 11.) > uPart * 1.5; }
