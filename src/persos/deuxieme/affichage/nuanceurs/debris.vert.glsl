// Un morceau de la ville, arraché par l'explosion. Le jeu n'en écrit que la naissance : il vole, rebondit une fois et s'arrête tout seul.

in vec3 depart;
in vec3 lancee;  // sa vitesse en partant, en m/s
in vec4 vie;     // sa naissance, sa durée, sa taille, son hasard
in float sol;    // la hauteur où il retombe

uniform float uTemps;

out vec3 vPosition;
flat out vec2 vEtat;    // son âge en secondes, et son numéro
flat out vec3 vDepart;

const float POIDS = 24.;
const float REBONDIT = .32;

float tirer(float n) {
  return fract(sin(n * 91.7 + vie.w * 511.3) * 43758.5);
}

void main() {
  float age = uTemps - vie.x;
  vEtat = vec2(age, float(gl_InstanceID % 50));
  vDepart = depart;
  if (age < 0. || age >= vie.y) {
    gl_Position = vec4(2., 2., 2., 1.);
    vPosition = vec3(0.);
    return;
  }
  // Un cube, dont chaque coin est cassé à sa façon.
  vec3 coin = sign(position);
  float n = coin.x * 1.7 + coin.y * 3.1 + coin.z * 5.3;
  vec3 p = position * (vec3(.62) + .75 * vec3(tirer(n), tirer(n + 11.), tirer(n + 23.)));
  p *= vec3(1.25, .7, .9) * vie.z * min(1., age / .05) * smoothstep(0., .18, vie.y - age);

  float haut = max(0., depart.y - sol - vie.z * .3);
  float chute = (lancee.y + sqrt(lancee.y * lancee.y + 2. * POIDS * haut)) / POIDS;
  float saute = REBONDIT * (POIDS * chute - lancee.y);
  float a = min(age, chute), b = clamp(age - chute, 0., 2. * saute / POIDS);
  vec3 la = depart + vec3(lancee.xz * (a + .45 * b), 0.).xzy;
  la.y += lancee.y * a - .5 * POIDS * a * a + saute * b - .5 * POIDS * b * b;

  vec3 axe = normalize(vec3(tirer(1.), tirer(2.), tirer(3.)) * 2. - 1. + 1e-3);
  float angle = (8. + 16. * tirer(4.)) * (a + .5 * b) + 6.28 * tirer(5.);
  p = mix(axe * dot(axe, p), p, cos(angle)) + cross(axe, p) * sin(angle);
  vPosition = la + p;
  gl_Position = projectionMatrix * viewMatrix * vec4(vPosition, 1.);
}
