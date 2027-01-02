import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import { hasard, melanger } from '../../../commun/maths'
import type { Terrain } from '../../../simulation/terrain'
import { Brulures } from './brulures'
import { Debris } from './debris'
import { Etoiles } from './etoiles'
import { Halos } from './halos'
import { Rayons } from './rayons'

type Entre = readonly [number, number]

/** Des étoiles qui partent ensemble. Les longueurs sont comptées en tailles de l'explosion, les temps en secondes. */
interface Couche {
  readonly nombre: number
  /** De combien elles s'ouvrent autour du souffle, en radians : 0 droit dedans, π/2 en couronne, π à l'opposé. */
  readonly ouvre: Entre
  readonly loin: Entre
  /** La longueur d'une branche. */
  readonly branche: Entre
  readonly dure: Entre
  readonly retard: Entre
  /** Leur largeur pour une hauteur de 1, le creux entre leurs branches, et de combien elles penchent : voir `Allure`. */
  readonly large: Entre
  readonly creux: Entre
  readonly penche: Entre
}

/** De quoi une explosion est faite : des anneaux qui s'ouvrent, et des étoiles de toutes les tailles. */
export interface Gerbe {
  /** Leur rayon, compté en tailles de l'explosion. */
  readonly anneaux: readonly number[]
  /** Le rayon de sa flamme, en tailles de l'explosion : sans lui, ni flamme, ni fumée, ni onde. */
  readonly boule?: number
  readonly couches: readonly Couche[]
  /** De longues lances de lumière. `branche` : la moitié de leur largeur, et `loin` : jusqu'où va leur pointe. */
  readonly lances?: readonly Pick<Couche, 'nombre' | 'ouvre' | 'loin' | 'branche' | 'dure' | 'retard'>[]
}

/** Toutes droites ou presque, comme dessinées d'un coup : c'est ce qui les fait briller. */
const DROITES: Entre = [-0.22, 0.22]
/** La grande étoile, au coeur : elle claque la première. Une seconde, de travers, s'ouvre dedans. */
const COEUR: Couche = { nombre: 1, ouvre: [0, 0], loin: [0, 0], branche: [1.9, 2.1], dure: [0.2, 0.23], retard: [0, 0], large: [0.8, 0.95], creux: [0.46, 0.5], penche: DROITES }
const DE_TRAVERS: Couche = { ...COEUR, branche: [1.05, 1.25], dure: [0.14, 0.16], retard: [0.02, 0.02], creux: [0.5, 0.54], penche: [0.65, 0.95] }
/** Les étoiles qu'elle jette. */
const JETEES: Couche = { nombre: 5, ouvre: [0.3, 1.6], loin: [0.8, 1.9], branche: [0.5, 1.05], dure: [0.24, 0.42], retard: [0.03, 0.13], large: [0.55, 0.9], creux: [0.4, 0.5], penche: DROITES }
/** Les plus petites restent en l'air un moment, et scintillent. */
const POUSSIERE: Couche = { nombre: 14, ouvre: [0, 2.1], loin: [1.1, 3.2], branche: [0.09, 0.26], dure: [0.35, 0.75], retard: [0.03, 0.2], large: [0.6, 1], creux: [0.38, 0.5], penche: DROITES }
/** Des éclats pleins, taillés en losange. */
const LOSANGES: Couche = { nombre: 7, ouvre: [0.3, 1.5], loin: [1.2, 2.6], branche: [0.1, 0.24], dure: [0.2, 0.36], retard: [0, 0.04], large: [0.35, 0.6], creux: [0.85, 1], penche: [-1.5, 1.5] }
/** De longs traits de lumière, tout droits. */
const TRAITS: Couche = { nombre: 5, ouvre: [0.2, 1.6], loin: [0.5, 1.8], branche: [0.9, 1.9], dure: [0.16, 0.3], retard: [0.02, 0.1], large: [0.03, 0.05], creux: [0.6, 0.7], penche: [-0.1, 0.1] }

/** Celle qui la jette. */
export const GRANDE: Gerbe = { boule: 0.8, anneaux: [2.2, 1.3], couches: [COEUR, DE_TRAVERS, JETEES, POUSSIERE, LOSANGES, TRAITS] }

