import { hasard } from '../commun/maths'
import type { Element, Matiere } from './elements'
import { boite, cylindre, pente } from './formes'
import { devant, type Facade } from './rue'

/** De quoi meubler les rues et les cours d'un quartier : ce qu'on y laisse, ce qu'on y range, ce qui y pousse. */

const DECOR = { role: 'decor', fin: true } as const
const ici = (x: number, z: number, cap: number): Facade => ({ x, z, cap, largeur: 0 })

/** Un escalier droit. `x, z` : le milieu de sa première marche, en bas. Il monte vers `cap`. Une rampe invisible le rend doux à monter. */
export function escalier(x: number, z: number, cap: number, bas: number, haut: number, long: number, large: number, matiere: Matiere = 'beton', plein = true): Element[] {
  const pied = ici(x, z, cap)
  const marches = Math.max(3, Math.round((haut - bas) / 0.26))
  const [giron, hausse] = [long / marches, (haut - bas) / marches]
  return [
    ...Array.from({ length: marches }, (_, i) => {
      const y = bas + (i + 1) * hausse
      const epais = plein ? y - bas : Math.min(y - bas, 0.32)
      return boite(devant(pied, 0, y - epais, (i + 0.5) * giron), [large, epais, giron], matiere, { cap, role: 'decor' })
    }),
    pente(devant(pied, 0, bas, long / 2 - giron / 2), [large, haut - bas, long], matiere, { cap, role: 'invisible' }),
  ]
}

/** Un arbre de ville, dans son carré de terre : des masses de feuilles rondes et aplaties, l'une sur l'autre. */
export function arbre(x: number, z: number, base: number, taille: number, graine: number): Element[] {
  const tirage = hasard(Math.abs(graine) + 1)
  const tronc = 2.4 * taille
  const elements: Element[] = [boite([x, base, z], [1.3, 0.1, 1.3], 'encre', DECOR), cylindre([x, base, z], 0.12 * taille, tronc + 0.5, 'briqueSombre', { fin: true, prise: 'poteau' })]
  const masse = (dx: number, dz: number, y: number, rayon: number, haut: number) => elements.push(cylindre([x + dx, base + y, z + dz], rayon, haut, 'vertAuto', DECOR))
  // Au milieu, trois étages qui s'arrondissent. Autour, deux touffes de travers.
  masse(0, 0, tronc - 0.35 * taille, 0.95 * taille, 0.45 * taille)
  masse(0, 0, tronc + 0.1 * taille, 1.35 * taille, 0.75 * taille)
  masse(0, 0, tronc + 0.85 * taille, 1.02 * taille, 0.55 * taille)
  masse(0, 0, tronc + 1.4 * taille, 0.55 * taille, 0.35 * taille)
  for (const n of [0, 1]) {
    const [angle, loin] = [tirage() * 2 + n * 3, 1.05 * taille]
    masse(Math.sin(angle) * loin, Math.cos(angle) * loin, tronc + (0.25 + tirage() * 0.5) * taille, (0.5 + tirage() * 0.2) * taille, 0.6 * taille)
  }
  return elements
}

/** Un banc. */
export const banc = (x: number, z: number, cap: number, base: number): Element[] => {
  const pied = ici(x, z, cap)
  return [
    boite(devant(pied, 0, base + 0.38, 0), [1.9, 0.1, 0.5], 'corail', { cap, fin: true }),
    boite(devant(pied, 0, base + 0.55, -0.24), [1.9, 0.4, 0.08], 'corail', { cap, ...DECOR }),
    ...[-0.7, 0.7].map((cote) => boite(devant(pied, cote, base, 0), [0.1, 0.4, 0.44], 'encre', { cap, ...DECOR })),
  ]
}

/** Un distributeur de boissons, allumé jour et nuit. */
export const distributeur = (mur: Facade, cote: number, base: number, neon: Matiere): Element[] => [
  boite(devant(mur, cote, base, 0.42), [1.05, 1.9, 0.8], neon === 'neonCyan' ? 'bleuAuto' : 'rougeAuto', { cap: mur.cap }),
  boite(devant(mur, cote - 0.1, base + 0.75, 0.83), [0.72, 0.95, 0.04], neon, { cap: mur.cap, ...DECOR }),
  ...[0.95, 1.25, 1.55].map((y) => boite(devant(mur, cote - 0.1, base + y, 0.86), [0.72, 0.04, 0.04], 'encre', { cap: mur.cap, ...DECOR })),
]

