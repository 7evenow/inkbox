// Un mannequin se défait par longs filets, et se coupe en deux.

uniform float uVide;  // 0 : entier, 1 : disparu
uniform vec4 uCoupe;  // le plan de la coupe, tourné vers la moitié qui se voit. Tout à zéro : entier

/** Troue ce qui a déjà disparu. */
void defaire(vec3 p) {
  if (dot(p, uCoupe.xyz) < uCoupe.w) discard;
  if (uVide > 0. && filet(p, vec3(0., 0., 1.)) < uVide * 1.02) discard;
}
