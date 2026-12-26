import { enDegres, hasard } from '../../commun/maths'
import type { Element, Feu, Peinture } from '../elements'
import { boite, cylindre } from '../formes'
import { arbre, rebuts } from '../pieces'
import { ARRET, type Bras, type Carrefour, carrefours, lelong } from '../reseau'
import { borne, feu, lampadaire, type Morceau, morceau } from '../rue'
import { guirlande } from './facades'
import { enX, enZ, facades, PORCHE, RESEAU, TROTTOIR } from './plan'

/** Les rues : leurs trottoirs, ce qui est peint au sol, leurs feux, leurs lampadaires, et le noir au bout. */

export const CARREFOURS: readonly Carrefour[] = carrefours(RESEAU)
const cote = ({ troncon }: Bras) => troncon.chaussee
/** Chaque rue une seule fois, vue d'un de ses bouts. */
const rues = CARREFOURS.flatMap((ici) => ici.bras.filter(({ noeud, vers }) => noeud < vers).map((bras) => ({ ici, bras, retour: CARREFOURS[bras.vers]!.bras.find(({ vers }) => vers === bras.noeud)! })))
const capDe = ({ x, z }: { x: number; z: number }): number => enDegres(Math.atan2(x, z))

function trottoirs(): Element[] {
  const elements: Element[] = []
  rues.forEach(({ ici, bras, retour }, n) => {
    const { chaussee, trottoir, pieton } = bras.troncon
    // Deux trottoirs qui se chevauchent ne sont pas tout à fait à la même hauteur : sinon l'image hésiterait entre eux.
    const haut = TROTTOIR + (n % 3) * 0.008
    if (pieton) {
      const milieu = lelong(ici, bras, bras.long / 2 - 4, 0)
      elements.push(boite([milieu.x, 0, milieu.z], [2 * (chaussee + trottoir), haut, bras.long - 1], 'trottoir', { cap: capDe(bras) }))
      return
    }
    for (const [sens, de, a] of [[1, bras.gauche, bras.long - retour.droite], [-1, bras.droite, bras.long - retour.gauche]] as const) {
      const { x, z } = lelong(ici, bras, (de + a) / 2, sens * (chaussee + trottoir / 2))
      elements.push(boite([x, 0, z], [trottoir, haut, a - de], 'trottoir', { cap: capDe(bras) }))
    }
  })
  for (const { coins } of CARREFOURS) for (const { x, z, rayon } of coins) elements.push(cylindre([x, 0, z], rayon, TROTTOIR - 0.008, 'trottoir'))
  return elements
}

/** Les passages piétons, les lignes d'arrêt, et celles du milieu. */
function marquages(): Peinture[] {
  const peintures: Peinture[] = []
  const trait = ({ x, z }: { x: number; z: number }, taille: number, longueur: number, cap: number, matiere: Peinture['matiere'] = 'mur') => peintures.push({ motif: 'trait', x, y: 0, z, taille, longueur, cap, auSol: true, matiere })
  for (const ici of CARREFOURS) {
    if (!ici.feux) continue
    for (const bras of ici.bras) {
      if (bras.troncon.pieton) continue
      const [cap, demi] = [capDe(bras), cote(bras)]
      const bandes = Math.floor((2 * demi - 0.8) / 1.4)
      for (let i = 0; i < bandes; i++) trait(lelong(ici, bras, bras.recul, (i - (bandes - 1) / 2) * 1.4), 2.6, 0.7, cap)
      trait(lelong(ici, bras, bras.recul + ARRET - 0.4, demi / 2), 0.4, demi - 0.4, cap)
    }
  }
  for (const { ici, bras, retour } of rues) {
    const { pieton, chaussee, voie } = bras.troncon
    if (pieton) continue
    const [de, a] = [Math.max(bras.recul, 2) + 4.5, bras.long - Math.max(retour.recul, 2) - 4.5]
    for (let d = de; d < a; d += 4) {
      trait(lelong(ici, bras, d, 0), 2, 0.16, capDe(bras), 'jaune')
      // L'avenue a une bande de plus de chaque côté : on s'y gare, on y court.
      if (chaussee > 8) for (const sens of [-1, 1]) trait(lelong(ici, bras, d, sens * (voie + 2.4)), 1.4, 0.14, capDe(bras))
    }
  }
  return peintures
}

/** Un feu à chaque passage piéton, du côté des voitures qui arrivent. */
export const FEUX: readonly Feu[] = CARREFOURS.flatMap((ici, noeud) =>
  ici.feux
    ? ici.bras.filter(({ troncon }) => !troncon.pieton).map((bras) => ({ ...lelong(ici, bras, bras.recul + 1.9, cote(bras) + 0.55), cap: capDe(bras), noeud, axe: bras.axe }))
    : [],
)
/** La hauteur de leurs ampoules, du vert au rouge. */
export const AMPOULES = [TROTTOIR + 3.32, TROTTOIR + 3.7, TROTTOIR + 4.08] as const

