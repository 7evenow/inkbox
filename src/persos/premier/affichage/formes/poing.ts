import * as THREE from 'three'
import type { Perso } from '../../../../affichage/perso'
import type { Rendu } from '../../../../affichage/rendu'
import type { Vue } from '../../../../affichage/vue'
import { enRadians, lisser, melanger } from '../../../../commun/maths'
import type { NomDeCoup } from '../../simulation/combat/coups'
import { type Etape, lire } from '../../simulation/combat/partition'
import type { Manches } from '../manches'
import { Fibres } from './fibres'
import { MainGeante } from './main-geante'

/** Son poing gauche, à chaque moment de ce finisher : la longueur de la main si elle était ouverte, puis celle du bras d'encre qui la porte au-delà du sien, en mètres, et vers où sa paume est tournée : 0 le sol, 90 le dehors, en degrés. Il gonfle par à-coups, et le bras se détend au moment de frapper. */
const POINGS: Partial<Record<NomDeCoup, readonly Etape[]>> = {
  'Final traine': [[0.46, [0, 0, -70]], [0.5, [1.15, 0.12, -70], 'vif'], [0.52, [1, 0.1, -70]], [0.56, [2.2, 0.2, -70], 'vif'], [0.6, [2.05, 0.2, -60]], [0.645, [2.3, 0.5, 35], 'lourd'], [0.7, [2.3, 0.55, 40]], [0.86, [0, 0, 40], 'doux']],
}
/** Interrompu, il rentre à cette vivacité. */
const RETRECIT = 16
/** Le bras d'encre : ses fibres et leurs points. Il part de son coude, fin comme lui, et s'ouvre jusqu'au poignet du poing. Son rayon et la grosseur de ses fibres : en mètres au coude, puis pour une main longue de 1. Elles s'enroulent d'autant de tours. */
const [FIBRES, ANNEAUX, TOURS] = [11, 14, 0.4]
const [RAYON, GROSSES] = [[0.045, 0.125], [0.03, 0.055]] as const
/** L'encre couvre son bras jusque-là, en mètres depuis le poignet. */
const TOUT_LE_BRAS = 0.6
/** Le milieu du poing, à cette part de la longueur de la main. */
const MILIEU = 0.34

/** Un poing d'encre plus gros que lui, au bout de son bras gauche. */
export class Poing {
  /** Il est à l'image, et son milieu est là. */
  sorti = false
  readonly milieu = new THREE.Vector3()
  private readonly main: MainGeante
  private readonly bras: Fibres
  private readonly points = Array.from({ length: ANNEAUX }, () => new THREE.Vector3())
  private readonly place = { poignet: new THREE.Vector3(), doigts: new THREE.Vector3(0, 0, 1), paume: new THREE.Vector3(0, -1, 0), gauche: true }
  /** Sa longueur, celle de son bras, et vers où il est tourné. */
  private etat: readonly number[] = [0, 0, 0]

  constructor(rendu: Rendu, private readonly perso: Perso, private readonly manches: Manches) {
    this.main = new MainGeante(rendu)
    this.bras = new Fibres(rendu, FIBRES, ANNEAUX, (n) => n % 4 === 1)
  }

  effacer(): void {
    this.sorti = false
    this.etat = [0, 0, 0]
    this.main.effacer()
    this.bras.montrer(false)
  }

  /** À appeler une fois sa pose choisie. */
  avancer({ mouvement, frappe: { nom, place } }: Vue, dt: number): void {
    const etapes = mouvement === 'finisher' ? POINGS[nom] : undefined
    const [avant, long, tourne] = this.etat as [number, number, number]
    this.etat = etapes ? lire(etapes, place) : [lisser(avant, 0, RETRECIT, dt), long, tourne]
    if (this.etat[0]! < 0.03) return this.effacer()
    this.sorti = true
    this.manches.couvrir('G', TOUT_LE_BRAS, Infinity)
    this.porter()
    this.main.poser(this.place, this.etat[0]!, 1, 0, dt)
    this.tresser()
  }

  /** Dans l'axe de son avant-bras, au bout du bras d'encre. */
  private porter(): void {
    const [taille, long, tourne] = this.etat as [number, number, number]
    const { poignet, doigts, paume } = this.place
    poignet.setFromMatrixPosition(this.perso.os('mainG').matrixWorld)
    COUDE.setFromMatrixPosition(this.perso.os('avantbrasG').matrixWorld)
    doigts.subVectors(poignet, COUDE).normalize()
    poignet.addScaledVector(doigts, long)
    this.milieu.copy(poignet).addScaledVector(doigts, MILIEU * taille)
    DEHORS.crossVectors(EN_HAUT, doigts).normalize()
    const angle = enRadians(tourne)
    paume.crossVectors(DEHORS, doigts).multiplyScalar(Math.cos(angle)).addScaledVector(DEHORS, Math.sin(angle))
  }

  /** De son coude au poignet du poing, les fibres s'écartent et s'épaississent. */
  private tresser(): void {
    const taille = this.etat[0]!
    const { poignet, doigts, paume } = this.place
    COTE.crossVectors(doigts, paume)
    for (let n = 0; n < FIBRES; n++) {
      this.points.forEach((point, a) => {
        const s = a / (ANNEAUX - 1)
        const [angle, loin] = [(n / FIBRES + TOURS * s) * Math.PI * 2, melanger(RAYON[0], RAYON[1] * taille, s ** 1.4)]
        point.lerpVectors(COUDE, poignet, s).addScaledVector(COTE, Math.cos(angle) * loin).addScaledVector(paume, Math.sin(angle) * loin)
      })
      this.bras.poser(n, this.points, (s) => melanger(GROSSES[0], GROSSES[1] * taille, s))
    }
    this.bras.montrer(true)
  }
}

const vecteur = () => new THREE.Vector3()
const [COUDE, DEHORS, COTE] = [vecteur(), vecteur(), vecteur()]
const EN_HAUT = new THREE.Vector3(0, 1, 0)
