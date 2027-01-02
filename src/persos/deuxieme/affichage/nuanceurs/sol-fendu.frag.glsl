in vec3 vPosition;
flat in vec3 vEtat;
in float vTravers;

out vec4 couleur;

// Le dessus reste du bitume ; la cassure montre le béton clair, comme les débris.
const vec3 BITUME = vec3(.44, .415, .51), A_L_OMBRE = vec3(.32, .295, .43), CASSURE = vec3(.74, .7, .82), OMBRE = vec3(.42, .37, .56), FOND = vec3(.085, .065, .13);

void main() {
  if (vEtat.x > .5) {
    // Une fente, c'est de l'encre. Un instant, ce qu'elle a lâché brûle encore au fond.
    float chaud = vEtat.y;
    float coeur = abs(vTravers) / max(.62 * chaud, 1e-3);
    vec3 braise = coeur < .5 ? vec3(1., .95, .7) : vec3(1., .6, .12);
    bool luit = chaud > 0. && coeur < 1.;
    couleur = vec4(luit ? braise : FOND, 1.);
    if (luit) lueur = braise * .5 * chaud;
    return;
  }
  vec3 n = normalize(cross(dFdx(vPosition), dFdy(vPosition)));
  if (dot(n, cameraPosition - vPosition) < 0.) n = -n;
  if (n.y > .6) {
    float ton = .96 + .2 * fract(vEtat.z * .618);
    couleur = vec4(BITUME * ton, 1.);
    aLOmbre = A_L_OMBRE * ton;
  } else {
    couleur = vec4(dot(n.xz, vec2(.6, .8)) > -.2 ? CASSURE : OMBRE, 1.);
    aLOmbre = couleur.rgb * vec3(.62, .6, .72);
  }
}
