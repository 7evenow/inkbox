import { angleCourt, borner } from '../../commun/maths'
import type { Jeu } from '../jeu'
import type { Solide } from '../terrain'
import { suivreLeSol } from './au-sol'
import type { Mouvement } from './contrat'

/**
 * Ce qui arrive à un perso qu'un coup touche, quel qu'il soit. Chacun a ses gestes à lui ; les trajectoires, elles, sont les mêmes pour tous.
 * `coup` : il recule sur ses pieds. `bascule` : un coup qu'on ne pare pas, il part sur le dos. `envol` : ce qui crève sous lui le soulève.
 * `balayage` : pris de côté, il est fauché. Après les trois derniers, il tape le sol, reste un instant, et se relève.
 */
export type SorteDeChoc = 'coup' | 'bascule' | 'envol' | 'balayage'
/** D'où vient le coup, vu de lui. */
export type CoteDuChoc = 'devant' | 'dos' | 'cote'
export type PhaseDuChoc = 'debout' | 'air' | 'sol' | 'releve'

/** Ce qui le met au tapis pour de bon, à partir de cette force : une grosse batte, une charge. De côté, moins que ça suffit à le faucher. */
export const [GROS, FAUCHE] = [1.7, 1.45]
/** Sa vitesse à plat et vers le haut, au départ de chaque envol, en m/s. */
const ENVOLS = { bascule: [7.5, 6], envol: [2.4, 10.5], balayage: [7, 4.8] } as const
/** Sur ses pieds, il recule à cette vitesse, puis freine, en m/s et en m/s². */
const [RECUL, FREIN] = [5.2, 12]
/** Étendu, il glisse encore, en m/s². */
const RACLE = 16
/** Étendu : ce qu'il reste au moins, puis au plus. Puis il se relève, et peut repartir avant la fin passé ce temps-là. En secondes. */
export const [ETOURDI, ETENDU, RELEVE, REPART] = [0.2, 0.45, 0.55, 0.34]
/** Parti dans le vide ce temps-là, si loin du sol, il se rattrape : c'est une chute. En secondes et en mètres. */
const [PERDU, HAUT] = [0.9, 3]
/** Projeté vers un mur, il tombe au moins à cette distance de lui : plus près, la caméra n'a plus de place derrière et le perd. En mètres. */
const GARDE = 2.4
/** À cette hauteur, ce qu'il rencontre est un mur, pas une voiture par-dessus laquelle on voit encore. Et l'écart des deux rayons de côté. En mètres. */
const [A_HAUTEUR, DE_CHAQUE_COTE] = [1.8, 0.6]

/** Ce qui arrête aussi la caméra : ni un poteau mince, ni un mur qu'on ne voit pas. */
const estUnMur = ({ element: { fin, role, masque } }: Solide): boolean => !fin && (role !== 'invisible' || masque === true) && role !== 'limite'

export class Encaissement {
  sorte: SorteDeChoc = 'coup'
  de: CoteDuChoc = 'devant'
  /** Le coup vient de sa droite : les gestes de côté se jouent en miroir. */
  miroir = false
  phase: PhaseDuChoc = 'debout'
  /** Depuis quand il en est à cette phase, en secondes. */
  depuis = 0
  /** Sur ses pieds, le temps que dure le coup, en secondes. */
  debout = 1
  /** Sa vitesse vers le haut au départ de l'envol, en m/s : l'image mesure sa chute avec. */
  elan = 1
  /** Ce que sa vitesse sera, au départ. */
  private vitesse = 0
  private direction = 0

  /** Où en est son envol, pour l'image : 0 au départ, 0,5 au plus haut, 1 quand il retombe aussi vite qu'il est parti. */
  chute(vy: number): number {
    return borner((this.elan - vy) / (2 * this.elan), 0, 1)
  }

  /**
   * Un coup arrive, poussant vers `dx`, `dz`. `force` : 1 pour un coup ordinaire. `sorte` : ce que dit celui qui frappe ; de côté, il peut en être autrement.
   * Il se place face au coup, dos à lui, ou de profil, pour que le geste aille dans le bon sens.
   */
  preparer({ corps }: Jeu, dx: number, dz: number, force: number, sorte: SorteDeChoc = 'coup'): void {
    const angle = Math.atan2(dx, dz)
    const ecart = angleCourt(angle - corps.cap)
    const de: CoteDuChoc = Math.abs(ecart) > (3 * Math.PI) / 4 ? 'devant' : Math.abs(ecart) < Math.PI / 4 ? 'dos' : 'cote'
    if (sorte === 'coup' && force >= GROS) sorte = 'bascule'
    if (de === 'cote' && (sorte === 'bascule' || (sorte === 'coup' && force >= FAUCHE))) sorte = 'balayage'
    this.sorte = sorte
    this.de = sorte === 'balayage' ? 'cote' : sorte === 'coup' ? de : 'devant'
    // Poussé vers sa gauche : le coup vient de sa droite.
    this.miroir = ecart > 0
    this.direction = angle
    this.vitesse = sorte === 'coup' ? RECUL * force : ENVOLS[sorte][0] * borner(force, 0.85, 1.3)
    corps.cap = this.de === 'devant' ? angle + Math.PI : this.de === 'dos' ? angle : angle + (this.miroir ? -Math.PI / 2 : Math.PI / 2)
  }

