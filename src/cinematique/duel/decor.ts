import * as THREE from 'three'
import { construireDecor } from '../../affichage/decor'
import type { Loge } from '../../affichage/loge'
import { hasard } from '../../commun/maths'
import { boite } from '../../ville/formes'
import type { Element, Matiere } from '../../ville/elements'
import { CAGE, CAMIONNETTE, GAREES, type Garee } from '../../ville/grand-quartier/toit-du-parking'
import { MODELES } from '../../simulation/rue/modeles'
import type { VoitureLancee } from '../../simulation/boss/voiture-lancee'
import { batir, peindre } from '../../voitures/garage'
import { ARENE, CASSE } from './partition'

/**
 * Ce qu'il y a sur le dernier étage du parking : les voitures garées et la cage d'escalier. Toujours là, scène ou pas.
 * La camionnette et la cage se cassent pendant le combat, et le restent (Théo, 28 décembre).
 * Elles ne sont remises à neuf que pour rejouer la scène.
 */
const PESANTEUR = 22
/** Les débris préparés d'avance : des éclats de verre et des bouts de béton. */
const [VERRE, BETON] = [26, 44]
/**
 * Ce qu'il reste de la cage, posé derrière le noir de la fin : le pied de ses murs, cassé, sa porte à terre et des gravats.
 * Rien ne dépasse la cheville : on marche dessus. Places depuis le milieu du toit : `a`, `b`, hauteur ; puis ses trois côtés, sa matière, son cap.
 */
type Reste = readonly [a: number, b: number, h: number, cotes: readonly [number, number, number], matiere: Matiere, cap?: number]
/** Un pan de mur cassé : des blocs de hauteurs inégales, à la suite. */
const pan = (a: number, b: number, [da, db]: readonly [number, number], hauteurs: readonly number[]): Reste[] =>
  hauteurs.map((h, i) => [a + i * da, b + i * db, 0, da ? [da - 0.03, h, 0.28] : [0.28, h, db - 0.03], 'beton', (i % 3 - 1) * 4])
const RUINE: readonly Reste[] = [
  // La face, des deux côtés de la porte.
  ...pan(9.94, -1.57, [0, 0.45], [0.22, 0.14, 0.19, 0.09]),
  ...pan(9.94, 1.29, [0, 0.45], [0.12, 0.21]),
  // Le dos et les côtés.
  ...pan(12.06, -1.57, [0, 0.45], [0.24, 0.17, 0.2, 0.08, 0.11, 0.23, 0.15, 0.19]),
  ...pan(10.35, -1.66, [0.48, 0], [0.18, 0.1, 0.21, 0.16]),
  ...pan(10.35, 1.66, [0.48, 0], [0.13, 0.22, 0.09, 0.2]),
  // Sa porte, tombée devant.
  [8.6, 0.7, 0, [2.08, 0.05, 1], 'bleuAuto', 14],
  [9.2, 0.62, 0.05, [0.3, 0.02, 0.45], 'vitreAuto', 14],
  // Des bouts de la dalle, partis vers l'est, et le bandeau jaune.
  [13.4, -0.9, 0, [1.3, 0.14, 0.9], 'beton', 24],
  [14.1, 0.8, 0, [0.9, 0.12, 1.1], 'beton', -37],
  [13, 2.2, 0, [0.7, 0.16, 0.55], 'beton', 61],
  [9.1, -1.3, 0, [0.2, 0.07, 1.1], 'jaune', -28],
  // La bouche d'aération, le tuyau, et la descente d'eau.
  [12.9, -2.3, 0, [0.8, 0.2, 0.7], 'metal', 33],
  [15.1, -0.2, 0, [0.7, 0.14, 0.14], 'metal', -52],
  [11.4, 2.5, 0, [1.9, 0.1, 0.1], 'metal', 9],
  // Les gravats.
  ...Array.from({ length: 34 }, (_, i): Reste => {
    const [u, v, w] = [(i * 0.618) % 1, (i * 0.755 + 0.3) % 1, (i * 0.569 + 0.1) % 1]
    return [12.3 + 3.6 * u * u, (v - 0.5) * (3 + 2.6 * u), 0, [0.1 + 0.28 * w, 0.05 + 0.09 * v, 0.1 + 0.2 * u], 'beton', 180 * w]
  }),
  // Le verre de la camionnette.
  ...Array.from({ length: 16 }, (_, i): Reste => [-10.2 - 1.5 * ((i * 0.618) % 1), 3 * ((i * 0.755) % 1) - 1.5, 0, [0.05 + 0.1 * ((i * 0.569) % 1), 0.015, 0.07], 'verreAuto', i * 47]),
]

