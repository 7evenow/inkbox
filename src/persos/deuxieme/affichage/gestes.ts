import * as THREE from 'three'
import { Calque, cote } from '../../../affichage/animations'
import { Gestes } from '../../../affichage/gestes'
import type { Perso } from '../../../affichage/perso'
import { lisser, palier } from '../../../commun/maths'
import type { Reglages } from '../../../reglages'
import type { Evenement } from '../simulation/evenements'
import type { VueDuDeuxieme } from './vue'

const VOLTE = 'Volte'
const SIENNES = ['Propulsion avant', 'Propulsion haut', 'Propulsion bas', VOLTE, cote(VOLTE, true), 'Fusee', 'Charge', 'Charge murale', 'Vol']
/** Au-delà de cet angle, en radians, changer de route se voit : elle se déroule vers la nouvelle. */
const CHANGE_DE_ROUTE = 0.9
/** Au-delà de cette pente, elle part vers le haut ou vers le bas plutôt que devant. */
const EN_PENTE = 0.72
/** Une explosion la prend d'un coup : le geste d'avant s'efface en ce temps-là, en secondes. */
const CLAQUE = 0.05
/** Un peu avant le sol, elle laisse son geste pour tendre les jambes. */
const VA_TOUCHER = 0.14
/** Les mouvements où son geste d'explosion continue. */
const EN_L_AIR = ['propulsion', 'super saut', 'envol', 'chute']
/** Face au mur, elle s'en écarte un peu : ses genoux ont besoin de place. Le long, elle penche vers le vide, en radians. */
const [ECART, PENCHE] = [0.2, 0.55]
/** En vol, elle se penche vers là où elle va : tant par m/s, et au plus tant, en radians. */
const [EN_AVANT, AU_PLUS] = [0.042, 0.55]
const DU_BRAS = /^(epaule|bras|avantbras|main|doigts|bouts|pouce)/

/** Ses gestes : ceux de tout le monde, et ceux où ses explosions la poussent. */
export class GestesDuDeuxieme extends Gestes {
  private readonly armer: Calque
  /** Le geste de sa dernière explosion, et depuis quand elle le fait. */
  private elan: { nom: string; age: number } | null = null
  private arme = 0
  /** De 0 à 1 : elle est contre un mur, face à lui. De -1 à 1 : elle le longe, et penche de l'autre côté. */
  private face = 0
  private roule = 0
  private penche = 0

  constructor(perso: Perso) {
    super(perso, SIENNES)
    this.armer = new Calque(perso, 'Se charge', (os) => DU_BRAS.test(os))
  }

  override reagir(evenement: Evenement, vue: VueDuDeuxieme): void {
    super.reagir(evenement, vue)
    if (evenement.nom === 'retour') {
      this.elan = null
      this.arme = this.face = this.roule = this.penche = 0
    }
    if (evenement.nom === 'second saut' || evenement.nom === 'saut') this.elan = null
    if (evenement.nom !== 'explosion') return
    const { genre, dy, tour } = evenement
    if (genre === 'super saut') this.prendre('Fusee')
    else if (genre === 'propulsion') {
      if (Math.abs(dy) > EN_PENTE) this.prendre(dy > 0 ? 'Propulsion haut' : 'Propulsion bas')
      else if (Math.abs(tour) > CHANGE_DE_ROUTE) this.prendre(cote(VOLTE, tour > 0))
      else this.prendre('Propulsion avant')
      this.vitesseTasse -= 2.2
    } else if (genre === 'charge' || genre === 'départ') this.vitesseTasse -= 0.7
  }

  private prendre(nom: string): void {
    this.elan = { nom, age: 0 }
    this.animations.couper(CLAQUE)
  }

  protected override choisir(vue: VueDuDeuxieme, reglages: Reglages, dt: number): void {
    const { mouvement } = vue
    if (this.elan) {
      const { duree } = this.piste(this.elan.nom)
      const fini = this.elan.age >= duree || this.enParkour || !EN_L_AIR.includes(mouvement) || vue.auSol || vue.avantLeSol < VA_TOUCHER
      if (!fini) {
        this.faire(this.elan.nom, this.elan.age / duree)
        this.elan.age += dt
        return
      }
      this.elan = null
    }
    if (mouvement === 'charge') this.bondir('Charge', vue)
    else if (mouvement === 'charge murale') this.bondir(Math.abs(Math.cos(vue.appui.angle)) > 0.6 ? 'Charge murale' : 'Charge', vue)
    else if (mouvement === 'vol') this.tenir('Vol', 0.6, dt)
    else super.choisir(vue, reglages, dt)
  }

  /** Un bond par explosion : l'image ne se décale jamais de ce qu'on entend. */
  private bondir(nom: string, { bouffee, main }: VueDuDeuxieme): void {
    this.faire(nom, ((main === 1 ? 0 : 0.5) + bouffee * 0.5) % 1)
  }

  protected override fondu(vue: VueDuDeuxieme, reglages: Reglages): number {
    return vue.mouvement === 'charge' || vue.mouvement === 'charge murale' ? 0.08 : super.fondu(vue, reglages)
  }

  protected override estTenu(vue: VueDuDeuxieme): boolean {
    return super.estTenu(vue) || vue.mouvement === 'charge murale'
  }

  /** Quand elle arme son saut, son corps reste ferme : la force se voit dans ses mains. */
  protected override trembler(): number {
    return 0
  }

  /** Elle arme son super saut : les bras derrière elle, par-dessus sa course. */
  protected override completer(vue: VueDuDeuxieme, dt: number): void {
    this.arme = lisser(this.arme, vue.auSol ? palier(0.12, 0.45, vue.arme) : 0, 16, dt)
    if (this.arme > 0.01) this.armer.poser(1, this.arme * 0.92)
  }

  protected override basculer(vue: VueDuDeuxieme, dt: number): void {
    const { nx, nz, angle } = vue.appui
    const auMur = vue.mouvement === 'charge murale'
    const versLui = Math.abs(Math.cos(angle)) > 0.6
    this.face = lisser(this.face, auMur && versLui ? 1 : 0, 14, dt)
    const deQuelCote = Math.sign(nx * Math.cos(vue.cap) - nz * Math.sin(vue.cap))
    this.roule = lisser(this.roule, auMur && !versLui ? deQuelCote : 0, 14, dt)
    this.penche = lisser(this.penche, vue.mouvement === 'vol' ? Math.min(AU_PLUS, vue.vitesse * EN_AVANT) : 0, 7, dt)
    super.basculer(vue, dt)
    this.bascule.position.z -= ECART * this.face
  }

  protected override coucher(tour: THREE.Quaternion): void {
    if (Math.abs(this.roule) > 1e-3) tour.multiply(TOUR.setFromAxisAngle(DEVANT, -PENCHE * this.roule))
    if (this.penche > 1e-3) tour.multiply(TOUR.setFromAxisAngle(COTE, this.penche))
  }
}

const TOUR = new THREE.Quaternion()
const [DEVANT, COTE] = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)]