/** Au ras d'un sol ou d'un mur : tout file le long de lui, de tous les côtés. */
export const AU_RAS: Gerbe = {
  anneaux: [2.3],
  couches: [
    { ...JETEES, nombre: 7, ouvre: [1.2, 1.45], loin: [0.9, 1.9], branche: [0.35, 0.75] },
    { ...LOSANGES, nombre: 12, ouvre: [0.8, 1.4], loin: [1.2, 2.4] },
    { ...POUSSIERE, nombre: 8, ouvre: [0.5, 1.4] },
  ],
}

/** D'une main qui la porte : une étoile au creux de la paume, et des éclats derrière. */
export const D_UNE_MAIN: Gerbe = {
  boule: 0.6,
  anneaux: [],
  couches: [
    { ...COEUR, branche: [1.9, 2.3], dure: [0.16, 0.2] },
    { ...JETEES, nombre: 2, loin: [0.8, 2], retard: [0.01, 0.06] },
    { ...LOSANGES, nombre: 4, ouvre: [0.1, 1.2] },
    { ...POUSSIERE, nombre: 4 },
  ],
}

/** Un petit coup sec, qui marque sa route. */
export const PETITE: Gerbe = {
  boule: 0.6,
  anneaux: [],
  couches: [
    { ...COEUR, branche: [1.5, 2.1], dure: [0.18, 0.28], creux: [0.42, 0.5] },
    { ...POUSSIERE, nombre: 5, branche: [0.15, 0.4] },
    { ...LOSANGES, nombre: 3 },
  ],
}

/** Celle qui ne fait que lancer un membre : une petite boule et deux éclats, sans étoile. Les étoiles sont pour les coups. */
export const DE_GESTE: Gerbe = { boule: 0.6, anneaux: [], couches: [{ ...LOSANGES, nombre: 2, loin: [0.8, 1.6] }] }

/** Une main qui la porte sans arrêt : une étoile nette qui reste en l'air derrière elle. */
export const DU_CHAPELET: Gerbe = {
  anneaux: [],
  couches: [
    { ...COEUR, branche: [1.4, 2.1], dure: [0.15, 0.24], creux: [0.42, 0.52] },
    { ...POUSSIERE, nombre: 3, branche: [0.18, 0.45] },
    { ...LOSANGES, nombre: 2 },
  ],
}

/** Tout ce qu'elle a, à bout portant : une étoile immense, et ses lances filent droit devant, en un long cône. */
export const A_BOUT_PORTANT: Gerbe = {
  boule: 1.2,
  anneaux: [],
  lances: [
    { nombre: 1, ouvre: [0, 0], loin: [9.5, 9.5], branche: [0.95, 0.95], dure: [0.4, 0.4], retard: [0, 0] },
    { nombre: 6, ouvre: [0.1, 0.24], loin: [4, 7.5], branche: [0.32, 0.5], dure: [0.26, 0.36], retard: [0, 0.03] },
    { nombre: 9, ouvre: [0.28, 0.75], loin: [1.6, 4.2], branche: [0.12, 0.26], dure: [0.18, 0.3], retard: [0, 0.04] },
  ],
  couches: [
    { ...COEUR, branche: [2.4, 2.7], dure: [0.2, 0.24] },
    { ...JETEES, nombre: 5, ouvre: [0.05, 0.4], loin: [3, 8.5], branche: [0.4, 0.9], dure: [0.3, 0.5], retard: [0.04, 0.12] },
    { ...LOSANGES, nombre: 12, ouvre: [0, 0.6], loin: [2, 7.5], dure: [0.24, 0.46] },
    { ...POUSSIERE, nombre: 20, ouvre: [0, 0.7], loin: [2, 9], dure: [0.4, 0.95] },
  ],
}

