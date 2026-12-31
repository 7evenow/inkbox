import { hasard } from '../../commun/maths'
import type { Matiere } from '../elements'
import { ETAGE, type Immeuble, MURET, REZ } from '../rue'
import { BIAIS, BORDS, enX, enZ, GRANDE, MOYENNE, SERREE } from './plan'

/**
 * Les immeubles, pâté par pâté. Chaque coin a sa vie : elle décide de ses hauteurs, de ses murs, de ses enseignes et de ce qui traîne derrière.
 * Une rangée longe une rue. Derrière, ce qui reste fait les ruelles et les cours : elles se rétrécissent, s'ouvrent et se décalent.
 */

export type Vie = 'restos' | 'sorties' | 'centre' | 'logements' | 'ateliers'

export interface Bati extends Immeuble {
  vie: Vie
  /** Sa place dans la liste : de quoi tirer au sort tout ce qui le décore. */
  graine: number
  nom?: string
  /** Un toit d'atelier, en dents de scie. */
  sheds?: true
  /** Rien n'y est accroché : quelqu'un d'autre s'en occupe. */
  nu?: true
}

const MURS: Record<Vie, readonly Matiere[]> = {
  restos: ['brique', 'crepi', 'briqueSombre', 'crepi', 'brique', 'immeuble'],
  sorties: ['briqueSombre', 'crepi', 'verre', 'brique', 'briqueSombre'],
  centre: ['immeuble', 'verre', 'immeuble', 'brique', 'verre', 'briqueSombre'],
  logements: ['brique', 'crepi', 'brique', 'immeuble', 'briqueSombre'],
  ateliers: ['briqueSombre', 'brique', 'crepi', 'briqueSombre'],
}

interface Rangee {
  /** Elle longe une rue qui va le long de `u`, ou le long de `v`. */
  le: 'u' | 'v'
  de: number
  a: number
  /** La ligne des façades, et vers où elles regardent. */
  front: number
  vers: 1 | -1
  prof: readonly [number, number]
  large?: readonly [number, number]
  /** En étages, en plus du rez-de-chaussée. */
  etages: readonly [number, number]
  vie: Vie
  /** Où passe une ruelle, et sa largeur. */
  passages?: readonly (readonly [ou: number, large: number])[]
  /** Ses toits gardent leur muret. Les autres rangées sont au ras, pour courir de l'un à l'autre. */
  muret?: true
}

const tous: Bati[] = []
const tirage = hasard(2027)
const entre = ([de, a]: readonly [number, number], part = tirage()): number => de + (a - de) * part

/** Les hauteurs s'opposent : deux voisins n'ont jamais la même. */
let derniers = -1
function etages(bornes: readonly [number, number]): number {
  let nombre = Math.round(entre(bornes, tirage() ** 1.25))
  if (nombre === derniers) nombre += nombre >= bornes[1] ? -1 : 1
  return (derniers = Math.max(0, nombre))
}
const hauteur = (nombre: number): number => REZ + nombre * ETAGE + 0.5 + Math.round(tirage() * 4) * 0.2

let dernierMur: Matiere | null = null
function mur(vie: Vie): Matiere {
  const possibles = MURS[vie].filter((matiere) => matiere !== dernierMur)
  return (dernierMur = possibles[Math.floor(tirage() * possibles.length)]!)
}

type Lot = Omit<Bati, 'graine' | 'x' | 'z'> & { u: readonly [number, number]; v: readonly [number, number] }
/** Pose un immeuble. Les plus hauts ont parfois un socle, et se resserrent au-dessus : on marche sur la terrasse. */
function poser({ u, v, ...lot }: Lot): void {
  const place = { x: [enX(u[0]), enX(u[1])] as const, z: [enZ(v[0]), enZ(v[1])] as const }
  const [l, p] = [u[1] - u[0], v[1] - v[0]]
  if (lot.haut < 27 || Math.min(l, p) < 12.5 || lot.nom || tirage() > 0.62) {
    tous.push({ ...lot, ...place, graine: tous.length })
    return
  }
  const socle = REZ + Math.round((lot.haut / ETAGE) * (0.3 + tirage() * 0.3)) * ETAGE + 0.5
  const retrait = 2 + tirage() * 1.6
  const serre = ([de, a]: readonly [number, number]) => [de + retrait, a - retrait] as const
  tous.push({ ...lot, ...place, haut: socle, graine: tous.length })
  tous.push({ ...lot, x: serre(place.x), z: serre(place.z), bas: socle, graine: tous.length })
}

