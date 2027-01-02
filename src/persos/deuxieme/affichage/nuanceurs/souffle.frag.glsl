in vec2 vLa;
flat in vec3 vEtat;
flat in vec2 vSens;

out vec4 couleur;

float tirer(float n) { return fract(sin(n * 91.7 + vEtat.y * 57.3) * 4375.85); }

/** De longues aiguilles inégales, pointues vers l'extérieur, qui se vident par le milieu. */
void main() {
  float r = length(vLa), part = vEtat.x;
  float combien = mix(22., 38., vEtat.z);
  float tour = (atan(vLa.y, vLa.x) / 6.28318 + 1.) * combien, n = mod(floor(tour), combien);
  float travers = abs(fract(tour) - mix(.35, .65, tirer(n + 60.)));
  float debut = mix(.16, .42, tirer(n + 40.)), bout = mix(.5, 1., pow(tirer(n), 1.6));
  // Plus longues du côté où va le coup : un uppercut monte, un pied balaie.
  bout *= .78 + .5 * dot(vLa / max(r, .01), vSens);
  debut = mix(min(debut, bout * .6), bout, part * part);
  float la = (r - debut) / max(bout - debut, .01);
  // Une aiguille sur trois manque : sinon c'est une roue.
  if (la <= 0. || la >= 1. || tirer(n + 20.) < .3) discard;
  float large = mix(.07, .17, tirer(n + 80.)) * min(1., la * 7.) * (1. - la);
  if (travers > large) discard;
  // Blanc, comme un trait de vitesse : l'orange est à ses explosions.
  couleur = vec4(1., .99, .97, .9 * (1. - part * part));
}
