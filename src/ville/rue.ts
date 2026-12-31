import { enRadians } from '../commun/maths'
import type { Barre, Element, Lampe, Matiere, Peinture } from './elements'
import { boite, cylindre, type Partie, pente } from './formes'

/** De quoi bâtir une rue de grande ville : ses immeubles, ce qui s'y accroche, ce qui l'éclaire. */

/** Un morceau de ville, avec ses lumières. */
export interface Morceau extends Partie {
  lampes: Lampe[]
}

export const morceau = (partie: Partial<Morceau> = {}): Morceau => ({ elements: [], peintures: [], lampes: [], ...partie })

export const assembler = (...morceaux: readonly Morceau[]): Morceau => ({
  elements: morceaux.flatMap(({ elements }) => elements),
  peintures: morceaux.flatMap(({ peintures }) => peintures),
  lampes: morceaux.flatMap(({ lampes }) => lampes),
})

/** Une façade : le milieu de son pied, vers où elle est tournée, en degrés, et sa largeur. */
export interface Facade {
  x: number
  z: number
  cap: number
  largeur: number
}

type Place = [x: number, y: number, z: number]

/** Un point près d'une façade : de côté, en hauteur, et de combien il en sort. */
export function devant({ x, z, cap }: Facade, cote: number, y: number, dehors: number): Place {
  const angle = enRadians(cap)
  const [s, c] = [Math.sin(angle), Math.cos(angle)]
  return [x + c * cote + s * dehors, y, z - s * cote + c * dehors]
}

/** Un immeuble : de quel x à quel x, de quel z à quel z, la hauteur de son toit, et de quoi sont faits ses murs. */
export interface Immeuble {
  x: readonly [de: number, a: number]
  z: readonly [de: number, a: number]
  haut: number
  matiere: Matiere
  /** Tourné autour de son milieu, en degrés. */
  cap?: number
  /** Posé sur un autre, à cette hauteur. */
  bas?: number
  /** La hauteur de son muret. Sans lui, le bord est au ras. */
  muret?: number
}

export type Cote = 'est' | 'ouest' | 'nord' | 'sud'
/** Est : x positif. Nord : z positif. S'il est tourné, ses côtés tournent avec lui. */
export function facade({ x, z, cap = 0 }: Immeuble, cote: Cote): Facade {
  const [l, p] = [x[1] - x[0], z[1] - z[0]]
  const [vers, loin, largeur] = ({ est: [90, l / 2, p], ouest: [-90, l / 2, p], nord: [0, p / 2, l], sud: [180, p / 2, l] } as const)[cote]
  const [px, , pz] = devant({ x: (x[0] + x[1]) / 2, z: (z[0] + z[1]) / 2, cap: cap + vers, largeur }, 0, 0, loin)
  return { x: px, z: pz, cap: cap + vers, largeur }
}

/** Hauteur d'un étage, et du rez-de-chaussée. */
export const ETAGE = 3.5
export const REZ = 4.4
/**
 * La hauteur d'un muret : il l'enjambe en courant. Il la descend sans décoller tant qu'elle reste sous les 0,25 m
 * dont ses pieds recollent au sol (voir `corps.ts`).
 */
export const MURET = 0.24
/** Ce qui dépasse d'un toit au ras : un liseré. */
const LISERE = 0.04
/** La hauteur du dessus de ce bord. */
export const sommet = ({ haut, muret }: Immeuble): number => haut + (muret ?? LISERE)
const DECOR = { role: 'decor', fin: true } as const

