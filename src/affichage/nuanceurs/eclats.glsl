// Les lumières brèves des effets, posées sur l'image finie : la rue, le perso et les autres les reçoivent sans le savoir.

uniform vec4 uEclats[ECLATS];  // où elles sont, depuis la caméra, et jusqu'où elles portent
uniform vec3 uFeux[ECLATS];
uniform int uAllumes;

/** Ce qu'elles jettent sur ce point, en deux aplats nets. `rayon` : de la caméra à lui. */
vec3 feuSur(vec3 rayon, vec3 n) {
  vec3 somme = vec3(0.);
  for (int i = 0; i < uAllumes; i++) {
    vec3 l = uEclats[i].xyz - rayon;
    float d = length(l);
    if (d > uEclats[i].w) continue;
    float recu = (1. - d / uEclats[i].w) * smoothstep(-.15, .55, dot(n, l) / max(d, .001));
    somme += uFeux[i] * (.22 * smoothstep(.05, .1, recu) + .33 * smoothstep(.27, .31, recu) + .45 * smoothstep(.56, .6, recu));
  }
  return somme;
}

/** Leur lueur dans l'air, entre la caméra et ce qu'elle voit à cette distance. */
vec3 feuDansLAir(vec3 vers, float loin) {
  vec3 somme = vec3(0.);
  for (int i = 0; i < uAllumes; i++) {
    float b = dot(uEclats[i].xyz, vers);
    if (b < 0.) continue;
    float h = length(uEclats[i].xyz - vers * b) / uEclats[i].w;
    float devant = smoothstep(-.12, .05, (loin - b) / uEclats[i].w);
    somme += uFeux[i] * devant * pow(max(0., 1. - h * 1.9), 2.5);
  }
  return somme;
}
