import * as THREE from 'three'
import { tourner } from '../../../affichage/mains'
import type { Perso } from '../../../affichage/perso'
import { melanger, palier, Ressort } from '../../../commun/maths'

/**
 * Ce que l'air et l'élan font à son corps, calculé par-dessus ses animations. En montant, ses bras restent en bas ; en tombant, l'air les lui soulève :
 * ses épaules montent et s'écartent un peu, ses coudes restent pliés et ses avant-bras, plus légers, remontent. D'autant plus qu'elle tombe vite. Lancée, elle garde sa foulée en l'air : une jambe devant, le bras opposé avec elle, le buste en avant.
 * Rien ne s'arrête jamais tout à fait. La traîne de chaque membre vient ensuite de `corps-souple.ts`.
 */

/** Entre ces deux vitesses vers le bas, en m/s, l'air prend de plus en plus. */
const PRISE = [1.5, 13] as const
/** En montant à cette vitesse, en m/s, ses bras sont retenus tout en bas. */
const MONTE = 11
/** Là où l'air pousse ses bras : sur les côtés, bien sous les épaules. Et ses avant-bras : vers le haut, un peu dehors et devant. Lancée, un bras part devant et l'autre derrière, de tant. */
const [HAUT, LEGERS, CROISES] = [-0.5, [0.2, 1, 0.4], 0.75] as const
/** Dans un saut calculé, l'air lui ouvre les épaules : ses bras s'écartent vers là, de tant de fois plus. Ses avant-bras les prolongent, un peu plus haut, de tant de degrés au plus. */
const [ECARTE, PLUS_OUVERTS, PROLONGENT, SUIVENT] = [0.02, 2.2, [0.8, 0.75, 0.2], 34] as const
/**
 * Une vraie chute, entre ces deux vitesses vers le bas, en m/s. Ses bras ne montent plus en V : ils la tiennent en équilibre, coudes souples, l'un plus haut, l'autre plus bas et en arrière,
 * et s'échangent lentement les rôles. Plus elle tombe vite, plus l'air les fait trembler.
 */
const LONGUE = [6, 12] as const
const HAUT_PERCHE = { bras: [0.84, -0.5, -0.22], avantbras: [0.5, 0.42, 0.62] } as const
const BAS_DERRIERE = { bras: [0.5, -0.8, -0.5], avantbras: [0.62, -0.72, 0.1] } as const
/** À ce rythme, en radians par seconde, et de tant. Ses jambes suivent, de tant de degrés. Et l'air qui la fait trembler, lente puis à fond : rythme, et degrés. */
/** Un genou remonte, l'autre jambe traîne derrière, le mollet replié. En degrés. */
const [GENOU_MONTE, TRAINE_DERRIERE, REPLIE] = [20, 8, [14, 24]] as const
const [S_ECHANGENT, D_AUTANT, MARCHE_EN_L_AIR, TREMBLE, FORT] = [1.9, 0.85, 13, [11, 21], [1.5, 4.5]] as const
/** De combien ses épaules se soulèvent, et ses avant-bras remontent, au plus. En degrés. */
const [SOULEVEES, REMONTENT] = [12, 62]
/** Au plus : les bras ouverts vers là, les bras retenus en montant, les cuisses décalées par la chute, le genou plié, le buste penché. En degrés. */
export const OUVERTS = 14
const [RETENUS, DECALEES, PLIE, PENCHE] = [9, 10, 16, 8]
/** Lancée : à partir de quelle vitesse, et entière à laquelle, en m/s. Ce que sa foulée ajoute à la cuisse de devant, à celle de derrière, au genou de derrière, et ce qu'elle penche en plus. En degrés. */
const [LANCEE, FOULEE, SE_PENCHE] = [[2, 6.5], [30, 24, 14], 9] as const
/** Dans un saut calculé : la part de sa foulée que la vitesse referme, et entre quelles vitesses, en m/s. Et ses jambes se croisent encore un peu, de tant de degrés, à ce rythme, en radians par seconde. */
const [SE_REFERME, SERREE, PAS, PEDALE] = [0.7, [7, 20], 9, 3.6] as const
/** De combien les membres cherchent leur équilibre dans l'air, en degrés, et à quel rythme, en radians par seconde. */
const [CHERCHE, RYTHME] = [6, 6.5]
/** La vivacité des bras, celle du reste, et celle avec laquelle tout s'installe puis s'efface. */
const [BRAS, RESTE, ENTRE] = [9, 7, 16]
/** Elle prépare sa réception ce temps-là avant le sol, en secondes : le calcul rend ses jambes à son geste. */
const PREPARE = 0.16

