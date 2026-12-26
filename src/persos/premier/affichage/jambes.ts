import * as THREE from 'three'
import type { Rendu } from '../../../affichage/rendu'
import { approcher, lisser, melanger, palier } from '../../../commun/maths'
import type { ReglagesDuPremier } from '../reglages'
import type { Evenement } from '../simulation/evenements'
import { type CorpsDuPremier, SANS_ENCRE } from './corps'
import { Eclat } from './eclat'
import type { Gouttes } from './gouttes'
import { peindreEnLiquide, uniformesLiquides } from './masse'
import { type Boule, Peau } from './peau'
import type { VueDuPremier } from './vue'

/** Ses jambes entières, de la semelle au bassin. Sans elles, il s'enfonce d'autant. */
const [JAMBES, ENFONCE] = [1.15, 0.62]
/** Elles éclatent en ce temps, en secondes. Elles commencent à se refaire à cette part du mouvement. */
const [ECLATE, REPREND] = [0.06, 0.3]
/** Sauvé par un pouvoir, elles se refont d'un coup. Puis ses couleurs redescendent jusqu'à ses pieds. */
const [D_UN_COUP, SECHE] = [0.16, 0.4]
/** Quand il frappe du pied, l'encre grimpe à cette vitesse, puis redescend, en m/s. */
const [GRIMPE, REDESCEND] = [6, 1.6]
/** Temps entre deux gouttes qu'il laisse derrière lui. */
const TRACE = 0.07

/** Les bosses de la flaque, en rond autour de lui : leur nombre, leur distance et leur rayon. Le sol en cache la moitié. */
const [BOSSES, AUTOUR, GROSSES] = [13, 0.5, 0.15]
/** Sa traîne : chaque goutte suit celle d'avant, avec ce retard en secondes. */
const [TRAINE, RETARD] = [5, 0.05]
/** L'encre qui remonte le long de ses os, et son épaisseur. */
const REMONTE = [
  ...['piedG', 'molletG', 'cuisseG', 'piedD', 'molletD', 'cuisseD'].map((os, n) => ({ os, rayon: [0.13, 0.12, 0.13][n % 3]!, liee: n % 3 < 2 })),
  { os: 'bassin', rayon: 0.2, liee: false },
]
/** Ces gouttes sont tenues par des ressorts, comme dans sa course : leur vivacité, et ce qui les amortit. */
const [VIVE, AMORTI, PAS] = [24, 0.3, 1 / 120]

/**
 * Tombé de trop haut, ses jambes éclatent. C'est l'encre de sa course : la même matière liquide, les mêmes coups de pinceau.
 * Une gerbe jaillit, une flaque le suit, puis l'encre remonte et redessine ses jambes.
 */
export class JambesDEncre {
  /** De combien il est enfoncé dans la flaque, en mètres, et de 0 à 1 ce qui manque de ses jambes. */
  enfonce = 0
  manque = 0
  private readonly eclat: Eclat
  private readonly peau = new Peau()
  private readonly uniformes = uniformesLiquides()
  private readonly os: THREE.Object3D[]
  private readonly boules: Boule[]
  /** Où sont les bosses autour de lui, et leur vitesse. */
  private readonly bosses = Array.from({ length: BOSSES }, () => ({ place: new THREE.Vector3(), vitesse: new THREE.Vector3() }))
  private readonly traine = Array.from({ length: TRAINE }, () => new THREE.Vector3())
  /** Temps depuis le choc, et depuis qu'elles sont refaites. */
  private age = Infinity
  private depuisRefaites = Infinity
  private attente = 0
  private readonly ici = new THREE.Vector3()
  /** De 0 à 1 : ce qu'il reste de la flaque. */
  private flaque = 0
  /** Un coup de pied les couvre d'encre jusque-là, en mètres depuis la semelle. */
  private voulue = SANS_ENCRE
  private couverte = SANS_ENCRE

  constructor(
    rendu: Rendu,
    private readonly perso: CorpsDuPremier,
    private readonly gouttes: Gouttes,
  ) {
    this.eclat = new Eclat(rendu)
    this.os = REMONTE.map(({ os }) => perso.os(os))
    const boule = (liee: boolean): Boule => ({ x: 0, y: 0, z: 0, rayon: 0, liee })
    // Le cœur de la flaque et sa traîne, puis ses bosses, puis l'encre qui remonte.
    this.boules = [
      ...Array.from({ length: TRAINE + 1 }, (_, n) => boule(n < TRAINE)),
      ...this.bosses.map((_, n) => boule(n < BOSSES - 1)),
      ...REMONTE.map(({ liee }) => boule(liee)),
    ]
    peindreEnLiquide(rendu, this.peau.forme, this.uniformes)
  }

  reagir(evenement: Evenement, { x, y, z, vx, vz }: VueDuPremier): void {
    if (evenement.nom === 'retour') {
      this.age = this.depuisRefaites = Infinity
      this.enfonce = this.manque = this.flaque = 0
      this.eclat.effacer()
    }
    if (evenement.nom !== 'jambes brisées') return
    this.age = this.attente = 0
    this.flaque = 1
    this.ici.set(x, y, z)
    for (const point of this.traine) point.copy(this.ici)
    // Elle part de sous lui, et s'ouvre d'un coup : les ressorts la font déborder, puis revenir.
    this.bosses.forEach(({ place, vitesse }, n) => {
      const angle = (n / BOSSES) * Math.PI * 2
      place.set(0, 0.1, 0)
      vitesse.set(Math.sin(angle) * 9, 3.5 + 2 * Math.sin(n * 2.4), Math.cos(angle) * 9)
    })
    this.eclat.jaillir()
    this.gouttes.eclater([x + vx * 0.03, y + 0.25, z + vz * 0.03], [0, 1, 0], 4.5, 18, y)
  }