interface Morceau {
  readonly images: readonly THREE.Mesh[]
  readonly place: THREE.Vector3
  readonly tour: THREE.Euler
  readonly vitesse: THREE.Vector3
  readonly toupie: THREE.Vector3
  /** La moitié de sa hauteur : il repose là. */
  readonly assise: number
  libre: boolean
}

/** Une moitié d'une voiture tranchée : où elle en est. */
export interface Moitie {
  readonly ou: { readonly x: number; readonly y: number; readonly z: number }
  readonly pose: { readonly cap: number; readonly tangage: number; readonly roulis: number }
}

export class DecorDuDuel {
  private readonly morceaux: Morceau[] = []
  /** Où chacun repose tant que rien n'est cassé. */
  private readonly debuts = new Map<Morceau, THREE.Vector3>()
  private readonly debris: { verre: Morceau[]; beton: Morceau[] } = { verre: [], beton: [] }
  private readonly pris = { verre: 0, beton: 0 }
  /** La face de la cage, d'un seul tenant : ses parpaings ne la remplacent qu'au premier choc. */
  private face!: Morceau
  private porte!: Morceau
  private readonly parpaings: Morceau[] = []
  private camionnette!: THREE.Mesh[]
  /** Les voitures garées, dans l'ordre de `GAREES`, et celles qu'un boss a déplacées. */
  private readonly garees: THREE.Mesh[][] = []
  private readonly deplacees = new Set<number>()
  /** Le plancher de chacune : garée, on ne voit pas dessous ; en l'air, si. */
  private readonly fonds: THREE.Mesh[][] = []
  /** Les deux moitiés de celles qu'une lame a tranchées, faites à la première fois. */
  private readonly tranchees = new Map<number, THREE.Mesh[][]>()
  private tole!: THREE.BufferGeometry
  /** La tôle telle qu'elle sort de l'usine. */
  private neuve!: Float32Array
  private readonly tirage = hasard(73)
  private numero = 40000
  private monte = false
  private casse = false
  private ruine = false
  private bossee = false
  /** Les blocs de la cage, et ce qu'il en restera. */
  private cage: readonly Morceau[] = []
  private readonly restes: Morceau[] = []

  /** `surRuine` : dit quand la cage n'est plus là pour arrêter quelqu'un, et quand elle revient. */
  constructor(
    private readonly loge: Loge,
    private readonly surRuine: (ruinee: boolean) => void = () => {},
  ) {}

  /** Le choc de la partition dans la tôle, pour une scène passée avant lui. */
  private get choc(): { ou: THREE.Vector3; vers: THREE.Vector3; force: number } {
    const { ou, vers, force } = CASSE.find(({ nom }) => nom === 'tole')!
    return { ou: new THREE.Vector3(ARENE.x + ou[0], ARENE.y + ou[1], ARENE.z + ou[2]), vers: new THREE.Vector3(...vers), force: 0.55 * force }
  }

