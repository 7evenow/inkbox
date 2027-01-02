in vec2 vLa;
flat in vec3 vEtat;

out vec4 couleur;

float tirer(float n) { return fract(sin(n * 91.7 + vEtat.y * 57.3) * 4375.85); }

// Un coup, pas une explosion : du blanc, rien de chaud, et rien qui ait l'air d'un objet. Sur une garde, plus froid : il n'est pas passé.
void main() {
  float part = vEtat.x, r = length(vLa), force = 0.;
#ifdef ANNEAU
  // L'air chassé : un bord net dehors, qui se fond dedans, et qui se déchire en s'ouvrant.
  float tour = (atan(vLa.y, vLa.x) / 6.28318 + 1.) * 26., n = floor(tour), entre = smoothstep(0., 1., fract(tour));
  float reste = mix(tirer(mod(n, 26.)), tirer(mod(n + 1., 26.)), entre);
  float dedans = mix(.76, .935, sqrt(part)) + .03 * reste;
  force = smoothstep(dedans, .97, r) * step(r, .98) * smoothstep(part * .95 - .3, part * .95 + .05, reste) * (1. - part) * .6;
#else
  // L'éclair du contact, deux ou trois images.
  force = pow(max(0., 1. - r / .42), 1.4) * (1. - smoothstep(.06, .3, part)) * 1.3;
  // Des traits fins comme des cheveux, qui filent loin du contact.
  for (float i = 0.; i < 11.; i++) {
    float angle = (i + tirer(i)) / 11. * 6.28318;
    vec2 vers = vec2(cos(angle), sin(angle));
    float loin = dot(vLa, vers), debut = mix(.14, .4, tirer(i + 20.)) + .55 * part;
    float la = (loin - debut) / (mix(.2, .6, tirer(i + 40.)) * (1. - .8 * part));
    if (la > 0. && la < 1. && abs(vLa.x * vers.y - vLa.y * vers.x) < mix(.007, .015, tirer(i + 60.)) * sin(3.1416 * la)) force = 1.;
  }
#endif
  if (force < .01) discard;
  couleur = vec4(vEtat.z > .5 ? vec3(.62, .7, 1.) : vec3(1., .99, .97), min(force, 1.));
}