/** Le corps d'un immeuble : un pied en béton, des murs percés de fenêtres, des corniches, et un bord gris autour du toit. */
export function batir(immeuble: Immeuble): Element[] {
  const { x: [x1, x2], z: [z1, z2], haut, matiere, cap = 0, bas = 0, muret } = immeuble
  const [x, z, l, p] = [(x1 + x2) / 2, (z1 + z2) / 2, x2 - x1, z2 - z1]
  // Au ras, le bord mord un peu sur le mur : il se voit de la rue, sans rien qui dépasse sur le toit.
  const [dessous, dessus] = [muret ? haut : haut - 0.21, sommet(immeuble)]
  const [ep, bord] = [0.4, 0.04]
  const milieu: Facade = { x, z, cap, largeur: l }
  const tourne = cap ? { cap } : {}
  const piece = (y: number, taille: [number, number, number], quoi: Matiere, plus = {}) => boite([x, y, z], taille, quoi, { ...tourne, ...plus })
  const rive = (dx: number, dz: number, largeur: number, profondeur: number) => boite(devant(milieu, dx, dessous, dz), [largeur, dessus - dessous, profondeur], 'trottoir', tourne)
  const [cx, cz] = [(l - ep) / 2 + bord, (p - ep) / 2 + bord]
  const pied = bas > 0 ? 0 : REZ
  return [
    ...(pied ? [piece(0, [l, REZ, p], 'beton'), piece(REZ - 0.12, [l + 0.36, 0.34, p + 0.36], 'trottoir', DECOR)] : []),
    piece(bas + pied, [l, haut - bas - pied, p], matiere),
    ...(haut - bas > 16 ? [piece(haut - 2.6, [l + 0.24, 0.22, p + 0.24], 'trottoir', DECOR)] : []),
    rive(-cx, 0, ep, p + 2 * bord),
    rive(cx, 0, ep, p + 2 * bord),
    rive(0, -cz, l - 2 * ep + 2 * bord, ep),
    rive(0, cz, l - 2 * ep + 2 * bord, ep),
  ]
}

/** Un escalier de secours : un palier par étage, où il peut se poser, et des volées de marches d'un bout à l'autre. */
export function escalierDeSecours(mur: Facade, cote: number, haut: number): Element[] {
  const [long, large] = [4.6, 1.3]
  const { cap } = mur
  const elements: Element[] = []
  const paliers = Math.floor((haut - REZ - 0.6) / ETAGE) + 1
  for (let n = 0; n < paliers; n++) {
    const y = REZ + 0.2 + n * ETAGE
    elements.push(boite(devant(mur, cote, y, large / 2), [long, 0.12, large], 'metal', { cap }))
    for (const h of [0.55, 1.05]) {
      elements.push(boite(devant(mur, cote, y + h, large - 0.03), [long, 0.06, 0.06], 'encre', { cap, ...DECOR }))
      for (const bout of [-1, 1]) elements.push(boite(devant(mur, cote + (bout * long) / 2, y + h, large / 2), [0.06, 0.06, large], 'encre', { cap, ...DECOR }))
    }
    for (let i = 0; i <= 4; i++) elements.push(boite(devant(mur, cote + (i / 4 - 0.5) * long, y, large - 0.03), [0.05, 1.08, 0.05], 'encre', { cap, ...DECOR }))
    if (n === paliers - 1) continue
    const sens = n % 2 ? 1 : -1
    for (let i = 1; i < 10; i++) elements.push(boite(devant(mur, cote + sens * (i / 10 - 0.5) * 3.4, y + (i * ETAGE) / 10, large * 0.62), [0.36, 0.06, 0.62], 'metal', { cap, ...DECOR }))
  }
  return elements
}

/** Une vitrine éclairée de l'intérieur, son cadre, et son store. */
export function boutique(mur: Facade, cote: number, largeur: number, store: Matiere): Element[] {
  const { cap } = mur
  return [
    boite(devant(mur, cote, 0.55, 0.02), [largeur, 2.45, 0.12], 'vitrine', { cap, ...DECOR }),
    boite(devant(mur, cote, 0, 0.05), [largeur + 0.3, 0.55, 0.22], 'encre', { cap, ...DECOR }),
    boite(devant(mur, cote, 3, 0.05), [largeur + 0.3, 0.16, 0.24], 'encre', { cap, ...DECOR }),
    ...[-0.5, 0, 0.5].map((part) => boite(devant(mur, cote + part * largeur, 0.5, 0.06), [0.12, 2.55, 0.16], 'encre', { cap, ...DECOR })),
    // Le store descend du mur vers la rue.
    pente(devant(mur, cote, 3.16, 0.75), [largeur + 0.5, 0.6, 1.4], store, { cap: cap + 180 }),
  ]
}