  /** Fabrique le décor, un morceau par image. Ne fait rien la fois suivante. */
  *monter(): Generator<void> {
    if (this.monte) return
    this.tole = this.auRepere(peindre(batir(CAMIONNETTE.modele).entiere, CAMIONNETTE.peinture, 25000))
    this.neuve = Float32Array.from({ length: this.tole.getAttribute('position').count * 3 }, (_, i) => this.tole.getAttribute('position').getComponent(Math.floor(i / 3), i % 3))
    this.camionnette = this.porter(this.tole)
    for (const image of this.camionnette) this.garer(image, CAMIONNETTE)
    for (const [i, voiture] of GAREES.entries()) {
      yield
      const forme = this.auRepere(peindre(batir(voiture.modele).entiere, voiture.peinture, 25500 + i * 400))
      const images = this.porter(forme)
      for (const image of images) this.garer(image, voiture)
      this.garees.push(images)
      const { long, large } = MODELES[voiture.modele]
      const fond = this.porter(construireDecor([boite([0, 0.24, 0], [large - 0.2, 0.12, long - 0.7], 'encre')], this.numero++))
      for (const image of fond) image.visible = false
      this.fonds.push(fond)
    }
    yield
    const avant = this.morceaux.length
    this.batirLaCage()
    this.cage = this.morceaux.slice(avant)
    yield
    for (const [a, b, h, cotes, matiere, cap = 0] of RUINE) {
      const reste = this.debrisDe(cotes, matiere)
      reste.place.set(ARENE.x + a, ARENE.y + h + cotes[1] / 2, ARENE.z + b)
      reste.tour.y = (cap * Math.PI) / 180
      this.placer(reste)
      this.restes.push(reste)
    }
    for (let i = 0; i < VERRE; i++) this.debris.verre.push(this.debrisDe([0.05 + 0.13 * this.tirage(), 0.02, 0.04 + 0.09 * this.tirage()], 'verreAuto'))
    yield
    for (let i = 0; i < BETON; i++) this.debris.beton.push(this.debrisDe([0.08 + 0.14 * this.tirage(), 0.08, 0.1 + 0.12 * this.tirage()], 'beton'))
    this.monte = true
  }

  /** Tout revient à sa place, comme avant le combat. */
  reparer(): void {
    if (!this.casse) return
    this.casse = this.bossee = false
    if (this.ruine) this.surRuine(false)
    this.ruine = false
    for (const reste of this.restes) this.montrer(reste, false)
    for (const [morceau, debut] of this.debuts) {
      morceau.libre = false
      morceau.vitesse.set(0, 0, 0)
      morceau.toupie.set(0, 0, 0)
      morceau.tour.set(0, 0, 0)
      morceau.place.copy(debut)
      this.placer(morceau)
    }
    this.pris.verre = this.pris.beton = 0
    for (const morceau of [...this.debris.verre, ...this.debris.beton, ...this.parpaings]) this.montrer(morceau, false)
    this.montrer(this.face, true)
    const positions = this.tole.getAttribute('position')
    for (let i = 0; i < positions.count; i++) positions.setXYZ(i, this.neuve[3 * i]!, this.neuve[3 * i + 1]!, this.neuve[3 * i + 2]!)
    positions.needsUpdate = true
  }

  /**
   * La scène finie, il reste ce qu'elle a cassé : la cage à terre, la camionnette froissée.
   * Fait derrière le noir, et aussi quand la scène est passée avant les chocs.
   */
  ruiner(): void {
    if (this.ruine) return
    if (!this.bossee) this.bosser(this.choc.ou, this.choc.vers, this.choc.force)
    this.casse = this.ruine = true
    for (const morceau of [...this.cage, ...this.debris.verre, ...this.debris.beton]) {
      morceau.libre = false
      this.montrer(morceau, false)
    }
    for (const reste of this.restes) this.montrer(reste, true)
    this.surRuine(true)
  }

  /** La tôle plie sous un choc : ses sommets s'enfoncent autour du point, dans le sens du coup, et des éclats de verre volent. */
  bosser(ou: THREE.Vector3, vers: THREE.Vector3, force: number): void {
    this.casse = this.bossee = true
    const image = this.camionnette[0]!
    image.updateMatrixWorld(true)
    const ici = image.worldToLocal(ou.clone())
    const sens = vers.clone().normalize().applyQuaternion(image.quaternion.clone().invert())
    const positions = this.tole.getAttribute('position') as THREE.BufferAttribute
    const SOMMET = new THREE.Vector3()
    for (let i = 0; i < positions.count; i++) {
      SOMMET.fromBufferAttribute(positions, i)
      const loin = SOMMET.distanceTo(ici)
      if (loin > 1.7) continue
      const part = (1 - loin / 1.7) ** 1.4
      // Froissée : chaque sommet cède un peu plus ou un peu moins que son voisin.
      SOMMET.addScaledVector(sens, force * part * (0.55 + 0.3 * Math.sin(SOMMET.y * 11) * Math.sin(SOMMET.z * 13)))
      SOMMET.y -= force * part * 0.12
      positions.setXYZ(i, SOMMET.x, SOMMET.y, SOMMET.z)
    }
    positions.needsUpdate = true
    for (let i = 0; i < 26; i++) this.jeter('verre', ou, vers.clone().negate(), 3 + 4 * this.tirage(), 3)
  }

