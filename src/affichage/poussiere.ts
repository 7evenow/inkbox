import * as THREE from 'three'
import { hasard, palier } from '../commun/maths'
import type { Reglages } from '../reglages'
import type { Evenement, GenreDePrise } from '../simulation/jeu'
import { numeroDeMatiere } from './palette'
import type { Rendu } from './rendu'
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

/** De petits nuages blancs, cernés d'encre comme le reste : ils montrent les appuis, les glissades et les chocs. */
export class Poussiere {
  private readonly nuages: Nuage[] = Array.from({ length: PLACES }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, taille: 0, age: 0, duree: 0 }))
  private readonly tirage = hasard(23)
  private readonly forme = new THREE.BufferGeometry()
  /** Les sommets de chaque nuage autour de son centre, pour une taille de 1. */
  private readonly modele: Float32Array
  private readonly positions: THREE.BufferAttribute
  private readonly triangles: number
  private suivant = 0
  private attente = 0

  constructor(rendu: Rendu) {
    const boule = new THREE.SphereGeometry(1, 12, 8)
    const [place, direction, index] = [boule.attributes.position!, boule.attributes.normal!, boule.index!]
    const total = PLACES * BOULES
    const sommets = total * place.count
    this.modele = new Float32Array(sommets * 3)
    const normales = new Float32Array(sommets * 3)
    const surfaces = new Float32Array(sommets * 2)
    const details = new Float32Array(sommets * 4)
    const triangles: number[] = []
    for (let n = 0; n < total; n++) {
      const numero = n % BOULES
      // Une grosse boule, et deux petites sur ses côtés.
      const rayon = numero === 0 ? 1 : this.entre(0.55, 0.8)
      const angle = numero * 2.6 + this.entre(0, 2)
      const ecart = numero === 0 ? 0 : 0.95
      const centre = [Math.sin(angle) * ecart, numero === 0 ? 0 : this.entre(-0.35, 0.1), Math.cos(angle) * ecart] as const
      for (let i = 0; i < place.count; i++) {
        const s = n * place.count + i
        const sens = [direction.getX(i), direction.getY(i), direction.getZ(i)] as const
        this.modele.set(sens.map((valeur, axe) => centre[axe]! + valeur * rayon), s * 3)
        normales.set(sens, s * 3)
        surfaces.set([place.getX(i) * 0.3, place.getY(i) * 0.3], s * 2)
        details.set([numeroDeMatiere('mur'), PREMIER_NUMERO + Math.floor(n / BOULES), 0, 0], s * 4)
      }
      for (const sommet of index.array) triangles.push(n * place.count + sommet)
    }
    boule.dispose()

    this.triangles = index.count * BOULES
    this.positions = new THREE.BufferAttribute(new Float32Array(sommets * 3), 3).setUsage(THREE.DynamicDrawUsage)
    this.forme.setAttribute('position', this.positions)
    this.forme.setAttribute('normal', new THREE.BufferAttribute(normales, 3))
    this.forme.setAttribute('surface', new THREE.BufferAttribute(surfaces, 2))
    const groupe = new THREE.InterleavedBuffer(details, 4)
    for (const [i, nom] of ['matiere', 'numero', 'fenetres', 'loin'].entries()) {
      this.forme.setAttribute(nom, new THREE.InterleavedBufferAttribute(groupe, 1, i))
    }
    this.forme.setIndex(triangles)
    this.forme.setDrawRange(0, 0)
    rendu.ajouter()(this.forme)
  }

  reagir(evenement: Evenement, vue: Vue): void {
    switch (evenement.nom) {
      case 'saut': {
        const bonds = Math.min(4, evenement.bonds)
        if (evenement.genre === 'super') this.couronne(vue, 9, 3.4, 0.25, 0.55)
        else this.couronne(vue, 3 + bonds, 0.9 + 0.3 * bonds, 0.1 + 0.02 * bonds, 0.3)
        break
      }
      case 'reception': {
        const force = palier(4, 18, evenement.choc)
        this.couronne(vue, 5 + Math.round(5 * force), 1 + 2.4 * force, 0.12 + 0.13 * force, 0.32 + 0.2 * force)
        break
      }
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
      case 'retour':
        for (const nuage of this.nuages) nuage.duree = 0
    }
  }

  /** Un pied vient de se poser. */
  poserUnPied(vue: Vue): void {
    if (vue.surUnMur) this.surLeMur(vue, 1, 0.5, 0.085, 0.22)
    else if (vue.vitesse > PAS_RAPIDE) this.trainee(vue, 1, 0.085, 0.2)
  }

  avancer(vue: Vue, reglages: Reglages, dt: number): void {
    this.attente = Math.max(0, this.attente - dt)
    if (this.attente === 0) {
      if (vue.mouvement === 'glissade' && vue.vitesse > 2) this.trainee(vue, 1, 0.14, 0.34)
      else if (vue.mouvement === 'demi-tour') this.freinage(vue)
      else if (vue.mouvement === 'contre le mur') this.racler(vue)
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
  }

  /** Un anneau qui s'écarte de ses pieds. */
  private couronne(vue: Vue, nombre: number, vitesse: number, taille: number, duree: number): void {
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
  private trainee(vue: Vue, nombre: number, taille: number, duree: number): void {
    const [s, c] = [Math.sin(vue.cap), Math.cos(vue.cap)]
    for (let i = 0; i < nombre; i++) {
      const cote = this.entre(-0.2, 0.2)
      const arriere = -0.15 - 0.25 * i
      this.lacher(vue, s * arriere + c * cote, c * arriere - s * cote, c * cote * 3, -s * cote * 3, 0.25, taille, duree)
    }
  }

  /** La semelle racle : la poussière part de chaque côté, dans le sens où il glisse encore. */
  private freinage(vue: Vue): void {
    if (vue.vitesse < 1) return
    const [s, c] = [vue.vx / vue.vitesse, vue.vz / vue.vitesse]
    for (const cote of [-1, 1]) {
      const large = cote * this.entre(0.25, 0.4)
      this.lacher(vue, s * 0.2 + c * large, c * 0.2 - s * large, c * cote * 1.6, -s * cote * 1.6, 0.5, 0.15, 0.36)
    }
  }

  /** `ex`, `ez` : écart avec ses pieds. `emporte` : part de sa vitesse que le nuage garde. */
  private lacher(vue: Vue, ex: number, ez: number, vx: number, vz: number, emporte: number, taille: number, duree: number): void {
    this.poser(vue.x + ex, vue.y + taille * 0.35, vue.z + ez, vx + vue.vx * emporte, this.entre(0.2, 0.6), vz + vue.vz * emporte, taille, duree)
  }

  private poser(x: number, y: number, z: number, vx: number, vy: number, vz: number, taille: number, duree: number): void {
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
    const { modele, positions, nuages } = this
    const cible = positions.array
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
    positions.needsUpdate = dernier > 0
    this.forme.setDrawRange(0, dernier * this.triangles)
  }
}