  /** `hauteur` : en mètres depuis la semelle. À redire à chaque image. */
  couvrir(hauteur: number): void {
    this.voulue = hauteur
  }

  /** À appeler avant de choisir sa pose. */
  avancer(vue: VueDuPremier, { chute }: ReglagesDuPremier, dt: number): void {
    const { uJambes, uSol } = this.perso.uniformes
    const brisees = vue.mouvement === 'jambes brisées'
    this.age += dt
    if (brisees) this.manque = Math.min(palier(0, ECLATE, this.age), 1 - palier(REPREND, 1, vue.depuisDebut / chute.duree))
    else this.manque = approcher(this.manque, 0, dt / D_UN_COUP)
    this.depuisRefaites = brisees || this.manque > 0 ? 0 : this.depuisRefaites + dt
    this.enfonce = ENFONCE * this.manque
    uSol.value = this.manque > 0 && vue.auSol ? vue.y : -1e6
    this.couverte = approcher(this.couverte, this.voulue, (this.voulue > this.couverte ? GRIMPE : REDESCEND) * dt)
    this.voulue = SANS_ENCRE
    uJambes.value = this.depuisRefaites < SECHE ? melanger(JAMBES, SANS_ENCRE, this.depuisRefaites / SECHE) : this.couverte
    this.suivre(vue, brisees, dt)
    this.eclat.avancer(this.ici.x, this.ici.y, this.ici.z, dt)
  }

  /** À appeler une fois sa pose choisie : l'encre remonte le long de ses jambes. */
  couler(dt: number): void {
    if (this.flaque <= 0) return this.peau.effacer()
    const { ici, flaque, age, boules } = this
    const ouvre = palier(0, 0.1, age)
    let n = 0
    const poser = (x: number, y: number, z: number, rayon: number) => Object.assign(boules[n++]!, { x, y, z, rayon })

    poser(ici.x, ici.y - 0.1 * flaque, ici.z, 0.29 * flaque * ouvre)
    this.traine.forEach((point, i) => {
      const reste = 1 - (i + 1) / (TRAINE + 1)
      poser(point.x, point.y - 0.07, point.z, (0.07 + 0.15 * reste) * flaque * ouvre)
    })
    this.bosses.forEach(({ place, vitesse }, i) => {
      const angle = (i / BOSSES) * Math.PI * 2 + 0.25 * Math.sin(i * 5.1)
      const loin = AUTOUR * flaque * (1 + 0.28 * Math.sin(i * 2.7) + 0.1 * Math.sin(age * 9 + i * 1.9))
      BUT.set(Math.sin(angle) * loin, -0.05, Math.cos(angle) * loin)
      for (let reste = dt; reste > 1e-6; reste -= PAS) {
        const pas = Math.min(PAS, reste)
        vitesse.addScaledVector(ECART.subVectors(BUT, place), VIVE * VIVE * pas).multiplyScalar(Math.max(0, 1 - 2 * AMORTI * VIVE * pas))
        place.addScaledVector(vitesse, pas)
      }
      poser(ici.x + place.x, ici.y + place.y, ici.z + place.z, GROSSES * (1 + 0.35 * Math.sin(i * 3.3)) * flaque)
    })
    // Elle enveloppe ce qui se refait, puis ne laisse que ses jambes.
    REMONTE.forEach(({ rayon }, i) => {
      this.os[i]!.getWorldPosition(BUT)
      const flotte = 0.035 * Math.sin(age * 11 + i * 2.3)
      poser(BUT.x + flotte, BUT.y, BUT.z - flotte, rayon * Math.min(1, flaque * 1.5) * ouvre)
    })
    this.peau.envelopper(boules)
    this.uniformes.uTete.value.copy(ici)
    this.uniformes.uCoule.value = age * 0.8
    this.uniformes.uImage.value = Math.floor(age * 12)
  }

  /** La flaque le suit, laisse des gouttes, et rentre dans ses jambes à mesure qu'elles se refont. */
  private suivre(vue: VueDuPremier, brisees: boolean, dt: number): void {
    if (!brisees || !vue.auSol) {
      this.flaque = approcher(this.flaque, 0, dt / 0.22)
      return
    }
    this.ici.set(lisser(this.ici.x, vue.x, 26, dt), vue.y, lisser(this.ici.z, vue.z, 26, dt))
    let avant = this.ici
    for (const point of this.traine) {
      point.lerp(avant, 1 - Math.exp(-dt / RETARD))
      avant = point
    }
    this.flaque = 0.25 + 0.75 * Math.sqrt(this.manque)
    if (this.age < ECLATE) this.flaque = 1
    this.attente -= dt
    if (this.attente > 0 || vue.vitesse < 1) return
    this.attente = TRACE
    const { x, y, z } = this.traine[TRAINE - 1]!
    this.gouttes.semer([x, y + 0.4, z], [vue.vx * 0.2, 0, vue.vz * 0.2], y)
  }
}

const [BUT, ECART] = [new THREE.Vector3(), new THREE.Vector3()]