  /** Les parpaings pris dans le souffle s'envolent. */
  eclater(ou: THREE.Vector3, vers: THREE.Vector3, force: number): void {
    this.casse = true
    this.montrer(this.face, false)
    for (const parpaing of this.parpaings) this.montrer(parpaing, true)
    for (const morceau of this.morceaux) {
      const loin = morceau.place.distanceTo(ou)
      if (morceau === this.face || loin > 1.5 + force * 0.9) continue
      this.lancer(morceau, vers, force * (3 + 6 * (1 - loin / (1.5 + force * 0.9))), 4)
    }
    for (let i = 0; i < 18 * force; i++) this.jeter('beton', ou, vers, 2 + 6 * this.tirage(), 4)
  }

  avancer(dt: number): void {
    for (const morceau of [...this.morceaux, ...this.debris.verre, ...this.debris.beton]) {
      if (!morceau.libre) continue
      const { place, vitesse, toupie, tour, assise } = morceau
      vitesse.y -= PESANTEUR * dt
      place.addScaledVector(vitesse, dt)
      tour.set(tour.x + toupie.x * dt, tour.y + toupie.y * dt, tour.z + toupie.z * dt)
      const sol = ARENE.y + assise
      if (place.y < sol) {
        place.y = sol
        vitesse.y = Math.abs(vitesse.y) * 0.3
        vitesse.x *= 0.62
        vitesse.z *= 0.62
        toupie.multiplyScalar(0.55)
        if (vitesse.length() < 0.7) {
          // Au repos, il est à plat.
          vitesse.set(0, 0, 0)
          toupie.set(0, 0, 0)
          tour.x = Math.round(tour.x / (Math.PI / 2)) * (Math.PI / 2)
          tour.z = Math.round(tour.z / (Math.PI / 2)) * (Math.PI / 2)
          morceau.libre = false
        }
      }
      this.placer(morceau)
    }
  }

  /** Un boss les arrache : `jetees` n'y sont plus, sauf celles qui volent, à l'image là où elle en est. */
  suivre(jetees: ReadonlySet<number>, enLAir: readonly (VoitureLancee & { moities?: readonly [Moitie, Moitie] })[]): void {
    for (const moities of this.tranchees.values()) for (const images of moities) for (const image of images) image.visible = false
    for (const rang of this.deplacees) {
      if (jetees.has(rang)) continue
      this.deplacees.delete(rang)
      for (const image of this.fonds[rang] ?? []) image.visible = false
      for (const image of this.garees[rang] ?? []) {
        image.visible = true
        image.rotation.order = 'XYZ'
        image.rotation.set(0, 0, 0)
        this.garer(image, GAREES[rang]!)
      }
    }
    for (const rang of jetees) {
      const images = this.garees[rang]
      if (!images) continue
      this.deplacees.add(rang)
      const voiture = enLAir.find((une) => une.rang === rang)
      if (voiture?.moities) this.trancher(rang, voiture.moities)
      for (const image of images) {
        image.visible = voiture !== undefined && !voiture.moities
        if (!voiture) continue
        const { ou, tour, etat, pose } = voiture
        image.rotation.order = pose ? 'YXZ' : 'XYZ'
        if (pose) {
          image.rotation.set(pose.tangage, pose.cap, pose.roulis)
          // Elle tourne autour de son milieu, pas de ses roues.
          image.position.set(0, -0.7, 0).applyEuler(image.rotation)
          image.position.x += ou.x
          image.position.y += ou.y
          image.position.z += ou.z
          continue
        }
        image.position.set(ou.x, ou.y, ou.z)
        // Soulevée, elle penche ; lancée, elle tournoie.
        image.rotation.set(etat === 'levee' ? 0.12 * Math.sin(tour * 6) : tour * 0.6, (GAREES[rang]!.cap * Math.PI) / 180 + tour, etat === 'levee' ? 0.3 * tour : tour * 0.35)
      }
      for (const fond of this.fonds[rang] ?? []) {
        fond.visible = voiture !== undefined && !voiture.moities
        fond.position.copy(images[0]!.position)
        fond.rotation.copy(images[0]!.rotation)
      }
    }
  }

