in vec2 vLa;
flat in vec2 vSorte;

out vec4 couleur;

void main() {
  // Effilé vers sa queue, pointu devant.
  float large = vLa.x < .8 ? vLa.x / .8 : (1. - vLa.x) / .2;
  float y = abs(vLa.y) / max(large, 1e-3);
  if (y > 1.) discard;
  if (vSorte.x > .5) couleur = vec4(y < .5 ? vec3(.82, .76, .7) : vec3(.6, .53, .52), .85 * smoothstep(0., .2, vSorte.y));
  else couleur = vec4(y < .4 ? vec3(1., .99, .92) : y < .74 ? vec3(1., .84, .24) : vec3(1., .5, .06), 1.);
}
