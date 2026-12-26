// L'eau qui jaillit sous ses pas. Elle attrape la lumière : l'alpha dit de combien elle brille la nuit (1 : rien).
in float vClarte;
out vec4 couleur;

void main() {
  couleur = vec4(mix(vec3(.42, .5, .74), vec3(.93, .97, 1.), vClarte), .8);
}
