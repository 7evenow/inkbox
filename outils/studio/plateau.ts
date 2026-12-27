import * as THREE from 'three'
import { MANNEQUIN } from '../../src/affichage/mannequin'
import { Moule, mouvementsDeBase } from '../../src/affichage/moule'
import { CHAT } from '../../src/chat/apparence'
import type { Demande } from '../../src/commandes/commandes'
import { ENNEMI } from '../../src/ennemis/apparence'
import { creer } from '../../src/interface/elements'
import { Partie } from '../../src/partie'
import type { Deuxieme } from '../../src/persos/deuxieme/simulation/deuxieme'
import { type Coup, COUPS_ENCHAINES } from '../../src/persos/deuxieme/simulation/combat/coups'
import { SCENES as DU_DEUXIEME } from '../../src/persos/deuxieme/simulation/combat/jauge'
import type { Premier } from '../../src/persos/premier/simulation/premier'
import { SCENES as DU_PREMIER } from '../../src/persos/premier/simulation/combat/finisher'
import type { Qui } from '../../src/persos/tous'
import { Troupe } from '../../src/persos/troupe'
import { PNJ } from '../../src/pnj/apparence'
import { reglagesDeDepart } from '../../src/reglages'
import type { Ville } from '../../src/ville/elements'
import type { Oeil } from './oeil'

/** Une chose à jouer dans le vrai jeu. */
export interface Prise {
  readonly qui: Qui
  readonly nom: string
  readonly groupe: string
  /** Un coup de grâce : avec quoi, et lequel. Ou un coup, donné à un adversaire. */
  readonly scene?: readonly [avec: string, laquelle: number]
  readonly coup?: Coup
}

const AVEC: Readonly<Record<string, string>> = { normale: 'aux poings', lame: 'à la lame', tentacules: 'aux tentacules', poings: 'aux poings', pieds: 'aux pieds' }
const scenes = (qui: Qui, liste: Readonly<Record<string, readonly { nom: string }[]>>): Prise[] =>
  Object.entries(liste).flatMap(([avec, toutes]) => toutes.map(({ nom }, i): Prise => ({ qui, nom, groupe: `Coups de grâce ${AVEC[avec]}`, scene: [avec, i] })))
export const PRISES: readonly Prise[] = [
  ...scenes('deuxieme', DU_DEUXIEME),
  ...COUPS_ENCHAINES.map((coup): Prise => ({ qui: 'deuxieme', nom: coup.nom, groupe: 'Coups sur un adversaire', coup })),
  ...scenes('premier', DU_PREMIER),
]

/** Un grand sol vide, et un seul adversaire. */
const SCENE: Ville = {
  nom: 'Plateau',
  elements: [{ forme: 'boite', x: 0, y: -1, z: 0, largeur: 90, hauteur: 1, profondeur: 90, matiere: 'sol' }],
  peintures: [],
  depart: { x: 0, y: 0, z: 0, cap: 0 },
  mannequins: [{ x: 0, y: 0, z: 1.6, cap: 180 }],
  fond: -50,
  brume: -100,
}
const IMAGE = 1 / 60
/** On regarde encore ce temps-là après la fin, et jamais plus que ça en tout. En secondes. */
const [ENCORE, AU_PLUS] = [0.7, 7]
/** Avant de commencer : tout se pose. En images. */
const CALME = 24
const RIEN = (): Demande => ({ x: 0, y: 0, lacet: 0, tangage: 0, gardees: new Set<string>() }) as Demande

/** Le vrai jeu, sur un sol vide : la même simulation, les mêmes effets, la même caméra. Pour revenir en arrière, il rejoue tout depuis le début. */
export class Plateau {
  readonly reglages = reglagesDeDepart()
  /** L'instant montré, et la durée de ce qu'on joue, en secondes du joueur. */
  temps = 0
  duree = 0
  private prise: Prise | null = null

  private constructor(
    readonly toile: HTMLCanvasElement,
    private readonly partie: Partie,
    private readonly troupe: Troupe,
  ) {}

