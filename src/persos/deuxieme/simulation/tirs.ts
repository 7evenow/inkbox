import { angleCourt, borner } from '../../../commun/maths'
import { libre } from '../../../simulation/adversaires/adversaires'
import type { Effet } from '../../../simulation/adversaires/effets'
import type { Mannequin } from '../../../simulation/adversaires/mannequin'
import { suivreLeSol } from '../../../simulation/mouvements/au-sol'
import { veutGlisser } from './combat/esquive'
import type { Jeu, Mouvement } from './jeu'

/**
 * Ses explosions à distance. Un appui : une petite part de sa main vers ce qu'elle regarde, sans l'arrêter.
 * Gardé : elle se campe, et elle en part une grosse. Tout se paie sur sa réserve de vol.
 */

/** Gardée plus longtemps que ça, la touche la campe. Elle a tout chargé après cet autre temps, et garde la pose de son tir ce troisième. En secondes. */
export const [SE_CAMPE, A_FOND, SE_REMET] = [0.18, 0.75, 0.45]
/** La petite : son geste dure ça. Et l'explosion, petite ou grosse, ne part qu'une fois le bras tendu, après ce temps. En secondes. */
export const [GESTE, DETENTE] = [0.42, 0.08]
/** Ce qu'elles lui coûtent, en parts de sa réserve de vol : la petite, et la grosse à peine chargée puis à fond. */
export const [PETITE, GROSSE, TOUTE] = [0.2, 0.3, 0.55]
/** Un appui pendant un coup attend ce temps-là au plus. Et elle n'en jette pas deux plus vite que ça. En secondes. */
const [PATIENCE, ENTRE_DEUX] = [0.25, 0.22]
/** Elle file à cette vitesse, en m/s, et éclate d'elle-même après ces mètres-là. */
const [VITE, PORTEE] = [42, 34]
/** Elle touche à cette distance de sa poitrine, à cette hauteur, en mètres. */
const [PRES, POITRINE] = [0.75, 1.1]
/** Sa main : à cette hauteur, devant elle et de côté, en mètres. */
const [HAUTEUR, DEVANT, DE_COTE] = [1.15, 0.45, 0.22]
/** Elle vise d'elle-même qui est en face : à cet angle au plus de son regard ou du sien, en radians, et jusqu'à cette distance, en mètres. */
const [EN_FACE, JUSQUE_LA] = [1.25, 32]
/** Entre deux qui sont en face, un radian d'écart compte autant que ces mètres-là, et celui qui n'est que devant elle, hors du regard, autant de radians de plus. */
const [DE_TRAVERS, HORS_DU_REGARD] = [20, 0.35]
/** Campée, sa vitesse s'éteint à cette vivacité. */
const SE_PLANTE = 16
/** Ce qui l'occupe trop pour en jeter une. */
const PRISE_AILLEURS = ['saisie retournée', 'finisher', 'encaisser', 'éclipse', 'arrêt du moteur', 'arrêt de face', 'arrêt par derrière', 'arrêt par le flanc', 'coup']

/** Une de ses explosions, en route. */
export interface Projectile {
  x: number
  y: number
  z: number
  dx: number
  dy: number
  dz: number
  /** Le chemin fait, en mètres. */
  loin: number
  /** 0 : une petite. Au-dessus : une grosse, chargée d'autant, jusqu'à 1. */
  readonly charge: number
  readonly gros: boolean
  readonly cible: Mannequin | null
}

/** Campée pour la grosse : ce qu'elle a chargé, de 0 à 1, le temps depuis qu'elle a lâché, ou null tant qu'elle vise encore, et si c'est parti. */
export interface Visee {
  charge: number
  lachee: number | null
  partie: boolean
}

/** La petite : le temps depuis le début de son geste, et si c'est parti. */
export interface Jet {
  age: number
  parti: boolean
}

