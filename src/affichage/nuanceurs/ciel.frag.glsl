// Un ciel de papier découpé : du bleu, et des nuages en deux tons cernés d'un trait.

in vec2 vEcran;

uniform mat4 uVersMonde;
uniform float uTemps;
uniform vec3 uAir;

out vec4 couleur;

float bruit(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hacher(i), hacher(i + vec2(1., 0.)), u.x), mix(hacher(i + vec2(0., 1.)), hacher(i + 1.), u.x), u.y);
}

float nuages(vec2 p, int octaves) {
  p += .55 * vec2(bruit(p * 1.3 + 4.), bruit(p * 1.3 + 19.));
  float somme = 0., force = .5;
  for (int i = 0; i < octaves; i++) {
    somme += force * bruit(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1;
    force *= .5;
  }
  return somme;
}

void main() {
  vec4 loin = uVersMonde * vec4(vEcran * 2. - 1., 1., 1.);
  vec3 vers = normalize(loin.xyz / loin.w);
  float haut = max(vers.y, 0.);

  // Le bleu se renforce vers le haut par des points, pas par un dégradé.
  vec3 pale = uAir;
  vec3 bleu = vec3(.56, .83, .92);
  vec3 teinte = mix(pale, bleu, smoothstep(.0, .22, vers.y));
  vec2 dome = vec2(atan(vers.x, vers.z), asin(clamp(vers.y, -1., 1.))) * 12.;
  float points = trame(dome, .32 * smoothstep(.12, .85, haut));
  teinte = mix(teinte, vec3(.4, .73, .88), points * step(.1, haut));

  vec2 p = vers.xz / (haut + .16) * .95 + vec2(uTemps * .006, 0.) + 2.7;
  float n = nuages(p, 5);
  float pixel = max(fwidth(n), 1e-4);
  const float seuil = .5;
  float corps = smoothstep(seuil - pixel, seuil + pixel, n) * smoothstep(.015, .05, vers.y);
  float versSoleil = nuages(p + normalize(uSoleil.xz) * .16, 4);
  float creux = smoothstep(-.012, .012, versSoleil - n + .015);
  vec3 nuage = mix(vec3(.995, .995, 1.), vec3(.8, .82, .95), creux);
  float cerne = (1. - smoothstep(1.2, 2.6, abs(n - seuil) / pixel)) * smoothstep(.03, .12, vers.y);
  teinte = mix(teinte, nuage, corps);
  teinte = mix(teinte, vec3(.45, .5, .78), cerne * .55);
  couleur = vec4(teinte, 1.);
}
