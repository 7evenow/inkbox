import * as THREE from 'three'
import { Articulations } from './articulations'
import { brise, EFFETS } from './heros/effets'
import { BALANCEMENT, DIRECTION, rafale } from './heros/vent.js'
import { attributVif } from './materiau'
import type { Moule, Piece } from './moule'
import COULEUR from './nuanceurs/commun.frag.glsl?raw'
import SOMMETS from './nuanceurs/commun.vert.glsl?raw'
import TRAIT from './nuanceurs/commun-encre.frag.glsl?raw'
import { type Nuanceurs, Perso } from './perso'
import type { Repos } from './repos'
import { EN_TOILE, type Releve, Toile } from './toile'

const LES_SIENS: Nuanceurs = {
  sommets: [BALANCEMENT, SOMMETS],
  aplats: [COULEUR],
  trait: [TRAIT],
  ombre: ['void main() { noter(); }'],
  motifs: { defines: { MOTIF: 1 } },
}

/** Quelqu'un sur le corps commun (`sources-perso/commun`) : une seule peau, de vrais doigts, des habits à deux faces et peints, et des étoffes en toile. */
export class CorpsCommun extends Perso {
  /** Chaque carte, de 0 (sans) à 1 : pour les montrer une à une. */
  static readonly cartes = { relief: 1, creux: 1, matiere: 1 }
  override readonly nuanceurs = LES_SIENS
  override readonly uniformes
  /** À faire suivre une fois sa pose choisie, avant ses étoffes. */
  readonly articulations: Articulations
  readonly pans: Pans | null
  /** Combien mesure un pixel du dessin dont il est tiré, en mètres. */
  readonly pixel: number
  /** À quelle vitesse l'air arrive sur lui par le vent, en mètres par seconde. */
  readonly air = new THREE.Vector3()
  /** Le souffle d'un pouvoir, en plus du vent : vers où, et sa force. À celui qui le demande de l'éteindre. */
  readonly bourrasque = new THREE.Vector3()
  private readonly vers = new THREE.Vector2(DIRECTION[0], DIRECTION[1])
  /** Depuis combien de temps il vit, et la force du vent à cette image. */
  private readonly vent = new THREE.Vector2()

  constructor(moule: Moule) {
    super(moule.avec('tissu', 3, (repos) => tissus(moule, repos)))
    // Ses pans réécrivent leurs positions : celles du moule restent au repos.
    for (const forme of [this.pleins, this.motifs]) forme.setAttribute('fixe', this.moule.sommets.getAttribute('position'))
    const [soleil, ombre] = moule.cartes ?? [null, null]
    const surfaces = moule.surfaces
    this.uniformes = {
      uHabitsAuSoleil: { value: soleil }, uHabitsALOmbre: { value: ombre },
      uMatieresHabits: { value: surfaces?.matieres ?? null }, uRelief: { value: surfaces?.relief ?? null },
      uVentDeLui: { value: this.vent }, uDirection: { value: this.vers },
      // Ce que chaque carte pèse, lu à chaque image, selon le réglage des tenues.
      uCartes: { get value() { const { oui, force } = EFFETS.habits, un = oui ? 1 : 0; return CARTES.set((surfaces ? un * Math.min(force, 1) : 0) * CorpsCommun.cartes.relief, un * force * CorpsCommun.cartes.creux, un * CorpsCommun.cartes.matiere, surfaces ? 1 : 0) } },
    }
    this.modele.updateMatrixWorld(true)
    this.articulations = new Articulations(this)
    this.pixel = this.os('cuisseG').getWorldPosition(new THREE.Vector3()).y / HANCHE
    const pans = moule.pieces.find(({ notes }) => notes.toile)
    this.pans = pans ? new Pans(this, pans) : null
  }

  /** Ce qui cède au vent sur ses sommets, posé une fois sur son moule par celui qui la fait vivre. */
  peserAuVent(peser: (repos: Repos) => (sommet: number) => ArrayLike<number>): void {
    this.moule.avec('auVent', 2, peser)
    for (const forme of [this.pleins, this.motifs]) forme.setAttribute('auVent', this.moule.sommets.getAttribute('auVent'))
  }