/** Le long de chaque rue : des lampadaires d'un côté puis de l'autre, des bornes, des arbres sur l'avenue, et des lanternes. */
function mobilier(): Morceau[] {
  const morceaux: Morceau[] = []
  rues.forEach(({ ici, bras, retour }, n) => {
    const { chaussee, pieton } = bras.troncon
    const cap = capDe(bras)
    const tirage = hasard(500 + n)
    const [de, a] = [pieton ? 4 : Math.max(bras.recul, 4) + 5, bras.long - (pieton ? 12 : Math.max(retour.recul, 4) + 5)]
    const grande = chaussee > 8
    const bord = pieton ? 5.2 : chaussee + 0.6
    const nombre = Math.max(1, Math.round((a - de) / (pieton ? 11 : grande ? 21 : 26)))
    const poser = (elements: Element[]) => morceaux.push(morceau({ elements }))
    for (let i = 0; i < nombre && a > de; i++) {
      const loin = de + ((i + 0.5) / nombre) * (a - de)
      for (const sens of grande ? [-1, 1] : [(i + n) % 2 ? 1 : -1]) {
        const { x, z } = lelong(ici, bras, loin, sens * bord)
        morceaux.push(lampadaire(x, z, cap - sens * 90, TROTTOIR))
        if (grande) {
          const la = lelong(ici, bras, loin + 6 + tirage() * 2, sens * (chaussee + 1.1))
          if (loin + 9 < a) poser(arbre(la.x, la.z, TROTTOIR, 1.05 + tirage() * 0.4, n * 31 + i * 2 + sens))
        }
      }
      const la = lelong(ici, bras, loin + 4, ((i + n) % 2 ? -1 : 1) * (bord + 0.2))
      if (tirage() < 0.3) poser(borne(la.x, la.z, TROTTOIR))
      else if (tirage() < 0.35) poser(rebuts(la.x, la.z, TROTTOIR, n * 7 + i))
    }
    // Des fils de lanternes, serrés dans les rues où l'on sort, rares ailleurs.
    const [u, v] = [(ici.x + CARREFOURS[bras.vers]!.x) / 2 - enX(0), (ici.z + CARREFOURS[bras.vers]!.z) / 2 - enZ(0)]
    const fete = u > -190 && v > -5 && v < 78
    for (let loin = de + 3; loin < a; loin += pieton ? 6 : fete ? 9 + tirage() * 5 : 24 + tirage() * 22) {
      const { x, z } = lelong(ici, bras, loin, 0)
      poser(guirlande(x, z, cap, 2 * facades(bras.troncon), 5.8 + tirage() * (grande ? 4 : 2.6), n + Math.round(loin)))
    }
  })
  return morceaux
}

/** Au bout d'une rue, un immeuble l'enjambe. Dessous, le noir : on ne va pas plus loin. */
function porches(): Element[] {
  return CARREFOURS.filter(({ bout, bras }) => bout && !bras[0]!.troncon.pieton).flatMap((ici, n) => {
    const bras = ici.bras[0]!
    const [cap, large, demi] = [capDe(bras), facades(bras.troncon), bras.troncon.chaussee]
    // Du bord du quartier jusqu'à l'entrée du porche.
    const bloc = (loin: number, gauche: number, bas: number, [l, h, p]: [number, number, number], matiere: Element['matiere'], role?: 'decor' | 'limite') => {
      const { x, z } = lelong(ici, bras, loin - 1, gauche)
      return boite([x, bas, z], [l, h, p], matiere, { cap, ...(role ? { role } : {}) })
    }
    const haut = 17 + ((n * 7) % 4) * 3.5
    const milieu = PORCHE / 2
    return [
      bloc(milieu, 0, 6, [2 * large, haut - 6, PORCHE], (['brique', 'crepi', 'briqueSombre', 'immeuble'] as const)[n % 4]!),
      bloc(milieu, 0, 5.8, [2 * large + 0.3, 0.4, PORCHE + 0.3], 'trottoir'),
      bloc(milieu, 0, haut, [2 * large + 0.4, 0.5, PORCHE + 0.4], 'trottoir'),
      ...[-1, 1].map((sens) => bloc(milieu, (sens * (large + demi + 0.4)) / 2, 0, [large - demi - 0.4, 6, PORCHE], 'beton')),
      bloc(1, 0, 0, [2 * demi + 1, 6, 0.5], 'encre', 'decor'),
      bloc(PORCHE - 1.2, 0, 0, [2 * large, 6, 0.4], 'mur', 'limite'),
    ]
  })
}

export function chaussees(): Morceau[] {
  return [
    morceau({ elements: [...trottoirs(), ...porches(), ...FEUX.flatMap(({ x, z, cap }) => feu(x, z, cap, TROTTOIR))], peintures: marquages() }),
    ...mobilier(),
  ]
}