/** Une porte, trois marches, et une petite lampe au-dessus. */
export const porte = (mur: Facade, cote: number): Element[] => [
  boite(devant(mur, cote, 0, 0.02), [1.5, 2.6, 0.14], 'violet', { cap: mur.cap, ...DECOR }),
  boite(devant(mur, cote, 2.6, 0.12), [1.9, 0.16, 0.5], 'encre', { cap: mur.cap, ...DECOR }),
  boite(devant(mur, cote, 2.35, 0.2), [0.5, 0.14, 0.2], 'neonBlanc', { cap: mur.cap, ...DECOR }),
]

const lampe = ([x, y, z]: Place, matiere: Matiere, force: number, portee: number, cap: number, penche = 25): Lampe => ({ x, y, z, matiere, force, portee, cap, penche })
const lettre = (texte: string, [x, y, z]: Place, taille: number, cap: number, matiere: Matiere): Peinture => ({ motif: 'texte', texte, x, y, z, taille, cap, matiere })

/** Une enseigne à plat contre le mur : un mot en néon dans son cadre. */
export function enseigne(mur: Facade, cote: number, y: number, texte: string, taille: number, matiere: Matiere, force = 1): Morceau {
  const { cap } = mur
  const [l, h] = [taille * (texte.length * 0.98 + 0.8), taille * 1.7]
  const fil = (dx: number, dy: number, largeur: number, hauteur: number) => boite(devant(mur, cote + dx, y + dy, 0.36), [largeur, hauteur, 0.08], matiere, { cap, ...DECOR })
  return morceau({
    elements: [
      boite(devant(mur, cote, y - h / 2, 0.16), [l, h, 0.32], 'encre', { cap, ...DECOR }),
      fil(0, h / 2 - 0.1, l, 0.07),
      fil(0, -h / 2 + 0.03, l, 0.07),
      fil(-l / 2 + 0.03, -h / 2, 0.07, h),
      fil(l / 2 - 0.03, -h / 2, 0.07, h),
    ],
    peintures: [lettre(texte, devant(mur, cote, y, 0.33), taille, cap, matiere)],
    lampes: [lampe(devant(mur, cote, y, 0.9), matiere, force, 17, cap)],
  })
}

/** Une enseigne en drapeau : elle sort du mur au-dessus de la rue, et ses lettres descendent. */
export function drapeau(mur: Facade, cote: number, haut: number, texte: string, taille: number, matiere: Matiere, force = 1): Morceau {
  const { cap } = mur
  const large = taille * 1.5
  const h = texte.length * taille * 1.22 + taille * 0.5
  const dehors = 0.5 + large / 2
  const milieu = haut - h / 2
  const lettres = [...texte].flatMap((signe, i) =>
    signe === ' ' ? [] : [-1, 1].map((face) => lettre(signe, devant(mur, cote + face * 0.17, haut - taille * (0.86 + i * 1.22), dehors), signe === 'I' ? taille * 0.9 : taille * 0.9, cap + face * 90, matiere)),
  )
  return morceau({
    elements: [
      boite(devant(mur, cote, haut - h, dehors), [0.32, h, large], 'encre', { cap, fin: true }),
      boite(devant(mur, cote, haut - h, 0.5 + large), [0.36, h, 0.09], matiere, { cap, ...DECOR }),
      boite(devant(mur, cote, haut, dehors), [0.36, 0.09, large], matiere, { cap, ...DECOR }),
      boite(devant(mur, cote, haut - h - 0.09, dehors), [0.36, 0.09, large], matiere, { cap, ...DECOR }),
      ...[0.2, 0.8].map((part) => boite(devant(mur, cote, haut - h * part, 0.25), [0.08, 0.08, 0.5], 'metal', { cap, ...DECOR })),
    ],
    peintures: lettres,
    lampes: [lampe(devant(mur, cote, milieu, 0.8 + large), matiere, force, 19, cap, 35)],
  })
}

