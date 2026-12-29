import { hasard } from '../commun/maths'
import type { Attache, Element, Ensemble, FormeLibre, Mannequin, Matiere, ObjetLibre, Peinture, TerrainLibre } from './elements'
import { bloc, boite, cylindre, fleche, mot, type Partie, pente } from './formes'

/**
 * Le terrain des objets : au fond à droite de la terrasse, sept exemples de ce que la physique sait faire.
 * Les objets sont décrits ici, posés à leur place. Ce qui les fait bouger est dans `simulation/physique/`.
 */

export const ZONE = { x: [-21, -5], z: [31, 51.4] } as const

/** Où est chaque exemple : son milieu, vu d'en haut. */
export const CAISSES = { x: -8.5, z: 36 }
export const MURET = { x: -17.5, z: 35.5 }
export const VITRINE = { x: -8.5, z: 40.5, large: 3.2, haut: 2.6, bas: 0.1 }
export const COLONNES = { x: -17.5, z: 40.5, ecart: 1.5, rayon: 0.36, haut: 2.6 }
export const PANTIN = { x: -8.5, z: 45, haut: 3 }
export const BOULE = { x: -15.2, z: 45, haut: 6.2, chaine: 4.6, rayon: 0.65 }
export const TOUR = { x: -18.3, z: 45 }
export const VOITURE = { x: -7.1, z: 49.6, haut: 1.5 }
export const BIDONS = { x: -17.6, z: 49.6 }

/** Du plus léger au plus lourd, en kilos par mètre cube : rien n'est plein. */
const [CARTON, BOIS, PIERRE] = [60, 180, 700]

const objet = (forme: FormeLibre, [x, y, z]: readonly [number, number, number], matiere: Matiere, dense: number, plus: Partial<Pick<ObjetLibre, 'tour' | 'prise'>> = {}): ObjetLibre => ({ forme, x, y, z, matiere, dense, prise: 1, ...plus })
const caisse = (ou: readonly [number, number, number], taille: readonly [number, number, number], matiere: Matiere, dense = BOIS, prise = 1): ObjetLibre => objet({ genre: 'boite', taille }, ou, matiere, dense, { prise })

/** Une pyramide de caisses, et deux poubelles à côté. */
function caisses(): ObjetLibre[] {
  const cote = 0.75
  const couleurs: readonly Matiere[] = ['jaune', 'violet', 'cuir', 'corail']
  const pile = [4, 3, 2, 1].flatMap((combien, etage) =>
    Array.from({ length: combien }, (_, i) => caisse([CAISSES.x + (i - (combien - 1) / 2) * (cote + 0.04), (etage + 0.5) * cote, CAISSES.z], [cote, cote, cote], couleurs[(etage + i) % 4]!, CARTON)),
  )
  const poubelle = (dx: number, dz: number) => objet({ genre: 'cylindre', rayon: 0.3, hauteur: 0.9 }, [CAISSES.x + dx, 0.45, CAISSES.z + dz], 'metal', CARTON)
  return [...pile, poubelle(-2.4, -0.4), poubelle(-2.5, 0.5)]
}

/** Un muret de briques, un rang sur deux décalé. */
const MESURES_DU_MURET = { large: 3.2, haut: 1.96, epais: 0.4, rangs: 7, brique: 0.8 }
function briques(): ObjetLibre[] {
  const { large, haut, epais, rangs, brique } = MESURES_DU_MURET
  const h = haut / rangs
  return Array.from({ length: rangs }, (_, rang) => {
    const longueurs = rang % 2 ? [brique / 2, brique, brique, brique, brique / 2] : [brique, brique, brique, brique]
    let bord = -large / 2
    return longueurs.map((long, i) => {
      bord += long
      return caisse([MURET.x + bord - long / 2, (rang + 0.5) * h, MURET.z], [long - 0.01, h, epais], (rang + i) % 3 ? 'corail' : 'bordeauxAuto', PIERRE, 0.9)
    })
  }).flat()
}