function ranger({ le, de, a, front, vers, prof, large = [11, 19], etages: bornes, vie, passages = [], muret }: Rangee): void {
  const coupes = [...passages].sort((un, autre) => un[0] - autre[0])
  let debut = de
  for (const [ou, ouvert] of [...coupes, [a, 0] as const]) {
    const fin = ouvert ? ou - ouvert / 2 : a
    const long = fin - debut
    const nombre = Math.max(1, Math.round(long / ((large[0] + large[1]) / 2)))
    const parts = Array.from({ length: nombre }, () => 0.8 + tirage() * 0.55)
    const total = parts.reduce((somme, part) => somme + part, 0)
    let place = debut
    for (const part of parts) {
      const suite = place + (long * part) / total
      const recul = tirage() < 0.16 ? 1 + tirage() * 1.2 : 0
      const [devant, derriere] = [front - vers * recul, front - vers * entre(prof)]
      const [court, travers] = [[place, suite] as const, vers > 0 ? ([derriere, devant] as const) : ([devant, derriere] as const)]
      poser({ u: le === 'u' ? court : travers, v: le === 'u' ? travers : court, haut: hauteur(etages(bornes)), matiere: mur(vie), vie, ...(vie === 'ateliers' && derniers < 2 && tirage() < 0.7 ? { sheds: true as const } : {}), ...(muret && { muret: MURET }) })
      place = suite
    }
    debut = fin + ouvert
  }
}

/** Le long de l'avenue en biais : `s` se compte depuis son premier tournant. `cote` : 1 à l'est, -1 à l'ouest. */
function biaiser(cote: 1 | -1, de: number, a: number, prof: number, lot: Pick<Bati, 'haut' | 'matiere' | 'vie'> & Partial<Bati>): void {
  const [s, loin] = [(de + a) / 2, GRANDE + prof / 2]
  const [u, v] = [BIAIS.u + BIAIS.du * s + BIAIS.dv * loin * cote, BIAIS.v + BIAIS.dv * s - BIAIS.du * loin * cote]
  poser({ u: [u - prof / 2, u + prof / 2], v: [v - (a - de) / 2, v + (a - de) / 2], cap: BIAIS.cap, ...lot })
}

const etage = (nombre: number): number => REZ + nombre * ETAGE + 0.5

// ————— Juste après le pont : les restaurants. Des immeubles bas et serrés, et des cuisines qui donnent sur les ruelles.
ranger({ le: 'u', de: -92 + MOYENNE, a: -10, front: MOYENNE, vers: -1, prof: [13, 18], etages: [1, 5], vie: 'restos', passages: [[-49, 3.2]] })
ranger({ le: 'u', de: -92 + MOYENNE, a: -24, front: 45, vers: 1, prof: [12, 14.5], etages: [0, 3], vie: 'restos', passages: [[-66, 3.6], [-38, 4]], muret: true })
ranger({ le: 'u', de: -92 + MOYENNE, a: -10, front: 73 - MOYENNE, vers: 1, prof: [13, 16], etages: [2, 6], vie: 'restos', passages: [[-56, 3], [-27, 3.4]] })

// La balade les assoit sur le muret du premier, à cette hauteur : lui ne change pas.
tous[0]!.muret = 0.7

// Entre la rue des restaurants et l'avenue : les sorties. Bars, cinéma, salles de jeux.
const EST = BIAIS.u + GRANDE / BIAIS.dv
/** La façade est de l'avenue en biais, à cette hauteur du plan. */
export const facadeEst = (v: number): number => EST + ((v - BIAIS.v) * BIAIS.du) / BIAIS.dv
biaiser(1, 86, 104, 15, { haut: etage(9), matiere: 'verre', vie: 'sorties', muret: MURET })
biaiser(1, 104, 116, 13, { haut: etage(5), matiere: 'briqueSombre', vie: 'sorties', muret: MURET })
biaiser(1, 118.8, 131.2, 13, { haut: etage(12), matiere: 'immeuble', vie: 'centre', muret: MURET })
ranger({ le: 'u', de: -181, a: -92 - MOYENNE, front: MOYENNE, vers: -1, prof: [14, 17], etages: [2, 8], vie: 'sorties', passages: [[-150, 3.4], [-122, 3]] })
ranger({ le: 'u', de: -186, a: -92 - MOYENNE, front: 44.5, vers: 1, prof: [12, 14.5], large: [13, 20], etages: [0, 4], vie: 'sorties', passages: [[-164, 4], [-134, 3.6]], muret: true })
ranger({ le: 'u', de: -203, a: -92 - MOYENNE, front: 73 - MOYENNE, vers: 1, prof: [13, 16], etages: [3, 9], vie: 'sorties', passages: [[-172, 3], [-143, 3.2]] })

