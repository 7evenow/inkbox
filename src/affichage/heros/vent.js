/*
 * Le vent sur le corps commun, le même sur la page des looks (outils/looks/) et dans le jeu : de combien se déplace un point qui cède, et à quelle vitesse l'air arrive sur les étoffes en toile. N'en écrire une deuxième version nulle part.
 * Ce qui cède et de combien est propre à chacun (voir `persos/deuxieme/affichage/cheveux-au-vent.js`).
 */

/** D'où souffle le vent, vu de dessus, dans le jeu : la même direction que les mèches à ressorts (`brins.ts`). La page, elle, souffle vers les x. */
export const DIRECTION = [1 / Math.hypot(1, 0.3), 0.3 / Math.hypot(1, 0.3)]

/** À quelle vitesse l'air arrive sur les toiles, en mètres par seconde, à cette heure et pour une force de 1 : par rafales. */
export const rafale = (heure) => 2.2 + 1.4 * Math.sin(heure * 1.3) * Math.sin(heure * 0.57 + 1)

/**
 * Le déplacement d'un point, en mètres : x dans le sens du vent, y vers le haut, z en travers.
 * `poids` : de combien il cède (0 à la racine), et le décalage propre à sa mèche. Chaque mèche plie à son rythme, la pointe en retard sur la racine.
 */
export const BALANCEMENT = /* glsl */ `
vec3 balancement(vec2 poids, float force, float heure) {
  float souffle = force * (.65 + .35 * sin(heure * 1.3) * sin(heure * .57 + 1.));
  float w = poids.x, t = heure * 3.6 + poids.y - w * 2.4;
  return vec3(.028 + .009 * sin(t), .011 * sin(t * 1.17 + 1.3) + .006 * w, .014 * sin(t * .83 + 2.1)) * w * souffle;
}
`