const [DEVANT, TRAVERS] = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)]

export class CorpsEnLAir {
  private readonly part = new Ressort()
  private readonly bras = new Ressort()
  private readonly corps = new Ressort()
  private readonly foulee = new Ressort()
  /** Quelle jambe est devant : 1 la gauche, -1 la droite. Elle passe de l'une à l'autre sans sauter, et n'en change plus une fois posée. */
  private readonly cote = new Ressort()
  private temps = 0
  private readonly longue = new Ressort()
  private tremble = 0
  private readonly sens = new THREE.Quaternion()
  private readonly axe = new THREE.Vector3()
  private readonly long = new THREE.Vector3()
  private readonly ici = new THREE.Vector3()
  private readonly rotation = new THREE.Quaternion()

  /** De combien l'air lui ouvre les bras, en degrés. */
  get ouvre(): number {
    return Math.max(0, this.bras.valeur) * this.part.valeur
  }

  constructor(private readonly perso: Perso) {}

  oublier(): void {
    for (const ressort of [this.part, this.bras, this.corps, this.foulee, this.longue]) ressort.poser(0)
    this.temps = 0
  }

  /** À appeler une fois la pose écrite. `enLAir` : elle saute ou tombe. `gaucheDevant` : sa jambe gauche est devant. `lancee` : sa foulée est entière tout de suite. */
  avancer(enLAir: boolean, vy: number, vitesse: number, avantLeSol: number, gaucheDevant: boolean, auSol: boolean, dt: number, prise: readonly [number, number] = PRISE, lancee = false): void {
    const part = this.part.avancer(enLAir ? 1 : 0, ENTRE, dt)
    const tombe = enLAir ? palier(prise[0], prise[1], -vy) : 0
    const monte = enLAir ? palier(0, MONTE, vy) : 0
    const bras = this.bras.avancer(tombe * OUVERTS - monte * RETENUS, BRAS, dt)
    const corps = this.corps.avancer(tombe, RESTE, dt)
    // Calculée dès le départ, sa foulée est déjà là : ses jambes ne se referment pas pour se rouvrir.
    // Et un long saut ne la fige pas : une grande vitesse, vers le haut ou vers le bas, la referme, et elle se rouvre au sommet.
    const ouverte = lancee ? 1 - SE_REFERME * palier(...SERREE, Math.abs(vy)) : 1
    if (lancee && enLAir && part < 0.5) this.foulee.poser(palier(...LANCEE, vitesse) * ouverte)
    const foulee = this.foulee.avancer(enLAir ? palier(...LANCEE, vitesse) * ouverte : 0, RESTE, dt)
    const pas = lancee ? Math.sin(this.temps * PEDALE) * PAS * foulee : 0
    this.temps += dt
    const longue = this.longue.avancer(lancee && enLAir ? palier(...LONGUE, -vy) : 0, RESTE, dt) * part
    const vite = palier(LONGUE[1], 27, -vy)
    this.tremble += melanger(...TREMBLE, vite) * dt
    const avant = gaucheDevant ? 1 : -1
    if (part < 0.05) this.cote.poser(avant)
    else if (enLAir) this.cote.avancer(avant, RESTE, dt)
    if (part < 0.01) return
    this.perso.place.updateMatrixWorld(true)
    // Dans le sens de son corps, pas de son cap : une explosion peut retourner l'un sans l'autre.
    this.perso.modele.getWorldQuaternion(this.sens)
    // Emportée en plein vol par une explosion, elles reviennent en douceur.
    // Au sol, ses jambes sont à son geste : la foulée ne revient pas sur elles le temps que le reste s’efface.
    const jambes = enLAir ? part * palier(0.02, PREPARE, avantLeSol) : auSol ? 0 : part
    const vague = (decalage: number): number => Math.sin(this.temps * RYTHME + decalage) * CHERCHE * corps
    const tremble = (decalage: number): number => (Math.sin(this.tremble + decalage) * 0.6 + Math.sin(this.tremble * 1.43 + decalage * 2.3) * 0.4) * melanger(...FORT, vite) * longue
    const echange = Math.cos(this.temps * S_ECHANGENT) * D_AUTANT * this.cote.valeur
    const penche = (PENCHE * corps + SE_PENCHE * foulee) * part
    this.tourner('dos', TRAVERS, penche * 0.4)
    this.tourner('torse', TRAVERS, penche * 0.6)
    this.tourner('tete', TRAVERS, -penche * 0.6)
    for (const [c, signe, decalage] of [['G', 1, 0], ['D', -1, 2.1]] as const) {
      // De 0, cette jambe est derrière, à 1, devant.
      const devant = (1 + signe * this.cote.valeur) / 2
      const croise = CROISES * (1 - 2 * devant)
      const souleve = Math.max(0, bras) / OUVERTS
      // De 0, ce bras est en bas, à 1, en haut : à l'opposé de la jambe de devant.
      const perche = (1 - signe * echange) / 2
      const mele = (quoi: 'bras' | 'avantbras', i: 0 | 1 | 2): number => melanger(BAS_DERRIERE[quoi][i], HAUT_PERCHE[quoi][i], perche)
      this.tourner(`epaule${c}`, DEVANT, signe * (SOULEVEES * souleve * part * melanger(1, 0.35 + perche, longue) + tremble(decalage + 4)))
      this.porter(`bras${c}`, `avantbras${c}`, bras * part * (lancee && bras > 0 ? PLUS_OUVERTS : 1) * (1 - longue), bras > 0 ? signe : signe * 0.4, bras > 0 ? (lancee ? ECARTE : HAUT) : -1, foulee * croise)
      this.porter(`bras${c}`, `avantbras${c}`, 180 * longue, signe * mele('bras', 0), mele('bras', 1), mele('bras', 2) + foulee * croise * 0.5, longue)
      this.tourner(`bras${c}`, DEVANT, signe * (vague(decalage) * part + tremble(decalage)))
      this.tourner(`bras${c}`, TRAVERS, vague(decalage + 1.3) * part)
      const [dehors, haut, devantElle] = lancee ? PROLONGENT : LEGERS
      this.porter(`avantbras${c}`, `main${c}`, (lancee ? SUIVENT : REMONTENT) * souleve * part * (1 - longue), signe * dehors, haut, devantElle + foulee * croise * 0.5)
      this.porter(`avantbras${c}`, `main${c}`, 180 * longue, signe * mele('avantbras', 0), mele('avantbras', 1), mele('avantbras', 2) + foulee * croise * 0.4, longue)
      this.tourner(`avantbras${c}`, DEVANT, signe * tremble(decalage + 1.1) * 1.3)
      this.tourner(`main${c}`, TRAVERS, tremble(decalage + 2.6) * 1.6)
      this.tourner(`cuisse${c}`, TRAVERS, (melanger(DECALEES * 0.5, -DECALEES, devant) * corps + melanger(FOULEE[1], -FOULEE[0], devant) * foulee + signe * pas + (signe * echange * MARCHE_EN_L_AIR + melanger(TRAINE_DERRIERE, -GENOU_MONTE, devant)) * longue + vague(decalage + 0.6) * 0.5 + tremble(decalage + 3.2) * 0.6) * jambes)
      this.tourner(`mollet${c}`, TRAVERS, (PLIE * corps * melanger(1, 0.7, devant) + FOULEE[2] * (1 - devant) * foulee + melanger(REPLIE[1], REPLIE[0], devant) * longue + Math.max(0, vague(decalage)) + Math.max(0, tremble(decalage + 5))) * jambes)
    }
  }