// ————— Le centre : autour de la place, les plus hauts.
// La tour, dans l'axe de la rue du pont : on la voit dès l'arrivée.
biaiser(-1, 26, 43, 13, { haut: etage(7), matiere: 'brique', vie: 'centre', muret: MURET })
biaiser(-1, 43, 58, 14, { haut: etage(3), matiere: 'crepi', vie: 'centre', muret: MURET })
biaiser(-1, 61, 84, 20, { haut: etage(9), matiere: 'briqueSombre', vie: 'centre', nom: 'tour', nu: true, muret: MURET })
biaiser(-1, 87.4, 101, 13, { haut: etage(10), matiere: 'immeuble', vie: 'centre', muret: MURET })
ranger({ le: 'v', de: -62 + MOYENNE, a: -13, front: -262 + MOYENNE, vers: -1, prof: [12, 13.5], etages: [4, 9], vie: 'centre', passages: [[-30, 3.2]] })
poser({ u: [-236, -219], v: [-62 + MOYENNE, -41], haut: etage(6), matiere: 'verre', vie: 'centre', muret: MURET })

// À l'est de la place, puis entre les deux rues du sud.
ranger({ le: 'u', de: -130 + MOYENNE, a: -58 - SERREE, front: -MOYENNE, vers: 1, prof: [15, 18], etages: [3, 8], vie: 'centre', passages: [[-91, 3.2]] })
ranger({ le: 'u', de: -130 + MOYENNE, a: -58 - SERREE, front: -62 + MOYENNE, vers: -1, prof: [16, 20], etages: [2, 7], vie: 'centre', passages: [[-104, 3.4]], muret: true })
ranger({ le: 'u', de: -170 + GRANDE, a: -58 - SERREE, front: -62 - MOYENNE, vers: 1, prof: [22, 105 - SERREE - 62 - MOYENNE], etages: [3, 10], vie: 'centre', passages: [[-133, 3], [-103, 3.6], [-84, 2.8]] })
ranger({ le: 'v', de: -112, a: -MOYENNE, front: -58 + SERREE, vers: -1, prof: [16, 21], etages: [1, 6], vie: 'logements', passages: [[-78, 3], [-40, 3.4]] })

// ————— Le nord : des hôtels, des bureaux, des logements au-dessus des commerces.
ranger({ le: 'v', de: 73 + MOYENNE, a: 155 - MOYENNE, front: -250 + GRANDE, vers: -1, prof: [15, 18], large: [13, 20], etages: [6, 13], vie: 'centre', passages: [[115, 3.4]], muret: true })
ranger({ le: 'u', de: -214, a: -140 - SERREE, front: 73 + MOYENNE, vers: -1, prof: [13, 16], etages: [3, 8], vie: 'logements', passages: [[-184, 3]] })
ranger({ le: 'u', de: -214, a: -140 - SERREE, front: 155 - MOYENNE, vers: 1, prof: [13, 16], etages: [2, 7], vie: 'logements', passages: [[-170, 3.2]], muret: true })
ranger({ le: 'v', de: 102, a: 126, front: -165, vers: 1, prof: [18, 24], etages: [3, 6], vie: 'logements' })

ranger({ le: 'u', de: -140 + SERREE, a: -40 - SERREE, front: 73 + MOYENNE, vers: -1, prof: [13, 16], etages: [2, 7], vie: 'logements', passages: [[-106, 3], [-72, 3.4]] })
ranger({ le: 'u', de: -140 + SERREE, a: -40 - SERREE, front: 155 - MOYENNE, vers: 1, prof: [13, 16], etages: [3, 6], vie: 'logements', passages: [[-90, 3.2]], muret: true })
ranger({ le: 'v', de: 100, a: 128, front: -140 + SERREE, vers: -1, prof: [12, 14], etages: [1, 4], vie: 'logements' })
ranger({ le: 'v', de: 100, a: 128, front: -40 - SERREE, vers: 1, prof: [12, 15], etages: [4, 7], vie: 'logements', passages: [[114, 3]], muret: true })

