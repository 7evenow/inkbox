import * as THREE from 'three'
import { hasard, palier } from '../commun/maths'
import type { Reglages } from '../reglages'
import { deLaBase, type GenreDePrise, type Signal } from '../simulation/evenements'
import { Eclaboussures } from './eclaboussures'
import { FormeVive } from './forme-vive'
import type { Loge } from './loge'
import type { Vue } from './vue'

/** Nuages visibles en même temps. */
const PLACES = 48
/** Chaque nuage est fait de plusieurs boules qui se chevauchent. */
const BOULES = 3
/** Loin des numéros de la ville : chaque nuage a ainsi son contour à l'encre. */
const PREMIER_NUMERO = 49_000
/** Temps entre deux nuages quand il glisse ou qu'il freine, en secondes. */
const RYTHME = 0.045
/** Au-dessus de cette vitesse, chaque pas soulève un peu de poussière. */
const PAS_RAPIDE = 10
/** Sur un sol mouillé, l'eau jaillit bien avant. */
const PAS_MOUILLE = 2.5
/** L'air les arrête vite. */
const FREIN = 5
/** Ses pieds touchent un mur à cette distance de son centre, et ses mains prennent une barre à cet écart. */
const CONTRE = 0.28
const MAINS = 0.2

/** Un nuage. `duree` à 0 : il est fini. `taille` à 0 : il est effacé, sa place est libre. */
interface Nuage {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  taille: number
  age: number
  duree: number
}

type Ici = Pick<Vue, 'x' | 'y' | 'z'> & Partial<Pick<Vue, 'vx' | 'vz'>>

/**
 * De petits nuages blancs, cernés d'encre comme le reste : ils montrent les appuis, les glissades et les chocs.
 * Sous la pluie, plus de poussière : c'est l'eau qui jaillit, aux mêmes moments.
 * Un perso qui en soulève à sa façon l'étend dans son dossier.
 */
