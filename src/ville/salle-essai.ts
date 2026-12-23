import { hasard } from '../commun/maths'
import type { Boite, Cylindre, Element, Matiere, Peinture, Pente, Ville } from './elements'

/**
 * La salle d'essai : un toit-terrasse presque vide, pour régler la course et les sauts.
 * Les hauteurs et les vides y sont écrits en mètres.
 *
 * Au départ on regarde vers +z. x positif est à gauche.
 */

/** Le terrain va de -DEMI_X à DEMI_X, et de ARRIERE à AVANT. */
const DEMI_X = 34
const ARRIERE = -24
const AVANT = 36
const MILIEU_Z = (ARRIERE + AVANT) / 2
const LONGUEUR = AVANT - ARRIERE

type Plus = Partial<Pick<Boite, 'cap' | 'role' | 'fin'>>

const boite = (
  [x, y, z]: readonly [number, number, number],
  [largeur, hauteur, profondeur]: readonly [number, number, number],
  matiere: Matiere,
  plus: Plus = {},
): Boite => ({ forme: 'boite', x, y, z, largeur, hauteur, profondeur, matiere, ...plus })

const pente = (
  [x, y, z]: readonly [number, number, number],
  [largeur, hauteur, profondeur]: readonly [number, number, number],
  matiere: Matiere,
  plus: Plus = {},
): Pente => ({ forme: 'pente', x, y, z, largeur, hauteur, profondeur, matiere, ...plus })

const cylindre = (
  [x, y, z]: readonly [number, number, number],
  rayon: number,
  hauteur: number,
  matiere: Matiere,
  plus: Plus = {},
): Cylindre => ({ forme: 'cylindre', x, y, z, rayon, hauteur, matiere, ...plus })

const enMetres = (valeur: number): string => String(valeur).replace('.', ',')

/** Un bloc blanc au rebord corail : on peut monter dessus. */
function bloc(x: number, z: number, largeur: number, hauteur: number, profondeur: number): Element[] {
  const rebord = 0.16
  return [
    boite([x, 0, z], [largeur, hauteur - rebord, profondeur], 'mur'),
    boite([x, hauteur - rebord, z], [largeur + 0.08, rebord, profondeur + 0.08], 'corail'),
  ]
}

/** Des blocs de plus en plus hauts, sur la gauche. La hauteur est peinte devant. */
function hauteurs(): { elements: Element[]; peintures: Peinture[] } {
  const elements: Element[] = []
  const peintures: Peinture[] = []
  const x = 26.5
  const largeur = 7
  ;[0.45, 0.9, 1.4, 1.9, 2.35, 3.5].forEach((hauteur, i) => {
    const z = -17 + i * 7.5
    elements.push(...bloc(x, z, largeur, hauteur, 4.5))
    const devant = x - largeur / 2
    const texte = enMetres(hauteur)
    if (hauteur < 1.2) peintures.push({ motif: 'texte', texte, x: devant - 1.3, y: 0, z, taille: 1.3, cap: 90, auSol: true, matiere: 'encre' })
    else peintures.push({ motif: 'texte', texte, x: devant, y: (hauteur - 0.16) / 2, z, taille: Math.min(1.3, hauteur * 0.6), cap: 270, matiere: 'encre' })
  })

  // Un escalier rejoint le plus haut. Une rampe invisible le rend doux à monter.
  const marches = 14
  const bas = 20.5 + 2.25
  const giron = 0.45
  for (let i = 0; i < marches; i++) {
    const haut = 3.5 - (i + 1) * (3.5 / (marches + 1))
    elements.push(boite([x + 1.5, 0, bas + (i + 0.5) * giron], [3, haut, giron], 'beton', { role: 'decor' }))
  }
  const longueur = (marches + 1) * giron
  elements.push(pente([x + 1.5, 0, bas + longueur / 2 - giron / 4], [3, 3.5, longueur], 'beton', { cap: 180, role: 'invisible' }))
  return { elements, peintures }
}