/** Le sol s'ouvre : tout monte autour du trou, et retombe loin. */
export const DU_CRATERE: Gerbe = {
  boule: 1.1,
  anneaux: [1.6, 2.8, 3.9],
  lances: [
    { nombre: 9, ouvre: [0.75, 1.2], loin: [3, 5], branche: [0.28, 0.5], dure: [0.26, 0.38], retard: [0, 0.03] },
    { nombre: 7, ouvre: [0.15, 0.6], loin: [2.2, 4.4], branche: [0.18, 0.34], dure: [0.22, 0.34], retard: [0, 0.05] },
  ],
  couches: [
    { ...COEUR, branche: [2.2, 2.4], dure: [0.22, 0.26] },
    { ...JETEES, nombre: 7, ouvre: [0.55, 1.3], loin: [1.2, 3.4], branche: [0.45, 1] },
    { ...LOSANGES, nombre: 16, ouvre: [0.4, 1.3], loin: [1.4, 3.6], dure: [0.24, 0.44] },
    { ...POUSSIERE, nombre: 18, ouvre: [0.2, 1.4], loin: [1.4, 4] },
  ],
}

/** Dans le ciel : tout s'ouvre en boule, et retombe en scintillant. */
export const DU_CIEL: Gerbe = {
  boule: 1.4,
  anneaux: [1.5, 2.6, 3.6],
  lances: [
    { nombre: 7, ouvre: [0.15, 0.7], loin: [2.4, 3.8], branche: [0.18, 0.34], dure: [0.36, 0.5], retard: [0, 0.04] },
    { nombre: 12, ouvre: [0.9, 2.1], loin: [2.4, 3.8], branche: [0.18, 0.34], dure: [0.36, 0.5], retard: [0, 0.04] },
    { nombre: 7, ouvre: [2.3, 2.9], loin: [2.2, 3.4], branche: [0.16, 0.3], dure: [0.34, 0.46], retard: [0, 0.04] },
  ],
  couches: [
    { ...COEUR, branche: [2.7, 2.9], dure: [0.32, 0.36] },
    { ...DE_TRAVERS, branche: [1.6, 1.8], dure: [0.22, 0.24] },
    { ...JETEES, nombre: 16, ouvre: [0.2, 3], loin: [1.6, 3.6], branche: [0.32, 0.7], dure: [0.5, 1], retard: [0.04, 0.2] },
    { ...LOSANGES, nombre: 18, ouvre: [0.1, 3], loin: [1.8, 3.8], dure: [0.4, 0.8] },
    { ...POUSSIERE, nombre: 54, ouvre: [0, 3.14], loin: [1.4, 4.4], branche: [0.08, 0.24], dure: [0.9, 2], retard: [0.05, 0.5] },
  ],
}

/** Le souffle arrache des morceaux à ce qu'il touche, à cette vitesse, en m/s, et de ce côté, en mètres, pour une explosion d'un mètre. */
const [ARRACHE, MORCEAU] = [[3, 6.5], [0.06, 0.17]] as const
/** Il marque ce qu'il touche jusqu'à cette distance, comptée en tailles de l'explosion. La marque reste entre ces deux temps, en secondes. */
const [PORTE, MARQUE] = [1.5, [2.6, 4]] as const

/**
 * Ce que ses explosions ont en plus des étoiles, validé par Théo le 27 décembre : la flamme (`chaleur`), l'amorce des gros coups (`rythme`), tout tourné vers le souffle (`forme`),
 * l'air tordu (`air`), les traits et lambeaux (`braises`), la fumée. Le studio les éteint un par un pour comparer.
 */
export const ESSAI = { chaleur: true, rythme: true, forme: true, air: true, braises: true, fumee: true }
/** Le temps que dure le ramassé puis l'éclair, avant que tout s'ouvre. En secondes. */
const AMORCE = 0.08
/** Seulement pour les gros coups, à partir de cette taille : sur des petits qui se suivent, on ne verrait que l'amorce clignoter. */
const GROS = 1.05
/** La fumée ne grossit pas au-delà, en mètres, ni la flamme d'un petit coup : on voit ce qui se passe. */
const PAS_PLUS = 1.25
/** La masse d'un gros coup : de combien elle enfle, jusqu'où elle grossit, en mètres, et combien de temps elle tient, en secondes. */
const [ENFLE, MASSE, TIENT] = [1.5, 1.9, 0.36] as const

