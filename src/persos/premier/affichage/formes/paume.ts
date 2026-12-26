import * as THREE from 'three'
import type { Rendu } from '../../../../affichage/rendu'
import { borner, enRadians, lisser, melanger, palier } from '../../../../commun/maths'
import { CENTRE } from '../../../../simulation/mouvements/barre'
import type { Main } from '../bras'
import { MainGeante } from './main-geante'
import type { Cible } from './tentacules'
import type { VueDuPremier } from '../vue'

/** Sa longueur, à peine sortie, puis chargée à fond, en mètres. Elle sort en cette part de la charge. */
const [PETITE, GRANDE, SORT] = [1.75, 3, 0.3]
/** Portée au-dessus de lui : son poignet est à cette distance devant lui et à cette hauteur, à peine sortie, puis à fond. Ses doigts pointent vers le ciel, à cet angle, en degrés. */
const [DEVANT, HAUT, LEVE] = [[0.35, 0.8], [2.1, 2.6], [104, 60]] as const
/** Elle sort de ses mains, à cette hauteur. */
const DE_SES_MAINS = 1.45
/** Pour l'abattre, il la ramène d'abord derrière lui, jusqu'à cette part de son élan : plus haut et plus en arrière d'autant, en mètres et en degrés. */
const [RAMENE, PLUS_HAUT, EN_ARRIERE, BASCULE] = [0.44, 0.45, 0.75, 34]
/** Sa paume tombe sur l'autre : c'est le milieu de la main, à cette part de sa longueur. À plat, son poignet reste à cette hauteur au-dessus du sol. */
const [MILIEU, EPAISSE] = [0.52, 0.09]
/** Sans personne dessous, elle tombe à cette distance. En mètres. */
const DANS_LE_VIDE = 3.2
/** Elle reste au sol jusqu'à cette part du coup, puis fond et retourne dans ses bras jusqu'à celle-là. */
const [RESTE, FOND] = [0.5, 0.7]
/** Dans son finisher, elle empoigne quelqu'un. Sa longueur, et de combien elle est fermée : grande ouverte, autour de lui, quand elle serre, puis le poing clos. */
const POIGNE = { longue: 2.15, ouverte: -0.12, tient: 0.54, serre: 0.7, broie: 1 } as const
/** Ce qu'elle tient est à cette part de sa longueur, et à cette autre au-dessus de sa paume. Elle le prend plus bas que son milieu : sa tête et ses épaules dépassent. En mètres. */
const [CREUX, PLUS_BAS] = [[0.5, 0.15], 0.24] as const
/** Une fois qu'elle l'a broyé, elle reste close, s'ouvre, puis fond, entre ces parts de ce qui reste du geste. */
const [S_OUVRE, RENTRE] = [[0.22, 0.42], [0.42, 0.9]] as const
/** Ses deux bras la tiennent de chaque côté du poignet, à cette distance l'un de l'autre, pour une main longue de 1. */
const ENTRE_LES_BRAS = 0.1

/** Une main plus grande que lui, que ses deux bras portent : dans un coup lourd, il l'abat. Dans un finisher, il broie quelqu'un avec. */
export class Paume {
  /** Là où ses bras la tiennent. */
  readonly prises: Readonly<Record<Main, Cible>> = { G: unePrise(), D: unePrise() }
  /** Elle est à l'image. */
  sortie = false
  /** Là où elle s'est abattue : le milieu de sa paume, au sol. */
  readonly empreinte = new THREE.Vector3()
  private readonly main: MainGeante
  private readonly place = { poignet: new THREE.Vector3(), doigts: new THREE.Vector3(0, 0, 1), paume: new THREE.Vector3(0, -1, 0) }
  private touchait = false
  private taille = 0
  private ferme = 1
  /** Le milieu de celui qu'elle empoigne, et son axe, des pieds à la tête. */
  private readonly tenu = { milieu: new THREE.Vector3(), axe: new THREE.Vector3(0, 1, 0) }

