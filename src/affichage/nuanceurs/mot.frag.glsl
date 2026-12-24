// Un mot de manga : le corps des lettres, leur contour, et leur relief. Un canal de l'image pour chacun.
in vec2 vImage;

uniform sampler2D uMot;
uniform vec3 uCorps;
uniform vec3 uContour;
uniform vec3 uRelief;

out vec4 couleur;

void main() {
  vec3 m = texture(uMot, vImage).rgb;
  if (max(m.r, max(m.g, m.b)) < .5) discard;
  vec3 teinte = mix(uRelief, uContour, smoothstep(.35, .65, m.g));
  couleur = vec4(mix(teinte, uCorps, smoothstep(.35, .65, m.r)), 1.);
}
