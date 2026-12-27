import type { Jeu } from '../jeu'
import type { Objet } from '../rue/remise'
import { suivreLeSol } from './au-sol'
import type { Mouvement } from './contrat'

/**
 * Les moments de chaque geste, en secondes : il est à la bonne distance, ses mains se referment, il peut repartir, et il a fini.
 * À garder d'accord avec `sources-perso/rue/animations_rue.py`.
 */
export const RAMASSE: Readonly<Record<Objet, { place: number; saisit: number; repart: number; dure: number }>> = {
  sac: { place: 0.3, saisit: 0.38, repart: 0.78, dure: 1.05 },
  chat: { place: 0.45, saisit: 0.78, repart: 1.25, dure: 1.5 },
}
/** L'objet est à cette distance devant lui quand il se baisse, en mètres. */
const DEVANT = 0.44
/** Il s'en approche ou s'en écarte à cette vitesse au plus, en m/s. */
const PAS_CHASSE = 7

/** Il va se placer à cette distance de ce point, tourné vers lui, en ce temps-là. */
export function seRanger(jeu: Jeu, but: { x: number; z: number }, distance: number, reste: number, dt: number): void {
  const { corps } = jeu
  const [dx, dz] = [but.x - corps.x, but.z - corps.z]
  const loin = Math.hypot(dx, dz)
  const [ux, uz] = loin > 0.02 ? [dx / loin, dz / loin] : [Math.sin(corps.cap), Math.cos(corps.cap)]
  jeu.tournerVers(ux, uz, dt)
  const vite = reste > dt ? Math.max(-PAS_CHASSE, Math.min(PAS_CHASSE, (loin - distance) / reste)) : 0
  corps.vx = ux * vite
  corps.vz = uz * vite
}

/** Il se baisse, prend le sac ou le chat, et se relève avec. Seul un incident le lance : voir `prendre`, dans rue/remise.ts. */
export const ramasser: Mouvement = {
  nom: 'ramasse',
  tient: true,
  intouchable: true,

  peutCommencer: () => false,

  commencer(jeu) {
    jeu.elan = 0
  },

  finir(jeu) {
    if (jeu.rue) jeu.rue.remise = null
  },

  avancer(jeu, dt) {
    const remise = jeu.rue?.remise
    if (!remise) return 'course'
    const { place, saisit, repart, dure } = RAMASSE[remise.quoi]
    const { depuisDebut: temps, ordres } = jeu
    jeu.garderLeSaut()
    seRanger(jeu, remise.ou, DEVANT, place - temps, dt)
    if (temps >= saisit) remise.fait = true
    const decolle = suivreLeSol(jeu, dt)
    if (decolle) return decolle
    return temps >= dure || (temps >= repart && (ordres.force > 0 || jeu.sautDemande > 0)) ? 'course' : null
  },
}
