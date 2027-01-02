import { Consignes, VIVACITES } from '../../../affichage/consignes'
import { lisser, melanger, palier } from '../../../commun/maths'
import type { Camera } from '../../../affichage/camera'
import { Rattrapage } from './rattrapage'
import type { VueDuDeuxieme } from './vue'

/** Une grande explosion la frappe : l'image se resserre tant qu'elle la tient, puis s'ouvre d'un coup pendant ce temps-là. Il lui en reste cette part tant qu'elle file. */
const [RETIENT, S_OUVRE, FILE] = [-0.45, 1.5, 0.3]
const [CLAQUE, CLAQUE_VITE] = [0.16, 26]
/** Le temps se suspend : la caméra s'approche d'elle de tant, en mètres, à cette vivacité. */
const [S_APPROCHE, Y_VA_VITE] = [1.5, 26]
/** La caméra la laisse partir, puis se met à son allure entre ces deux moments, en secondes : on la voit s'arracher. Son super saut, elle le rattrape d'un coup. */
const [LAISSEE, SE_MET_A_SON_ALLURE, RATTRAPEE, RATTRAPE] = [8, 14, 36, [0.05, 0.17]] as const
/** Vers un bord, elle la lâche moins : de dos et de loin, on ne verrait plus son départ. */
const [VERS_UN_BORD, COLLE_AU_BORD, ACCOMPAGNE_AU_BORD] = [20, 0.9, 0.95] as const
/** Jetée par sa propulsion, elle va trop vite pour la caméra, qui peine à la suivre : tout à fait à la deuxième de ces vitesses, pas du tout à la première, en m/s. Elle ne lui colle plus que de cette part, et ne prend que celle-ci de sa vitesse. */
const [TROP_VITE, COLLE, ACCOMPAGNE] = [[10, 26], 0.55, 0.8] as const
/** Elle se laisse distancer à cette vivacité. Dès que l'autre ralentit ou touche quelque chose, elle la retrouve à celle-ci. */
const [SE_LAISSE_DISTANCER, LA_RETROUVE] = [12, 16]
/** Ensuite, plus elle va vite, plus la caméra recule : on la voit en entier, et on voit où elle va. De tant, en mètres, entre ces deux vitesses, en m/s. Pour tout le monde, c'est de tant par m/s, jusque-là : si vite, le champ s'ouvre aussi, et elle deviendrait minuscule. */
const [RECULE, DE_VITE, D_ORDINAIRE] = [1.1, [6, 28], [0.085, 3]] as const
const [Y_VA, Y_VIENT] = [9, 5]
/** Elle fait demi-tour et fonce vers l'image : la caméra lui laisse la place, ce temps-là, en secondes, et à cette vivacité. */
const [LAISSE, S_ECARTE] = [0.34, 16]
/** Le super saut ouvre plus encore, et la caméra s'en approche de cette part de ça, en mètres, et de ce dont elle reculerait d'ordinaire. Avant, l'image se resserre à mesure qu'elle arme. */
const [DECOLLE, EN_FUSEE, TOUT_PRES, SE_RESSERRE] = [1.4, 0.6, 2, 0.55]
const EN_CHARGE = 0.35
/** En vol, le champ s'ouvre avec sa vitesse, entre ces deux-là, en m/s, jusque-là. */
const [VITE, EN_VOL] = [[22, 44], [0.3, 1.3]] as const

/** Quand elle se bat, la caméra recule un peu : on voit autour d'elle. De tant, en mètres. Elle y reste tant qu'elle a les poings levés. */
const SE_BAT = 0.8
/** Elle contre, l'évite au dernier moment, ou passe derrière lui : l'image va à côté de leur ligne, d'au moins cet angle, et on les voit tous les deux. Pour une autre esquive, de celui-ci. En radians. Elle y va à cette vivacité, et y reste encore ce temps-là, en secondes. */
const [DE_BIAIS, UN_PEU, Y_PASSE, Y_RESTE] = [0.8, 0.5, 8, 0.4]