export class Tirs {
  /** Le temps depuis un appui qui n'a encore rien lancé. Null : aucun. */
  attente: number | null = null
  /** La touche est encore enfoncée. */
  gardee = false
  visee: Visee | null = null
  jet: Jet | null = null
  volants: Projectile[] = []
  private depuis = Infinity
  /** La main qui jette, ou a jeté la dernière : 1 la gauche, -1 la droite. */
  main = -1

  oublier(): void {
    this.attente = this.visee = this.jet = null
    this.volants = []
    this.depuis = Infinity
  }

  demander(jeu: Jeu): void {
    if (this.visee) return
    if (!assez(jeu, PETITE)) jeu.signaler({ nom: 'rien à exploser' })
    else {
      this.attente = 0
      this.gardee = true
    }
  }

  /** Il est temps de se camper : la touche est restée enfoncée. */
  get veutViser(): boolean {
    return this.attente !== null && this.gardee && this.attente >= SE_CAMPE
  }

  /** À chaque pas : un appui bref part tout de suite, sans rien arrêter. En l'air, gardée ou non, il n'y a pas de quoi se camper. */
  avancer(jeu: Jeu, dt: number): void {
    this.depuis += dt
    this.suivreLeJet(jeu, dt)
    if (this.attente === null) return
    this.attente += dt
    const enLAir = !jeu.corps.auSol && this.attente >= SE_CAMPE
    if (this.gardee && !enLAir) {
      // Occupée trop longtemps, elle l'oublie.
      if (this.attente > SE_CAMPE + PATIENCE && PRISE_AILLEURS.includes(jeu.mouvement)) this.attente = null
      return
    }
    if (PRISE_AILLEURS.includes(jeu.mouvement) || this.depuis < ENTRE_DEUX) {
      if (this.attente > SE_CAMPE + PATIENCE) this.attente = null
      return
    }
    this.attente = null
    this.main = choisirLaMain(jeu, this.main)
    this.jet = { age: 0, parti: false }
    this.depuis = 0
  }

  /** Son bras part devant : l'explosion naît quand il est tendu. À l'arrêt, elle se tourne vers qui elle vise. */
  private suivreLeJet(jeu: Jeu, dt: number): void {
    const { jet } = this
    if (!jet) return
    // Un coup la prend avant : rien ne part, et rien n'est dépensé.
    if (!jet.parti && PRISE_AILLEURS.includes(jeu.mouvement)) {
      this.jet = null
      return
    }
    jet.age += dt
    const { corps, ordres } = jeu
    if (corps.auSol && ordres.force < 0.2) {
      const { cible, dx, dz } = viser(jeu)
      jeu.tournerVers(cible ? cible.x - corps.x : dx, cible ? cible.z - corps.z : dz, dt)
    }
    if (!jet.parti && jet.age >= DETENTE) {
      jet.parti = true
      this.lancer(jeu, null)
    }
    if (jet.age >= GESTE) this.jet = null
  }

  /** La voilà partie de sa main. `charge` : de 0 à 1 pour la grosse, null pour la petite. */
  lancer(jeu: Jeu, charge: number | null): void {
    const { corps, pouvoirs } = jeu
    const { duree } = pouvoirs.reglages.vol
    // Trop peu en réserve pour une grosse : elle part moins chargée, ou petite.
    const permis = duree > 0 ? (pouvoirs.resteDeVol / duree - GROSSE) / (TOUTE - GROSSE) : 1
    const gros = charge !== null && permis >= -1e-6
    const force = gros ? Math.min(charge, Math.max(0, permis)) : 0
    if (!assez(jeu, PETITE)) return jeu.signaler({ nom: 'rien à exploser' })
    pouvoirs.resteDeVol = Math.max(0, pouvoirs.resteDeVol - duree * (gros ? GROSSE + (TOUTE - GROSSE) * force : PETITE))
    pouvoirs.speciaux.depenser()
    this.depuis = 0

    const { cible, dx: ax, dz: az } = viser(jeu)
    // La grosse part toujours de sa droite : c'est elle qui la charge.
    if (gros) this.main = -1
    const x = corps.x + Math.sin(corps.cap) * DEVANT + Math.cos(corps.cap) * DE_COTE * this.main
    const z = corps.z + Math.cos(corps.cap) * DEVANT - Math.sin(corps.cap) * DE_COTE * this.main
    const y = corps.y + HAUTEUR
    let [dx, dy, dz] = [ax, 0, az]
    if (cible) [dx, dy, dz] = [cible.x - x, cible.y + POITRINE - y, cible.z - z]
    else dy = Math.tan(borner(jeu.ordres.hausse, -0.1, 0.8))
    const long = Math.hypot(dx, dy, dz) || 1
    const projectile: Projectile = { x, y, z, dx: dx / long, dy: dy / long, dz: dz / long, loin: 0, charge: force, gros, cible }
    this.volants.push(projectile)
    jeu.signaler({ nom: 'tir', gros, charge: force, main: this.main, x, y, z, dx: projectile.dx, dy: projectile.dy, dz: projectile.dz })
  }