/** La vitre, déjà découpée en triangles qui se touchent tous. */
function eclatsDeVerre(): ObjetLibre[] {
  const { x, z, large, haut, bas } = VITRINE
  const [colonnes, rangs] = [6, 5]
  const tirage = hasard(11)
  const coins = Array.from({ length: rangs + 1 }, (_, j) => Array.from({ length: colonnes + 1 }, (_, i) => {
    const libre = (n: number, total: number) => (n === 0 || n === total ? 0 : (tirage() - 0.5) * 0.62)
    return [((i + libre(i, colonnes)) / colonnes - 0.5) * large, ((j + libre(j, rangs)) / rangs) * haut] as const
  }))
  const eclat = (...points: (readonly [number, number])[]): ObjetLibre => {
    const [mx, my] = [0, 1].map((axe) => points.reduce((somme, point) => somme + point[axe]!, 0) / points.length) as [number, number]
    return objet({ genre: 'eclat', contour: points.map(([u, v]) => [u - mx, v - my] as const), epais: 0.05 }, [x + mx, bas + my, z], 'verre', PIERRE)
  }
  return Array.from({ length: rangs }, (_, j) => Array.from({ length: colonnes }, (_, i) => {
    const [a, b, c, d] = [coins[j]![i]!, coins[j]![i + 1]!, coins[j + 1]![i + 1]!, coins[j + 1]![i]!]
    return (i + j) % 2 ? [eclat(a, b, c), eclat(a, c, d)] : [eclat(a, b, d), eclat(b, c, d)]
  })).flat(2)
}

/** Une colonne, déjà découpée en tranches, et chaque tranche en trois parts. */
const TRANCHES = 5
function morceauxDeColonne(cote: number): ObjetLibre[] {
  const { x, z, ecart, rayon, haut } = COLONNES
  const h = haut / TRANCHES
  // Le contour est dessiné debout : on le couche.
  const tour = [-Math.SQRT1_2, 0, 0, Math.SQRT1_2] as const
  return Array.from({ length: TRANCHES * 3 }, (_, n) => {
    const [tranche, part] = [Math.floor(n / 3), n % 3]
    const debut = (part + tranche * 0.31) * ((2 * Math.PI) / 3)
    const arc = Array.from({ length: 5 }, (_, i) => {
      const angle = debut + (i / 4) * ((2 * Math.PI) / 3)
      return [Math.cos(angle) * rayon, Math.sin(angle) * rayon] as const
    })
    const milieu = debut + Math.PI / 3
    const [mx, my] = [Math.cos(milieu) * rayon * 0.5, Math.sin(milieu) * rayon * 0.5]
    const contour = [[0, 0] as const, ...arc].map(([u, v]) => [u - mx, v - my] as const)
    return objet({ genre: 'eclat', contour, epais: h }, [x + cote * ecart + mx, (tranche + 0.5) * h, z - my], 'mur', PIERRE, { tour, prise: 0.8 })
  })
}

/** Un pantin de chiffon, pendu par la tête. Ses morceaux, puis ce qui les relie. `premier` : le numéro du premier. */
function pantin(premier: number): { objets: ObjetLibre[]; attaches: Attache[] } {
  const { x, z, haut } = PANTIN
  const morceau = (dx: number, y: number, taille: readonly [number, number, number], matiere: Matiere) => caisse([x + dx, y, z], taille, matiere, BOIS)
  const deux = (dx: number, y: number, taille: readonly [number, number, number], matiere: Matiere) => [morceau(dx, y, taille, matiere), morceau(-dx, y, taille, matiere)]
  const objets = [
    morceau(0, (2.18 + haut) / 2, [0.05, haut - 2.18, 0.05], 'encre'),
    morceau(0, 2.03, [0.27, 0.29, 0.27], 'jaune'),
    morceau(0, 1.6, [0.46, 0.5, 0.25], 'violet'),
    morceau(0, 1.22, [0.38, 0.22, 0.23], 'encre'),
    ...deux(0.31, 1.66, [0.13, 0.34, 0.14], 'violet'),
    ...deux(0.31, 1.31, [0.12, 0.32, 0.12], 'jaune'),
    ...deux(0.11, 0.88, [0.17, 0.42, 0.18], 'encre'),
    ...deux(0.11, 0.45, [0.15, 0.4, 0.16], 'corail'),
  ]
  const [CORDE, TETE, TORSE, BASSIN, BRAS, AVANT_BRAS, CUISSE, TIBIA] = [0, 1, 2, 3, 4, 6, 8, 10]
  const lien = (a: number, b: number | null, dx: number, y: number, plus: Partial<Attache> = {}): Attache => ({ a: premier + a, b: b === null ? null : premier + b, ou: [x + dx, y, z], ...plus })
  const pli = (a: number, b: number, angles: readonly [number, number]) => [1, -1].map((cote, n) => lien(a + n, b + n, cote * (a < CUISSE ? 0.31 : 0.11), a < CUISSE ? 1.48 : 0.66, { axe: [1, 0, 0], angles }))
  return {
    objets,
    attaches: [
      lien(CORDE, null, 0, haut, { rompt: { force: 8, de: premier, a: premier + objets.length } }),
      lien(TETE, CORDE, 0, 2.18),
      lien(TORSE, TETE, 0, 1.87),
      lien(BASSIN, TORSE, 0, 1.34),
      ...[1, -1].map((cote, n) => lien(BRAS + n, TORSE, cote * 0.27, 1.8)),
      ...[1, -1].map((cote, n) => lien(CUISSE + n, BASSIN, cote * 0.11, 1.1)),
      // Un coude ne plie pas dans le sens d'un genou.
      ...pli(AVANT_BRAS, BRAS, [-2.4, 0.05]),
      ...pli(TIBIA, CUISSE, [-0.05, 2.4]),
    ],
  }
}