/** Elle refait la route d'une éclipse sans prendre aucun retard dessus : à cette vivacité. */
const [SUR_SA_ROUTE, TOUT_CONTRE] = [200, 6]
/** Contre une voiture, l'image s'approche de tant, en mètres. */
const DE_PRES = 1.3

/** Un pouvoir monte : l'image se resserre sur elle. Il part : elle recule d'un coup, de tant de mètres, et s'ouvre, le temps qu'on voie tout. Le canon et l'impact se voient un peu de côté, de cet angle. */
const [MONTE_PRES, MONTE_SERRE, PART_LOIN, PART_OUVRE, PART_VITE, DE_TRAVERS] = [1, -0.5, { impact: 1.5, canon: 0.9, déflagration: 3.2 }, 0.9, 13, 0.62] as const
/** L'image reste large jusqu'à ce moment du geste. */
const RESTE_LARGE = 0.82
const VIENT_VOIR = 9

const JETEE = ['propulsion', 'vers un bord', 'rebond', 'arc', 'éclipse']
/** Une explosion l'a lancée, et elle n'a encore rien touché. */
const EN_L_AIR = ['envol', 'chute']

/** Comment la caméra filme ses explosions. */
export class ConsignesDuDeuxieme extends Consignes {
  /** Temps depuis qu'une grande explosion l'a lâchée. */
  private depuis = Infinity
  /** Une explosion l'emporte, ou vient de le faire : la caméra monte et descend avec elle. */
  private lancee = false
  /** Le temps que la caméra lui laisse encore la place. */
  private place = 0
  /** Sa propulsion l'emporte encore. Et de 0 à 1 : à quel point la caméra peine à la suivre. */
  private propulsee = false
  private peine = 0
  /** De quel angle elle passe de côté, et le temps qu'elle y reste. */
  private biais = 0
  private aCote = 0
  private readonly rattrapage = new Rattrapage()

  override oublier(): void {
    this.rattrapage.oublier()
    this.depuis = Infinity
    this.lancee = this.propulsee = false
    this.place = this.peine = this.aCote = 0
    this.colle = this.accompagne = 1
  }

