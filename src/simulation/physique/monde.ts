import type { ObjetLibre, TerrainLibre } from '../../ville/elements'
import { preparer, type Solide } from '../terrain'
import { type Boitier, boitier, boitiersDeVoiture } from './formes'

/** Le moteur de physique : Rapier, écrit en Rust. Il pèse lourd, on ne le charge que près des objets. */
export type Rapier = typeof import('@dimforge/rapier3d-compat')
type Rigide = InstanceType<Rapier['RigidBody']>
type Collision = InstanceType<Rapier['ColliderDesc']>
type Joint = InstanceType<Rapier['ImpulseJoint']>
type Point = readonly [number, number, number]

/** Ce qui pousse tout ce qui est autour d'un point. */
export interface Souffle {
  readonly x: number
  readonly y: number
  readonly z: number
  /** Jusqu'où il porte, en mètres. */
  readonly rayon: number
  /** La vitesse qu'il donne à ce qui est tout près, en m/s. */
  readonly vitesse: number
  /** Vers où il pousse. Sans rien : tout autour de lui. */
  readonly vers?: Point
}

/** Quelqu'un que les objets sentent passer. */
export interface Passant {
  readonly x: number
  readonly y: number
  readonly z: number
  readonly hauteur: number
}

/** Un pas de cette physique, en secondes, et de combien tout y est attiré vers le bas, en m/s². */
export const PAS_DU_MONDE = 1 / 60
const GRAVITE = -22
/** Une colonne qui cède s'ouvre de partout, à cette vitesse, en m/s : sinon, ses morceaux resteraient empilés. */
const ECLATE = 4
/** Rien ne va plus vite, en m/s, ni ne tourne plus vite, en radians par seconde : rien ne passe à travers un mur. */
const [TROP_VITE, TOURNIS] = [26, 22]
/** Tombé plus bas que ça, un objet ne compte plus. En mètres. */
const PERDU = -14
/** Un souffle qui pousse dans un sens écarte aussi un peu, et soulève. Un souffle rond soulève davantage. */
const [ECARTE, SOULEVE, SOULEVE_AUTOUR] = [0.35, 0.22, 0.5]
/** À la limite de sa portée, il reste cette part d'un souffle. */
const AU_BORD = 0.35
/** Celui qui passe : son épaisseur, et le vide sous ses pieds. En mètres. */
const [EPAIS, SOUS_LES_PIEDS] = [0.3, 0.12]
/** Plus loin que ça d'un coup, il a réapparu ailleurs : il ne pousse rien en chemin. En mètres. */
const AILLEURS = 2.5
/** Une voiture sur ses roues roule sans peine devant elle, et ne glisse presque pas de côté. */
const [ROULE, DE_COTE, SUR_LE_TOIT] = [0.03, 0.3, 0.6]

const tourner = ([x, y, z]: Point, [qx, qy, qz, qw]: readonly [number, number, number, number]): [number, number, number] => {
  const [tx, ty, tz] = [2 * (qy * z - qz * y), 2 * (qz * x - qx * z), 2 * (qx * y - qy * x)]
  return [x + qw * tx + qy * tz - qz * ty, y + qw * ty + qz * tx - qx * tz, z + qw * tz + qx * ty - qy * tx]
}
const vecteur = ([x, y, z]: Point) => ({ x, y, z })

/** Le moteur, et tout ce qui y vit : le sol et les murs d'ici, les objets, et ceux qui passent. */
export class Monde {
  private readonly monde: InstanceType<Rapier['World']>
  private readonly corps: Rigide[]
  private readonly boitiers: readonly Boitier[]
  private readonly blocs: (InstanceType<Rapier['Collider']> | null)[]
  private readonly joints: (Joint | null)[]
  private readonly passants = new Map<object, Rigide>()