  /** Ses deux moitiés, chacune à sa place, à la place de la voiture entière. */
  private trancher(rang: number, moities: readonly [Moitie, Moitie]): void {
    let images = this.tranchees.get(rang)
    if (!images) {
      const garee = GAREES[rang]!
      const { long, large } = MODELES[garee.modele]
      const entiere = this.garees[rang]![0]!.geometry
      images = ([-1, 1] as const).map((cote) => {
        const forme = this.porter(moitieDe(entiere, cote))
        // La tranche, à l'encre : on ne voit pas l'intérieur.
        const tranche = this.porter(construireDecor([boite([cote * 0.03, 0.68, 0], [0.04, 0.7, long - 1], 'encre'), boite([cote * (large / 4), 0.24, 0], [large / 2 - 0.15, 0.12, long - 0.7], 'encre')], this.numero++))
        return [...forme, ...tranche]
      })
      this.tranchees.set(rang, images)
    }
    moities.forEach(({ ou, pose }, i) => {
      for (const image of images![i]!) {
        image.visible = true
        image.rotation.set(pose.tangage, pose.cap, pose.roulis, 'YXZ')
        image.position.set(0, -0.7, 0).applyEuler(image.rotation)
        image.position.x += ou.x
        image.position.y += ou.y
        image.position.z += ou.z
      }
    })
  }

  /** La place d'un point de la camionnette, pour y allumer ses feux. */
  get feux(): THREE.Vector3 {
    return new THREE.Vector3(ARENE.x + CAMIONNETTE.a, ARENE.y + 1.6, ARENE.z + CAMIONNETTE.b)
  }

  private porter(forme: THREE.BufferGeometry): THREE.Mesh[] {
    const images = this.loge.porter(forme)
    // Il est toujours là : hors du champ, il ne se dessine pas.
    for (const image of images) image.frustumCulled = true
    return images
  }

