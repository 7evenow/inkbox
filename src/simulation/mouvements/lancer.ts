import { borner } from '../../commun/maths'
import { MAINS_LEVEES } from '../corps'
import { PAS } from '../horloge'
import type { Jeu } from '../jeu'
import type { PriseDeBarre } from '../prises'
import { graviteEnVol } from './en-lair'

/** Il vise une barre entre ces deux distances. */
const [PRES, LOIN] = [1.4, 7]
/** Ses mains arrivent un peu avant la barre, pour s'y balancer. */
const AVANT_LA_BARRE = 0.35
/** Ce qu'il peut donner vers le haut, en m/s. */
const [HAUT_MIN, HAUT_MAX] = [-1.5, 10.5]
/** Ses mains peuvent arriver un peu trop haut ou trop bas : la barre reste à portée. */
const A_PEU_PRES = 0.4
/** S'il ne peut pas l'atteindre à cette vitesse, il essaie un peu moins vite, ou un peu plus. */
const ESSAIS = [1, 0.85, 1.15, 0.7, 1.3, 0.55]

/** Le lance dans une direction. S'il y a une barre plus loin, il la vise. */
export function lancer(jeu: Jeu, dx: number, dz: number, vitesse: number, vyLibre: number): void {
  const { corps } = jeu
  const visee = viser(jeu, dx, dz, vitesse)
  corps.vx = dx * (visee?.vitesse ?? vitesse)
  corps.vz = dz * (visee?.vitesse ?? vitesse)
  corps.vy = visee?.vy ?? vyLibre
  if (visee) jeu.verrouiller(visee.duree, visee.duree)
  jeu.sautDemande = 0
  jeu.appuiNeuf = false
  jeu.signaler({ nom: 'lancer' })
}

interface Visee {
  vitesse: number
  vy: number
  duree: number
}

function viser(jeu: Jeu, dx: number, dz: number, vitesse: number): Visee | null {
  let choix: Visee | null = null
  let distance = LOIN
  for (const barre of jeu.prises.barres) {
    const ecart = barre === jeu.priseLachee ? 0 : distanceVers(jeu, barre, dx, dz)
    if (ecart < PRES || ecart > distance) continue
    const montee = barre.y - MAINS_LEVEES - jeu.corps.y
    const visee = viserA(jeu, ecart - AVANT_LA_BARRE, montee, vitesse)
    if (!visee) continue
    choix = visee
    distance = ecart
  }
  return choix
}

/** Distance jusqu'à la barre, droit devant. 0 s'il passe à côté. */
export function distanceVers({ corps }: Jeu, { x, z, axeX, axeZ, demi }: PriseDeBarre, dx: number, dz: number): number {
  const croise = dx * axeZ - dz * axeX
  if (Math.abs(croise) < 0.5) return 0
  const [ex, ez] = [x - corps.x, z - corps.z]
  const leLong = (ex * dz - ez * dx) / croise
  return Math.abs(leLong) < demi ? (ex * axeZ - ez * axeX) / croise : 0
}

function viserA(jeu: Jeu, distance: number, montee: number, vitesse: number): Visee | null {
  for (const essai of ESSAIS) {
    const allure = vitesse * essai
    const duree = distance / allure
    if (hauteurApres(jeu, HAUT_MIN, duree) > montee + A_PEU_PRES || hauteurApres(jeu, HAUT_MAX, duree) < montee - A_PEU_PRES) continue
    let [bas, haut] = [HAUT_MIN, HAUT_MAX]
    for (let i = 0; i < 12; i++) {
      const milieu = (bas + haut) / 2
      if (hauteurApres(jeu, milieu, duree) < montee) bas = milieu
      else haut = milieu
    }
    return { vitesse: allure, vy: haut, duree }
  }
  return null
}

/** De combien il aura monté après cette durée, en partant à cette vitesse. */
function hauteurApres({ reglages }: Jeu, vy: number, duree: number): number {
  let y = 0
  for (let reste = duree; reste > 0; reste -= PAS) {
    const pas = borner(reste, 0, PAS)
    const gravite = graviteEnVol(reglages.saut, vy, true)
    y += vy * pas - (gravite * pas * pas) / 2
    vy = Math.max(vy - gravite * pas, -reglages.saut.chuteMax)
  }
  return y
}