  constructor(rendu: Rendu) {
    this.main = new MainGeante(rendu)
  }

  effacer(): void {
    this.sortie = this.touchait = false
    this.taille = 0
    this.main.effacer()
  }

  /** `gorgee` : ce qu'il a chargé, de 0 à 1. `sol` : la hauteur du sol là où elle tombe. */
  avancer(vue: VueDuPremier, gorgee: number, sol: (x: number, z: number) => number, dt: number): void {
    const { mouvement, frappe: { nom, retenu, charge, place: u, touche, contacts } } = vue
    if (mouvement === 'finisher' && nom === 'Final poigne') return this.empoigner(vue, dt)
    if (mouvement !== 'coup' || nom !== 'Paume' || u > FOND) return this.effacer()
    this.sortie = true
    const sort = palier(0, SORT, charge)
    this.taille = melanger(PETITE, GRANDE, Math.max(0, gorgee)) * melanger(0.15, 1, sort) * (1 - palier(RESTE, FOND, u))
    // Elle sort le poing fermé, s'ouvre à mesure qu'elle grandit, et s'écrase grande ouverte.
    this.ferme = retenu ? melanger(0.9, 0.16, palier(0.1, 0.95, charge)) : melanger(this.ferme, touche ? -0.12 : 0.1, 1 - Math.exp(-22 * dt))
    const part = retenu ? 0 : borner(u / contacts[0]!, 0, 1)
    if (!this.touchait) this.porter(vue, borner(gorgee, 0, 1), sort, part, sol)
    this.touchait = touche
    if (touche && u > RESTE) this.fondre(vue, palier(RESTE, FOND, u))
    this.main.poser(this.place, this.taille, this.ferme, touche ? 1 : 0.75, dt)
    this.tendre()
  }

  /** Là où ses bras tiennent son poignet. */
  private tendre(): void {
    for (const main of ['G', 'D'] as const) {
      const { vise, debout } = this.prises[main]
      COTE.crossVectors(this.place.doigts, this.place.paume)
      vise.copy(this.place.poignet).addScaledVector(COTE, (main === 'G' ? 1 : -1) * ENTRE_LES_BRAS * this.taille)
      debout.copy(this.place.doigts)
    }
  }

  /** Elle part de ses mains, se referme sur lui, le suit où la scène l'emmène, et le broie. */
  private empoigner({ x, y, z, cap, mannequins, frappe: { place: u, cible, contacts } }: VueDuPremier, dt: number): void {
    const lui = mannequins[cible]
    const [saisit, broie] = [contacts[0]!, contacts[contacts.length - 1]!]
    const { milieu, axe } = this.tenu
    if (lui?.etat === 'scène' || !this.sortie) {
      axe.set(0, 1, 0)
      if (lui) milieu.set(lui.x, lui.y + CENTRE, lui.z)
      if (lui && u >= saisit) axe.applyEuler(ANGLES.set(lui.penche, lui.cap, -lui.roulis, 'YXZ'))
    }
    this.sortie = true
    const part = borner(u / saisit, 0, 1)
    const reste = borner((u - broie) / (1 - broie), 0, 1)
    const rentre = palier(RENTRE[0], RENTRE[1], reste)
    const { longue, ouverte, tient, serre, broie: close } = POIGNE
    this.taille = longue * palier(0, 0.8, part) * (1 - rentre)
    const voulu = u < saisit ? ouverte : u < broie ? melanger(tient, serre, palier(0.5, 0.95, (u - saisit) / (broie - saisit))) : melanger(close, ouverte, palier(S_OUVRE[0], S_OUVRE[1], reste))
    this.ferme = part < 0.2 ? 0.9 : lisser(this.ferme, voulu, VIF, dt)
    // Ses doigts font le tour de lui, comme sur un manche.
    const { poignet, doigts, paume } = this.place
    doigts.set(Math.sin(cap), 0, Math.cos(cap))
    doigts.addScaledVector(axe, -doigts.dot(axe)).normalize()
    paume.crossVectors(axe, doigts)
    OU.set(x + Math.sin(cap) * 0.5, y + DE_SES_MAINS, z + Math.cos(cap) * 0.5)
    poignet.copy(milieu).addScaledVector(axe, -PLUS_BAS).addScaledVector(doigts, -CREUX[0] * longue).addScaledVector(paume, -CREUX[1] * longue)
    if (part < 1) poignet.lerpVectors(OU, poignet, part ** 2)
    poignet.lerp(OU, rentre * 0.8)
    this.main.poser(this.place, this.taille, this.ferme, u < saisit || reste > S_OUVRE[0] ? 1 : 0.35, dt)
    this.tendre()
  }

