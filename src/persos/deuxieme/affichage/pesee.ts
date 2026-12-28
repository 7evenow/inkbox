import type { Camera } from '../../../affichage/camera'
import { type Eclair, sansEclair } from '../../../affichage/rendu'
import { lisser, melanger, palier } from '../../../commun/maths'
import type { Ralenti } from '../simulation/combat/partition'
import type { Evenement } from '../simulation/evenements'

/** Celui qu'elle vient de finir, le dernier debout, celui dont elle arrête le coup, et celui qu'elle évite au tout dernier moment : la vitesse du jeu au plus lent, combien de temps il y reste, combien il met à en revenir, en secondes, et de combien la caméra se rapproche, de 0 à 1. */
const [UN, DERNIER, CONTRE, ESQUIVE] = [
  { lent: 0.4, tient: 0.06, revient: 0.18, pres: 0.6 },
  { lent: 0.32, tient: 0.1, revient: 0.24, pres: 1 },
  { lent: 0.4, tient: 0.03, revient: 0.1, pres: 0.4 },
  { lent: 0.28, tient: 0.13, revient: 0.14, pres: 0.4 },
]
/** Sa grande vrille faite au dernier moment : le temps ralentit un peu plus longtemps, on la voit tourner. */
const VRILLE = { lent: 0.3, tient: 0.22, revient: 0.2, pres: 0.35 }
/** L'instant où elle se jette dans un coup de grâce, et celui où elle l'achève. La scène a sa caméra : celle du jeu ne s'approche pas. Et tout éclate d'abord à pleine vitesse, ce temps-là, en secondes : le ralenti vient quand il est déjà parti. */
const [SE_JETTE, ACHEVE] = [
  { lent: 0.34, tient: 0.1, revient: 0.12, pres: 0 },
  { lent: 0.2, tient: 0.24, revient: 0.24, pres: 0 },
]
const ECLATE = 0.075
/** Quand elle l'arrête, tout se fige ce temps-là avant le ralenti. Quand elle l'évite, elle part d'abord à toute vitesse, ce temps-là : c'est en plein vol qu'on la voit. En secondes. */
const [SE_FIGE, S_ENVOLE] = [0.1, 0.22]
/** Elle se rapproche à cette vivacité, et repart à celle-ci. */
const [VIENT, S_ELOIGNE] = [26, 5.5]
/** Dès qu'elle repart, le jeu retrouve toute sa vitesse. */
export const REPART: readonly Evenement['nom'][] = ['coup', 'saut', 'second saut', 'explosion', 'glissade', 'retour']
/** Avant une éclipse, la ville s'assombrit à cette vivacité, et s'éclaircit à celle-ci. */
const [S_ASSOMBRIT, S_ECLAIRCIT] = [11, 4.5]
/** Quand elle achève quelqu'un, l'image claque : autant de dessins, chacun ce temps-là, en secondes, et la couleur de leurs traits. */
const [DESSINS, UN_DESSIN] = [3, 0.045]
const ORANGE = [1, 0.56, 0.12] as const

/** Le coup qui finit quelqu'un pèse, et un contre aussi, un peu moins, ou une esquive au dernier moment : après l'arrêt du choc, on le voit partir au ralenti, un court instant, et de plus près. Un coup de grâce suspend le temps quand il veut, et son dernier choc fait claquer l'image. Au temps du joueur. */
export class Pesee {
  readonly eclair: Eclair = { ...sansEclair(), teinte: ORANGE }
  private lequel: Ralenti & { pres: number } = UN
  /** Temps depuis la fin de l'arrêt : négatif, il dure encore. */
  private depuis = Infinity
  private pres = 0
  /** Un coup de grâce se joue : ses explosions ne pressent pas le temps. */
  private enScene = false
  /** Temps depuis qu'elle en a achevé un. */
  private claque = Infinity
  private readonly ou = { x: 0, y: 0, z: 0 }

  /** Elle s'arme pour s'éclipser : la ville s'assombrit autour d'elle, et s'éclaircit dès qu'elle est partie. */
  assombrir(oui: boolean, dt: number): void {
    this.eclair.ombre = lisser(this.eclair.ombre ?? 0, oui ? 1 : 0, oui ? S_ASSOMBRIT : S_ECLAIRCIT, dt)
    if (this.eclair.ombre < 0.004) this.eclair.ombre = 0
  }

  reagir(evenement: Evenement): void {
    if (evenement.nom === 'finisher' || evenement.nom === 'finisher fini' || evenement.nom === 'retour') this.enScene = evenement.nom === 'finisher'
    if (evenement.nom === 'finisher') this.ralentir(SE_JETTE, 0)
    else if (evenement.nom === 'ralenti') this.ralentir({ ...evenement, pres: 0 }, 0)
    else if (evenement.nom === 'coup de grâce') {
      this.ralentir(this.enScene ? ACHEVE : evenement.dernier ? DERNIER : UN, evenement.arret + (this.enScene ? ECLATE : 0), evenement)
      if (this.enScene) this.claque = 0
    } else if (evenement.nom === 'contre') this.ralentir(CONTRE, SE_FIGE, evenement)
    else if (evenement.nom === 'esquive' && evenement.parfaite) this.ralentir(ESQUIVE, S_ENVOLE, evenement)
    else if (evenement.nom === 'grande esquive' && evenement.parfaite) this.ralentir(VRILLE, S_ENVOLE, evenement)
    else if (REPART.includes(evenement.nom) && !(evenement.nom === 'explosion' && (this.enScene || evenement.genre === 'esquive'))) this.depuis = Infinity
  }

  /** `dans` : le temps que le jeu garde encore sa vitesse, en secondes. */
  private ralentir(lequel: Ralenti & { pres: number }, dans: number, ou?: Readonly<Record<'x' | 'y' | 'z', number>>): void {
    this.lequel = lequel
    this.depuis = -dans
    if (ou) Object.assign(this.ou, { x: ou.x, y: ou.y, z: ou.z })
  }

  /** Rend la vitesse du jeu, de 0 à 1. */
  avancer(camera: Camera, dt: number): number {
    this.depuis += dt
    this.claque += dt
    const { lent, tient, revient, pres } = this.lequel
    const vient = this.depuis < tient
    this.pres = lisser(this.pres, vient ? pres : 0, vient ? VIENT : S_ELOIGNE, dt)
    camera.approcher(this.ou, this.pres)
    if (this.depuis < 0 || this.depuis > tient + revient) return 1
    return melanger(lent, 1, palier(tient, tient + revient, this.depuis))
  }

  /** `force` : celle de l'éclair, de 0 à 1. À appeler une fois la caméra placée. */
  eclairer(camera: Camera, force: number): void {
    const { eclair } = this
    const dessin = Math.floor(this.claque / UN_DESSIN)
    eclair.force = dessin < DESSINS ? force : 0
    if (eclair.force === 0) return
    const place = camera.situer(this.ou.x, this.ou.y, this.ou.z)
    Object.assign(eclair, { dessin, x: place?.x ?? 0.5, y: place ? 1 - place.y : 0.5 })
  }
}