/** Une grosse explosion, quand sa flamme fait au moins ce rayon en mètres, plonge la ville dans la pénombre : de combien, et combien de temps, en secondes. */
const [NOIRE, PENOMBRE, DUREE_NOIRE] = [0.85, 0.85, 0.55] as const
/** La couleur du halo d'une explosion : sa force est dedans. */
const HALO = [0.42, 0.2, 0.04] as const
/** Le trait qui annonce un coup : sa demi-largeur, en mètres, et sa durée, en secondes. */
const [FIN, ANNONCE] = [0.1, 0.45] as const

/** Un anneau d'air tordu qui s'ouvre. `age` : négatif tant qu'il n'est pas parti. */
export interface Souffle {
  readonly ou: THREE.Vector3
  readonly rayon: number
  age: number
}
export const DUREE_DE_L_ONDE = 0.3

/** Compose ses explosions : tout ce qui jaillit d'un coup, et ce que la ville en garde. */
export class Gerbes {
  readonly rayons: Rayons
  readonly etoiles: Etoiles
  readonly debris: Debris
  readonly brulures: Brulures
  private readonly halos: Halos
  private readonly tirage = hasard(47)
  readonly ondes: Souffle[] = []

  private noirs: { age: number; duree: number; force: number }[] = []

  constructor(
    private readonly loge: Loge,
    private readonly terrain: Terrain,
  ) {
    this.brulures = new Brulures(loge, terrain)
    this.rayons = new Rayons(loge)
    this.etoiles = new Etoiles(loge)
    this.halos = new Halos(loge)
    this.debris = new Debris(loge, terrain)
  }

  vider(): void {
    this.ondes.length = this.noirs.length = 0
    for (const matiere of [this.rayons, this.etoiles, this.halos, this.debris, this.brulures]) matiere.vider()
  }

  avancer(dt: number): void {
    for (let i = this.ondes.length - 1; i >= 0; i--) if ((this.ondes[i]!.age += dt) > DUREE_DE_L_ONDE) this.ondes.splice(i, 1)
    for (let i = this.noirs.length - 1; i >= 0; i--) {
      const noir = this.noirs[i]!
      if (noir.age >= noir.duree) {
        this.noirs.splice(i, 1)
        continue
      }
      // Elle tombe vite et s'en va en douceur : un clignement fatiguerait.
      this.loge.assombrir(noir.force * Math.min(1, noir.age / 0.08, (noir.duree - noir.age) / 0.3))
      noir.age += dt
    }
    for (const matiere of [this.rayons, this.etoiles, this.halos, this.debris, this.brulures]) matiere.avancer(dt)
  }

  /** La ville plonge dans la pénombre ce temps-là, en secondes. `force` : de 0 à 1. */
  assombrir(force: number, duree: number): void {
    this.noirs.push({ age: 0, duree, force })
  }

  /** Ce qui vient d'éclater n'éteint pas la ville. */
  rallumer(): void {
    this.noirs = this.noirs.filter(({ age }) => age > 0)
  }

  /** Avant un gros coup : un fin trait de lumière file de là vers où ça va éclater, et un petit coeur y crépite. */
  annoncer(de: THREE.Vector3, vers: THREE.Vector3, duree: number = ANNONCE): void {
    this.etoiles.percer(de, JET.subVectors(vers, de), FIN, duree)
    this.etoiles.naitre(vers, JET.set(0, 0, 0), 0.45, duree, { penche: 0, large: 0.9, creux: 0.45 })
    this.assombrir(PENOMBRE * 0.8, duree + 0.15)
  }