  /** Chaque point où ses doigts appuient, et la taille de la tache qu'ils y laissent. */
  marquer(marque: (ou: THREE.Vector3, taille: number) => void): void {
    this.main.marquer(marque)
  }

  /** Au-dessus de lui tant qu'il la porte. Lâchée, elle recule, puis s'abat sur l'autre. */
  private porter(vue: VueDuPremier, grande: number, sort: number, part: number, sol: (x: number, z: number) => number): void {
    const { x, y, z, cap, frappe: { cible }, mannequins } = vue
    const [sin, cos] = [Math.sin(cap), Math.cos(cap)]
    const autre = mannequins[cible]
    const loin = autre ? Math.max(1.4, Math.hypot(autre.x - x, autre.z - z)) : DANS_LE_VIDE
    this.empreinte.set(x + sin * loin, 0, z + cos * loin)
    this.empreinte.y = sol(this.empreinte.x, this.empreinte.z)
    // Portée, ramenée derrière lui, puis à plat sur le sol.
    const recule = palier(0, RAMENE, part)
    const tombe = part <= RAMENE ? 0 : ((part - RAMENE) / (1 - RAMENE)) ** 1.8
    const [devant, haut, leve] = [melanger(DEVANT[0], DEVANT[1], grande) - EN_ARRIERE * recule, melanger(DE_SES_MAINS, melanger(HAUT[0], HAUT[1], grande), sort) + PLUS_HAUT * recule, melanger(LEVE[0], LEVE[1], grande) + BASCULE * recule]
    const [finDevant, finHaut] = [loin - MILIEU * this.taille, this.empreinte.y - y + EPAISSE * this.taille]
    // Elle passe par-dessus lui : une courbe, bien au-dessus de la ligne droite.
    const [a, b, c] = [(1 - tombe) ** 2, 2 * tombe * (1 - tombe), tombe ** 2]
    const [ici, monte] = [a * devant + b * (finDevant + 0.5) + c * finDevant, a * haut + b * (haut + 0.5) + c * finHaut]
    this.orienter(sin, cos, enRadians(melanger(leve, 0, tombe ** 0.8)))
    this.place.poignet.set(x + sin * ici, y + monte, z + cos * ici)
  }

  /** Vidée, elle se replie et retourne vers lui. */
  private fondre({ x, y, z }: VueDuPremier, part: number): void {
    const { poignet } = this.place
    this.ferme = melanger(-0.12, 0.7, part)
    poignet.lerp(OU.set(x, y + 1.1, z), 0.16 * part)
  }

  /** `leve` : l'angle de ses doigts au-dessus de l'horizon. À 0, elle est à plat, la paume vers le sol. */
  private orienter(sin: number, cos: number, leve: number): void {
    const [devant, haut] = [Math.cos(leve), Math.sin(leve)]
    this.place.doigts.set(sin * devant, haut, cos * devant)
    this.place.paume.set(sin * haut, -devant, cos * haut)
  }
}

const unePrise = (): { vise: THREE.Vector3; debout: THREE.Vector3 } => ({ vise: new THREE.Vector3(), debout: new THREE.Vector3(0, 1, 0) })
/** Elle se referme à cette vivacité. */
const VIF = 34
const [OU, COTE] = [new THREE.Vector3(), new THREE.Vector3()]
const ANGLES = new THREE.Euler()
