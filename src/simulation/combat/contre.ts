import type { Jeu } from '../jeu'
import { PAS } from '../horloge'
import type { Mouvement } from '../mouvements/contrat'
import { frapper } from './lasso'
import type { Forme } from './formes'
import type { Mannequin } from './mannequin'

/** Où il dévie le coup dans son animation, de 0 à 1, comme dans animations_contre.py. Avant, son geste dure ce qu'il faut pour arriver pile avec le coup. Après, ce temps-là. En secondes. */
export const DEVIE = 0.5
const [AU_MOINS, SUIT] = [0.1, 0.13]
/** Tout s'arrête un instant quand les deux se touchent, en secondes. */
const ARRET = 0.1
/** Le coup vient jusqu'à lui depuis cette distance au plus, à cette hauteur près. En mètres. */
const [VIENT_DE, HAUTEUR] = [4.4, 1]
/** Là où ils se touchent, en mètres au-dessus du sol. */
const POITRINE = 1.35
/** Son bras arrête le poing un peu plus près de l'autre que de lui. */
const AU_CONTACT = 0.62
/** Il se plante sur ses pieds, à cette vivacité. */
const S_ARRETE = 16
/** Il lui fait face, en nombre de fois son allure habituelle. */
const PIVOT = 2

export interface Contre {
  forme: Forme
  lui: Mannequin | null
  /** Le temps avant qu'il ne dévie le coup, et où en est son geste, de 0 à 1. */
  attend: number
  place: number
  arret: number
}
export const sansContre = (): Contre => ({ forme: 'normale', lui: null, attend: 1, place: 1, arret: 0 })

/**
 * L'appui tombe pile pendant le signe jaune, après un moment sans frapper : c'est un contre, pas un coup.
 * Celui qui martèle la touche n'a jamais ce moment-là.
 */
export function vaContrer({ corps, combat, reglages, terrain }: Jeu, depuisLAppui: number): boolean {
  const { attaquant, reste } = combat.menace
  if (!attaquant || attaquant.trompe || attaquant.perdu || reglages.combat.contre === 0) return false
  if (reste > reglages.combat.parfaite || depuisLAppui < reglages.combat.contre) return false
  if (!corps.auSol || !corps.peutSeRelever(terrain)) return false
  return Math.hypot(attaquant.x - corps.x, attaquant.z - corps.z) < VIENT_DE && Math.abs(attaquant.y - corps.y) < HAUTEUR
}

/** Frapper pile quand le coup arrive : il le dévie, ouvre la garde de l'autre, et le finit dans le même geste, avec ce qu'il a en main. */
export const contre: Mouvement = {
  nom: 'contre',
  tient: true,
  coupe: true,
  sec: true,
  intouchable: true,

  peutCommencer: ({ combat }) => combat.contrera && combat.menace.attaquant !== null,

  commencer(jeu) {
    const { combat } = jeu
    const lui = combat.menace.attaquant!
    const attend = Math.max(AU_MOINS, lui.avantLeCoup)
    combat.contrera = false
    combat.demande = 0
    // Même gardé, cet appui a déjà tout dit.
    combat.depuisAppui = Infinity
    lui.arret = Math.max(lui.arret, attend - lui.avantLeCoup)
    lui.vise = true
    combat.contre = { forme: combat.style, lui, attend, place: 0, arret: 0 }
    if (combat.style === 'normale') combat.formes.rentrer(jeu, true)
    else combat.formes.sortir(jeu, true)
    jeu.verrou = 0
  },

  finir({ combat }) {
    if (combat.contre.lui) combat.contre.lui.vise = false
  },

  avancer(jeu, dt) {
    const { corps, combat, terrain } = jeu
    const { contre } = combat
    const { lui } = contre
    if (contre.arret > 0) {
      contre.arret -= dt
      return null
    }
    corps.filer(corps.direction, corps.vitesse * Math.exp(-S_ARRETE * dt))
    corps.suivreLeSol(terrain, dt)
    if (!corps.auSol) return 'chute'
    jeu.tournerVers(lui!.x - corps.x, lui!.z - corps.z, dt * PIVOT)

    if (contre.place < DEVIE) {
      // Quelqu'un d'autre l'a emporté entre-temps.
      if (lui!.etat !== 'attaque') return 'course'
      contre.place = Math.min(DEVIE, contre.place + (DEVIE * dt) / contre.attend)
      if (lui!.avantLeCoup <= 1.5 * PAS) devier(jeu, lui!)
      return null
    }
    contre.place = Math.min(1, contre.place + ((1 - DEVIE) * dt) / SUIT)
    if (contre.place < 1) return null
    combat.demande = PAS
    return frapper(jeu)
  },
}

/** Le coup part de côté, et sa garde avec. */
function devier(jeu: Jeu, lui: Mannequin): void {
  const { corps, combat } = jeu
  const [ex, ez] = [lui.x - corps.x, lui.z - corps.z]
  const loin = Math.hypot(ex, ez) || 1
  const [dx, dz] = [ex / loin, ez / loin]
  combat.contre.place = DEVIE
  combat.contre.arret = ARRET
  combat.menace.reveiller(jeu)
  lui.parer(dx, dz, ARRET, true)
  jeu.signaler({ nom: 'contre', forme: combat.contre.forme, x: corps.x + ex * AU_CONTACT, y: corps.y + POITRINE, z: corps.z + ez * AU_CONTACT, dx, dz })
}