ranger({ le: 'v', de: 68, a: BORDS.nord, front: -40 + SERREE, vers: -1, prof: [17, 23], etages: [2, 8], vie: 'logements', passages: [[92, 3], [131, 3.4], [170, 3]] })
ranger({ le: 'u', de: -250 + GRANDE, a: -185 - SERREE, front: 155 + MOYENNE, vers: -1, prof: [17, 19], etages: [5, 11], vie: 'centre', passages: [[-214, 3]], muret: true })
ranger({ le: 'u', de: -250 + GRANDE, a: -185 - SERREE, front: BORDS.nord, vers: 1, prof: [16, 18], etages: [3, 8], vie: 'logements' })
ranger({ le: 'u', de: -185 + SERREE, a: -40 - SERREE, front: 155 + MOYENNE, vers: -1, prof: [15, 18], etages: [2, 6], vie: 'logements', passages: [[-150, 3], [-112, 3.4], [-76, 3]] })
ranger({ le: 'u', de: -185 + SERREE, a: -40 - SERREE, front: BORDS.nord, vers: 1, prof: [15, 18], etages: [4, 9], vie: 'logements', passages: [[-130, 3.4]], muret: true })

// ————— À l'ouest : les logements, autour d'un parc en hauteur.
ranger({ le: 'v', de: 35 + MOYENNE, a: 115 - MOYENNE, front: -250 - GRANDE, vers: 1, prof: [12.5, 14], etages: [5, 11], vie: 'centre', passages: [[80, 3]], muret: true })
ranger({ le: 'v', de: 35 + MOYENNE, a: 115 - MOYENNE, front: -300 + SERREE, vers: -1, prof: [11, 12.5], etages: [2, 5], vie: 'logements', passages: [[66, 3.2]] })
ranger({ le: 'v', de: -95 + SERREE, a: 35 - MOYENNE, front: -262 - MOYENNE, vers: 1, prof: [14, 18], etages: [3, 8], vie: 'logements', passages: [[-60, 3.2], [-20, 3]] })
ranger({ le: 'v', de: -95 + SERREE, a: 35 - MOYENNE, front: -335 + SERREE, vers: -1, prof: [13, 16], etages: [2, 6], vie: 'logements', passages: [[-44, 3], [-4, 3.4]], muret: true })
poser({ u: [-304.5, -294.5], v: [-52, -34], haut: etage(1), matiere: 'crepi', vie: 'logements' })
poser({ u: [-305, -295.5], v: [-8, 8], haut: etage(2), matiere: 'briqueSombre', vie: 'logements' })

ranger({ le: 'u', de: BORDS.ouest, a: -300 - SERREE, front: 35 + MOYENNE, vers: -1, prof: [14, 17], etages: [2, 6], vie: 'logements', passages: [[-372, 3], [-336, 3.4]] })
ranger({ le: 'u', de: BORDS.ouest, a: -300 - SERREE, front: 115 - MOYENNE, vers: 1, prof: [14, 17], etages: [3, 7], vie: 'logements', passages: [[-355, 3.2]], muret: true })
ranger({ le: 'u', de: -392, a: -318, front: 81, vers: 1, prof: [11, 13], etages: [0, 2], vie: 'ateliers', passages: [[-350, 4]] })

ranger({ le: 'v', de: 115 + MOYENNE, a: BORDS.nord, front: -250 - GRANDE, vers: 1, prof: [17, 21], etages: [5, 12], vie: 'centre', passages: [[160, 3.2]] })
ranger({ le: 'v', de: 115 + MOYENNE, a: BORDS.nord, front: -340 + SERREE, vers: -1, prof: [14, 18], etages: [2, 6], vie: 'logements', passages: [[148, 3], [180, 3]], muret: true })
poser({ u: [-309, -293], v: [140, 158], haut: etage(2), matiere: 'crepi', vie: 'ateliers' })
ranger({ le: 'v', de: 115 + MOYENNE, a: BORDS.nord, front: -340 - SERREE, vers: 1, prof: [15, 18], etages: [1, 5], vie: 'logements', passages: [[166, 3.2]] })
ranger({ le: 'v', de: 115 + MOYENNE, a: BORDS.nord, front: BORDS.ouest + 1, vers: -1, prof: [15, 19], etages: [3, 8], vie: 'logements', passages: [[150, 3]], muret: true })