/** Des toits séparés par des vides de 6, 9 et 11 mètres, sur la droite. */
function vides(): { elements: Element[]; peintures: Peinture[] } {
  const elements: Element[] = []
  const peintures: Peinture[] = []
  const x = -27
  const largeur = 8
  const hauteur = 2.5
  let z = ARRIERE
  // Assez longs pour qu'un saut à pleine vitesse retombe dessus.
  ;[
    { profondeur: 5, vide: 6 },
    { profondeur: 7, vide: 9 },
    { profondeur: 7, vide: 11 },
    { profondeur: 6, vide: 0 },
  ].forEach(({ profondeur, vide }) => {
    elements.push(...bloc(x, z + profondeur / 2, largeur, hauteur, profondeur))
    z += profondeur
    if (vide) {
      peintures.push({ motif: 'texte', texte: `${vide} m`, x, y: 0, z: z + vide / 2, taille: 2.2, cap: 0, auSol: true, matiere: 'encre' })
      z += vide
    }
  })
  // Une rampe douce pour monter, une plus raide pour redescendre.
  elements.push(pente([x + largeur / 2 + 4.67, 0, ARRIERE + 2.5], [5, hauteur, 9.33], 'corail', { cap: -90 }))
  elements.push(pente([x, 0, z + 2.17], [4.4, hauteur, 4.33], 'corail', { cap: 180 }))
  peintures.push({ motif: 'fleche', x: x + largeur / 2 + 11.2, y: 0, z: ARRIERE + 2.5, taille: 1.8, cap: -90, auSol: true, matiere: 'corail' })
  return { elements, peintures }
}

/** Du dernier toit, une longue pente ramène vers le départ. Au bout, trois barres basses : debout, il ne passe pas. */
function glissades(): { elements: Element[]; peintures: Peinture[] } {
  const x = -15
  const largeur = 5
  const hauteur = 2.5
  const elements: Element[] = [...bloc(-17.75, 24, 10.5, hauteur, 6), pente([x, 0, 16], [largeur, hauteur, 10], 'corail')]
  const dessous = 1.3
  for (const z of [7, 4.5, 2]) {
    elements.push(boite([x, dessous, z], [largeur, 0.24, 0.24], 'jaune', { fin: true }))
    for (const cote of [-1, 1]) elements.push(cylindre([x + (cote * largeur) / 2, 0, z], 0.12, dessous + 0.36, 'encre', { fin: true }))
  }
  const peintures: Peinture[] = [
    { motif: 'fleche', x, y: hauteur, z: 24, taille: 2, cap: 180, auSol: true, matiere: 'encre' },
    { motif: 'fleche', x, y: 0, z: -3.6, taille: 2, cap: 0, auSol: true, matiere: 'corail' },
    { motif: 'texte', texte: enMetres(dessous), x, y: 0, z: -0.6, taille: 1.3, cap: 0, auSol: true, matiere: 'encre' },
  ]
  return { elements, peintures }
}

