import * as THREE from 'three'
import { borner, enRadians, melanger, palier } from '../../commun/maths'
import type { Main } from '../bras'
import type { Rendu } from '../rendu'
import type { Vue } from '../vue'
import { MainGeante } from './main-geante'
import type { Cible } from './tentacules'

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
/** Ses deux bras la tiennent de chaque côté du poignet, à cette distance l'un de l'autre, pour une main longue de 1. */
const ENTRE_LES_BRAS = 0.1

/** Le coup lourd où ses deux bras portent une main plus grande que lui, et l'abattent. */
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

  constructor(rendu: Rendu) {
    this.main = new MainGeante(rendu)
  }

  effacer(): void {
    this.sortie = this.touchait = false
    this.taille = 0
    this.main.effacer()
  }

  /** `gorgee` : ce qu'il a chargé, de 0 à 1. `sol` : la hauteur du sol là où elle tombe. */
  avancer(vue: Vue, gorgee: number, sol: (x: number, z: number) => number, dt: number): void {
    const { mouvement, frappe: { nom, retenu, charge, place: u, touche, contacts } } = vue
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
    for (const main of ['G', 'D'] as const) {
      const { vise, debout } = this.prises[main]
      COTE.crossVectors(this.place.doigts, this.place.paume)
      vise.copy(this.place.poignet).addScaledVector(COTE, (main === 'G' ? 1 : -1) * ENTRE_LES_BRAS * this.taille)
      debout.copy(this.place.doigts)
    }
  }

  /** Chaque point où ses doigts appuient, et la taille de la tache qu'ils y laissent. */
  marquer(marque: (ou: THREE.Vector3, taille: number) => void): void {
    this.main.marquer(marque)
  }

  /** Au-dessus de lui tant qu'il la porte. Lâchée, elle recule, puis s'abat sur l'autre. */
  private porter(vue: Vue, grande: number, sort: number, part: number, sol: (x: number, z: number) => number): void {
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
  private fondre({ x, y, z }: Vue, part: number): void {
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
const [OU, COTE] = [new THREE.Vector3(), new THREE.Vector3()]