  private batirLaCage(): void {
    const { a, b, large, haut, long } = CAGE
    const [x, y, z] = [ARENE.x + a, ARENE.y, ARENE.z + b]
    const face = x - large / 2 + 0.14
    const sud = z + long / 2
    // Sa face, d'un seul tenant : la porte de l'escalier sous sa sortie de secours, le bandeau jaune du parking et le numéro de l'étage.
    const devant = x - large / 2
    const plaque = (dessus: number, cote: number, tall: number, wide: number, matiere: Matiere, saillie: number): Element => boite([devant - saillie, y + dessus, z + cote], [0.02, tall, wide], matiere)
    const porteDeFace = (): Element[] => [plaque(0, 0.55, 2.16, 1.16, 'encre', 0.012), plaque(0, 0.55, 2.08, 1, 'bleuAuto', 0.028), plaque(1.3, 0.55, 0.45, 0.3, 'vitreAuto', 0.044), plaque(1, 0.2, 0.05, 0.16, 'metal', 0.06)]
    this.face = this.morceau(new THREE.Vector3(face, y + haut / 2, z), [
      boite([face, y, z], [0.28, haut, long], 'beton'),
      plaque(0.3, -0.98, 0.2, 1.62, 'jaune', 0.006),
      plaque(0.3, 1.47, 0.2, 0.64, 'jaune', 0.006),
      ...porteDeFace(),
      plaque(2.28, 0.55, 0.18, 0.55, 'neonVert', 0.05),
      plaque(1.05, -0.95, 1.1, 0.9, 'bleuAuto', 0.012),
      // Un 4 : sa barre de gauche, celle du milieu, et la grande.
      plaque(1.56, -1.19, 0.43, 0.11, 'mur', 0.028),
      plaque(1.52, -0.93, 0.11, 0.62, 'mur', 0.028),
      plaque(1.2, -0.84, 0.82, 0.13, 'mur', 0.04),
    ])
    // Sa porte, à part : quand le mur cède, elle part en premier.
    this.porte = this.morceau(new THREE.Vector3(devant - 0.02, y + 1.08, z + 0.55), porteDeFace())
    this.montrer(this.porte, false)
    this.parpaings.push(this.porte)
    // Les mêmes, en parpaings : cachés tant que rien ne les a frappés.
    const [rangs, colonnes] = [4, 4]
    const [h, l] = [haut / rangs, long / colonnes]
    for (let rang = 0; rang < rangs; rang++) {
      for (let i = 0; i < colonnes; i++) {
        const ou = new THREE.Vector3(face, y + h * (rang + 0.5), z - long / 2 + l * (i + 0.5))
        const parpaing = this.morceau(ou, [boite([ou.x, ou.y - h / 2, ou.z], [0.28, h - 0.02, l - 0.02], 'beton')])
        this.montrer(parpaing, false)
        this.parpaings.push(parpaing)
      }
    }
    // Le dos.
    this.morceau(new THREE.Vector3(x + large / 2 - 0.14, y + haut / 2, z), [boite([x + large / 2 - 0.14, y, z], [0.28, haut, long], 'beton')])
    // Les côtés : au sud, une descente d'eau et une grille d'aération.
    this.morceau(new THREE.Vector3(x, y + haut / 2, z - long / 2 + 0.14), [boite([x, y, z - long / 2 + 0.14], [large - 0.56, haut, 0.28], 'beton')])
    this.morceau(new THREE.Vector3(x, y + haut / 2, sud - 0.14), [
      boite([x, y, sud - 0.14], [large - 0.56, haut, 0.28], 'beton'),
      boite([x + 0.55, y, sud + 0.07], [0.1, haut, 0.1], 'metal'),
      ...[0, 1, 2, 3].map((i) => boite([x - 0.3, y + 1.75 + 0.11 * i, sud + 0.01], [0.6, 0.06, 0.03], 'encre')),
    ])
    // La dalle du toit, en deux, qui déborde à peine ; une bouche d'aération et un tuyau dessus.
    for (const cote of [-1, 1]) {
      const milieu = z + (cote * long) / 4
      this.morceau(new THREE.Vector3(x, y + haut + 0.09, milieu), [
        boite([x, y + haut, milieu], [large + 0.16, 0.18, long / 2 + 0.08], 'beton'),
        cote < 0 ? boite([x + 0.3, y + haut + 0.18, milieu], [0.8, 0.42, 0.7], 'metal') : boite([x + 0.6, y + haut + 0.18, milieu + 0.2], [0.14, 0.7, 0.14], 'metal'),
      ])
    }
  }

  /** Un bloc qui peut voler, à sa place. `ou` : son milieu, autour duquel il tourne. */
  private morceau(ou: THREE.Vector3, elements: readonly Element[]): Morceau {
    const forme = construireDecor(elements, this.numero)
    this.numero += elements.length
    forme.translate(-ou.x, -ou.y, -ou.z)
    forme.computeBoundingSphere()
    const images = this.porter(forme)
    for (const image of images) image.position.copy(ou)
    forme.computeBoundingBox()
    const taille = forme.boundingBox!.getSize(new THREE.Vector3())
    const morceau: Morceau = { images, place: ou.clone(), tour: new THREE.Euler(), vitesse: new THREE.Vector3(), toupie: new THREE.Vector3(), assise: Math.min(taille.x, taille.y, taille.z) / 2, libre: false }
    this.morceaux.push(morceau)
    this.debuts.set(morceau, ou.clone())
    return morceau
  }

  private debrisDe([large, haut, long]: readonly [number, number, number], matiere: Matiere): Morceau {
    const morceau = this.morceau(new THREE.Vector3(ARENE.x, ARENE.y + haut / 2, ARENE.z), [boite([ARENE.x, ARENE.y, ARENE.z], [large, haut, long], matiere)])
    // Il n'est pas à repérer : il ne se montre qu'une fois jeté.
    this.morceaux.pop()
    this.debuts.delete(morceau)
    this.montrer(morceau, false)
    return morceau
  }

