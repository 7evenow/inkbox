import type { Arme } from '../ville/elements'

/** Chaque façon de se tenir en garde, avec ses pas : devant lui, et sur le côté. */
export const GARDES: Readonly<Record<Arme, string>> = { poings: 'poings', 'poing américain': 'poings', couteau: 'couteau', batte: 'batte', tuyau: 'tuyau' }

/** Ses attaques, chacune son tour. Pour une de plus : son geste dans `sources-perso/ennemis/animations_ennemis.py`, et son nom ici. */
export const ATTAQUES: Readonly<Record<Arme, readonly string[]>> = {
  poings: ['Attaque', 'Attaque pied', 'Attaque crochet', 'Attaque double'],
  'poing américain': ['Attaque crochet', 'Attaque', 'Attaque pied'],
  couteau: ['Estoc', 'Taillade', 'Estoc', 'Attaque pied'],
  batte: ['Batte cote', 'Batte dessus'],
  tuyau: ['Tuyau dessus', 'Tuyau revers', 'Attaque pied'],
}

/** Il arrête un coup avec ce qu'il a : un manche en travers, ou ses avant-bras. */
export const BLOQUE: Readonly<Record<Arme, readonly [tient: string, touche: string]>> = {
  poings: ['Bloque', 'Bloque touche'],
  'poing américain': ['Bloque', 'Bloque touche'],
  couteau: ['Bloque', 'Bloque touche'],
  batte: ['Bloque batte', 'Bloque touche batte'],
  tuyau: ['Bloque batte', 'Bloque touche batte'],
}

/** Ce qu'il fait quand il traîne : l'un ou l'autre. */
export const TRAINE: Readonly<Record<Arme, readonly string[]>> = {
  poings: ['Traine bras croises'],
  'poing américain': ['Traine bras croises', 'Traine paume'],
  couteau: ['Traine paume'],
  batte: ['Traine epaule', 'Traine paume'],
  tuyau: ['Traine paume', 'Traine epaule'],
}

/** Il tient quelqu'un par le col : il le cogne, ou le menace de son arme. */
export const EMPOIGNE: Readonly<Record<Arme, string>> = { poings: 'Empoigne poing', 'poing américain': 'Empoigne poing', couteau: 'Empoigne arme', batte: 'Empoigne arme', tuyau: 'Empoigne arme' }
/** Celui qu'il tient fait le geste qui va avec. */
export const TENU = { cogne: 'Tenu et cogne', menace: 'Tenu au col' } as const

/** Le bras dans une vitrine cassée, il remplit son sac. */
export const [NARGUE, MARCHE, COURSE, FUITE, VIDE] = ['Nargue', 'Marche voyou', 'Course', 'Detale', 'Vide la vitrine']

/** Le bout de son arme, depuis le creux de sa main, en mètres. */
export const LONGUEUR: Readonly<Record<Arme, number>> = { poings: 0, 'poing américain': 0, couteau: 0.31, batte: 0.7, tuyau: 0.6 }

/** Tous les gestes dont il a besoin, en plus de ceux des mannequins. */
export function gestesDe(arme: Arme): string[] {
  const garde = GARDES[arme]
  return [...new Set([`Garde ${garde}`, `Avance ${garde}`, `Contourne ${garde}`, ...ATTAQUES[arme], ...BLOQUE[arme], ...TRAINE[arme], EMPOIGNE[arme], NARGUE, MARCHE, COURSE, FUITE, VIDE])]
}