  /** `souffle` : là où tout part, de longueur 1. `taille` : en mètres. `elan` : tout l'accompagne à cette vitesse. */
  jaillir({ anneaux, couches, lances = [], boule }: Gerbe, ou: THREE.Vector3, souffle: THREE.Vector3, taille: number, elan?: THREE.Vector3): void {
    const suivi = elan ? { elan } : {}
    // Seules les explosions qui ont un coeur se ramassent, claquent, et tordent l'air.
    const amorce = ESSAI.rythme && boule && taille >= GROS ? AMORCE : 0
    if (amorce) this.etoiles.amorcer(ou, boule! * taille, AMORCE, suivi)
    // La fumée naît dessous : la flamme et les étoiles passent devant elle.
    if (ESSAI.fumee && boule) this.fumer(ou, souffle, Math.min(PAS_PLUS, boule * taille), amorce, suivi)
    // D'abord elle : les étoiles claquent par-dessus.
    if ((ESSAI.chaleur || ESSAI.forme) && boule) {
      const gros = taille >= GROS
      const rayon = gros ? Math.min(MASSE, ENFLE * boule * taille) : Math.min(PAS_PLUS, boule * taille)
      // Près d'un sol, la masse se pose dessus au lieu d'y entrer, coupée net.
      const sol = gros ? this.terrain.rayon(ou.x, ou.y, ou.z, 0, -1, 0, rayon) : null
      LA.copy(ou).setY(ou.y + (sol ? Math.max(0, 0.75 * rayon - sol.distance) : 0))
      // Son halo dessous.
      this.halos.rayonner(LA, rayon * 3, (gros ? TIENT : 0.24) + 0.12, HALO, amorce)
      this.etoiles.bouler(LA, ESSAI.forme ? souffle : undefined, rayon, gros ? TIENT : 0.24, { retard: amorce, ...suivi })
    }
    if (boule && boule * taille >= NOIRE) this.assombrir(PENOMBRE, amorce + DUREE_NOIRE)
    if (ESSAI.air && boule && taille > 0.6) this.ondes.push({ ou: ou.clone(), rayon: boule * taille * 3.2, age: -amorce })
    anneaux.forEach((rayon, i) => this.etoiles.cercler(ou, souffle, rayon * taille, 0.26, { retard: amorce + i * 0.05, ...suivi }))
    this.orienter(souffle)
    // Orientée : tout se resserre vers là où le souffle part, et va plus loin.
    const [serre, pousse] = ESSAI.forme ? [0.55, 1.3] : [1, 1]
    for (const { nombre, ouvre, loin, branche, dure, retard } of lances) {
      const debut = this.tirage() * TOUR
      for (let i = 0; i < nombre; i++) {
        this.ecarter(souffle, this.entre(ouvre) * serre, debut + ((i + this.entre([-0.3, 0.3])) / nombre) * TOUR)
        this.etoiles.percer(ou, VERS.multiplyScalar(this.entre(loin) * pousse * taille), this.entre(branche) * taille, this.entre(dure), { retard: amorce + this.entre(retard), ...suivi })
      }
    }
    for (const { nombre, ouvre, loin, branche, dure, retard, large, creux, penche } of couches) {
      const debut = this.tirage() * TOUR
      for (let i = 0; i < nombre; i++) {
        this.ecarter(souffle, this.entre(ouvre) * serre, debut + ((i + this.entre([-0.3, 0.3])) / nombre) * TOUR)
        const allure = { penche: this.entre(penche), large: this.entre(large), creux: this.entre(creux) }
        this.etoiles.naitre(ou, VERS.multiplyScalar(this.entre(loin) * pousse * taille), this.entre(branche) * taille * (ESSAI.chaleur && boule && nombre === 1 ? 0.55 : 1), this.entre(dure), allure, { retard: amorce + this.entre(retard), ...suivi })
      }
    }
    if (ESSAI.braises && boule) this.retomber(ou, souffle, boule * taille, amorce, suivi)
  }

  /** La fumée prend le chemin du souffle : un grand panache, effilé là où il naît, et deux plus courts de travers. Vers le sol, ils filent au ras de lui. */
  private fumer(ou: THREE.Vector3, souffle: THREE.Vector3, rayon: number, amorce: number, suivi: { elan?: THREE.Vector3 }): void {
    const auSol = souffle.y < -0.6
    const nombre = rayon > 0.7 ? 3 : 1
    const debut = this.tirage() * TOUR
    for (let i = 0; i < nombre; i++) {
      if (auSol) VERS.set(Math.cos(debut + (i / nombre) * TOUR), this.entre([0.12, 0.3]), Math.sin(debut + (i / nombre) * TOUR)).normalize()
      else this.ecarter(souffle, i === 0 ? 0 : this.entre([0.35, 0.6]), debut + i * Math.PI)
      const long = rayon * (auSol || i === 0 ? this.entre([2.8, 3.4]) : this.entre([1.7, 2.3]))
      this.etoiles.panache(ou, VERS.multiplyScalar(long), this.entre([0.55, 0.8]), { retard: amorce + this.entre([0.04, 0.09]), ...suivi })
    }
  }

