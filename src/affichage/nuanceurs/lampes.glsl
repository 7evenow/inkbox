// Les lumières de la nuit, partagées par l'éclairage et par les reflets du sol mouillé.

uniform vec4 uLampes[LAMPES];     // où elles sont, et jusqu'où elles portent
uniform vec3 uCouleurs[LAMPES];
uniform vec3 uVers[LAMPES];       // vers où elles éclairent
uniform float uBrumeNuit;

float bruit(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hacher(i), hacher(i + vec2(1., 0.)), u.x), mix(hacher(i + vec2(0., 1.)), hacher(i + 1.), u.x), u.y);
}

/** Des flaques nettes, et entre elles un sol qui luit à peine : 1 dans une flaque. */
float flaques(vec2 p) {
  return smoothstep(.5, .58, bruit(p * .33) * .65 + bruit(p * 1.1 + 9.) * .35);
}

/**
 * Lit une petite image, dont l'alpha est une distance, sans mélanger ce qui est devant et derrière. Alpha rendu : 0 si rien ne va.
 * `cote` : 2 points de large, ou 3 pour adoucir son grain.
 */
vec4 agrandir(sampler2D petite, vec2 ou, float distance, int cote) {
  vec2 taille = vec2(textureSize(petite, 0));
  vec2 q = ou * taille - float(cote - 1) * .5;
  vec2 coin = floor(q), f = q - coin;
  vec4 somme = vec4(0.);
  for (int i = 0; i < cote * cote; i++) {
    vec2 k = vec2(i % cote, i / cote);
    vec4 c = textureLod(petite, (coin + k + .5) / taille, 0.);
    if (c.a <= 0.) continue;
    vec2 pres = max(1. - abs(k - f - float(cote - 2) * .5) * 2. / float(cote), 0.) + .001;
    float ecart = abs(c.a - distance) / distance;
    somme += vec4(c.rgb, 1.) * pres.x * pres.y / (.001 + ecart * ecart);
  }
  return somme.a > 0. ? vec4(somme.rgb / somme.a, 1.) : vec4(0.);
}
