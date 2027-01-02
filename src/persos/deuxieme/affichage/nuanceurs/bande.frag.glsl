void main() {
  int quoi = bande();
  if (quoi == 0) discard;
  // Comme un membre qui file : ce qui est clair est de la lumière, sinon la nuit on ne verrait rien tourner.
  // Son visage et ses cheveux gardent leurs vraies couleurs : ils ne brillent pas.
  vec3 teinte = quoi == 3 ? vTeinte.rgb * .78 : vTeinte.rgb;
  if (vTeinte.a > 1.5) {
    aLOmbre = teinte * vec3(.83, .76, .7);
    // Sa peau, famille 1, ou ses cheveux, famille 2 : le look les éclaire comme les vrais (heros/partage.js).
    nature = vec4(vTeinte.r < .8 ? 1. : 2., .3, 0., 0.);
  }
  couleur = quoi == 2 ? vec4(1., .97, .88, .65) : vec4(teinte, vTeinte.a < 1.5 && dot(vTeinte.rgb, vec3(.33)) > .4 ? .65 : 1.);
}
