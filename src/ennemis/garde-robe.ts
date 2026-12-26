import type { Teinte } from '../affichage/moule'
import { CHEVEUX, CUIRS, IRIS, iris, PEAUX, plie } from '../pnj/teintes'
import type { Arme } from '../ville/elements'
import { CUIRS_ET_JEANS, MAILLOTS, NOIR, rase, SIGNE } from './teintes'

/** Un tirage au hasard : entre 0 et 1. */
type Sort = () => number
const parmi = <T>(choix: readonly T[], sort: Sort): T => choix[Math.floor(sort() * choix.length)]!
const chance = (part: number, sort: Sort): boolean => sort() < part

/** Un ennemi : les pièces qu'il porte, ses couleurs, et sa carrure, en part de celle des autres. */
export interface Dur {
  readonly pieces: readonly string[]
  readonly teintes: Readonly<Record<string, Teinte>>
  readonly large: number
  readonly haut: number
}

/** Ce qu'un modèle change d'un tirage à l'autre. */
interface Modele {
  readonly pieces: (sort: Sort) => readonly string[]
  readonly haut: readonly Teinte[]
  readonly dessous?: readonly Teinte[]
  readonly bas: readonly Teinte[]
  readonly teintes?: (sort: Sort) => Readonly<Record<string, Teinte>>
  readonly carrure: readonly [large: number, haut: number]
}

const REGARDS = ['severe', 'severe', 'las', 'amande']
const visage = (sort: Sort, bouche = true): string[] => [parmi(REGARDS, sort), parmi(['fronces', 'fronces', 'epais', 'fins'], sort), ...(bouche ? [parmi(['moue', 'neutre', 'coin'], sort)] : [])]
const blessure = (sort: Sort): string[] => (chance(0.6, sort) ? [parmi(['cicatrice', 'pansement'], sort)] : [])
/** Sous le foulard, on ne voit pas sa bouche. Il est parfois peint de dents. */
const foulard = (sort: Sort): string[] => ['foulard', ...(chance(0.45, sort) ? ['crane'] : [])]

/** Les modèles de la bande. Pour un de plus : une entrée ici, avec des pièces modelées dans `sources-perso/ennemis/`. */
export const MODELES = {
  /** Une montagne en débardeur : le torse nu sous les bretelles, le crâne rasé, une barbe. */
  colosse: {
    pieces: (sort) => [...visage(sort), ...blessure(sort), 'oreilles', 'barbe', 'moustache', ...(chance(0.6, sort) ? ['ras'] : ['ras', 'solaires']), 'costaud', 'debardeur', 'tatouages_costaud', ...(chance(0.6, sort) ? ['collier'] : []), 'bandes', 'ample', 'poches_cargo', 'ceinture', 'bottes'],
    haut: MAILLOTS,
    bas: [CUIRS_ET_JEANS[2]!, CUIRS_ET_JEANS[1]!, CUIRS_ET_JEANS[6]!],
    carrure: [1.16, 1.12],
  },
  /** Maigre et rapide, le bas du visage caché, la capuche sur la tête ou un bonnet enfoncé. */
  rodeur: {
    pieces: (sort) => [...visage(sort, false), ...foulard(sort), 'sweat', ...(chance(0.7, sort) ? ['sous_capuche', 'capuche'] : ['bonnet', 'dessous_courts', 'oreilles', 'capuche_baissee']), 'brassard', 'fusele', 'bandes_jogging', 'lacets'],
    haut: [CUIRS_ET_JEANS[0]!, CUIRS_ET_JEANS[1]!, CUIRS_ET_JEANS[3]!],
    bas: [CUIRS_ET_JEANS[0]!, CUIRS_ET_JEANS[1]!],
    carrure: [0.96, 0.97],
  },
  /** La crête, le gilet clouté, les bras nus et tatoués. */
  punk: {
    pieces: (sort) => [...visage(sort), ...blessure(sort), 'oreilles', 'ras', 'crete', 'tshirt', 'bras_nus', 'tatouages', 'gilet', 'clous', 'poignets_cloutes', 'droit', 'dechire', 'ceinture', 'chaine', 'bottes'],
    haut: [CUIRS_ET_JEANS[0]!, CUIRS_ET_JEANS[4]!, CUIRS_ET_JEANS[3]!],
    dessous: MAILLOTS,
    bas: [CUIRS_ET_JEANS[4]!, CUIRS_ET_JEANS[0]!, CUIRS_ET_JEANS[6]!],
    teintes: (sort) => ({ Crete: chance(0.6, sort) ? SIGNE : CHEVEUX.verts.Cheveux }),
    carrure: [1, 1.03],
  },
  /** Le blouson de la bande, le signe dans le dos. */
  blouson: {
    pieces: (sort) => [...visage(sort, false), ...foulard(sort), ...parmi([['casquette', 'dessous_courts', 'oreilles'], ['bonnet', 'dessous_courts', 'oreilles'], ['pics', 'oreilles'], ['queue'], ['tresses']], sort), 'tshirt', 'bras_nus', 'blouson', 'droit', ...(chance(0.6, sort) ? ['dechire'] : []), ...(chance(0.5, sort) ? ['chaine'] : []), 'ceinture', 'lacets'],
    haut: [CUIRS_ET_JEANS[0]!, CUIRS_ET_JEANS[3]!, CUIRS_ET_JEANS[2]!],
    dessous: MAILLOTS,
    bas: [CUIRS_ET_JEANS[4]!, CUIRS_ET_JEANS[6]!, CUIRS_ET_JEANS[1]!],
    carrure: [1, 1],
  },
  /** On ne voit que ses yeux. */
  cagoule: {
    pieces: (sort) => [...visage(sort, false), 'cagoule', 'tshirt', 'bras_nus', 'tatouages', 'brassard_nu', 'bandes', 'ample', 'poches_cargo', 'ceinture', 'lacets'],
    haut: MAILLOTS,
    bas: [CUIRS_ET_JEANS[2]!, CUIRS_ET_JEANS[0]!, CUIRS_ET_JEANS[5]!],
    carrure: [1.05, 1.01],
  },
} as const satisfies Record<string, Modele>