/** Un lampadaire : sa tête avance de 2 m vers la rue. */
export function lampadaire(x: number, z: number, cap: number, base = 0): Morceau {
  const pied: Facade = { x, z, cap, largeur: 0 }
  const h = 6.4
  return morceau({
    elements: [
      cylindre([x, base, z], 0.2, 0.7, 'metal', { fin: true }),
      cylindre([x, base + 0.7, z], 0.08, h - 0.7, 'metal', { fin: true, prise: 'poteau' }),
      boite(devant(pied, 0, base + h, 0.95), [0.12, 0.12, 2.1], 'metal', { cap, ...DECOR }),
      boite(devant(pied, 0, base + h - 0.1, 1.8), [0.42, 0.14, 0.9], 'encre', { cap, ...DECOR }),
      boite(devant(pied, 0, base + h - 0.17, 1.8), [0.32, 0.07, 0.78], 'neonBlanc', { cap, ...DECOR }),
    ],
    lampes: [lampe(devant(pied, 0, base + h - 0.35, 1.8), 'neonBlanc', 1.15, 15, cap, 88)],
  })
}

/** Une applique : une petite lampe contre un mur de ruelle. */
export function applique(mur: Facade, cote: number, y: number, matiere: Matiere): Morceau {
  const { cap } = mur
  return morceau({
    elements: [boite(devant(mur, cote, y + 0.2, 0.2), [0.5, 0.1, 0.4], 'encre', { cap, ...DECOR }), cylindre(devant(mur, cote, y, 0.22), 0.13, 0.22, matiere, DECOR)],
    lampes: [lampe(devant(mur, cote, y - 0.1, 0.4), matiere, 0.55, 13, cap, 60)],
  })
}

/** Un câble tendu en travers de la rue, avec ses lanternes. Il s'y suspend. */
export function cable(x: number, y: number, z: number, longueur: number, cap: number, matieres: readonly Matiere[]): Element[] {
  const fil: Barre = { forme: 'barre', x, y, z, longueur, rayon: 0.045, matiere: 'encre', cap }
  const ligne: Facade = { x, z, cap, largeur: longueur }
  return [
    fil,
    ...matieres.flatMap((matiere, i) => {
      const [lx, , lz] = devant(ligne, ((i + 1) / (matieres.length + 1) - 0.5) * longueur, y, 0)
      return [cylindre([lx, y - 0.42, lz], 0.02, 0.4, 'encre', DECOR), cylindre([lx, y - 0.86, lz], 0.2, 0.44, matiere, DECOR)]
    }),
  ]
}

/** Un feu : trois couleurs, tourné vers les voitures qui arrivent. */
export function feu(x: number, z: number, cap: number, base: number): Element[] {
  const pied: Facade = { x, z, cap, largeur: 0 }
  return [
    cylindre([x, base, z], 0.07, 3.3, 'metal', { fin: true }),
    boite(devant(pied, 0, base + 3.1, 0.04), [0.42, 1.2, 0.34], 'encre', { cap, ...DECOR }),
  ]
}

/** Une benne et ses sacs, dans une ruelle. */
export const benne = (x: number, z: number, cap: number, base: number): Element[] => [
  boite([x, base, z], [2.2, 1.15, 1.2], 'metal', { cap }),
  boite([x, base + 1.15, z], [2.3, 0.12, 1.3], 'encre', { cap }),
]

/** Une borne à incendie. */
export const borne = (x: number, z: number, base: number): Element[] => [
  cylindre([x, base, z], 0.17, 0.62, 'corail', { fin: true }),
  cylindre([x, base + 0.62, z], 0.12, 0.14, 'corail', { fin: true, role: 'decor' }),
  boite([x, base + 0.34, z], [0.52, 0.14, 0.14], 'corail', DECOR),
]

/** Une antenne sur un toit, avec son feu rouge. */
export const antenne = (x: number, y: number, z: number, haut: number): Element[] => [
  cylindre([x, y, z], 0.12, haut, 'metal', { fin: true }),
  ...[0.45, 0.7].map((part) => boite([x, y + haut * part, z], [1.6, 0.07, 0.07], 'encre', DECOR)),
  cylindre([x, y + haut, z], 0.14, 0.26, 'neonRouge', DECOR),
]