/** Au centre : une piste graduée, un slalom, un tremplin et un passage couvert. */
function centre(): { elements: Element[]; peintures: Peinture[] } {
  const elements: Element[] = []
  const peintures: Peinture[] = []

  for (let i = 0; i < 6; i++) elements.push(cylindre([-9.5, 0, -11 + i * 5], 0.16, 2.8, i % 2 ? 'encre' : 'corail', { fin: true }))

  const pisteX = 9.5
  const pisteZ = -12
  peintures.push({ motif: 'trait', x: pisteX, y: 0, z: pisteZ, taille: 0.3, longueur: 4.4, cap: 0, auSol: true, matiere: 'corail' })
  for (let metre = 1; metre <= 14; metre++) {
    const grand = metre % 5 === 0
    peintures.push({ motif: 'trait', x: pisteX, y: 0, z: pisteZ + metre, taille: grand ? 0.18 : 0.07, longueur: 4, cap: 0, auSol: true, matiere: 'encre' })
    peintures.push({ motif: 'texte', texte: String(metre), x: pisteX + 2.8, y: 0, z: pisteZ + metre, taille: grand ? 1 : 0.5, cap: 0, auSol: true, matiere: grand ? 'corail' : 'encre' })
  }

  elements.push(pente([0, 0, 11.5], [6, 1.6, 5], 'corail'))
  peintures.push({ motif: 'fleche', x: 0, y: 0, z: 6.6, taille: 2, cap: 0, auSol: true, matiere: 'corail' })

  // Le passage couvert : on court dessous, ou on atterrit dessus.
  elements.push(boite([-4.6, 0, 25], [0.8, 2.6, 6], 'mur'), boite([4.6, 0, 25], [0.8, 2.6, 6], 'mur'))
  elements.push(boite([0, 2.6, 25], [10.4, 0.34, 6.4], 'corail'))

  // Deux murs face à face, pour la suite.
  elements.push(boite([12.4, 0, 27], [0.6, 6.5, 9], 'mur'), boite([16.2, 0, 27], [0.6, 6.5, 9], 'mur'))
  return { elements, peintures }
}

/** Le bord du toit : un muret, un grillage, et la grande fresque au fond. */
function contour(): { elements: Element[]; peintures: Peinture[] } {
  const elements: Element[] = []
  const epais = 0.5
  const muret = (x: number, z: number, largeur: number, profondeur: number) => {
    elements.push(boite([x, 0, z], [largeur, 1, profondeur], 'mur'))
    elements.push(boite([x, 1, z], [largeur + 0.14, 0.12, profondeur + 0.14], 'mur'))
    elements.push(boite([x, 1.12, z], [largeur, 40, profondeur], 'mur', { role: 'invisible' }))
  }
  for (const cote of [-1, 1]) muret(cote * (DEMI_X + epais / 2), MILIEU_Z, epais, LONGUEUR + 2 * epais)
  for (const z of [ARRIERE - epais / 2, AVANT + epais / 2]) muret(0, z, 2 * DEMI_X, epais)

  // Le grillage : des poteaux, une barre en haut, et la maille entre les deux.
  const haut = 5
  const enPlus = { role: 'decor', fin: true } as const
  const poteau = (x: number, z: number) => elements.push(cylindre([x, 1.12, z], 0.045, haut, 'encre', enPlus))
  for (const cote of [-1, 1]) {
    const x = cote * (DEMI_X + epais / 2)
    for (let z = ARRIERE; z <= AVANT; z += 7.5) poteau(x, z)
    elements.push(boite([x, 1.12, MILIEU_Z], [0.02, haut, LONGUEUR], 'grillage', enPlus))
    elements.push(boite([x, 1.12 + haut, MILIEU_Z], [0.08, 0.08, LONGUEUR + 0.2], 'encre', enPlus))
  }
  for (const z of [ARRIERE - epais / 2, AVANT + epais / 2]) {
    for (let x = -DEMI_X + 6.8; x < DEMI_X; x += 6.8) poteau(x, z)
    elements.push(boite([0, 1.12, z], [2 * DEMI_X, haut, 0.02], 'grillage', enPlus))
    elements.push(boite([0, 1.12 + haut, z], [2 * DEMI_X + 0.6, 0.08, 0.08], 'encre', enPlus))
  }

  const fresqueZ = AVANT - 0.5
  elements.push(boite([0, 0, fresqueZ], [40, 9, 0.7], 'mur'))
  elements.push(boite([0, 9, fresqueZ], [40.3, 0.3, 1], 'encre'))
  const peintures: Peinture[] = [{ motif: 'fresque', x: 0, y: 4.7, z: fresqueZ - 0.35, taille: 8.4, cap: 180, matiere: 'violet' }]
  return { elements, peintures }
}