  /** Ce qu'elle a lancé avance, et éclate sur ce qu'il touche. */
  atteindre(jeu: Jeu, dt: number): void {
    if (this.volants.length === 0) return
    this.volants = this.volants.filter((tir) => avancerLeTir(jeu, tir, dt))
  }
}

/** Sa réserve a de quoi payer cette part. */
function assez({ pouvoirs: { resteDeVol, reglages: { vol } } }: Jeu, part: number): boolean {
  return resteDeVol >= vol.duree * part - 1e-6
}

/** La main du côté où elle vise. Droit devant, une fois l'une, une fois l'autre. */
function choisirLaMain(jeu: Jeu, avant: number): number {
  const { cible, dx, dz } = viser(jeu)
  const { corps } = jeu
  const cote = angleCourt((cible ? Math.atan2(cible.x - corps.x, cible.z - corps.z) : Math.atan2(dx, dz)) - corps.cap)
  return Math.abs(cote) > 0.35 ? Math.sign(cote) : -avant
}

/** Qui elle vise : l'ennemi en face d'elle, le plus près de son regard. Et la direction de ce regard à plat. */
export function viser(jeu: Jeu): { cible: Mannequin | null; dx: number; dz: number } {
  const { corps, ordres, adversaires } = jeu
  const regard = ordres.regard ?? corps.cap
  const [dx, dz] = [Math.sin(regard), Math.cos(regard)]
  const lui = jeu.boss?.boss
  let cible: Mannequin | null = null
  let meilleure = Infinity
  for (const un of lui ? [lui] : adversaires.mannequins) {
    const loin = Math.hypot(un.x - corps.x, un.z - corps.z)
    if (!un.debout || loin < 0.8 || loin > JUSQUE_LA) continue
    const vers = Math.atan2(un.x - corps.x, un.z - corps.z)
    const angle = Math.min(Math.abs(angleCourt(vers - regard)), Math.abs(angleCourt(vers - corps.cap)) + HORS_DU_REGARD)
    const note = loin + angle * DE_TRAVERS
    if (angle > EN_FACE || note >= meilleure || !libre(jeu, un)) continue
    cible = un
    meilleure = note
  }
  return { cible, dx, dz }
}

/** Faux : elle a éclaté. */
function avancerLeTir(jeu: Jeu, tir: Projectile, dt: number): boolean {
  const { cible } = tir
  // Elle suit qui elle vise, tant qu'il est là.
  if (cible?.debout) {
    const [ex, ey, ez] = [cible.x - tir.x, cible.y + POITRINE - tir.y, cible.z - tir.z]
    const long = Math.hypot(ex, ey, ez) || 1
    ;[tir.dx, tir.dy, tir.dz] = [ex / long, ey / long, ez / long]
  }
  const pas = VITE * dt
  const mur = jeu.terrain.rayon(tir.x, tir.y, tir.z, tir.dx, tir.dy, tir.dz, pas)
  const fait = mur ? mur.distance : pas
  const touche = surSaRoute(jeu, tir, fait)
  const avance = touche ? touche.avance : fait
  tir.x += tir.dx * avance
  tir.y += tir.dy * avance
  tir.z += tir.dz * avance
  tir.loin += avance
  if (!touche && !mur && tir.loin < PORTEE) return true
  if (touche) frapper(tir, touche.lui)
  jeu.signaler({ nom: 'tir éclate', gros: tir.gros, charge: tir.charge, touche: touche !== null, x: tir.x, y: tir.y, z: tir.z, dx: tir.dx, dy: tir.dy, dz: tir.dz })
  return false
}

