import { Camera } from '../../../affichage/camera'
import type { Perso } from '../../../affichage/perso'
import type { Partie } from '../../../partie'
import type { Evenement, GenreDExplosion } from '../simulation/evenements'
import { BruitsDuDeuxieme } from '../son/bruits'
import { Cascade } from './cascade'
import { Chocs } from './chocs'
import { Explosions } from './explosions'
import { Filee } from './filee'
import { MiseEnScene, type Suite } from './mise-en-scene'
import { VueDuDeuxieme } from './vue'

const plans: Suite = [
  [0, { tour: 38, loin: 3.2, haut: 1.27, vers: 0.68, vise: 1.26, champ: 43, glisse: 26 }],
  [0.98, { tour: 87, loin: 2.85, haut: 0.8, vers: 0.5, vise: 1.1, champ: 51, penche: -5 }],
  [1.6, { tour: 110, loin: 2.35, haut: 0.64, vers: 0.5, vise: 0.93, champ: 53, glisse: -30 }],
  [2.78, { tour: 67, loin: 3.9, haut: 0.23, vers: 0.58, vise: 1.25, champ: 65, penche: 8, monte: 0.24 }],
  [3.46, { tour: 94, loin: 4.2, haut: 1, vers: 0.52, vise: 1, champ: 62, monte: 0.85, glisse: 70 }],
  [4.1, { tour: 117, loin: 3.1, haut: 1.65, vers: 0.45, vise: 0.94, champ: 52, monte: 1, penche: -7 }],
  [4.53, { tour: 57, loin: 4.5, haut: 5.3, vers: 0.5, vise: 0.86, champ: 62, glisse: 54 }],
  [5.26, { tour: 84, loin: 4.1, haut: 0.31, vers: 0.5, vise: 0.83, champ: 64, vif: 18 }],
  [5.99, { tour: 120, loin: 3.2, haut: 1.3, vers: 0.63, vise: 1.03, champ: 55, glisse: -30 }],
  [7.2, { tour: 76, loin: 4.8, haut: 0.42, vers: 0.36, vise: 1, champ: 61, penche: 6 }],
  [8.14, { tour: 146, loin: 3.9, haut: 0.52, vers: 0.33, vise: 0.94, champ: 54 }],
  [8.75, { tour: 98, loin: 3.3, haut: 0.85, vers: 0.5, vise: 1, champ: 54, vif: 17 }],
  [9.56, { tour: 128, loin: 2.23, haut: 0.83, vers: 0.17, vise: 1.02, champ: 44, glisse: -42 }],
  [10.33, { tour: 54, loin: 4, haut: 0.45, vers: 0.4, vise: 1.2, champ: 65, vif: 16 }],
  [10.74, { tour: 20, loin: 5.3, haut: 0.38, vers: 0.53, vise: 1.15, champ: 79, penche: 4 }],
  [11.77, { tour: 49, loin: 5.5, haut: 0.7, vers: 0.45, vise: 0.93, champ: 65 }],
]
const impacts: readonly [number, GenreDExplosion | 'parade', number, number][] = [
  [1.32, 'parade', 0, 0],
  [2.18, 'poing', 0, 1],
  [2.49, 'poing', 0, 1],
  [3.03, 'poing', 1, 0],
  [3.55, 'décolle', 1, 0],
  [3.88, 'relance', 0.7, 0.7],
  [4.43, 'canon', -0.8, -0.6],
  [5.16, 'relance', -1, 0],
  [5.53, 'cratère', 1, 0],
  [7.28, 'parade', 0, 0],
  [8.04, 'frein', 0, 1],
  [8.66, 'propulsion', 0, 1],
  [9.13, 'poing', 0, 1],
  [9.37, 'poing', 0.6, 0.8],
  [10.48, 'canon', 0.83, 0.56],
  [11.37, 'bouquet', 1, 0],
  [12.32, 'cratère', 1, 0],
]

