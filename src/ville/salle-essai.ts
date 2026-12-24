import { hasard } from '../commun/maths'
import { avenue, dansLAvenue, OUVERTURE } from './avenue'
import { boucle } from './boucle'
import { ARRIVEE, cheminee, DEPART, presDeLaCheminee } from './cheminee'
import type { Element, Peinture, Ville } from './elements'
import { bloc, boite, climatiseur, cylindre, fleche, mot, type Partie, pente, poteau, reservoir } from './formes'
import { RETOUR, RUE, SORTIE, toits } from './toits'

/**
 * La salle d'essai : un toit-terrasse pour régler chaque mouvement.
 * Une boucle d'obstacles au milieu, et des mesures autour : les hauteurs et les vides y sont écrits en mètres.
 * Autour, chacun derrière son ouverture, trois terrains à part : les toits voisins, à gauche, l'avenue, derrière, et la cheminée du fouet, à droite.
 *
 * Au départ on regarde vers +z. x positif est à gauche.
 */

/** Le terrain va de -DEMI_X à DEMI_X, et de ARRIERE à AVANT. */
const DEMI_X = 34
const ARRIERE = -24
const AVANT = 62
const MILIEU_Z = (ARRIERE + AVANT) / 2
const LONGUEUR = AVANT - ARRIERE
/** La grande fresque, au fond, et son épaisseur. */
const FRESQUE_Z = AVANT - 0.5
const EPAIS_FRESQUE = 0.7

const enMetres = (valeur: number): string => String(valeur).replace('.', ',')

/** Des blocs de plus en plus hauts, sur la gauche. La hauteur est peinte devant. */
function hauteurs(): Partie {
  const elements: Element[] = []
  const peintures: Peinture[] = []
  const x = 26.5
  const largeur = 7
  ;[0.45, 0.9, 1.4, 1.9, 2.35, 3.5].forEach((hauteur, i) => {
    const z = -17 + i * 7.5
    elements.push(...bloc(x, z, largeur, hauteur, 4.5))
    const devant = x - largeur / 2
    const texte = enMetres(hauteur)
    if (hauteur < 1.2) peintures.push(mot(texte, devant - 1.3, 0, z, 1.3, 90))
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
function vides(): Partie {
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
      peintures.push(mot(`${vide} m`, x, 0, z + vide / 2, 2.2, 0))
      z += vide
    }
  })
  // Une rampe douce pour monter, une plus raide pour redescendre.
  elements.push(pente([x + largeur / 2 + 4.67, 0, ARRIERE + 2.5], [5, hauteur, 9.33], 'corail', { cap: -90 }))
  elements.push(pente([x, 0, z + 2.17], [4.4, hauteur, 4.33], 'corail', { cap: 180 }))
  peintures.push(fleche(x + largeur / 2 + 11.2, 0, ARRIERE + 2.5, -90))
  return { elements, peintures }
}

/** Du dernier toit, une longue pente ramène vers le départ. Au bout, trois barres basses : debout, il ne passe pas. */
function glissades(): Partie {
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
    fleche(x, 0, -3.6, 0, 2),
    mot(enMetres(dessous), x, 0, -0.6, 1.3, 0),
  ]
  return { elements, peintures }
}

/** À côté de la boucle : une piste graduée qui finit en tremplin, et un slalom. */
function pistes(): Partie {
  const elements: Element[] = []
  const peintures: Peinture[] = []

  // Au sol, il passe entre les poteaux. En l'air, il peut les attraper.
  for (let i = 0; i < 6; i++) elements.push(...poteau(-9.5, -11 + i * 5, 4.2))

  const pisteX = 7.4
  const pisteZ = -12
  peintures.push({ motif: 'trait', x: pisteX, y: 0, z: pisteZ, taille: 0.3, longueur: 4.4, cap: 0, auSol: true, matiere: 'corail' })
  for (let metre = 1; metre <= 14; metre++) {
    const grand = metre % 5 === 0
    peintures.push({ motif: 'trait', x: pisteX, y: 0, z: pisteZ + metre, taille: grand ? 0.18 : 0.07, longueur: 4, cap: 0, auSol: true, matiere: 'encre' })
    peintures.push(mot(String(metre), pisteX + 2.8, 0, pisteZ + metre, grand ? 1 : 0.5, 0, grand ? 'corail' : 'encre'))
  }
  elements.push(pente([pisteX, 0, 11.5], [4.4, 1.6, 5], 'corail'))
  peintures.push(fleche(pisteX, 0, 6.6, 0, 2))
  return { elements, peintures }
}

