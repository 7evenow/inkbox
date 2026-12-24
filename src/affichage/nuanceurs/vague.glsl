// De l'encre posée au pinceau : de longs coups qui se tordent, secs sur les bords, puis des éclaboussures.

in vec3 vTrait;
flat in float vVoile;

uniform float uImage;  // le dessin change douze fois par seconde, comme animé à la main
uniform float uForce;
uniform float uNez;    // le chemin parcouru par le bout de son nez

float hacherTrait(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float grainTrait(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hacherTrait(i), hacherTrait(i + vec2(1, 0)), f.x), mix(hacherTrait(i + vec2(0, 1)), hacherTrait(i + vec2(1, 1)), f.x), f.y);
}

/** Son corps : tout en encre, parcouru de coups de pinceau, avec deux yeux en pointe. `u` : 0 sur l'échine, .5 dessous. */
int peindreLeCorps(float x, float u, float cote, float age) {
  float l = uNez - vTrait.x;
  float s = (l - .26) / .62;
  if (s > 0. && s < 1.) {
    float milieu = mix(.25, .06, pow(s, .8)), epais = .09 * pow(s, .3) * pow(1. - s, 1.15);
    float d = abs(u - milieu) / max(epais, 1e-3);
    if (d < 1.) return 2;
    if (d < 1.5) return 1;
  }
  if (uForce * (1.25 - smoothstep(.45, 1., age)) < grainTrait(vec2(x * 1.6, u * 26. + cote)) * .75 + .3) return 0;
  float tord = grainTrait(vec2(x * .7, u * 3. + cote)) - .5;
  float v = u * 2. + tord * .55 + cote * .13;
  float n = v * 6., rang = floor(n);
  float large = grainTrait(vec2(x * 1.1 + rang * 7.3, rang)) - .42;
  float bord = abs(fract(n) - .5) + (grainTrait(vec2(x * 5., n * 5. + uImage)) - .5) * .12;
  if (l > .25 && bord < large * .5) return mod(rang, 3.) == 1. ? 3 : 2;
  return 1;
}

/** 0 : rien, 1 : encre, 2 : papier, 3 : violet. */
int peindre() {
  float x = vTrait.x + vVoile * 17., u = vTrait.y, age = vTrait.z;
  if (vVoile > 7.5) return peindreLeCorps(x, u > 1.5 ? u - 2. : u, u > 1.5 ? 2. : 0., age);
  float tord = grainTrait(vec2(x * .42, u * 1.3 + vVoile * 5.)) - .5;
  float boucle = grainTrait(vec2(x * .9 + 40., u * 2.6)) - .5;
  float v = u + tord * .75 + boucle * .22;
  // La crête est déchirée. Elle retombe et sèche avec l'âge.
  float crete = 1. - smoothstep(.45, .98, u + (grainTrait(vec2(x * 2.2 + uImage * 3.1, 2.)) - .5) * .7);
  float plein = uForce * crete * (1. - smoothstep(.5, 1., age)) * (.55 + .45 * smoothstep(0., .12, age));
  float coup = grainTrait(vec2(x * .55, v * 7.)) * .65 + grainTrait(vec2(x * 1.3 + 9., v * 17.)) * .35;
  float poil = grainTrait(vec2(x * 2.4, v * (vVoile > 3.5 ? 26. : 64.) + uImage)) * .22;
  float reste = plein * 1.02 - coup - poil * (1.3 - plein);
  if (reste > .16) {
    float filet = abs(fract(v * 3.2 + boucle * .5) - .5);
    if (filet < .035 + .05 * grainTrait(vec2(x * 1.6, 7.)) - .035) return 2;
    if (reste > .3 && abs(fract(v * 1.6 + .3) - .5) < .045) return 3;
  }
  if (reste > 0.) return 1;
  // Des gouttes projetées, autour de la crête.
  vec2 g = vec2(x * 3.4, u * 5.), c = floor(g);
  float tirage = hacherTrait(c + floor(uImage / 3.));
  vec2 ou = .3 + .4 * vec2(hacherTrait(c + 3.), hacherTrait(c + 8.));
  float rayon = (tirage - .72) * 1.1 * uForce * (1. - age);
  return u > .3 && length(fract(g) - ou) < rayon ? 1 : 0;
}