  static async ouvrir(toile: HTMLCanvasElement, qui: Qui): Promise<Plateau> {
    const troupe = new Troupe()
    const mannequin = mouvementsDeBase().then((communs) => Moule.lire(MANNEQUIN, communs))
    const ennemi = mannequin.then((communs) => Moule.lire(ENNEMI, communs))
    const pnj = ennemi.then((communs) => Moule.lire(PNJ, communs))
    const [perso, lui, bande, passant, chat] = await Promise.all([troupe.appeler(qui), mannequin, ennemi, pnj, Moule.lire(CHAT)])
    const reglages = reglagesDeDepart()
    Object.assign(reglages.adversaires, { attaque: 0, parade: 0 })
    const partie = new Partie({ toile, page: creer('div') }, SCENE, reglages, { perso, mannequin: lui, ennemi: bande, pnj: passant, chat }, { legere: false, calme: false })
    return new Plateau(toile, partie, troupe)
  }

  async choisir(prise: Prise): Promise<void> {
    const perso = await this.troupe.appeler(prise.qui)
    if (this.partie.perso.pret !== perso) this.partie.incarner(perso)
    this.prise = prise
    this.duree = AU_PLUS
    this.recommencer()
    // Une première fois sans rien dessiner, pour savoir combien de temps ça dure.
    let commence = false
    while (this.temps < AU_PLUS) {
      this.partie.avancer(IMAGE, RIEN())
      this.temps += IMAGE
      const occupe = ['finisher', 'coup'].includes(this.partie.jeu.mouvement)
      commence ||= occupe
      if (commence && !occupe) break
    }
    this.duree = Math.min(AU_PLUS, this.temps + ENCORE)
    this.recommencer()
  }

  private recommencer(): void {
    const { partie, prise } = this
    const { jeu, camera } = partie
    jeu.revenir()
    camera.lacet = 0
    for (let i = 0; i < CALME; i++) partie.avancer(IMAGE, RIEN())
    this.temps = 0
    if (!prise) return
    if (prise.qui === 'deuxieme') {
      const { combat } = jeu.pouvoirs as unknown as Deuxieme
      combat.oublier()
      combat.aGauche = false
      Reflect.deleteProperty(combat, 'suivant')
      if (prise.coup) {
        combat.suivant = () => prise.coup!
        jeu.presser('poings')
      } else preparer(combat.jauge, 'part', prise.scene!)
    } else {
      const { combat } = jeu.pouvoirs as unknown as Premier
      preparer(combat.finisher, 'barre', prise.scene!)
      const [avec] = prise.scene!
      if (avec !== 'normale') combat.formes.arme = avec as typeof combat.formes.arme
    }
    if (prise.scene) jeu.presser('finisher')
  }

  avancer(dt: number): void {
    this.partie.avancer(dt, RIEN())
    this.temps += dt
  }

  aller(temps: number): void {
    if (temps < this.temps - 1e-6) this.recommencer()
    while (this.temps < temps - 1e-6) this.avancer(Math.min(IMAGE, temps - this.temps))
  }

  redimensionner(): void {
    const { clientWidth, clientHeight } = this.toile
    if (clientWidth > 0 && clientHeight > 0) this.partie.redimensionner(clientWidth, clientHeight, Math.min(devicePixelRatio, 1.75))
  }

  /** `oeil` : la caméra du studio. Sans elle, celle du jeu. */
  dessiner(oeil: Oeil | null): void {
    const { partie } = this
    if (oeil) {
      const { x, y, z } = partie.vue
      const lui = partie.jeu.adversaires.mannequins[0]!
      const loin = Math.hypot(lui.x - x, lui.z - z) > 6
      oeil.placer(partie.camera.oeil, loin ? new THREE.Vector3(x, y, z) : new THREE.Vector3((x + lui.x) / 2, y, (z + lui.z) / 2))
    }
    partie.dessiner()
  }
}

/** Sa jauge est pleine, et c'est le tour de cette scène-là. */
function preparer(jauge: object, plein: string, [avec, laquelle]: readonly [string, number]): void {
  const { tour } = jauge as { tour: Record<string, number> }
  Object.assign(jauge, { [plein]: 1, avec, tour: { ...tour, [avec]: laquelle } })
}
