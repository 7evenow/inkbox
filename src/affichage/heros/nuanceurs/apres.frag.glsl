// Ce qui se pose sur l'image My Hero finie : le halo de ce qui brille, la profondeur de champ (pendant les scènes), le
// brouillard au ras du sol, le débordement des sources, le tone mapping, la lumière dorée du soir et l'étalonnage.

in vec2 vEcran;
out vec4 sortie;
uniform sampler2D uImage, uHalo1, uHalo2, uHalo3, uProf, uDebord1, uDebord2, uNet1, uNet2;
uniform mat4 uInvVP;
uniform vec3 uOeil;
uniform vec2 uPlans;
uniform float uNuitApres, uDore, uTemps, uLeger, uSol;
uniform float uTone, uEtalonne, uDebord, uBrume, uNet, uFoyer;
uniform float uToneForce, uToneSeuil, uToneExpo, uEtChaud, uEtSatu, uEtContr, uDebordForce;
uniform float uBrumeDens, uBrumeHaut, uBrumeDe, uNetZone;

/** De 0 (net) à 1 : de combien un point est flou quand l'objectif fait le point sur le perso. */
float flouEn(vec2 uv) {
  float d = textureLod(uProf, uv, 0.).r, dist = uPlans.x * uPlans.y / (uPlans.y - d * (uPlans.y - uPlans.x));
  return clamp(abs(dist - uFoyer) / (uFoyer * 1.7) - uNetZone, 0., 1.);
}
/**
 * Profondeur de champ : ce qui est loin du perso, devant ou derrière, se fond dans deux images floutées en continu (un peu,
 * puis beaucoup). Ce qui est net n'y pèse presque rien : le perso ne bave pas sur le fond.
 */
vec3 objectif(vec3 c) {
  float ici = flouEn(vEcran);
  if (ici < .005) return c;
  vec3 brut = textureLod(uImage, vEcran, 0.).rgb;
  vec4 a = textureLod(uNet1, vEcran, 0.), b = textureLod(uNet2, vEcran, 0.);
  vec3 peu = a.rgb / max(a.a, 1e-4), tres = b.rgb / max(b.a, 1e-4);
  vec3 flou = ici < .5 ? mix(brut, peu, ici * 2.) : mix(peu, tres, ici * 2. - 1.);
  return flou + (c - brut);
}
float grainAir(vec3 p) { return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.5); }
float bouffee(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(mix(grainAir(i), grainAir(i + vec3(1, 0, 0)), f.x), mix(grainAir(i + vec3(0, 1, 0)), grainAir(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(grainAir(i + vec3(0, 0, 1)), grainAir(i + vec3(1, 0, 1)), f.x), mix(grainAir(i + vec3(0, 1, 1)), grainAir(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
/** Brouillard en volume : une nappe qui traîne au ras du sol où l'on se tient, et dérive. Le voile du lointain s'arrête à 48 m :
 * au-delà, les façades de la ville doivent garder leurs textures. */
vec3 brumer(vec3 c) {
  float d = textureLod(uProf, vEcran, 0.).r;
  vec4 w = uInvVP * vec4(vEcran * 2. - 1., min(d, .99999) * 2. - 1., 1.);
  vec3 v = w.xyz / w.w - uOeil;
  float loin = length(v);
  v /= loin;
  int n = uLeger > .5 ? 12 : 24;
  float nuit = uNuitApres, bout = min(loin, 48.), debut = min(uBrumeDe, bout), pas = (bout - debut) / float(n), epais = 0.;
  for (int i = 0; i < n; i++) {
    vec3 q = uOeil + v * (debut + (float(i) + .5) * pas);
    float nappe = exp(-max(q.y - uSol, 0.) / (.95 * uBrumeHaut));
    if (nappe > .02) epais += nappe * smoothstep(.38, .68, bouffee(q * vec3(.55, 1.3, .55) + vec3(uTemps * .22, 0., uTemps * .1))) * pas;
  }
  float voile = 1. - exp(-(epais * mix(.11, .07, nuit) + clamp(loin - debut, 0., 48.) * mix(.006, .004, nuit) * step(d, .99999)) * uBrumeDens);
  return mix(c, mix(vec3(.76, .84, .99), vec3(.2, .21, .44), nuit), voile * .85);
}

/** Tone mapping : sous le seuil rien ne bouge, au-dessus les très clairs sont repliés au lieu d'être coupés au blanc. */
vec3 courbe(vec3 c) {
  vec3 e = c * uToneExpo;
  float m = max(e.r, max(e.g, e.b)), reste = 1. - uToneSeuil;
  if (m > uToneSeuil) e *= (uToneSeuil + reste * (1. - exp(-(m - uToneSeuil) / reste))) / m;
  return mix(c, e, uToneForce);
}
/** Étalonnage : ombres froides, lumières chaudes, un peu plus de contraste et de couleur. Un noir reste noir. */
vec3 etalonner(vec3 c) {
  float l = dot(c, vec3(.299, .587, .114));
  c = mix(vec3(l), c, uEtSatu);
  vec3 ombres = mix(vec3(.9, .97, 1.1), vec3(.92, 1.01, 1.04), uNuitApres), clairs = mix(vec3(1.04, .995, .93), vec3(1.1, .99, .88), uNuitApres);
  c *= mix(vec3(1.), mix(ombres, clairs, smoothstep(.15, .75, l)), uEtChaud);
  c = clamp(c, 0., 1.);
  return clamp(mix(c, c * c * (3. - 2. * c), uEtContr), 0., 1.);
}
/** La lumière rasante du matin et du soir : dorée, et un ciel chaud à l'horizon. */
vec3 heure(vec3 c) {
  if (uDore <= 0.) return c;
  if (textureLod(uProf, vEcran, 0.).r >= 1.) {
    vec4 w = uInvVP * vec4(vEcran * 2. - 1., .99999 * 2. - 1., 1.);
    float h = max(normalize(w.xyz / w.w - uOeil).y, 0.);
    vec3 soir = mix(vec3(1., .6, .34), vec3(.5, .4, .72), smoothstep(0., .4, h));
    return mix(c, soir * mix(.7, 1.3, dot(c, vec3(.299, .587, .114))), uDore * mix(.8, .45, smoothstep(.2, .8, h)));
  }
  return c * mix(vec3(1.), vec3(1.12, .84, .66), uDore);
}

void main() {
  vec3 c = textureLod(uImage, vEcran, 0.).rgb;
  c += textureLod(uHalo1, vEcran, 0.).rgb * .75 + textureLod(uHalo2, vEcran, 0.).rgb * 1.05;
  // La lueur se pose sur le perso et le décor proches : multipliée, un noir reste noir.
  vec3 large = textureLod(uHalo3, vEcran, 0.).rgb;
  c += c * large * .7 + large * .08 * (1. - uNuitApres);
  if (uNet > .5) c = objectif(c);
  if (uBrume > .5) c = brumer(c);
  // Le débordement des vraies sources : serré, puis large.
  if (uDebord > .5) c += clamp((textureLod(uDebord1, vEcran, 0.).rgb * .55 + textureLod(uDebord2, vEcran, 0.).rgb * .8) * uDebordForce, 0., 1.) * (1. - clamp(c, 0., 1.));
  if (uTone > .5) c = courbe(c);
  c = clamp(heure(clamp(c, 0., 1.)), 0., 1.);
  if (uEtalonne > .5) c = etalonner(c);
  sortie = vec4(c, 1.);
}