  override donner(vue: VueDuDeuxieme, camera: Camera, dt: number): void {
    const { mouvement, depuisDebut, arme, eclipse } = vue
    const sArme = eclipse?.phase === 'arme'
    // Une explosion la tient, ou le temps se suspend avant qu'elle s'éclipse.
    const tenue = vue.frappe !== null || sArme
    const { lacet } = camera
    this.passerDeCote(vue, camera, dt)
    const jetee = JETEE.includes(mouvement)
    const versUnBord = mouvement === 'vers un bord' || mouvement === 'propulsion'
    const part = jetee || mouvement === 'super saut'
    const auMur = mouvement === 'charge murale'
    this.depuis = tenue ? 0 : this.depuis + dt
    const depuis = mouvement === 'super saut' ? depuisDebut : this.depuis
    this.suit = part ? melanger(versUnBord ? VERS_UN_BORD : LAISSEE, jetee ? SE_MET_A_SON_ALLURE : RATTRAPEE, palier(...RATTRAPE, depuis)) : VIVACITES.suit
    const vole = mouvement === 'vol'
    this.monte = auMur || vole
    this.tientLeRegard = vole
    this.facade = auMur
    const file = mouvement === 'charge' || auMur || vole
    const plane = this.lancee && EN_L_AIR.includes(mouvement)
    this.lancee = part || file || plane
    this.emporte = this.lancee ? 1 : null
    this.propulsee = jetee || (this.propulsee && plane)
    const peine = this.propulsee ? palier(...TROP_VITE, vue.vitesse) : 0
    this.peine = lisser(this.peine, peine, peine > this.peine ? SE_LAISSE_DISTANCER : LA_RETROUVE, dt)
    this.colle = melanger(1, versUnBord ? COLLE_AU_BORD : COLLE, this.peine)
    this.accompagne = melanger(1, versUnBord ? ACCOMPAGNE_AU_BORD : ACCOMPAGNE, this.peine)
    const vite = Math.hypot(vue.vitesse, this.monte ? vue.vy : 0)
    const dOrdinaire = Math.min(D_ORDINAIRE[1], D_ORDINAIRE[0] * vite)
    if (mouvement === 'super saut') this.recule = -EN_FUSEE * (TOUT_PRES + dOrdinaire)
    else this.recule = this.lancee ? RECULE * palier(...DE_VITE, vite) - dOrdinaire : vue.enGarde ? SE_BAT : 0
    this.reculeVite = jetee ? Y_VA : file ? Y_VIENT : VIVACITES.recule
    this.place = vue.derape && Math.cos(vue.cap - lacet) < 0 ? LAISSE : this.place - dt
    if (this.place > 0) {
      this.recule = 0
      this.reculeVite = S_ECARTE
    }
    if (vue.prise) {
      this.recule = -DE_PRES
      this.reculeVite = Y_VA_VITE
    }
    if (sArme) {
      this.recule = -S_APPROCHE
      this.reculeVite = Y_VA_VITE
    }
    const claque = part && depuis < CLAQUE
    if (tenue) this.champ = RETIENT
    else if (claque) this.champ = jetee ? S_OUVRE : DECOLLE
    else if (part) this.champ = FILE
    else this.champ = mouvement === 'charge' || auMur ? EN_CHARGE : vole ? melanger(...EN_VOL, palier(...VITE, Math.hypot(vue.vitesse, vue.vy))) : -SE_RESSERRE * palier(0.15, 1, arme)
    this.champVite = claque || tenue ? CLAQUE_VITE : VIVACITES.champ
    const { pouvoir } = vue
    if (!pouvoir || pouvoir.place > RESTE_LARGE) return
    this.recule = pouvoir.claque ? PART_LOIN[pouvoir.lequel] : -MONTE_PRES * pouvoir.monte
    this.reculeVite = pouvoir.claque ? PART_VITE : VIENT_VOIR
    this.champ = pouvoir.lache ? PART_OUVRE : pouvoir.claque ? 0 : MONTE_SERRE * pouvoir.monte
    this.champVite = CLAQUE_VITE
  }

  /** Elle s'est éclipsée : l'image reste un instant sur la place vide, puis refait sa route. */
  override suivre(vue: VueDuDeuxieme, dt: number): VueDuDeuxieme {
    const lui = this.rattrapage.suivre(vue, dt)
    if (!this.rattrapage.enCours) return lui
    this.suit = SUR_SA_ROUTE
    this.colle = TOUT_CONTRE
    this.accompagne = this.emporte = 1
    this.peine = 0
    this.propulsee = this.facade = this.monte = false
    this.champ = S_OUVRE
    return lui
  }

  /** Elle choisit son côté au début, et le garde. Le joueur peut toujours tourner autour. Une esquive de côté se voit déjà : l'image ne bouge pas. */
  private passerDeCote({ coup, esquive, prise, pouvoir, cap, x, z }: VueDuDeuxieme, camera: Camera, dt: number): void {
    const lui = coup?.geste.contre && !coup.touche ? coup.lui : esquive && !esquive.geste.deCote ? esquive.lui : prise ? prise.voiture : null
    if (lui && this.aCote <= 0) this.biais = camera.sEcarter(lui.x - x, lui.z - z, prise || esquive && !esquive.parfaite && esquive.demiTour === null ? UN_PEU : DE_BIAIS)
    const deTravers = !!pouvoir && pouvoir.lequel !== 'déflagration' && pouvoir.place < RESTE_LARGE
    if (deTravers && this.aCote <= 0) this.biais = camera.sEcarter(Math.sin(cap), Math.cos(cap), DE_TRAVERS)
    this.aCote = lui || deTravers ? Y_RESTE : Math.max(0, this.aCote - dt)
    this.deCote = this.aCote > 0 ? this.biais : 0
    this.vaDeCote = this.aCote > 0 ? Y_PASSE : VIVACITES.revient
  }
}