  /** Le vent avance : à appeler une fois par image, avant ses étoffes. */
  souffler(dt: number): void {
    const heure = this.vent.x + dt
    this.vent.set(heure, brise.force)
    this.vers.set(DIRECTION[0]!, DIRECTION[1]!)
    this.air.set(DIRECTION[0]!, 0, DIRECTION[1]!).multiplyScalar(brise.force * rafale(heure))
    const { x, z } = this.bourrasque
    if (x === 0 && z === 0) return
    this.vers.multiplyScalar(brise.force)
    this.vers.set(this.vers.x + x, this.vers.y + z)
    this.vent.y = this.vers.length()
    this.vers.normalize()
    this.air.addScaledVector(this.bourrasque, 2)
  }

  /** Depuis combien de temps le vent souffle sur lui. */
  get heure(): number {
    return this.vent.x
  }
}

const CARTES = new THREE.Vector4()

/** La hanche est à cette hauteur sur le dessin, en pixels. */
const HANCHE = 462.4

/** Pour chaque sommet : son tissu est peint, la matière de son envers, et de combien il passe devant ce qu'il couvre. Un pli du dessous ne le perce donc pas. */
function tissus(moule: Moule, repos: Repos): (sommet: number) => ArrayLike<number> {
  const des = new Map<number, [number, number, readonly number[] | null]>()
  for (const { matiere, notes, triangles } of moule.pieces) {
    const [, envers = '', peint] = matiere.split('__')
    const un: [number, number, readonly number[] | null] = [peint ? 1 : 0, moule.rang(envers) + 1, (notes.devant as readonly number[] | undefined) ?? null]
    for (const sommet of triangles) des.set(sommet, un)
  }
  return (sommet) => {
    const [peint, envers, devant] = des.get(sommet) ?? [0, 0, null]
    // De combien, puis entre quelles hauteurs ça commence : sa couture reste sous la ceinture.
    return [peint, envers, devant ? devant[0]! * THREE.MathUtils.smoothstep(-repos.sommet(sommet, ICI).y, -devant[1]!, -devant[2]!) : 0]
  }
}

/** Ses deux pans d'étoffe, un de chaque côté. Leur maille est dans son corps, avec tout le reste : la toile dit à chaque image où est chacun de ses points, vu de son bassin. */
export class Pans {
  /** De 0 (raide) à 1 (un foulard). */
  souplesse = EN_TOILE
  private readonly deux: readonly Toile[]
  private readonly debut: number
  /** Pour chaque sommet : le point de la toile qu'il suit, et s'il la regarde par l'envers. */
  private readonly lien: Int32Array
  private readonly retour: Float32Array
  private readonly positions: THREE.BufferAttribute
  private readonly normales: THREE.BufferAttribute
  private readonly bassin: THREE.Object3D
  /** Du bassin au repos à ses sommets, tels qu'ils sont rangés. */
  private readonly range: THREE.Matrix4
  /** Où était son bassin, à la dernière image. */
  private readonly avant = new THREE.Matrix4()
  private poses = false
  private readonly air: THREE.Vector3