  /** La fin : des traits effilés filent tout autour, et la masse se défait en lambeaux courbes. */
  private retomber(ou: THREE.Vector3, souffle: THREE.Vector3, rayon: number, amorce: number, suivi: { elan?: THREE.Vector3 }): void {
    for (let i = 0; i < 14; i++) {
      this.ecarter(souffle, this.entre([0.3, 2.2]), ((i + this.tirage()) / 14) * TOUR)
      this.etoiles.trait(ou, VERS.multiplyScalar(this.entre([1.6, 3.4]) * rayon), rayon * this.entre([0.025, 0.06]), this.entre([0.16, 0.34]), { retard: amorce + this.entre([0, 0.05]), ...suivi })
    }
    for (let i = 0; i < 4; i++) {
      this.ecarter(souffle, this.entre([0.5, 1.9]), ((i + this.tirage()) / 4) * TOUR)
      this.etoiles.dechirer(ou, VERS.multiplyScalar(this.entre([1.6, 2.5]) * rayon), rayon * this.entre([0.2, 0.34]), this.entre([0.24, 0.4]), { retard: amorce + 0.1, ...suivi })
    }
  }

  /** Le souffle va-t-il toucher la ville de ce côté ? Alors il court le long d'elle, en arrache des morceaux, et la marque. */
  frapper(ou: THREE.Vector3, vers: THREE.Vector3, taille: number, morceaux: number): void {
    const portee = taille * PORTE
    const impact = this.terrain.rayon(ou.x, ou.y, ou.z, vers.x, vers.y, vers.z, portee)
    if (!impact) return
    const force = 1 - 0.6 * (impact.distance / portee)
    LA.copy(ou).addScaledVector(vers, impact.distance)
    FACE.set(impact.nx, impact.ny, impact.nz)
    this.brulures.marquer(LA, impact, taille * force * 1.25, this.entre(MARQUE))
    LA.addScaledVector(FACE, 0.06)
    this.jaillir(AU_RAS, LA, FACE, taille * force)
    this.arracher(LA, FACE, taille * force, Math.round(morceaux * force))
  }

  private arracher(ou: THREE.Vector3, face: THREE.Vector3, taille: number, nombre: number): void {
    this.orienter(face)
    for (let i = 0; i < nombre; i++) {
      this.ecarter(face, this.entre([0.25, 1.15]), ((i + this.tirage()) / nombre) * TOUR)
      DEPART.copy(ou).addScaledVector(VERS, this.entre([0.1, 0.5]) * taille)
      const vite = this.entre(ARRACHE) * (0.6 + 0.4 * taille)
      this.debris.naitre(DEPART, VERS.multiplyScalar(vite).setY(VERS.y + 1.5), this.entre(MORCEAU) * (0.5 + 0.5 * taille), this.entre([0.7, 1.3]), { retard: 0.02 })
    }
  }

  /** Deux axes en travers du souffle. */
  private orienter(souffle: THREE.Vector3): void {
    COTE.set(souffle.z, 0, -souffle.x)
    if (COTE.lengthSq() < 0.01) COTE.set(1, 0, 0)
    COTE.normalize()
    TRAVERS.crossVectors(souffle, COTE)
  }

  /** Une direction à cet angle du souffle, et à celui-ci autour de lui. */
  private ecarter(souffle: THREE.Vector3, ouvre: number, autour: number): void {
    VERS.copy(souffle).multiplyScalar(Math.cos(ouvre))
    VERS.addScaledVector(COTE, Math.sin(ouvre) * Math.cos(autour)).addScaledVector(TRAVERS, Math.sin(ouvre) * Math.sin(autour))
  }

  private entre([a, b]: Entre): number {
    return melanger(a, b, this.tirage())
  }
}

const TOUR = Math.PI * 2
const vecteur = () => new THREE.Vector3()
const [COTE, TRAVERS, VERS, LA, FACE, DEPART, JET] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