// ————— Le sud : les ateliers, les garages et les livraisons. Des toits bas, et de l'air entre eux.
ranger({ le: 'v', de: -150 + MOYENNE, a: -62 - MOYENNE, front: -170 - GRANDE, vers: 1, prof: [17, 21], etages: [4, 10], vie: 'centre', passages: [[-104, 3.4]], muret: true })
ranger({ le: 'v', de: -150 + MOYENNE, a: -62 - MOYENNE, front: -262 + MOYENNE, vers: -1, prof: [14, 18], etages: [1, 4], vie: 'ateliers', passages: [[-120, 3], [-86, 4]] })
poser({ u: [-229, -211], v: [-126, -106], haut: etage(0), matiere: 'brique', vie: 'ateliers', sheds: true })
poser({ u: [-230, -212], v: [-96, -78], haut: etage(2), matiere: 'briqueSombre', vie: 'ateliers' })

ranger({ le: 'u', de: BORDS.ouest, a: -262 - MOYENNE, front: -150 + MOYENNE, vers: -1, prof: [16, 19], large: [16, 26], etages: [0, 3], vie: 'ateliers', passages: [[-362, 4], [-318, 3.4]] })
ranger({ le: 'u', de: BORDS.ouest, a: -262 - MOYENNE, front: -95 - SERREE, vers: 1, prof: [14, 17], large: [14, 22], etages: [1, 4], vie: 'ateliers', passages: [[-340, 3.4], [-298, 3]] })
ranger({ le: 'u', de: -310 + SERREE, a: -170 - GRANDE, front: -150 - MOYENNE, vers: 1, prof: [17, 20], large: [15, 24], etages: [1, 6], vie: 'ateliers', passages: [[-264, 3.6], [-222, 3]], muret: true })
ranger({ le: 'u', de: -310 + SERREE, a: -170 - GRANDE, front: BORDS.sud, vers: -1, prof: [17, 20], large: [15, 24], etages: [3, 8], vie: 'ateliers', passages: [[-242, 4]] })
// Au sud-ouest, le chantier prend tout le reste du pâté.
ranger({ le: 'u', de: BORDS.ouest, a: -310 - SERREE, front: BORDS.sud, vers: -1, prof: [12, 14], etages: [2, 5], vie: 'ateliers' })

ranger({ le: 'v', de: BORDS.sud, a: -105 - SERREE, front: -170 + GRANDE, vers: -1, prof: [17, 19], etages: [4, 9], vie: 'centre', passages: [[-152, 3.2]], muret: true })
ranger({ le: 'v', de: BORDS.sud, a: -105 - SERREE, front: -110 - SERREE, vers: 1, prof: [14, 17], etages: [1, 5], vie: 'ateliers', passages: [[-168, 3], [-132, 3]] })
// Le parking à étages occupe le milieu du pâté : autour de lui, une rangée au sud et une à l'est.
ranger({ le: 'u', de: -110 + SERREE, a: -30, front: BORDS.sud, vers: -1, prof: [15, 18], etages: [2, 6], vie: 'ateliers', passages: [[-68, 3.4]] })
ranger({ le: 'v', de: -180, a: -112, front: -30, vers: 1, prof: [13, 16], etages: [1, 5], vie: 'ateliers', passages: [[-146, 3.4]] })

// Un immeuble enjambe la rue du nord : elle ne montre pas son bout.
poser({ u: [-122, -110], v: [73 - MOYENNE - 0.4, 73 + MOYENNE + 0.4], bas: 7.4, haut: 7.4 + 3 * ETAGE, matiere: 'brique', vie: 'logements', nom: 'arche', muret: MURET })

export const IMMEUBLES: readonly Bati[] = tous

/** Là où il n'y a pas d'immeuble : le parking à étages, le parc, le chantier et le terrain vague. */
export const PARKING = { u: [-104 + 2, -52], v: [-174, -111] } as const
export const PARC = { u: [BORDS.ouest + 1, -335 - SERREE], v: [-95 + SERREE, 35 - MOYENNE] } as const
export const CHANTIER = { u: [BORDS.ouest + 1, -310 - SERREE], v: [-188, -150 - MOYENNE] } as const