/** Le bord du toit : un muret, un grillage, et la grande fresque au fond. Il s'ouvre sur les trois terrains à part. */
function contour(): Partie {
  const elements: Element[] = []
  const epais = 0.5
  // Le grillage : des piquets, une barre en haut, et la maille entre les deux.
  const haut = 5
  /** `arret` : jusqu'où un mur invisible l'arrête au-dessus du muret. */
  const muret = (x: number, z: number, largeur: number, profondeur: number, arret = 40) => {
    elements.push(boite([x, 0, z], [largeur, 1, profondeur], 'mur'))
    elements.push(boite([x, 1, z], [largeur + 0.14, 0.12, profondeur + 0.14], 'mur'))
    elements.push(boite([x, 1.12, z], [largeur, arret, profondeur], 'mur', { role: 'limite' }))
  }
  const enPlus = { role: 'decor', fin: true } as const
  const piquet = (x: number, z: number) => elements.push(cylindre([x, 1.12, z], 0.045, haut, 'encre', enPlus))

  for (const { cote, de, a } of [
    { cote: -1, de: ARRIVEE.a, a: DEPART.de },
    { cote: -1, de: DEPART.a, a: AVANT + epais },
    { cote: 1, de: SORTIE.a, a: RETOUR.de },
  ]) {
    const x = cote * (DEMI_X + epais / 2)
    const [z, longueur] = [(de + a) / 2, a - de]
    // De ces côtés, on peut passer par-dessus le grillage.
    muret(x, z, epais, longueur, haut)
    const travees = Math.round(longueur / 7.5)
    for (let i = 0; i <= travees; i++) piquet(x, de + epais / 2 + (i * (longueur - epais)) / travees)
    elements.push(boite([x, 1.12, z], [0.02, haut, longueur - epais], 'grillage', enPlus))
    elements.push(boite([x, 1.12 + haut, z], [0.08, 0.08, longueur - epais + 0.2], 'encre', enPlus))
  }
  for (const { z, de, a, arret } of [
    { z: ARRIERE - epais / 2, de: -DEMI_X, a: OUVERTURE.de, arret: haut },
    { z: ARRIERE - epais / 2, de: OUVERTURE.a, a: DEMI_X, arret: haut },
    { z: AVANT + epais / 2, de: -DEMI_X, a: DEMI_X, arret: undefined },
  ]) {
    const [x, longueur] = [(de + a) / 2, a - de]
    muret(x, z, longueur, epais, arret)
    const travees = Math.round(longueur / 6.8)
    for (let i = 0; i <= travees; i++) piquet(de + (i * longueur) / travees, z)
    elements.push(boite([x, 1.12, z], [longueur, haut, 0.02], 'grillage', enPlus))
    elements.push(boite([x, 1.12 + haut, z], [longueur + 0.6, 0.08, 0.08], 'encre', enPlus))
  }

  elements.push(boite([0, 0, FRESQUE_Z], [44, 9, EPAIS_FRESQUE], 'mur'))
  elements.push(boite([0, 9, FRESQUE_Z], [44.3, 0.3, 1], 'encre'))
  const peintures: Peinture[] = [{ motif: 'fresque', x: 0, y: 4.7, z: FRESQUE_Z - EPAIS_FRESQUE / 2, taille: 8.4, cap: 180, matiere: 'violet' }]
  return { elements, peintures }
}

/** Ce qui traîne sur un toit : climatiseurs, réservoir, caisses. */
const mobilier = (): Element[] => [
  ...climatiseur(-31.5, 0, AVANT - 2.4),
  ...climatiseur(-28.4, 0, AVANT - 2.4),
  ...climatiseur(32.4, 0, 27, 90),
  ...reservoir(30, 0, 38),
  boite([31.6, 0, 43.6], [1.2, 1.2, 1.2], 'violet', { cap: 14 }),
  boite([32, 0, 45.1], [1, 1, 1], 'jaune', { cap: -9 }),
  boite([31.7, 1.2, 44], [0.9, 0.9, 0.9], 'mur', { cap: 38 }),
]

/** La ville autour : des immeubles blancs, de plus en plus loin. On ne peut pas y aller. */
function horizon(): Element[] {
  const tirage = hasard(7)
  const elements: Element[] = []
  for (let anneau = 0; anneau < 4; anneau++) {
    const distance = 76 + anneau * 44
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
      const maison: Element[] = [
        boite([x, RUE, z], [largeur, sommet - RUE, profondeur], 'immeuble', { cap, role: 'decor' }),
        boite([x, sommet, z], [largeur + 0.8, 0.9, profondeur + 0.8], 'mur', { cap, role: 'decor' }),
      ]
      if (tirage() < 0.55) {
        const reste = Math.min(largeur, profondeur) * 0.22
        maison.push(boite([x + (tirage() - 0.5) * reste, sommet + 0.9, z + (tirage() - 0.5) * reste], [5, 2.6 + tirage() * 2, 4], 'mur', { cap, role: 'decor' }))
      }
      if (tirage() < 0.3) maison.push(cylindre([x + 3, sommet + 0.9, z - 2], 1.6, 3.4, tirage() < 0.5 ? 'corail' : 'mur', { role: 'decor' }))
      if (!dansLAvenue(x, z) && !presDeLaCheminee(x, z)) elements.push(...maison)
    }
  }
  return elements
}

/** Trois mannequins d'encre, devant lui sur sa gauche au départ, avec de la place tout autour. */
const MANNEQUINS = [
  { x: 5, y: 0, z: -8.5, cap: 220 },
  { x: 8.5, y: 0, z: -8, cap: 230 },
  { x: 7.5, y: 0, z: -11.5, cap: 250 },
]

export function salleEssai(): Ville {
  const terrains = [toits(), avenue(), cheminee()]
  const parties = [boucle(FRESQUE_Z - EPAIS_FRESQUE / 2), hauteurs(), vides(), glissades(), pistes(), contour(), ...terrains]
  return {
    nom: 'Salle d’essai',
    elements: [
      boite([0, -1, MILIEU_Z], [2 * DEMI_X + 1, 1, LONGUEUR + 1], 'sol'),
      boite([0, RUE, MILIEU_Z], [2 * DEMI_X + 1, -1 - RUE, LONGUEUR + 1], 'immeuble'),
      ...parties.flatMap((partie) => partie.elements),
      ...mobilier(),
      ...horizon(),
    ],
    peintures: parties.flatMap((partie) => partie.peintures),
    depart: { x: 0, y: 0, z: -14, cap: 0 },
    mannequins: MANNEQUINS,
    reprises: terrains.flatMap(({ reprises }) => reprises),
    fond: -9,
    brume: -9,
  }
}