export type NomDeModele = keyof typeof MODELES
export const NOMS = Object.keys(MODELES) as NomDeModele[]

/** Qui porte quoi : une arme va mieux à certains. */
const PORTEURS: Readonly<Record<Arme, readonly NomDeModele[]>> = {
  // Les plus solides : ça doit se voir. Voir `VIE`.
  poings: ['colosse'],
  'poing américain': ['colosse', 'cagoule', 'blouson'],
  couteau: ['rodeur', 'rodeur', 'punk', 'blouson'],
  batte: ['blouson', 'cagoule', 'blouson'],
  tuyau: ['punk', 'cagoule', 'punk'],
}
export const recruter = (arme: Arme, sort: Sort): NomDeModele => parmi(PORTEURS[arme], sort)

/** L'arme telle qu'elle se porte : ses pièces. */
const EN_MAIN: Readonly<Record<Arme, (sort: Sort) => readonly string[]>> = {
  poings: () => [],
  'poing américain': () => ['poing'],
  couteau: () => ['couteau'],
  batte: (sort) => (chance(0.5, sort) ? ['batte', 'batte_cloutee'] : ['batte']),
  tuyau: () => ['tuyau'],
}

/** Habille un ennemi de ce modèle, avec cette arme. Le même `sort` donne toujours le même. */
export function habiller(nom: NomDeModele, arme: Arme, sort: Sort): Dur {
  const { pieces, haut, dessous = MAILLOTS, bas, teintes, carrure: [large, grand] }: Modele = MODELES[nom]
  const portees = pieces(sort)
  const veste = portees.some((piece) => piece === 'gilet' || piece === 'blouson')
  const [du, sous, toile] = [parmi(haut, sort), parmi(dessous, sort), parmi(bas, sort)]
  const [peau, poils] = [parmi(PEAUX, sort), parmi([CHEVEUX.noirs, CHEVEUX.noirs, CHEVEUX.bruns, CHEVEUX.chatains, CHEVEUX.blonds], sort)]
  const varie = (sort() - 0.5) * 0.05
  return {
    pieces: [...portees, ...EN_MAIN[arme](sort)],
    teintes: {
      ...peau,
      ...poils,
      Rase: rase(peau, poils.Cheveux),
      ...iris(parmi(IRIS, sort)),
      Haut: du,
      HautOmbre: plie(du),
      Maillot: veste ? sous : du,
      Bas: toile === du ? NOIR : toile,
      BasOmbre: plie(toile === du ? NOIR : toile),
      Chaussure: parmi([CUIRS[4]!, CUIRS[4]!, CUIRS[1]!, CUIRS[0]!], sort),
      Masque: portees.includes('foulard') && !portees.includes('crane') && chance(0.6, sort) ? SIGNE : NOIR,
      ...teintes?.(sort),
    },
    large: large + varie,
    haut: grand + varie,
  }
}
