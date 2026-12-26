// Une boule de feu, de sa naissance à sa dernière fumée. Partagé par sa forme, ses couleurs et son trait.

float alea(vec3 p) {
  p = fract(p * .1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float volume(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(mix(alea(i), alea(i + vec3(1, 0, 0)), f.x), mix(alea(i + vec3(0, 1, 0)), alea(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(alea(i + vec3(0, 0, 1)), alea(i + vec3(1, 0, 1)), f.x), mix(alea(i + vec3(0, 1, 1)), alea(i + 1.), f.x), f.y), f.z);
}