/** Ce qui traîne sur un toit : climatiseurs, conduits, réservoir. */
function mobilier(): Element[] {
  const elements: Element[] = []
  const climatiseur = (x: number, z: number, cap = 0) => {
    elements.push(boite([x, 0, z], [2.2, 1.25, 1.5], 'beton', { cap }))
    elements.push(cylindre([x, 1.25, z], 0.55, 0.12, 'encre'))
  }
  climatiseur(-31.5, 33.6)
  climatiseur(-28.4, 33.6)
  climatiseur(31.8, -21.8, 90)

  // Le réservoir sur pilotis, dans le coin du fond.
  const [x, z] = [30, 32]
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) elements.push(cylindre([x + dx * 1.2, 0, z + dz * 1.2], 0.12, 3.2, 'encre', { fin: true }))
  elements.push(boite([x, 3.2, z], [3.6, 0.2, 3.6], 'encre'))
  elements.push(cylindre([x, 3.4, z], 1.7, 2.6, 'mur'), cylindre([x, 6, z], 1.9, 0.3, 'corail'))

  elements.push(boite([21, 0, 33.5], [1.2, 1.2, 1.2], 'violet', { cap: 14 }), boite([22.5, 0, 33.9], [1, 1, 1], 'jaune', { cap: -9 }))
  elements.push(boite([21.4, 1.2, 33.6], [0.9, 0.9, 0.9], 'mur', { cap: 38 }))
  return elements
}

/** La ville autour : des immeubles blancs, de plus en plus loin. On ne peut pas y aller. */
function horizon(): Element[] {
  const tirage = hasard(7)
  const elements: Element[] = []
  const rue = -46
  for (let anneau = 0; anneau < 4; anneau++) {
    const distance = 62 + anneau * 44
    const nombre = 13 + anneau * 7
    for (let i = 0; i < nombre; i++) {
      const angle = ((i + tirage() * 0.55 + anneau * 0.5) / nombre) * Math.PI * 2
      const recul = distance + tirage() * 18
      const largeur = 15 + tirage() * 13
      const profondeur = 15 + tirage() * 13
      const sommet = -12 + tirage() ** 1.7 * (24 + anneau * 16) + anneau * 3
      const x = Math.sin(angle) * recul
      const z = MILIEU_Z + Math.cos(angle) * recul
      const cap = Math.round(tirage() * 3) * 90 + (tirage() - 0.5) * 16
      elements.push(boite([x, rue, z], [largeur, sommet - rue, profondeur], 'immeuble', { cap, role: 'decor' }))
      elements.push(boite([x, sommet, z], [largeur + 0.8, 0.9, profondeur + 0.8], 'mur', { cap, role: 'decor' }))
      if (tirage() < 0.55) {
        const reste = Math.min(largeur, profondeur) * 0.22
        elements.push(boite([x + (tirage() - 0.5) * reste, sommet + 0.9, z + (tirage() - 0.5) * reste], [5, 2.6 + tirage() * 2, 4], 'mur', { cap, role: 'decor' }))
      }
      if (tirage() < 0.3) elements.push(cylindre([x + 3, sommet + 0.9, z - 2], 1.6, 3.4, tirage() < 0.5 ? 'corail' : 'mur', { role: 'decor' }))
    }
  }
  return elements
}

export function salleEssai(): Ville {
  const parties = [hauteurs(), vides(), glissades(), centre(), contour()]
  return {
    nom: 'Salle d’essai',
    elements: [
      boite([0, -1, MILIEU_Z], [2 * DEMI_X + 1, 1, LONGUEUR + 1], 'sol'),
      ...parties.flatMap((partie) => partie.elements),
      ...mobilier(),
      ...horizon(),
    ],
    peintures: parties.flatMap((partie) => partie.peintures),
    depart: { x: 0, y: 0, z: -14, cap: 0 },
    fond: -20,
  }
}