/** Une horloge commune aux deux squelettes, aux plans et aux événements des pouvoirs. */
export class Orage {
  private readonly vue = new VueDuDeuxieme()
  private readonly filee = new Filee()
  private readonly camera
  private readonly cameraEffets
  private readonly loge
  private readonly explosions
  private readonly bruits
  private readonly chocs
  private readonly elle
  private readonly lui
  private temps = 0
  private prochain = 0

  constructor(
    private readonly partie: Partie,
    rival: Perso,
    private readonly x: number,
    private readonly z: number,
    private readonly calme: boolean,
  ) {
    const corps = partie.perso.presence.parties.corps
    this.elle = new Cascade(corps, false)
    this.lui = new Cascade(rival, true)
    this.loge = partie.rendu.ouvrir()
    this.cameraEffets = new Camera(partie.jeu.terrain)
    this.camera = new MiseEnScene(partie.jeu.terrain)
    const cadre = calme ? ([[0, { tour: 82, loin: 6, haut: 1.4, vers: 0.5, vise: 1, champ: 64, monte: 0.6 }]] as const) : plans
    const largeur = Math.max(1, 1.15 / partie.camera.oeil.aspect)
    this.camera.choregraphier(cadre.map(([t, plan]) => [t, { ...plan, loin: plan.loin * largeur }]))
    this.explosions = new Explosions(this.loge, corps, partie.jeu.terrain)
    this.bruits = new BruitsDuDeuxieme(partie.son)
    this.chocs = new Chocs(this.loge, partie.jeu.terrain)
  }

  avancer(dt: number): boolean {
    const { partie, vue, temps } = this
    const vitesse = (temps >= 4.32 && temps < 4.51) || (temps >= 10.37 && temps < 10.58) ? 0.32 : 1
    const pas = dt * vitesse
    const t = (this.temps += pas)
    const elle = this.elle.poser(t, this.x, this.z, pas)
    const lui = this.lui.poser(t, this.x, this.z, pas)
    Object.assign(vue, elle)
    vue.scene = {
      temps: t,
      y: 0,
      lui,
      amasse: t >= 9.7 && t < 10.48 ? (t - 9.7) / 0.78 : 0,
      mains: [1, -1],
      rubans: (t > 3.5 && t < 5.53) || (t > 8.66 && t < 9.46),
      miroir: false,
      vrille: t > 4.5 && t < 5.53 ? (t - 4.5) / 1.03 : 0,
      fronde: false,
      fusee: t > 10.48 && t < 11.37,
    }
    partie.rendu.eclats.eteindre()
    while (this.prochain < impacts.length && impacts[this.prochain]![0] <= t) {
      const [quand, genre, dy, dz] = impacts[this.prochain++]!
      const evenement: Evenement =
        genre === 'parade'
          ? { nom: 'bloqué', x: elle.x, y: 1.15, z: elle.z + 0.38, dx: 0, dz: -1 }
          : {
              nom: 'explosion',
              genre,
              dx: 0,
              dy: genre === 'canon' ? -dy : dy,
              dz: genre === 'canon' ? -dz : dz,
              force: 1,
              tour: 0,
              mains: quand === 2.49 ? [1] : genre === 'poing' ? [-1] : [1, -1],
              ...(quand === 4.43 || quand === 9.37 ? { pied: true } : {}),
              ou: { x: lui.x, y: genre === 'cratère' ? 0 : lui.y + 0.72, z: lui.z },
            }
      this.bruits.reagir(evenement)
      this.explosions.reagir(evenement, this.cameraEffets)
      this.chocs.reagir(evenement, this.cameraEffets, 0)
      if (!this.calme) this.camera.reagir(evenement, vue)
    }
    this.explosions.avancer(vue, this.filee, pas)
    this.chocs.avancer(pas)
    this.camera.filmer(partie.camera.oeil, vue, false, dt)
    return t >= 13.15
  }

  fermer(): void {
    this.elle.liberer()
    this.lui.liberer()
    this.bruits.fermer()
    this.loge.fermer()
  }
}