  /** Le coup part : à appeler quand son mouvement commence. */
  partir(jeu: Jeu, debout: number): void {
    const { corps } = jeu
    this.depuis = 0
    this.debout = debout
    corps.filer(this.direction, this.sorte === 'coup' ? this.vitesse : this.avantLeMur(jeu))
    if (this.sorte === 'coup') {
      this.phase = 'debout'
    } else {
      this.phase = 'air'
      this.elan = ENVOLS[this.sorte][1]
      corps.vy = this.elan
      corps.quitterLeSol()
    }
    this.signaler(jeu, 'coup')
  }

  avancer(jeu: Jeu, dt: number): string | null {
    const { corps, ordres, reglages, vie } = jeu
    this.depuis += dt
    const demande = ordres.force > 0 || jeu.sautDemande > 0 || jeu.glisseDemandee > 0
    if (this.phase === 'air') {
      if (this.depuis > PERDU && jeu.hauteurDuSol() > HAUT) return 'chute'
      if (corps.voler(jeu.terrain, reglages.saut.chute, reglages.saut.chuteMax, dt) === null) return null
      this.passer('sol')
      corps.filer(corps.direction, corps.vitesse * 0.7)
      this.signaler(jeu, 'sol')
      return null
    }
    // En l'air quand un petit coup le prend : il recule en tombant.
    if (!corps.auSol) {
      if (corps.voler(jeu.terrain, reglages.saut.chute, reglages.saut.chuteMax, dt) !== null) return null
      return this.depuis >= this.debout ? 'chute' : null
    }
    corps.filer(corps.direction, Math.max(0, corps.vitesse - (this.phase === 'sol' ? RACLE : FREIN) * dt))
    const tombe = suivreLeSol(jeu, dt)
    if (tombe) return tombe
    if (this.phase === 'debout') return this.depuis >= this.debout ? 'course' : null
    if (this.phase === 'sol') {
      // À terre pour de bon : il y reste.
      if (vie.aTerre !== null || (this.depuis < ETENDU && !(demande && this.depuis >= ETOURDI))) return null
      this.passer('releve')
      this.signaler(jeu, 'releve')
      return null
    }
    return this.depuis >= RELEVE || (demande && this.depuis >= REPART) ? 'course' : null
  }

  /** La vitesse à plat d'un envol, bridée quand un mur est sur son chemin : il part aussi haut, mais moins loin. */
  private avantLeMur({ corps, terrain, reglages }: Jeu): number {
    const v = this.vitesse
    if (this.sorte === 'coup') return v
    // Sa portée : le temps en l'air, puis la glissade au sol, qui garde 70 % de l'élan.
    const air = (2 * ENVOLS[this.sorte][1]) / reglages.saut.chute
    const racle = 0.7 ** 2 / (2 * RACLE)
    const portee = v * air + racle * v * v
    const [x, z] = [Math.sin(this.direction), Math.cos(this.direction)]
    let libre = portee
    for (const cote of [0, DE_CHAQUE_COTE, -DE_CHAQUE_COTE]) {
      const mur = terrain.rayon(corps.x + z * cote, corps.y + A_HAUTEUR, corps.z - x * cote, x, 0, z, portee + GARDE, estUnMur)
      if (mur) libre = Math.min(libre, Math.max(0, mur.distance - GARDE))
    }
    return libre < portee ? (Math.sqrt(air * air + 4 * racle * libre) - air) / (2 * racle) : v
  }

  private passer(phase: PhaseDuChoc): void {
    this.phase = phase
    this.depuis = 0
  }

  private signaler(jeu: Jeu, moment: 'coup' | 'sol' | 'releve'): void {
    const { x, y, z } = jeu.corps
    jeu.signaler({ nom: 'choc', moment, sorte: this.sorte, x, y, z, dx: Math.sin(this.direction), dz: Math.cos(this.direction) })
  }
}

/** Le mouvement, à partir de ce que dit le perso : son encaissement, ce qu'il lâche quand un coup le prend, et le temps qu'un petit coup le retient. */
export function encaisserComme<J extends Jeu>(siens: (jeu: J) => Encaissement, lacher: (jeu: J) => void, debout: number): Mouvement<J> {
  return {
    nom: 'encaisser',
    tient: true,
    coupe: true,
    intouchable: true,
    peutCommencer: () => false,
    commencer(jeu) {
      lacher(jeu)
      siens(jeu).partir(jeu, debout)
    },
    avancer: (jeu, dt) => siens(jeu).avancer(jeu, dt),
  }
}