/** Des planches empilées par trois, croisées d'un étage à l'autre. */
function planches(): ObjetLibre[] {
  const [long, large, haut] = [1.17, 0.38, 0.29]
  const couleurs: readonly Matiere[] = ['jaune', 'mur', 'violet']
  return Array.from({ length: 9 * 3 }, (_, n) => {
    const [etage, place] = [Math.floor(n / 3), ((n % 3) - 1) * (large + 0.01)]
    const travers = etage % 2 === 1
    return caisse([TOUR.x + (travers ? 0 : place), (etage + 0.5) * haut, TOUR.z + (travers ? place : 0)], travers ? [long, haut, large] : [large, haut, long], couleurs[etage % 3]!, BOIS)
  })
}

/** Six bidons, rangés comme des quilles. */
const bidons = (): ObjetLibre[] =>
  [0, 1, 1, 2, 2, 2].map((rang, n) => {
    const dz = (n - [0, 1.5, 4][rang]!) * 0.76
    return objet({ genre: 'cylindre', rayon: 0.31, hauteur: 0.95 }, [BIDONS.x - rang * 0.68, 0.475, BIDONS.z + dz], n % 2 ? 'bleuAuto' : 'rougeAuto', CARTON)
  })

/** Ce qui ne bouge pas : le cadre de la vitrine, la potence du pantin, la grue de la boule, et le tremplin de la voiture. */
function decor(): Element[] {
  const { x, z, large, haut, bas } = VITRINE
  const montant = (cote: number) => boite([x + cote * (large / 2 + 0.15), 0, z], [0.3, bas + haut + 0.3, 0.3], 'encre', { fin: true })
  const long = 4.6
  const bout = VOITURE.x - long / 2
  return [
    montant(-1),
    montant(1),
    boite([x, 0, z], [large, bas, 0.3], 'encre'),
    boite([x, bas + haut, z], [large, 0.3, 0.3], 'corail'),
    ...[-1, 1].map((cote) => cylindre([PANTIN.x + cote * 1.35, 0, PANTIN.z], 0.09, PANTIN.haut + 0.18, 'encre', { fin: true })),
    boite([PANTIN.x, PANTIN.haut, PANTIN.z], [2.9, 0.18, 0.18], 'corail', { fin: true }),
    boite([BOULE.x, 0, BOULE.z + 2.3], [0.4, BOULE.haut + 0.35, 0.4], 'jaune', { fin: true }),
    boite([BOULE.x, BOULE.haut, BOULE.z + 0.85], [0.32, 0.35, 2.5], 'jaune', { fin: true }),
    ...bloc(VOITURE.x, VOITURE.z, long, VOITURE.haut, 2.7),
    pente([bout - 2.3, 0, VOITURE.z], [2.7, VOITURE.haut, 4.6], 'corail', { cap: 90 }),
  ]
}