/** Des sacs et des cartons, laissés là. */
export function rebuts(x: number, z: number, base: number, graine: number): Element[] {
  const tirage = hasard(graine)
  const cartons: Matiere[] = ['crepi', 'crepi', 'jaune', 'violet', 'corail']
  return Array.from({ length: 2 + Math.floor(tirage() * 3) }, (_, i) => {
    const cote = 0.45 + tirage() * 0.55
    const [dx, dz] = [(tirage() - 0.5) * 1.7, (tirage() - 0.5) * 1.1]
    if (tirage() < 0.45) return cylindre([x + dx, base, z + dz], cote * 0.5, cote * 0.8, 'encre', { fin: true })
    return boite([x + dx, base, z + dz], [cote, cote * 0.8, cote], cartons[(i + graine) % cartons.length]!, { cap: tirage() * 80, fin: true })
  })
}

/** Une terrasse de restaurant : des tables rondes et leurs tabourets. */
export const terrasse = (mur: Facade, cote: number, nombre: number, base: number, matiere: Matiere): Element[] =>
  Array.from({ length: nombre }, (_, i) => {
    const place = cote + (i - (nombre - 1) / 2) * 1.9
    const [x, , z] = devant(mur, place, 0, 1.05)
    return [
      cylindre([x, base, z], 0.05, 0.72, 'encre', DECOR),
      cylindre([x, base + 0.72, z], 0.36, 0.05, matiere, { fin: true }),
      ...[-0.62, 0.62].map((d) => {
        const [sx, , sz] = devant(mur, place + d, 0, 1.05)
        return cylindre([sx, base, sz], 0.17, 0.46, 'corail', { fin: true })
      }),
    ]
  }).flat()

/** Du linge qui sèche sur un fil, d'un mur à l'autre. `ligne` : le milieu du fil, dans son sens. */
export function linge(x: number, y: number, z: number, longueur: number, cap: number, graine: number): Element[] {
  const tirage = hasard(graine)
  const draps: Matiere[] = ['mur', 'violet', 'corail', 'mur', 'jaune', 'verreAuto']
  const ligne = ici(x, z, cap)
  const elements: Element[] = [{ forme: 'barre', x, y, z, longueur, rayon: 0.03, matiere: 'encre', cap }]
  for (let d = -longueur / 2 + 0.5; d < longueur / 2 - 0.6; d += 0.9 + tirage() * 0.4) {
    if (tirage() < 0.2) continue
    const [large, haut] = [0.45 + tirage() * 0.35, 0.5 + tirage() * 0.65]
    elements.push(boite(devant(ligne, d, y - haut, 0), [large, haut, 0.04], draps[Math.floor(tirage() * draps.length)]!, { cap, ...DECOR }))
  }
  return elements
}

/** Une planche posée d'un toit à l'autre, au-dessus d'une ruelle. */
export const passerelle = (x: number, y: number, z: number, longueur: number, cap: number): Element[] => [
  boite([x, y, z], [longueur, 0.1, 0.9], 'crepi', { cap, fin: true }),
  ...[-0.3, 0.3].map((part) => boite(devant(ici(x, z, cap), part * longueur, y - 0.07, 0), [0.14, 0.07, 0.96], 'briqueSombre', { cap, ...DECOR })),
]

/** Un échafaudage contre une façade : des planchers où monter, des tubes, une bâche. */
export function echafaudage(mur: Facade, cote: number, largeur: number, haut: number): Element[] {
  const { cap } = mur
  const profond = 1.25
  const elements: Element[] = []
  for (let y = 2.4; y < haut; y += 2.4) {
    elements.push(boite(devant(mur, cote, y, profond / 2 + 0.1), [largeur, 0.08, profond], 'crepi', { cap }))
    elements.push(boite(devant(mur, cote, y + 1, profond + 0.08), [largeur, 0.05, 0.05], 'jaune', { cap, ...DECOR }))
  }
  const travees = Math.max(1, Math.round(largeur / 2.6))
  for (let i = 0; i <= travees; i++) {
    for (const dehors of [0.12, profond + 0.08]) elements.push(cylindre(devant(mur, cote + (i / travees - 0.5) * largeur, 0, dehors), 0.045, haut + 0.4, 'jaune', DECOR))
  }
  return elements
}

/** Un grand panneau publicitaire sur ses pieds, au bord d'un toit. Il s'y pose, et il y court. */
export const panneau = (x: number, y: number, z: number, cap: number, largeur: number, hauteur: number, matiere: Matiere): Element[] => {
  const pied = ici(x, z, cap)
  return [
    ...[-0.35, 0, 0.35].map((part) => boite(devant(pied, part * largeur, y, -0.3), [0.18, 1.6 + hauteur * 0.7, 0.18], 'encre', { cap, ...DECOR })),
    boite(devant(pied, 0, y + 1.5, 0), [largeur, hauteur, 0.3], matiere, { cap }),
    boite(devant(pied, 0, y + 1.5 + hauteur, 0), [largeur + 0.2, 0.14, 0.4], 'encre', { cap, ...DECOR }),
    boite(devant(pied, 0, y + 1.36, 0), [largeur + 0.2, 0.14, 0.4], 'encre', { cap, ...DECOR }),
  ]
}
