in vec2 vEcran;
out vec4 sortie;
uniform sampler2D uImage;
uniform vec2 uPas;
uniform float uTri;
// À 2, pour le débordement des sources : seules les vraies, pas les contre-jours ni la lueur de l'enseigne.
vec3 lire(vec2 p) { vec4 c = textureLod(uImage, p, 0.); return uTri > 1.5 ? c.rgb * smoothstep(.32, .45, c.a) : uTri > .5 ? c.rgb * c.a : c.rgb; }
void main() {
  vec3 s = lire(vEcran) * .227;
  s += (lire(vEcran + uPas * 1.385) + lire(vEcran - uPas * 1.385)) * .316;
  s += (lire(vEcran + uPas * 3.231) + lire(vEcran - uPas * 3.231)) * .0703;
  sortie = vec4(s, 1.);
}