/** Le nom de chaque exemple, au sol devant lui. */
function peintures(): Peinture[] {
  const { x: [x1, x2], z: [z1, z2] } = ZONE
  const bord = (x: number, z: number, longueur: number, cap: number): Peinture => ({ motif: 'trait', x, y: 0, z, taille: 0.14, longueur, cap, auSol: true, matiere: 'violet' })
  const [mx, mz] = [(x1 + x2) / 2, (z1 + z2) / 2]
  return [
    mot('LES OBJETS', mx, 0, z1 - 1.2, 1.2, 0, 'violet'),
    bord(mx, z1, x2 - x1, 0),
    bord(mx, z2, x2 - x1, 0),
    bord(x1, mz, z2 - z1, 90),
    bord(x2, mz, z2 - z1, 90),
    mot('CAISSES', CAISSES.x, 0, CAISSES.z - 1.6, 0.6, 0),
    mot('MURET', MURET.x, 0, MURET.z - 1.5, 0.6, 0),
    mot('VITRINE', VITRINE.x, 0, VITRINE.z - 1.5, 0.6, 0),
    mot('COLONNES', COLONNES.x, 0, COLONNES.z - 1.6, 0.6, 0),
    mot('PANTIN', PANTIN.x, 0, PANTIN.z - 1.5, 0.6, 0),
    mot('BOULE', BOULE.x, 0, BOULE.z - 1.6, 0.6, 0),
    mot('VOITURE', VOITURE.x - 4.6, 0, VOITURE.z - 1.8, 0.5, 0),
    fleche(-13, 0, 33.4, 0, 1.4),
  ]
}

/** Un mannequin devant les caisses, à envoyer dedans. */
export const CIBLE: Mannequin = { x: CAISSES.x, y: 0, z: CAISSES.z - 2.9, cap: 180 }

export function objetsLibres(): Partie & { mannequins: Mannequin[]; libre: TerrainLibre } {
  const objets: ObjetLibre[] = []
  const ensembles: Ensemble[] = []
  /** Les range à la suite des autres. Renvoie de quoi les retrouver. */
  const ranger = (nouveaux: readonly ObjetLibre[]): { de: number; a: number } => {
    const de = objets.length
    objets.push(...nouveaux)
    return { de, a: objets.length }
  }

  ranger(caisses())
  const { large, haut, epais } = MESURES_DU_MURET
  ensembles.push({ ...ranger(briques()), solide: boite([MURET.x, 0, MURET.z], [large, haut, epais], 'corail'), passe: 13 })
  ensembles.push({ ...ranger(eclatsDeVerre()), solide: boite([VITRINE.x, VITRINE.bas, VITRINE.z], [VITRINE.large, VITRINE.haut, 0.05], 'vitrine'), casse: 3.4, passe: 8, verre: true })
  for (const cote of [-1, 1]) {
    ensembles.push({ ...ranger(morceauxDeColonne(cote)), solide: cylindre([COLONNES.x + cote * COLONNES.ecart, 0, COLONNES.z], COLONNES.rayon, COLONNES.haut, 'mur'), casse: 4.4, passe: 13 })
  }
  ranger([caisse([COLONNES.x, COLONNES.haut + 0.2, COLONNES.z], [4.1, 0.4, 0.85], 'corail', BOIS, 0.5)])
  const lePantin = pantin(objets.length)
  ranger(lePantin.objets)
  const boule = ranger([objet({ genre: 'boule', rayon: BOULE.rayon, chaine: BOULE.chaine }, [BOULE.x, BOULE.haut - BOULE.chaine, BOULE.z], 'metal', 900, { prise: 0.7 })]).de
  ranger(planches())
  ranger([objet({ genre: 'voiture', modele: 'citadine' }, [VOITURE.x + 0.1, VOITURE.haut, VOITURE.z], 'vertAuto', 200, { tour: [0, -Math.SQRT1_2, 0, Math.SQRT1_2], prise: 0.55 })])
  ranger(bidons())

  return {
    elements: decor(),
    peintures: peintures(),
    mannequins: [CIBLE],
    libre: {
      zone: ZONE,
      objets,
      ensembles,
      attaches: [...lePantin.attaches, { a: boule, b: null, ou: [BOULE.x, BOULE.haut, BOULE.z] }],
    },
  }
}
