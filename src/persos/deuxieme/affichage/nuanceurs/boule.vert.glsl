// Une boule de matière brûlante : l'explosion la projette, elle s'étire, gonfle d'un coup, puis ralentit.

in vec3 depart;
in vec3 jet;    // jusqu'où elle va, depuis là
in vec3 elan;   // de combien elle l'accompagne, en m/s
in vec4 vie;    // sa naissance, sa durée, son rayon, son hasard
in float portee;  // jusqu'où va toute l'explosion

uniform float uTemps;

out vec3 vLocal;        // où l'on est sur elle, de longueur 1
out vec3 vNormale;
out vec3 vVersOeil;
out float vDevant;      // 1 du côté où elle va, -1 derrière elle
flat out vec3 vEtat;    // son âge, de 0 à 1, son hasard, son numéro
flat out vec4 vFoyer;   // d'où est partie l'explosion, et jusqu'où elle va

vec3 axe;
float rayon, etire;

/** Sa surface : bosselée, avec une queue effilée tant qu'elle file. */
vec3 surface(vec3 d) {
  vec3 q = d + vie.w * 40.;
  float r = rayon * (.62 + .5 * grain(q * 1.5) + .3 * grain(q * 3.4));
  float le = dot(d, axe);
  float fin = le < 0. ? 1. / (1. + etire * 1.6 * le * le) : 1.;
  return (d - axe * le) * r * fin + axe * le * r * (1. + etire * (le < 0. ? 2.2 : .35));
}

void main() {
  float age = uTemps - vie.x;
  float part = age / vie.y;
  vEtat = vec3(part, vie.w, float(gl_InstanceID % 97));
  if (part < 0. || part >= 1.) {
    gl_Position = vec4(2., 2., 2., 1.);
    return;
  }
  vFoyer = vec4(depart + elan * age, portee);
  float loin = length(jet);
  axe = loin > .001 ? jet / loin : vec3(0., 1., 0.);
  float reste = 1. - part;
  vec3 la = depart + jet * (1. - reste * reste * reste * reste) + elan * age;
  float vite = 4. * reste * reste * reste * loin / vie.y;
  etire = min(2.2, vite * (vie.z < .24 ? .06 : .03));
  rayon = vie.z * min(1., part / .16) * (1. - .3 * part);
  rayon *= smoothstep(.6, 2.8, distance(la, cameraPosition));

  vec3 d = position;
  vec3 a = normalize(abs(d.y) > .9 ? cross(d, vec3(1, 0, 0)) : cross(d, vec3(0, 1, 0))), b = cross(d, a);
  vec3 p = surface(d);
  vNormale = cross(surface(normalize(d + a * .06)) - p, surface(normalize(d + b * .06)) - p);
  vLocal = d;
  vDevant = dot(d, axe);
  p += la;
  vVersOeil = cameraPosition - p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}