  /** Sort un débris de la réserve, et le jette depuis `ou`. */
  private jeter(sorte: 'verre' | 'beton', ou: THREE.Vector3, vers: THREE.Vector3, vite: number, gerbe: number): void {
    const morceau = this.debris[sorte][this.pris[sorte]++ % this.debris[sorte].length]!
    morceau.place.copy(ou)
    this.placer(morceau)
    this.montrer(morceau, true)
    this.lancer(morceau, vers, vite, gerbe)
  }

  private montrer({ images }: Morceau, visible: boolean): void {
    for (const image of images) image.visible = visible
  }

  private placer({ images, place, tour }: Morceau): void {
    for (const image of images) {
      image.position.copy(place)
      image.rotation.copy(tour)
    }
  }

  private lancer(morceau: Morceau, vers: THREE.Vector3, vite: number, gerbe: number): void {
    const t = this.tirage
    morceau.libre = true
    morceau.vitesse
      .copy(vers)
      .normalize()
      .multiplyScalar(vite)
      .add(new THREE.Vector3((t() - 0.5) * gerbe, t() * gerbe, (t() - 0.5) * gerbe * 1.6))
    morceau.toupie.set((t() - 0.5) * 12, (t() - 0.5) * 6, (t() - 0.5) * 12)
  }

  /**
   * Une copie à elle : sa tôle plie, et elle se détruit avec la scène, sans toucher aux voitures de la rue.
   * Elles sont bâties autour de zéro : elles n'ont pas à se fondre dans l'air comme si elles étaient loin.
   */
  private auRepere(forme: THREE.BufferGeometry): THREE.BufferGeometry {
    const copie = forme.clone()
    const loin = copie.getAttribute('loin') as THREE.InterleavedBufferAttribute
    for (let i = 0; i < loin.count; i++) loin.setZ(i, 0)
    return copie
  }

  private garer(image: THREE.Mesh, { a, b, cap }: Garee): void {
    image.position.set(ARENE.x + a, ARENE.y, ARENE.z + b)
    image.rotation.y = (cap * Math.PI) / 180
  }
}

/** La moitié d'une forme, d'un côté de son plan du milieu : ses triangles coupés là, avec tout ce qu'ils portent. */
function moitieDe(forme: THREE.BufferGeometry, cote: -1 | 1): THREE.BufferGeometry {
  const plate = forme.index ? forme.toNonIndexed() : forme
  const place = plate.getAttribute('position')
  const noms = Object.keys(plate.attributes)
  const sorties = noms.map(() => [] as number[])
  const lu = (nom: string, sommet: number): number[] => {
    const attribut = plate.getAttribute(nom)
    return Array.from({ length: attribut.itemSize }, (_, k) => attribut.getComponent(sommet, k))
  }
  const ecrire = (p: number, q: number, u: number): void => {
    noms.forEach((nom, n) => {
      const [a, b] = [lu(nom, p), lu(nom, q)]
      sorties[n]!.push(...a.map((v, k) => v + (b[k]! - v) * u))
    })
  }
  for (let i = 0; i < place.count; i += 3) {
    const d = [0, 1, 2].map((k) => cote * place.getX(i + k))
    const contour: [number, number, number][] = []
    for (let k = 0; k < 3; k++) {
      const [p, q] = [k, (k + 1) % 3]
      if (d[p]! >= 0) contour.push([i + p, i + p, 0])
      if (d[p]! >= 0 !== d[q]! >= 0) contour.push([i + p, i + q, d[p]! / (d[p]! - d[q]!)])
    }
    for (let k = 1; k + 1 < contour.length; k++) for (const sommet of [contour[0]!, contour[k]!, contour[k + 1]!]) ecrire(...sommet)
  }
  const moitie = new THREE.BufferGeometry()
  noms.forEach((nom, n) => moitie.setAttribute(nom, new THREE.Float32BufferAttribute(sorties[n]!, plate.getAttribute(nom).itemSize)))
  return moitie
}
