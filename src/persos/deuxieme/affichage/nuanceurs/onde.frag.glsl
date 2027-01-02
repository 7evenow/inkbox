in vec2 vLa;
flat in vec4 vEtat;

out vec4 couleur;

const vec3 BLANC = vec3(1., .99, .96), VAPEUR = vec3(.8, .78, .78), OMBRE = vec3(.5, .47, .5), VIF = vec3(1., .86, .36);

void main() {
  float part = vEtat.x, graine = vEtat.y * 90.;
  if (vEtat.z > 1.5) {
    // x : de sa queue (0) à sa pointe (1). Un fil dense et clair, et l'air qui s'ouvre en V devant lui.
    float x = vLa.x * .5 + .5, y = abs(vLa.y);
    float fil = .17 * pow(x, 1.6) * smoothstep(1., .9, x) * (1. + 2. * vEtat.w);
    float pli = 1. - x - .62 * y * y;
    float bord = .012 + .03 * (1. - y);
    if (y < fil) couleur = vec4(y < fil * .6 ? BLANC : VIF, 1.);
    else if (pli > 0. && pli < bord) couleur = vec4(BLANC, .95 * (1. - y));
    else discard;
    return;
  }
  float angle = atan(vLa.y, vLa.x);
  // Ni rond ni entier : des arcs arrachés, plus épais par endroits, qui se rompent en s'ouvrant.
  float r = length(vLa) * (1.05 + .03 * sin(angle * 3. + graine) + .02 * sin(angle * 7. - graine * 2.3));
  if (r > 1.) discard;
  float plein = .5 + .3 * sin(angle * 2. + graine * 1.3) + .28 * sin(angle * 3. - graine * .7) + .12 * sin(angle * 11. + graine);
  float coupe = smoothstep(.1, .34, plein - .1 - .55 * part);
  float large = (.3 * (1. - part) * (1. - part) + .02 + .03 * vEtat.w) * coupe;
  if (vEtat.z > .5) large *= .5;
  float dedans = large < .004 ? 9. : (1. - r) / large;
  float opaque = 1. - smoothstep(.55, 1., part);
  if (dedans > 1.) {
    // Le dôme voile à peine ce qu'il y a derrière lui.
    if (vEtat.z < .5) discard;
    couleur = vec4(BLANC, .16 * r * r * r * (1. - part));
    return;
  }
  couleur = vec4(dedans < .16 ? OMBRE : dedans < .6 ? BLANC : VAPEUR, opaque * (dedans < .6 ? .95 : .6));
}
