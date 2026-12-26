// Ce que le sol mouillé reflète, en petit : un point sur deux dans chaque sens suffit à un reflet.
// La composition le remet à la taille de l'image, sans déborder sur ce qui est devant.

in vec2 vEcran;

uniform sampler2D uCouleur;
uniform sampler2D uEncre;
uniform sampler2D uProfondeur;
uniform vec2 uPlans;
uniform mat4 uVersMonde;
uniform vec3 uOeil;
uniform vec3 uAirNuit;
uniform mat4 uVersEcran;      // de la ville à l'écran
uniform float uTemps;
uniform float uPluie;

out vec4 couleur;             // l'alpha : à quelle distance est ce sol. 0 : pas de sol ici

vec3 normale(vec2 plat) {
  vec2 p = plat * 2. - 1.;
  vec3 n = vec3(p, 1. - abs(p.x) - abs(p.y));
  float t = max(-n.z, 0.);
  n.xy -= t * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.);
  return normalize(n);
}

float distanceDe(float profondeur) {
  return uPlans.x * uPlans.y / (uPlans.y - profondeur * (uPlans.y - uPlans.x));
}

/** Les ronds que font les gouttes dans une flaque. */
vec2 ronds(vec2 p) {
  vec2 pente = vec2(0.);
  for (int k = 0; k < 2; k++) {
    vec2 q = p * (1.6 + float(k) * .9) + float(k) * 17.3;
    vec2 place = floor(q);
    float t = uTemps * 1.3 + hacher(place + 3.) * 7.;
    vec2 centre = vec2(hacher(place + floor(t)), hacher(place + 41. + floor(t))) * .6 + .2;
    vec2 d = fract(q) - centre;
    float r = length(d), large = fract(t) * .5;
    pente += d / max(r, .01) * sin((r - large) * 60.) * smoothstep(.07, .0, abs(r - large)) * (1. - fract(t));
  }
  return pente;
}

/** Suit un rayon dans l'image, jusqu'à ce qu'il passe derrière quelque chose. Alpha : 1 s'il a trouvé. */
vec4 suivre(vec3 p, vec3 r, float hasard) {
  float pas = .22, loin = pas * (.4 + hasard);
  vec3 trouve = vec3(0.);
  for (int i = 0; i < 26; i++) {
    vec4 q = uVersEcran * vec4(p + r * loin, 1.);
    if (q.w <= 0.) break;
    vec2 e = q.xy / q.w * .5 + .5;
    if (e.x < 0. || e.x > 1. || e.y > 1. || e.y < 0.) break;
    float la = distanceDe(textureLod(uProfondeur, e, 0.).r);
    float ecart = q.w - la;
    if (ecart > 0. && ecart < pas * 1.6 + .25) {
      // Entre ce pas et le précédent, on cherche le bord exact.
      float a = loin - pas, b = loin;
      for (int k = 0; k < 4; k++) {
        float m = (a + b) * .5;
        q = uVersEcran * vec4(p + r * m, 1.);
        e = q.xy / q.w * .5 + .5;
        if (q.w > distanceDe(textureLod(uProfondeur, e, 0.).r)) b = m; else a = m;
      }
      vec2 marge = smoothstep(vec2(0.), vec2(.06), e) * smoothstep(vec2(0.), vec2(.06), 1. - e);
      return vec4(min(textureLod(uCouleur, e, 0.).rgb, vec3(4.)), marge.x * marge.y);
    }
    pas *= 1.17;
    loin += pas;
  }
  return vec4(0.);
}

/** Ce que le rayon voit des néons quand ils sont hors de l'image. */
vec3 neonsVus(vec3 p, vec3 r) {
  vec3 somme = vec3(0.);
  for (int i = 0; i < LAMPES; i++) {
    if (uLampes[i].w <= 0.) continue;
    vec3 l = uLampes[i].xyz - p;
    float b = dot(l, r);
    if (b <= 0. || b > 45.) continue;
    // Un reflet mouillé s'étire vers celui qui regarde.
    vec3 ecart = l - r * b;
    vec3 travers = normalize(vec3(r.z, 0., -r.x));
    float large = dot(ecart, travers);
    float haut = dot(ecart, ecart) - large * large;
    somme += uCouleurs[i] * exp(-large * large * 1.6 - haut * .09) * smoothstep(-.1, .3, dot(-l, uVers[i]));
  }
  return somme * .8;
}

void main() {
  couleur = vec4(0.);
  vec4 encre = textureLod(uEncre, vEcran, 0.);
  if (encre.w * 255. > 199.5 || normale(encre.xy).y < .9) return;
  float profondeur = textureLod(uProfondeur, vEcran, 0.).r;
  if (profondeur >= 1.) return;
  float distance = distanceDe(profondeur);
  vec4 fond = uVersMonde * vec4(vEcran * 2. - 1., 1., 1.);
  vec3 p = uOeil + fond.xyz / fond.w * (distance / uPlans.y);
  // Sous terre, le sol est sec.
  if (p.y < -.9) return;
  float flaque = flaques(p.xz);
  float grain = 1. - flaque;
  vec3 v = normalize(p - uOeil);
  vec2 rides = ronds(p.xz) * .05 * uPluie * flaque * smoothstep(26., 8., distance);
  rides += (vec2(bruit(p.xz * 5.), bruit(p.xz * 5. + 31.)) - .5) * .035 * grain;
  // Sur le bitume rugueux, le reflet s'étale : on suit deux rayons un peu écartés.
  vec3 reflet = vec3(0.);
  vec2 devant = normalize(v.xz);
  float tirage = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  for (int k = 0; k < 2; k++) {
    float a = (fract(tirage + float(k) * .5) - .5) * grain;
    vec2 penche = rides + devant * a * .13 + vec2(devant.y, -devant.x) * (fract(a * 7.31) - .5) * .018 * grain;
    vec3 r = reflect(v, normalize(vec3(penche.x, 1., penche.y)));
    r.y = max(r.y, .02);
    vec4 vu = suivre(p + vec3(0., .03, 0.), r, tirage);
    reflet += vu.rgb * vu.a * .5;
    if (vu.a < .99) reflet += (neonsVus(p, r) + uAirNuit * .8) * (1. - vu.a) * .5;
  }
  couleur = vec4(reflet, distance);
}
