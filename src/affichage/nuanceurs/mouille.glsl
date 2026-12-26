// La nuit dans la composition : le sol mouillé reflète la rue, les néons débordent, et il pleut.

uniform sampler2D uLueur;
uniform sampler2D uLueurLarge;
uniform mat4 uVersEcran;      // de la ville à l'écran
uniform vec3 uOeil;
uniform float uTemps;
uniform float uNuit;
uniform float uReflets;
uniform float uPluie;

vec3 mondeDe(vec2 ecran, float profondeur) {
  float z = uPlans.x * uPlans.y / (uPlans.y - profondeur * (uPlans.y - uPlans.x));
  vec4 fond = uVersMonde * vec4(ecran * 2. - 1., 1., 1.);
  return uOeil + fond.xyz / fond.w * (z / uPlans.y);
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

vec3 mouiller(vec3 lumiere, vec3 n, vec3 p, float distance) {
  // Des flaques nettes, et entre elles un sol qui luit à peine.
  float creux = bruit(p.xz * .33) * .65 + bruit(p.xz * 1.1 + 9.) * .35;
  float flaque = smoothstep(.5, .58, creux);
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
    vec4 vu = suivre(p + n * .03, r, tirage);
    reflet += mix(neonsVus(p, r) + uAirNuit * .8, vu.rgb, vu.a) * .5;
  }
  float rasant = pow(1. - clamp(-v.y, 0., 1.), 4.);
  float part = mix(.26 + .5 * rasant, .5 + .45 * rasant, flaque) * uReflets * uNuit;
  return lumiere * (1. - .45 * uNuit * mix(.5, 1., flaque)) + reflet * part;
}

/** Trois rideaux de traits obliques, de plus en plus loin. */
float pluie(float distance) {
  vec3 v = normalize(mondeDe(vEcran, 0.9999) - uOeil);
  float tour = atan(v.x, v.z), haut = v.y / max(length(v.xz), .2);
  float somme = 0.;
  for (int i = 0; i < 3; i++) {
    float fond = 3. + float(i) * 5.;
    if (distance < fond) break;
    vec2 q = vec2((tour + haut * .05) * (30. + float(i) * 26.), haut * fond * .34 + uTemps * (5.2 - float(i) * .5));
    float colonne = floor(q.x);
    q.y += hacher(vec2(colonne, float(i) * 9.)) * 13.;
    float la = step(.62, hacher(vec2(colonne, floor(q.y) + float(i) * 37.)));
    vec2 f = fract(q);
    float fin = .055 + .02 * float(i);
    somme += la * smoothstep(fin, 0., abs(f.x - .5)) * smoothstep(0., .1, f.y) * smoothstep(.62, .3, f.y) * (.5 - .11 * float(i));
  }
  return somme * smoothstep(1.7, .7, abs(haut));
}

/** De la lumière à la couleur : les plus fortes tirent vers le blanc au lieu d'être coupées. */
vec3 developper(vec3 lumiere) {
  return sqrt(clamp(1. - exp(-lumiere * EXPOSITION), 0., 1.));
}