/** Le premier sur son chemin, à ce pas. */
function surSaRoute(jeu: Jeu, tir: Projectile, pas: number): { lui: Mannequin; avance: number } | null {
  const lui = jeu.boss?.boss
  let choix: { lui: Mannequin; avance: number } | null = null
  for (const un of lui ? [lui] : jeu.adversaires.mannequins) {
    if (!un.debout) continue
    const [ex, ey, ez] = [un.x - tir.x, un.y + POITRINE - tir.y, un.z - tir.z]
    const avance = borner(ex * tir.dx + ey * tir.dy + ez * tir.dz, 0, pas)
    if (Math.hypot(ex - tir.dx * avance, ey - tir.dy * avance, ez - tir.dz * avance) > PRES) continue
    if ((choix === null || avance < choix.avance) && libre(jeu, un)) choix = { lui: un, avance }
  }
  return choix
}

/** Toujours moins qu'au corps à corps. À un boss, une grosse à fond coûte ce que coûte une fin d'enchaînement. */
function frapper({ gros, charge, dx, dz }: Projectile, lui: Mannequin): void {
  const long = Math.hypot(dx, dz) || 1
  let effet: Effet = { genre: 'encaisse', reaction: 'visage', miroir: false, pousse: 1.5 }
  if (gros && lui.estUnBoss) effet = charge >= 0.99 ? { genre: 'tranche', pousse: 2 } : { genre: 'encaisse', reaction: 'fort', miroir: false, pousse: 2 }
  else if (gros) effet = { genre: 'projette', plie: true, pousse: 6 + 4 * charge, monte: 3, releve: true }
  lui.recevoir(effet, dx / long, dz / long, 0, 0)
}

/** Campée, la grosse se charge entre ses mains. Elle part quand on lâche la touche. */
export const tirer: Mouvement = {
  nom: 'tir',

  peutCommencer(jeu) {
    const { corps, terrain, pouvoirs: { tirs } } = jeu
    return tirs.veutViser && corps.auSol && !jeu.tient && corps.peutSeRelever(terrain) && assez(jeu, PETITE)
  },

  commencer(jeu) {
    const { pouvoirs, pouvoirs: { tirs } } = jeu
    pouvoirs.neRienCharger()
    jeu.verrou = 0
    tirs.attente = null
    tirs.jet = null
    tirs.visee = { charge: 0, lachee: null, partie: false }
  },

  finir({ pouvoirs: { tirs } }) {
    tirs.visee = null
  },

  avancer(jeu, dt) {
    const { corps, pouvoirs: { tirs } } = jeu
    const visee = tirs.visee!
    const part = Math.exp(-SE_PLANTE * dt)
    corps.vx *= part
    corps.vz *= part
    const tombe = suivreLeSol(jeu, dt)
    if (tombe) return tombe
    if (visee.lachee !== null) {
      visee.lachee += dt
      if (!visee.partie && visee.lachee >= DETENTE) {
        visee.partie = true
        tirs.lancer(jeu, visee.charge)
      }
      return visee.lachee < SE_REMET ? null : 'course'
    }
    // Elle renonce : un saut ou une glissade, et rien n'est dépensé.
    if (jeu.sautDemande > 0 || veutGlisser(jeu)) return 'course'
    const { cible, dx, dz } = viser(jeu)
    jeu.tournerVers(cible ? cible.x - corps.x : dx, cible ? cible.z - corps.z : dz, dt)
    visee.charge = Math.min(1, visee.charge + dt / A_FOND)
    if (!tirs.gardee) visee.lachee = 0
    return null
  },
}