export class Poussiere {
  /** Le sol est mouillé. */
  mouille = false
  private readonly eau: Eclaboussures
  private readonly nuages: Nuage[] = Array.from({ length: PLACES }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, taille: 0, age: 0, duree: 0 }))
  private readonly tirage = hasard(23)
  /** Les sommets de chaque nuage autour de son centre, pour une taille de 1. */
  private readonly modele: Float32Array
  private readonly forme: FormeVive
  private readonly triangles: number
  private suivant = 0
  private attente = 0

  constructor(loge: Loge) {
    this.eau = new Eclaboussures(loge)
    const boule = new THREE.SphereGeometry(1, 12, 8)
    const [place, index] = [boule.attributes.position!, boule.index!]
    const total = PLACES * BOULES
    this.modele = new Float32Array(total * place.count * 3)
    const triangles: number[] = []
    for (let n = 0; n < total; n++) {
      const numero = n % BOULES
      // Une grosse boule, et deux petites sur ses côtés.
      const rayon = numero === 0 ? 1 : this.entre(0.55, 0.8)
      const angle = numero * 2.6 + this.entre(0, 2)
      const ecart = numero === 0 ? 0 : 0.95
      const centre = [Math.sin(angle) * ecart, numero === 0 ? 0 : this.entre(-0.35, 0.1), Math.cos(angle) * ecart] as const
      for (let i = 0; i < place.count * 3; i++) this.modele[n * place.count * 3 + i] = centre[i % 3]! + place.array[i]! * rayon
      for (const sommet of index.array) triangles.push(n * place.count + sommet)
    }
    this.triangles = (index.count * BOULES) / 3
    this.forme = new FormeVive(loge, total * place.count, triangles, (sommet) => {
      const i = sommet % place.count
      return { matiere: 'mur', numero: PREMIER_NUMERO + Math.floor(sommet / place.count / BOULES), surface: [place.getX(i) * 0.3, place.getY(i) * 0.3] }
    })
    // Une boule de rayon 1 : chacun de ses points donne aussi la direction de sa surface.
    for (let i = 0; i < this.forme.normales.length; i++) this.forme.normales[i] = place.array[i % (place.count * 3)]!
    boule.dispose()
  }

  reagir(evenement: Signal, vue: Vue): void {
    if (!deLaBase(evenement)) return
    switch (evenement.nom) {
      case 'saut': {
        const bonds = Math.min(4, evenement.bonds)
        if (evenement.genre === 'super') this.couronne(vue, 9, 3.4, 0.25, 0.55)
        else this.couronne(vue, 3 + bonds, 0.9 + 0.3 * bonds, 0.1 + 0.02 * bonds, 0.3)
        break
      }
      case 'reception': {
        // Il retombe à sa façon : c'est à lui de le montrer.
        if (evenement.aSaFacon) break
        const force = palier(4, 18, evenement.choc)
        this.couronne(vue, 5 + Math.round(5 * force), 1 + 2.4 * force, 0.12 + 0.13 * force, 0.32 + 0.2 * force)
        break
      }
      case 'choc':
        if (evenement.moment === 'sol') this.couronne(vue, 7, 3.6, 0.1, 0.3)
        else if (evenement.moment === 'coup' && evenement.sorte === 'coup') this.trainee(vue, 2, 0.12, 0.3)
        break
      case 'second saut':
        this.couronne(vue, 6, 2.6, 0.13, 0.3)
        break
      case 'glissade':
      case 'roulade':
        this.trainee(vue, 3, 0.17, 0.36)
        break
      case 'obstacle':
        this.trainee(vue, 2, 0.1, 0.26)
        break
      case 'prise':
        if (evenement.genre === 'mur') this.surLeMur(vue, 4, 1, 0.1, 0.28)
        else this.dansLesMains(vue, evenement.genre)
        break
      case 'rebond':
        this.surLeMur(vue, 7, 2.2, 0.15, 0.36)
        break
      case 'mannequin écrasé':
        if (evenement.sonne && !evenement.mur) this.couronne(evenement, 7, 2.2, 0.15, 0.4)
        break
      case 'crissement':
        this.couronne({ ...evenement, y: 0 }, 9, 3.6, 0.26, 0.5)
        break
      case 'retour':
        for (const nuage of this.nuages) nuage.duree = 0
        this.eau.effacer()
    }
  }

  /** Un pied vient de se poser. */
  poserUnPied(vue: Vue): void {
    if (vue.surUnMur) this.surLeMur(vue, 1, 0.5, 0.085, 0.22)
    else if (this.mouille && vue.vitesse > PAS_MOUILLE) {
      const force = palier(PAS_MOUILLE, 13, vue.vitesse)
      this.eau.jaillir(vue.x, vue.y, vue.z, -vue.vx * 0.12, -vue.vz * 0.12, 0.03 + 0.11 * force)
      this.eau.onduler(vue.x, vue.y, vue.z, 0.22 + 0.25 * force)
    } else if (vue.vitesse > PAS_RAPIDE) this.trainee(vue, 1, 0.085, 0.2)
  }

  avancer(vue: Vue, reglages: Reglages, dt: number): void {
    this.attente = Math.max(0, this.attente - dt)
    if (this.attente === 0) {
      this.frotter(vue)
      this.attente = RYTHME
    }

    const reste = Math.exp(-FREIN * dt)
    for (const nuage of this.nuages) {
      nuage.age += dt
      if (nuage.age >= nuage.duree) nuage.duree = 0
      nuage.x += nuage.vx * dt
      nuage.y += nuage.vy * dt
      nuage.z += nuage.vz * dt
      nuage.vx *= reste
      nuage.vy *= reste
      nuage.vz *= reste
    }
    this.dessiner(reglages.dessin.poussiere)
    this.eau.avancer(dt)
  }

  /** Ce que ses pieds soulèvent tant que dure un mouvement. Appelé à un rythme régulier. */
  protected frotter(vue: Vue): void {
    if (vue.mouvement === 'glissade' && vue.vitesse > 2) this.trainee(vue, 1, 0.14, 0.34)
    else if (vue.mouvement === 'demi-tour') this.freinage(vue)
    else if (vue.mouvement === 'contre le mur') this.racler(vue)
  }

  /** Un anneau qui s'écarte de ses pieds. */
  protected couronne(vue: Ici, nombre: number, vitesse: number, taille: number, duree: number): void {
    if (this.mouille && nombre > 3) this.eau.onduler(vue.x, vue.y, vue.z, 0.35 + vitesse * 0.35)
    const depart = this.tirage() * Math.PI
    for (let i = 0; i < nombre; i++) {
      const angle = depart + ((i + this.entre(-0.2, 0.2)) / nombre) * Math.PI * 2
      const [s, c] = [Math.sin(angle), Math.cos(angle)]
      const elan = vitesse * this.entre(0.85, 1.15)
      this.lacher(vue, s * 0.2, c * 0.2, s * elan, c * elan, 0.12, taille, duree)
    }
  }

  /** Un anneau à plat contre le mur, là où son pied s'appuie. */
  private surLeMur({ x, y, z, appui: { nx, nz } }: Vue, nombre: number, vitesse: number, taille: number, duree: number): void {
    const depart = this.tirage() * Math.PI
    for (let i = 0; i < nombre; i++) {
      const angle = depart + ((i + this.entre(-0.2, 0.2)) / nombre) * Math.PI * 2
      const [cote, haut] = [Math.sin(angle), Math.cos(angle)]
      const elan = vitesse * this.entre(0.85, 1.15)
      const [px, pz] = [x - nx * CONTRE + nz * cote * 0.12, z - nz * CONTRE - nx * cote * 0.12]
      this.poser(px, y + 0.2 + haut * 0.12, pz, nz * cote * elan + nx * 0.4, haut * elan, nz * 0.4 - nx * cote * elan, taille, duree)
    }
  }

  /** Il descend en freinant contre un mur : ses pieds y laissent deux traînées, de chaque côté de lui. */
  private racler({ x, y, z, vy, appui: { nx, nz } }: Vue): void {
    if (vy > -1) return
    for (const sens of [-1, 1]) {
      const cote = sens * this.entre(0.2, 0.32)
      this.poser(x - nx * CONTRE + nz * cote, y + this.entre(0.1, 0.3), z - nz * CONTRE - nx * cote, nz * sens * 0.5, 0.3, -nx * sens * 0.5, 0.1, 0.32)
    }
  }

  /** Une petite bouffée sous chaque main, quand il attrape une prise. */
  private dansLesMains({ y, appui }: Vue, genre: GenreDePrise): void {
    const tube = genre === 'poteau' || genre === 'gouttiere'
    for (const cote of tube ? [0, 0] : [-MAINS, MAINS]) {
      const hauteur = tube ? y + this.entre(1.2, 1.7) : appui.y
      this.poser(appui.x - appui.nz * cote, hauteur, appui.z + appui.nx * cote, this.entre(-0.6, 0.6), this.entre(0.1, 0.5), this.entre(-0.6, 0.6), 0.075, 0.24)
    }
  }

  /** Des nuages laissés derrière lui. */
  protected trainee(vue: Vue, nombre: number, taille: number, duree: number): void {
    const [s, c] = [Math.sin(vue.cap), Math.cos(vue.cap)]
    for (let i = 0; i < nombre; i++) {
      const cote = this.entre(-0.2, 0.2)
      const arriere = -0.15 - 0.25 * i
      this.lacher(vue, s * arriere + c * cote, c * arriere - s * cote, c * cote * 3, -s * cote * 3, 0.25, taille, duree)
    }
  }

  /** La semelle racle : la poussière part de chaque côté, dans le sens où il glisse encore. */
  protected freinage(vue: Ici & Pick<Vue, 'vitesse'>): void {
    if (vue.vitesse < 1) return
    const [s, c] = [(vue.vx ?? 0) / vue.vitesse, (vue.vz ?? 0) / vue.vitesse]
    for (const cote of [-1, 1]) {
      const large = cote * this.entre(0.25, 0.4)
      this.lacher(vue, s * 0.2 + c * large, c * 0.2 - s * large, c * cote * 1.6, -s * cote * 1.6, 0.5, 0.15, 0.36)
    }
  }

  /** `ex`, `ez` : écart avec ses pieds. `emporte` : part de sa vitesse que le nuage garde. */
  private lacher(vue: Ici, ex: number, ez: number, vx: number, vz: number, emporte: number, taille: number, duree: number): void {
    this.poser(vue.x + ex, vue.y + taille * 0.35, vue.z + ez, vx + (vue.vx ?? 0) * emporte, this.entre(0.2, 0.6), vz + (vue.vz ?? 0) * emporte, taille, duree)
  }

  private poser(x: number, y: number, z: number, vx: number, vy: number, vz: number, taille: number, duree: number): void {
    if (this.mouille) return this.eau.jaillir(x, y - taille * 0.35, z, vx, vz, taille * 0.8)
    // Les places servent à tour de rôle : la plus ancienne est libre, ou presque finie.
    const nuage = this.nuages[this.suivant]!
    this.suivant = (this.suivant + 1) % PLACES
    Object.assign(nuage, { x, y, z, vx, vy, vz, taille: taille * this.entre(0.8, 1.2), age: 0, duree: duree * this.entre(0.85, 1.15) })
  }

  private entre(min: number, max: number): number {
    return min + (max - min) * this.tirage()
  }

  /** Chaque nuage gonfle d'un coup, rétrécit, et disparaît avant de n'être plus qu'un point noir. */
  private dessiner(echelle: number): void {
    const { modele, nuages } = this
    const cible = this.forme.positions
    const parNuage = modele.length / PLACES
    let dernier = 0
    nuages.forEach((nuage, place) => {
      const { x, y, z, taille, age, duree } = nuage
      if (taille === 0) return
      const part = duree > 0 ? age / duree : 1
      const rayon = part < 1 ? taille * echelle * (0.5 + 0.5 * palier(0, 0.3, part)) * (1 - 0.6 * palier(0.35, 1, part)) : 0
      if (rayon > 0) dernier = place + 1
      else nuage.taille = 0
      for (let i = place * parNuage; i < (place + 1) * parNuage; i += 3) {
        cible[i] = x + modele[i]! * rayon
        cible[i + 1] = y + modele[i + 1]! * rayon
        cible[i + 2] = z + modele[i + 2]! * rayon
      }
    })
    this.forme.montrer(dernier * this.triangles)
  }
}