  /** L'air pousse cet os, qui va jusqu'au suivant, vers là (`dehors`, `haut`, `avance`), ou l'élan le retient en bas. Il ne va jamais plus loin que là. `dose` : il y va de cette part, sans limite de degrés. */
  private porter(nom: string, suivant: string, degres: number, dehors: number, haut: number, avance: number, dose?: number): void {
    const os = this.perso.os(nom)
    const vers = this.axe.set(dehors, haut, avance).normalize().applyQuaternion(this.sens)
    const long = this.long.setFromMatrixPosition(this.perso.os(suivant).matrixWorld).sub(this.ici.setFromMatrixPosition(os.matrixWorld)).normalize()
    const angle = dose === undefined ? Math.min(long.angleTo(vers), THREE.MathUtils.degToRad(Math.abs(degres))) : long.angleTo(vers) * dose
    if (angle > 1e-3) tourner(os, this.rotation.setFromAxisAngle(this.ici.crossVectors(long, vers).normalize(), angle))
  }

  /** Tourne l'os autour d'un de ses axes à elle, en degrés. */
  private tourner(nom: string, axe: THREE.Vector3, degres: number): void {
    if (Math.abs(degres) > 0.01) tourner(this.perso.os(nom), this.rotation.setFromAxisAngle(this.axe.copy(axe).applyQuaternion(this.sens), THREE.MathUtils.degToRad(degres)))
  }
}