  /** À créer tant qu'il est au repos. */
  constructor(perso: CorpsCommun, { notes, triangles }: Piece) {
    const { moule, modele, pixel } = perso, lu = JSON.parse(notes.toile as string) as Releve
    const bassin = this.bassin = perso.os('bassin')
    this.air = perso.air
    const repos = ([a, d, h]: readonly number[]): THREE.Vector3 => new THREE.Vector3(a, h, d).multiplyScalar(pixel).applyMatrix4(modele.matrixWorld)
    this.deux = ([1, -1] as const).map((cote) => new Toile(lu, cote, lu.os.map((nom) => perso.os(cote === 1 ? nom : nom.replace(/[GD]$/, (c) => (c === 'G' ? 'D' : 'G')))), bassin, repos, pixel))
    // Ses sommets se suivent. Il a les siens : un autre corps du même moule n'a pas ses pans au même endroit.
    const debut = this.debut = triangles.reduce((a, b) => Math.min(a, b)), nombre = triangles.reduce((a, b) => Math.max(a, b)) + 1 - debut
    const [positions, normales] = ['position', 'normal'].map((nom) => attributVif((moule.sommets.getAttribute(nom).array as Float32Array).slice(), 3)) as [THREE.BufferAttribute, THREE.BufferAttribute]
    this.positions = positions
    this.normales = normales
    perso.pleins.setAttribute('position', positions)
    perso.pleins.setAttribute('normal', normales)

    const auRepos = moule.repos(), total = lu.fils * lu.long
    const points = [1, -1].map((cote) => Array.from({ length: total }, (_, k) => new THREE.Vector3(lu.grille[k * 3]! * cote, lu.grille[k * 3 + 2]!, lu.grille[k * 3 + 1]!).multiplyScalar(pixel)))
    this.lien = new Int32Array(nombre)
    this.retour = new Float32Array(nombre)
    const [u, w, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
    for (let k = 0; k < nombre; k++) {
      auRepos.sommet(debut + k, ICI)
      const cote = ICI.x > 0 ? 0 : 1, siens = points[cote]!
      let [mieux, d] = [0, Infinity]
      for (let q = 0; q < total; q++) {
        const e = siens[q]!.distanceToSquared(ICI)
        if (e < d) [d, mieux] = [e, q]
      }
      this.lien[k] = cote * total + mieux
      const i = Math.floor(mieux / lu.long), j = mieux % lu.long, la = (a: number, b: number) => siens[THREE.MathUtils.clamp(a, 0, lu.fils - 1) * lu.long + THREE.MathUtils.clamp(b, 0, lu.long - 1)]!
      n.crossVectors(u.subVectors(la(i + 1, j), la(i - 1, j)), w.subVectors(la(i, j + 1), la(i, j - 1)))
      this.retour[k] = Math.sign(n.dot(ICI.fromBufferAttribute(normales, debut + k))) || 1
    }
    this.range = moule.inverse('bassin')
  }

  oublier(): void {
    this.poses = false
  }

  /** À appeler une fois sa pose finie. */
  avancer(dt: number): void {
    const { deux, bassin, lien, retour, debut, positions, normales } = this
    if (!this.poses) {
      for (const toile of deux) {
        toile.poser()
        for (let i = 0; i < 40; i++) toile.avancer(1 / 60, this.souplesse, CALME)
      }
      this.poses = true
    } else if (ICI.setFromMatrixPosition(bassin.matrixWorld).distanceTo(SUR_LA_TOILE.setFromMatrixPosition(this.avant)) > AILLEURS) {
      // Le remettre en place demande quarante pas de calcul : quand il file, ce serait à chaque image.
      CHEMIN.copy(this.avant).invert().premultiply(bassin.matrixWorld)
      for (const toile of deux) toile.voyager(CHEMIN)
    }
    this.avant.copy(bassin.matrixWorld)
    for (const toile of deux) {
      if (dt > 0) toile.avancer(Math.min(dt, 0.05), this.souplesse, SUR_LA_TOILE.copy(this.air).multiplyScalar(PRISE))
      toile.tisser()
    }
    VERS_LUI.multiplyMatrices(bassin.matrixWorld, this.range).invert()
    const total = deux[0]!.fin.length / 3
    for (let k = 0; k < lien.length; k++) {
      const l = lien[k]!, toile = deux[l < total ? 0 : 1]!, q = (l % total) * 3
      ICI.fromArray(toile.fin, q).applyMatrix4(VERS_LUI).toArray(positions.array, (debut + k) * 3)
      ICI.fromArray(toile.normales, q).multiplyScalar(retour[k]!).transformDirection(VERS_LUI).toArray(normales.array, (debut + k) * 3)
    }
    for (const attribut of [positions, normales]) {
      attribut.clearUpdateRanges()
      attribut.addUpdateRange(debut * 3, lien.length * 3)
      attribut.needsUpdate = true
    }
  }
}

/** Il a sauté d'un endroit à un autre, ou il file trop vite pour elle : sa toile voyage avec lui. En mètres, d'une image à la suivante. */
const AILLEURS = 2
/** Ce que ses toiles prennent du vent : dans le jeu, il ne les attaque pas toujours de côté comme sur la page des looks, il faut le forcer pour qu'elles bougent autant. */
const PRISE = 1.6
const SUR_LA_TOILE = new THREE.Vector3()
/** Le temps de se poser : sans vent. */
const CALME = new THREE.Vector3()
const ICI = new THREE.Vector3()
const VERS_LUI = new THREE.Matrix4()
const CHEMIN = new THREE.Matrix4()
