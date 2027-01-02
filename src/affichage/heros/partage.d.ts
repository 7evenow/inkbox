/** Les nuanceurs partagés avec la page des looks : voir partage.js. */
export const COMMUN: string
export const HEROS: string
/** La lumière douce du décor, en petit : voir heros.ts. */
export const DOUCEUR: string
export const APRES: string
export const NET_PRE: string
export const NET_FLOU: string
export const FLOU: string
export const GRAINS_SOMMETS: string
export const GRAINS: string
/** Des grains tirés au sort, toujours les mêmes : quatre nombres chacun. */
export function semer(combien: number): Float32Array
/** L'heure, de 0 à 24 : la part de nuit, la lumière dorée du soir, et où est le soleil (`azimut` en degrés, `hauteur` en radians). */
export function lHeure(h: number): { nuit: number; dore: number; azimut: number; hauteur: number; texte: string }
