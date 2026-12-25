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
/** Le coup vient jusqu'à lui depuis cette distance au plus. L'autre est plus loin, jusque-là : il va au-devant. En mètres. */
const [VIENT_DE, AU_DEVANT] = [4.4, 7.5]
/** À cette hauteur près, le coup le toucherait. Pas encore reposé, il redescend à cette vitesse. */
const [HAUTEUR, REDESCEND] = [1.1, 5]
/** Appuyer ce temps-là avant le jaune compte encore. En secondes. */
const EN_AVANCE = 0.08
/** Personne à contrer : le même geste, dans le vide, en ce temps-là. Dès cette part, il peut repartir. Il ralentit à peine. */
const [A_VIDE, REPART, RALENTIT] = [0.32, 0.6, 4]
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
  /** Il va au-devant de lui, à cette vitesse. */
  devant: number
  place: number
  arret: number
}
export const sansContre = (): Contre => ({ forme: 'normale', lui: null, attend: 1, devant: 0, place: 1, arret: 0 })

/**
 * L'appui tombe pile pendant le signe jaune, sur celui qui attaque, où qu'il soit et quel que soit celui que le perso frappait.
 * Celui qui martèle la touche n'y arrive jamais : il faut l'avoir laissée un moment.
 */
function tombePile({ corps, combat, reglages, terrain }: Jeu): boolean {
  const { attaquant, reste } = combat.menace
  if (!attaquant || attaquant.trompe || attaquant.perdu) return false
  if (reste > reglages.combat.parfaite + EN_AVANCE) return false
  if (!corps.peutSeRelever(terrain)) return false
  return Math.hypot(attaquant.x - corps.x, attaquant.z - corps.z) < AU_DEVANT && Math.abs(attaquant.y - corps.y) < HAUTEUR
}

/** Ce que donne un appui sur sa touche. Trop vite après le précédent, rien. */
export function vaContrer(jeu: Jeu, depuisLAppui: number): 'pile' | 'à vide' | null {
  const { contre: calme } = jeu.reglages.combat
  if (calme === 0 || depuisLAppui < calme) return null
  return tombePile(jeu) ? 'pile' : 'à vide'
}

/** Sa touche, pile quand le coup arrive : il le dévie, ouvre la garde de l'autre, et le finit dans le même geste, avec ce qu'il a en main. */
export const contre: Mouvement = {
  nom: 'contre',
  tient: true,
  coupe: true,
  sec: true,
  intouchable: true,

  peutCommencer(jeu) {
    const { combat, corps, terrain } = jeu
    // Dans le vide, le geste ne coupe rien.
    return combat.contrera === 'pile' || (combat.contrera === 'à vide' && !jeu.tient && corps.auSol && corps.peutSeRelever(terrain))
  },

  commencer(jeu) {
    const { combat, corps } = jeu
    const lui = combat.contrera === 'pile' ? combat.menace.attaquant : null
    const attend = Math.max(AU_MOINS, lui?.avantLeCoup ?? 0)
    let devant = 0
    combat.contrera = null
    combat.demande = 0
    combat.depuisAppui = Infinity
    if (lui) {
      // Même figé par le coup que le perso donnait, il repart : les deux gestes finissent ensemble.
      lui.arret = attend - lui.avantLeCoup
      lui.vise = true
      const [ex, ez] = [lui.x - corps.x, lui.z - corps.z]
      const loin = Math.hypot(ex, ez)
      devant = Math.max(0, loin - VIENT_DE) / attend
      if (devant > 0) corps.filer(Math.atan2(ex, ez), devant)
      if (!corps.auSol) corps.vy = Math.min(corps.vy, -REDESCEND)
    }
    combat.contre = { forme: combat.style, lui, attend, devant, place: 0, arret: 0 }
    if (combat.style === 'normale') combat.formes.rentrer(jeu, true)
    else combat.formes.sortir(jeu, true)
    jeu.verrou = 0
  },

  finir({ combat }) {
    if (combat.contre.lui) combat.contre.lui.vise = false
  },

  avancer(jeu, dt) {
    const { corps, combat, ordres, terrain, reglages: { saut } } = jeu
    const { contre } = combat
    const { lui } = contre
    if (contre.arret > 0) {
      contre.arret -= dt
      return null
    }
    if (contre.devant === 0 || contre.place >= DEVIE) corps.filer(corps.direction, corps.vitesse * Math.exp(-(lui ? S_ARRETE : RALENTIT) * dt))
    if (corps.auSol) corps.suivreLeSol(terrain, dt)
    else corps.voler(terrain, saut.chute, saut.chuteMax, dt)
    if (!lui) {
      if (!corps.auSol) return 'chute'
      if (combat.demande > 0) return frapper(jeu)
      contre.place = Math.min(1, contre.place + dt / A_VIDE)
      return contre.place === 1 || (contre.place > REPART && ordres.force > 0) ? 'course' : null
    }
    jeu.tournerVers(lui.x - corps.x, lui.z - corps.z, dt * PIVOT)

    if (contre.place < DEVIE) {
      // Quelqu'un d'autre l'a emporté entre-temps.
      if (lui.etat !== 'attaque') return 'course'
      contre.place = Math.min(DEVIE, contre.place + (DEVIE * dt) / contre.attend)
      if (lui.avantLeCoup <= 1.5 * PAS || contre.place >= DEVIE) devier(jeu, lui)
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