  /** `solides` : ce à quoi les objets se cognent. */
  constructor(private readonly R: Rapier, private readonly lieu: TerrainLibre, solides: readonly Solide[]) {
    this.monde = new R.World({ x: 0, y: GRAVITE, z: 0 })
    this.monde.timestep = PAS_DU_MONDE
    for (const solide of solides) this.monde.createCollider(this.enDur(solide))
    this.boitiers = lieu.objets.map(boitier)
    this.corps = lieu.objets.map((objet, n) => this.poser(objet, lieu.ensembles.some(({ de, a, casse }) => casse !== undefined && n >= de && n < a)))
    this.blocs = lieu.ensembles.map(({ casse, solide }) => (casse === undefined ? null : this.monde.createCollider(this.enDur(preparer(solide)))))
    this.joints = lieu.attaches.map(({ a, b, ou, axe, angles }) => {
      const [un, autre] = [this.corps[a]!, b === null ? this.monde.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(...ou)) : this.corps[b]!]
      const [ici, la] = [this.dedans(a, ou), b === null ? { x: 0, y: 0, z: 0 } : this.dedans(b, ou)]
      // Le premier est celui dont l'angle compte : le bras, puis l'avant-bras.
      const joint = this.monde.createImpulseJoint(axe ? R.JointData.revolute(la, ici, vecteur(axe)) : R.JointData.spherical(la, ici), autre, un, true)
      joint.setContactsEnabled(false)
      if (angles) (joint as InstanceType<Rapier['RevoluteImpulseJoint']>).setLimits(...angles)
      return joint
    })
  }

  /** Rend la mémoire du moteur : elle n'est pas à JavaScript. */
  fermer(): void {
    this.monde.free()
  }

  /** Avance d'un pas. */
  avancer(): void {
    this.lieu.objets.forEach(({ forme }, n) => forme.genre === 'voiture' && this.rouler(this.corps[n]!))
    this.monde.step()
  }

  /** Écrit la place d'un objet : son milieu, puis son quaternion. Faux s'il n'a pas bougé. */
  lire(n: number, places: Float32Array): boolean {
    const corps = this.corps[n]!
    if (!corps.isEnabled() || corps.isFixed() || corps.isSleeping()) return false
    this.retenir(corps)
    const { x, y, z } = corps.translation()
    const tour = corps.rotation()
    places.set([x, y, z, tour.x, tour.y, tour.z, tour.w], n * 7)
    if (y < PERDU) corps.setEnabled(false)
    return true
  }

  vitesse(n: number): { x: number; y: number; z: number } {
    return this.corps[n]!.linvel()
  }

  /** Il est là maintenant : ce qu'il touche est poussé, ou l'arrête. Null : il n'y est plus. */
  passer(qui: object, ou: Passant | null): void {
    const { R } = this
    let corps = this.passants.get(qui)
    if (!ou) return void corps?.setEnabled(false)
    const la = { x: ou.x, y: ou.y + SOUS_LES_PIEDS + ou.hauteur / 2, z: ou.z }
    if (!corps) {
      corps = this.monde.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(la.x, la.y, la.z))
      this.monde.createCollider(R.ColliderDesc.capsule((ou.hauteur - SOUS_LES_PIEDS) / 2 - EPAIS, EPAIS).setFriction(0.2), corps)
      this.passants.set(qui, corps)
      return
    }
    const { x, y, z } = corps.translation()
    if (!corps.isEnabled() || Math.hypot(la.x - x, la.y - y, la.z - z) > AILLEURS) {
      corps.setEnabled(true)
      corps.setTranslation(la, true)
    }
    corps.setNextKinematicTranslation(la)
  }

  /** Il ne tenait que d'un bloc : ses morceaux se séparent. */
  casser(ensemble: number): void {
    const { de, a, solide, verre } = this.lieu.ensembles[ensemble]!
    const bloc = this.blocs[ensemble]
    if (bloc) this.monde.removeCollider(bloc, true)
    this.blocs[ensemble] = null
    for (let n = de; n < a; n++) {
      const corps = this.corps[n]!
      corps.setBodyType(this.R.RigidBodyType.Dynamic, true)
      if (verre) continue
      const { x, z } = corps.translation()
      const loin = Math.hypot(x - solide.x, z - solide.z) || 1
      corps.setLinvel({ x: ((x - solide.x) / loin) * ECLATE, y: 0, z: ((z - solide.z) / loin) * ECLATE }, true)
    }
  }

  /** Pousse un objet. Renvoie la vitesse qu'il prend, en m/s : 0 s'il est trop loin. */
  pousser(n: number, souffle: Souffle): number {
    const corps = this.corps[n]!
    if (!corps.isEnabled() || corps.isFixed()) return 0
    const { x, y, z, vers } = souffle
    const { prise } = this.lieu.objets[n]!
    const proche = this.auPlusPres(corps, n, [x, y, z])
    const loin = Math.hypot(proche[0] - x, proche[1] - y, proche[2] - z)
    if (loin > souffle.rayon) return 0
    const milieu = corps.worldCom()
    const force = souffle.vitesse * prise * (1 - (1 - AU_BORD) * (loin / souffle.rayon))
    const autour: Point = [milieu.x - x, milieu.y - y, milieu.z - z]
    const ecart = Math.hypot(...autour) || 1
    const [part, haut] = vers ? [ECARTE, SOULEVE] : [1, SOULEVE_AUTOUR]
    const sens = autour.map((axe, i) => (axe / ecart) * part + (vers?.[i] ?? 0) + (i === 1 ? haut : 0)) as [number, number, number]
    const long = Math.hypot(...sens) || 1
    const [dx, dy, dz] = [sens[0] / long, sens[1] / long, sens[2] / long]
    // Déjà lancé dans ce sens, il ne prend que ce qui lui manque : un souffle qui dure n'accélère pas sans fin.
    const deja = corps.linvel()
    const plus = Math.max(0, force - (deja.x * dx + deja.y * dy + deja.z * dz))
    corps.setLinvel({ x: deja.x + dx * plus, y: deja.y + dy * plus, z: deja.z + dz * plus }, true)
    // Pris de côté, il part en tournant.
    const [bx, by, bz] = [proche[0] - milieu.x, proche[1] - milieu.y, proche[2] - milieu.z]
    const bras = Math.max(0.12, this.boitiers[n]!.demi.reduce((somme, demi) => somme + demi * demi, 0))
    const vire = (0.5 * plus) / bras
    const tour = corps.angvel()
    corps.setAngvel({ x: tour.x + (by * dz - bz * dy) * vire, y: tour.y + (bz * dx - bx * dz) * vire, z: tour.z + (bx * dy - by * dx) * vire }, true)
    return force
  }

  /** Lâche ce qui est attaché là. */
  rompre(attache: number): void {
    const joint = this.joints[attache]
    if (joint) this.monde.removeImpulseJoint(joint, true)
    this.joints[attache] = null
  }

  private poser({ forme, x, y, z, tour = [0, 0, 0, 1], dense }: ObjetLibre, fige: boolean): Rigide {
    const { R } = this
    const decrit = (fige ? R.RigidBodyDesc.fixed() : R.RigidBodyDesc.dynamic())
      .setTranslation(x, y, z)
      .setRotation({ x: tour[0], y: tour[1], z: tour[2], w: tour[3] })
      .setLinearDamping(0.05)
      .setAngularDamping(forme.genre === 'boule' ? 0.05 : 0.5)
    const corps = this.monde.createRigidBody(decrit)
    for (const collision of this.enveloppes(forme)) this.monde.createCollider(collision.setDensity(dense), corps)
    return corps
  }

  private enveloppes(forme: ObjetLibre['forme']): Collision[] {
    const { ColliderDesc } = this.R
    switch (forme.genre) {
      case 'boite': {
        const [l, h, p] = forme.taille
        return [ColliderDesc.cuboid(l / 2, h / 2, p / 2).setFriction(0.7)]
      }
      case 'cylindre':
        return [ColliderDesc.cylinder(forme.hauteur / 2, forme.rayon).setFriction(0.5).setRestitution(0.2)]
      case 'boule':
        return [ColliderDesc.ball(forme.rayon).setFriction(0.4)]
      case 'eclat': {
        const points = forme.contour.flatMap(([u, v]) => [u, v, -forme.epais / 2, u, v, forme.epais / 2])
        return [ColliderDesc.convexHull(new Float32Array(points))!.setFriction(0.35)]
      }
      case 'voiture': {
        const [caisse, cabine] = boitiersDeVoiture(forme.modele)
        const rond = 0.12
        const [l, h, p] = caisse.demi
        return [
          ColliderDesc.roundCuboid(l - rond, h - rond, p - rond, rond).setTranslation(...caisse.milieu),
          ColliderDesc.cuboid(...cabine.demi).setTranslation(...cabine.milieu),
        ].map((collision) => collision.setFriction(ROULE).setFrictionCombineRule(this.R.CoefficientCombineRule.Min))
      }
    }
  }

  /** Un solide de la ville, tel que le moteur le veut. */
  private enDur({ forme, x, z, bas, haut, sin, cos, demiL, demiP }: Solide): Collision {
    const { ColliderDesc } = this.R
    const h = (haut - bas) / 2
    const angle = Math.atan2(sin, cos) / 2
    const decrit =
      forme === 'cylindre' ? ColliderDesc.cylinder(h, demiL)
      : forme === 'boite' ? ColliderDesc.cuboid(demiL, h, demiP)
      : ColliderDesc.convexHull(new Float32Array([-demiL, -h, -demiP, demiL, -h, -demiP, -demiL, -h, demiP, demiL, -h, demiP, -demiL, h, demiP, demiL, h, demiP]))!
    return decrit.setTranslation(x, bas + h, z).setRotation({ x: 0, y: Math.sin(angle), z: 0, w: Math.cos(angle) }).setFriction(0.7)
  }

  /** Ce point de la ville, dans le repère de cet objet. */
  private dedans(n: number, [x, y, z]: Point): { x: number; y: number; z: number } {
    const corps = this.corps[n]!
    const [ou, tour] = [corps.translation(), corps.rotation()]
    return vecteur(tourner([x - ou.x, y - ou.y, z - ou.z], [-tour.x, -tour.y, -tour.z, tour.w]))
  }

  /** Le point de cet objet le plus proche de celui-là. */
  private auPlusPres(corps: Rigide, n: number, point: Point): [number, number, number] {
    const { milieu, demi } = this.boitiers[n]!
    const la = this.dedans(n, point)
    const borne = [la.x, la.y, la.z].map((axe, i) => milieu[i]! + Math.min(demi[i]!, Math.max(-demi[i]!, axe - milieu[i]!))) as [number, number, number]
    const [ou, tour] = [corps.translation(), corps.rotation()]
    const [x, y, z] = tourner(borne, [tour.x, tour.y, tour.z, tour.w])
    return [ou.x + x, ou.y + y, ou.z + z]
  }

  private retenir(corps: Rigide): void {
    const { x, y, z } = corps.linvel()
    const vite = Math.hypot(x, y, z)
    if (vite > TROP_VITE) corps.setLinvel({ x: (x * TROP_VITE) / vite, y: (y * TROP_VITE) / vite, z: (z * TROP_VITE) / vite }, true)
    const tour = corps.angvel()
    const tourne = Math.hypot(tour.x, tour.y, tour.z)
    if (tourne > TOURNIS) corps.setAngvel({ x: (tour.x * TOURNIS) / tourne, y: (tour.y * TOURNIS) / tourne, z: (tour.z * TOURNIS) / tourne }, true)
  }

  /** Ses roues : elles roulent devant elle, et accrochent de côté. Sur le flanc ou sur le toit, elle racle. */
  private rouler(corps: Rigide): void {
    if (corps.isSleeping()) return
    const { x, y, z, w } = corps.rotation()
    const [, droite] = tourner([0, 1, 0], [x, y, z, w])
    const surSesRoues = droite > 0.7
    for (let i = 0; i < corps.numColliders(); i++) corps.collider(i).setFriction(surSesRoues ? ROULE : SUR_LE_TOIT)
    if (!surSesRoues) return
    const [cx, cy, cz] = tourner([1, 0, 0], [x, y, z, w])
    const va = corps.linvel()
    const cote = (va.x * cx + va.y * cy + va.z * cz) * DE_COTE
    if (Math.abs(cote) > 0.01) corps.setLinvel({ x: va.x - cote * cx, y: va.y - cote * cy, z: va.z - cote * cz }, false)
  }
}
