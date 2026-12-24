import { approcher, borner } from '../../commun/maths'
import { MAINS_LEVEES } from '../corps'
import type { Jeu } from '../jeu'
import type { PriseDeBarre } from '../prises'
import type { Mouvement } from './contrat'
import { lancer } from './lancer'

/** Le centre de son corps : sa hauteur au-dessus des pieds, et sa distance aux mains. */
export const CENTRE = 0.95
const BRAS = MAINS_LEVEES - CENTRE
/** Il se balance comme un pendule de cette longueur, avec ce poids. */
const LONGUEUR = 1.35
const POIDS = 29
/** Ce que sa vitesse de rotation vaut en angle : de quoi savoir où il en est de son balancier. */
export const PULSATION = Math.sqrt(POIDS / LONGUEUR)
/** Vitesse de rotation en arrivant sur la barre, en radians par seconde. */
const [ROTATION_MIN, ROTATION_MAX] = [3.4, 9]
/** Il entretient son balancier jusqu'à cet angle. */
const BALANCIER = 1.25
const ENTRETIEN = 14
/** Il ne lâche la barre que vers le haut de son élan, à partir de cet angle. */
const ENVOL = 0.42
/** Il faut que la barre soit au moins un peu plus haut que son centre : sinon, il passe par-dessus. */
const SOUS_LA_BARRE = 0.15
/** Il ne reprend pas tout de suite la barre qu'il vient de lâcher. */
const OUBLI = 0.7

/** En l'air, une barre à portée de main : il s'y suspend et se balance. Espace le lance. */
export const barre: Mouvement = {
  nom: 'barre',
  tient: true,
  rend: true,

  peutCommencer: (jeu) => barreAPortee(jeu) !== null,

  commencer(jeu) {
    const { corps, appui } = jeu
    const prise = barreAPortee(jeu)!
    jeu.priseLachee = prise
    const { x, y, z } = pointDePrise(corps, prise)
    appui.x = x
    appui.y = y
    appui.z = z
    // Il se balance en travers de la barre, dans le sens où il arrive.
    const [fx, fz] = [prise.axeZ, -prise.axeX]
    const arrivee = corps.vx * fx + corps.vz * fz
    const sens = (Math.abs(arrivee) > 0.5 ? arrivee : Math.sin(corps.cap) * fx + Math.cos(corps.cap) * fz) < 0 ? -1 : 1
    appui.nx = -fx * sens
    appui.nz = -fz * sens
    appui.allure = Math.abs(arrivee)
    const devant = (corps.x - x) * fx * sens + (corps.z - z) * fz * sens
    appui.angle = borner(Math.atan2(devant, y - corps.y - CENTRE), -1.3, 1.3)
    const elan = (Math.abs(arrivee) * Math.cos(appui.angle) + corps.vy * Math.sin(appui.angle)) / BRAS
    appui.rotation = borner(elan, ROTATION_MIN, ROTATION_MAX)
    jeu.signaler({ nom: 'prise', genre: 'barre' })
  },

  avancer(jeu, dt) {
    const { corps, appui, reglages } = jeu
    const [fx, fz] = [-appui.nx, -appui.nz]
    if (jeu.lache) {
      jeu.depuisLacher = 0
      return 'chute'
    }

    // Espace pressé trop tôt attend le bon moment.
    const versLArriere = jeu.ordres.force > 0 && jeu.ordres.x * fx + jeu.ordres.z * fz < -0.3
    const sens = versLArriere ? -1 : 1
    if (jeu.sautDemande > 0 && appui.angle * sens > ENVOL) {
      const vitesse = Math.max(reglages.parkour.lancer, appui.allure * 0.97)
      lancer(jeu, fx * sens, fz * sens, vitesse, 6.4)
      jeu.depuisLacher = 0
      return 'envol'
    }
    jeu.garderLeSaut()

    const [devantAvant, basAvant] = [Math.sin(appui.angle) * BRAS, Math.cos(appui.angle) * BRAS]
    balancer(jeu, dt)
    const [devant, bas] = [Math.sin(appui.angle) * BRAS, Math.cos(appui.angle) * BRAS]
    const avance = devant - devantAvant
    corps.tenir(appui.x + fx * devant, appui.y - bas - CENTRE, appui.z + fz * devant, fx * avance, basAvant - bas, fz * avance, dt)
    jeu.tournerVers(fx, fz, dt)
    return null
  },
}

/** Un vrai pendule. Trop mou, il se relance ; trop fort, il se calme peu à peu. */
function balancer({ appui }: Jeu, dt: number): void {
  const force = PULSATION ** 2
  appui.rotation -= force * Math.sin(appui.angle) * dt
  const energie = appui.rotation ** 2 / 2 + force * (1 - Math.cos(appui.angle))
  const visee = approcher(energie, force * (1 - Math.cos(BALANCIER)), ENTRETIEN * dt)
  if (energie > 0.01) appui.rotation *= Math.sqrt(Math.max(0.5, visee / energie))
  appui.angle += appui.rotation * dt
  if (Math.abs(appui.angle) > Math.PI) appui.angle -= Math.sign(appui.angle) * 2 * Math.PI
}

/** Le point de la barre le plus proche de lui, sans aller jusqu'au bout. */
function pointDePrise(lui: { x: number; z: number }, { x, y, z, axeX, axeZ, demi }: PriseDeBarre) {
  const leLong = borner((lui.x - x) * axeX + (lui.z - z) * axeZ, 0.25 - demi, demi - 0.25)
  return { x: x + axeX * leLong, y, z: z + axeZ * leLong }
}

/** La barre qu'il peut attraper. `dans` : s'il continue tout droit pendant ce temps, en secondes. */
export function barreAPortee(jeu: Jeu, dans = 0): PriseDeBarre | null {
  const { corps, prises, reglages } = jeu
  if (corps.auSol || jeu.lache) return null
  const lui = { x: corps.x + corps.vx * dans, y: corps.y + corps.vy * dans, z: corps.z + corps.vz * dans }
  for (const prise of prises.barres) {
    if (prise === jeu.priseLachee && jeu.depuisLacher < OUBLI) continue
    const { x, y, z } = pointDePrise(lui, prise)
    const auDessus = y - lui.y - CENTRE
    if (auDessus > SOUS_LA_BARRE && Math.hypot(x - lui.x, auDessus, z - lui.z) < BRAS + reglages.parkour.allonge) return prise
  }
  return null
}
