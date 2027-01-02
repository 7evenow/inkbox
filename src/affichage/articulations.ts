import * as THREE from 'three'
import type { Perso } from './perso'

/** Les os d'aide du corps commun : ils font la moitié du chemin de l'os d'après. Genoux, coudes, hanches et épaules gardent ainsi leur épaisseur. */
const AIDES = { hanche: 'cuisse', genou: 'mollet', coude: 'avantbras', boule: 'bras' } as const
/** De combien l'os des doigts tourne quand le poing est fermé, en radians. */
const POING = (84 * Math.PI) / 180
const COTES = ['G', 'D'] as const
/** La main grande ouverte : de combien chaque doigt s'écarte du majeur, vers le pouce, en radians. */
const ECART = { pouce: 0.35, index: 0.2, majeur: 0.04, annulaire: -0.12, petit: -0.3 } as const
const AU_JEU = { G: { prend: 0, forme: 0 }, D: { prend: 0, forme: 0 } } as const
const FORME = new THREE.Quaternion()

/** Une main que le jeu pose lui-même. `prend` : de combien, de 0 à 1. `forme` : 1 le poing serré, 0 la main naturelle, -1 grande ouverte. */
export interface MainAuJeu {
  readonly prend: number
  readonly forme: number
}
const POSEE = new THREE.Quaternion()
/** Le modèle d'une main dessinée doigt par doigt, quand un perso en apporte un avec ses gestes natifs. */
export const MAIN_POSEE = 'Main posture'

/** Ce que le corps commun fait tout seul, dans chaque pose : ses articulations, et ses quinze doigts d'après une main plus ou moins fermée. */
export class Articulations {
  private readonly aides: readonly { aide: THREE.Object3D; de: THREE.Object3D; repos: THREE.Quaternion }[]
  private readonly mains: readonly { doigts: THREE.Object3D; repos: THREE.Quaternion; os: readonly { os: THREE.Object3D; plate: THREE.Quaternion; naturelle: THREE.Quaternion; poing: THREE.Quaternion; ouverte: THREE.Quaternion; posee?: THREE.Quaternion }[] }[]

  private readonly deltoides: readonly { deltoide: THREE.Object3D; sien: THREE.Quaternion; bras: THREE.Object3D; repos: THREE.Quaternion; envers: THREE.Quaternion; axe: THREE.Vector3 }[]

  /** À créer tant qu'il est au repos. `epaules` : le haut de ses bras ne prend que la moitié de leur vrille, comme sur les habits faits pour l'ancien squelette. */
  constructor(perso: Perso, epaules = false) {
    this.deltoides = !epaules ? [] : COTES.map((c) => {
      const [deltoide, bras] = [perso.os(`deltoide${c}`), perso.os(`bras${c}`)]
      return { deltoide, sien: deltoide.quaternion.clone(), bras, repos: bras.quaternion.clone(), envers: bras.quaternion.clone().invert(), axe: perso.os(`avantbras${c}`).position.clone().applyQuaternion(bras.quaternion).normalize() }
    })
    this.aides = COTES.flatMap((c) => Object.entries(AIDES).map(([aide, de]) => ({ aide: perso.os(aide + c), de: perso.os(de + c), repos: perso.os(de + c).quaternion.clone() })))
    const pose = (nom: string): Map<string, THREE.Quaternion> => new Map(perso.moule.animations.get(`Main ${nom}`)!.tracks.map((piste) => [piste.name.split('.')[0]!, new THREE.Quaternion().fromArray(piste.values)]))
    const [plate, naturelle, poing] = [pose('plate'), pose('naturelle'), pose('poing')]
    const dessinee = perso.moule.animations.get(MAIN_POSEE)
    const posee = new Map(dessinee?.tracks.map((piste) => [piste.name.split('.')[0]!, new THREE.Quaternion().fromArray(piste.values)]))
    this.mains = COTES.map((c) => {
      const doigts = perso.os(`doigts${c}`)
      const ecarter = ecartDe(perso, c)
      const os = [...poing.keys()].filter((nom) => nom.endsWith(c)).map((nom) => {
        const un = perso.os(nom), a = (p: ReadonlyMap<string, THREE.Quaternion>) => p.get(nom) ?? un.quaternion.clone()
        return { os: un, plate: a(plate), naturelle: a(naturelle), poing: a(poing), ouverte: ecarter(nom, a(plate)), posee: posee.get(nom) }
      })
      return { doigts, repos: doigts.quaternion.clone(), os }
    })
  }

  /** Seulement ses genoux, ses coudes, ses hanches et ses épaules : de loin, ses doigts ne se voient pas. */
  aider(): void {
    for (const { aide, de, repos } of this.aides) {
      aide.quaternion.slerpQuaternions(repos, de.quaternion, 0.5)
      aide.updateMatrixWorld(true)
    }
    for (const { deltoide, sien, bras, repos, envers, axe } of this.deltoides) {
      FORME.copy(bras.quaternion).multiply(envers)
      const [long, w] = [FORME.x * axe.x + FORME.y * axe.y + FORME.z * axe.z, FORME.w]
      // Bras retourné à l'envers de son repos, sa vrille ne veut plus rien dire.
      const vrille = 2 * Math.atan(long / (Math.abs(w) < 1e-6 ? 1e-6 : w)) * THREE.MathUtils.smoothstep(Math.hypot(long, w), 0.15, 0.4)
      deltoide.quaternion.copy(envers).multiply(FORME.setFromAxisAngle(axe, -vrille / 2)).multiply(repos).multiply(sien)
      deltoide.updateMatrixWorld(true)
    }
  }

  /**
   * À appeler une fois sa pose finie. `part` : de combien ses mains prennent la forme dessinée, de 0 à 1.
   * `natifs` : de combien ses doigts sont déjà posés par son geste, et à laisser tels : ils passent avant tout le reste. `auJeu` : ses mains que le jeu pose lui-même.
   */
  suivre(part = 0, natifs: Readonly<Record<'G' | 'D', number>> = { G: 0, D: 0 }, auJeu: Readonly<Record<'G' | 'D', MainAuJeu>> = AU_JEU): void {
    this.aider()
    for (const [i, { doigts, repos, os }] of this.mains.entries()) {
      const [natif, { prend, forme }] = [natifs[COTES[i]!], auJeu[COTES[i]!]]
      const ferme = doigts.quaternion.angleTo(repos) / POING
      const [ouvre, serre] = [THREE.MathUtils.clamp(ferme / 0.35, 0, 1), THREE.MathUtils.smoothstep(ferme, 0.38, 0.6)]
      for (const un of os) {
        if (natif > 0) POSEE.copy(un.os.quaternion)
        if (serre > 0) un.os.quaternion.slerpQuaternions(un.naturelle, un.poing, serre)
        else un.os.quaternion.slerpQuaternions(un.plate, un.naturelle, ouvre)
        if (part > 0 && un.posee) un.os.quaternion.slerp(un.posee, part)
        if (prend > 0) un.os.quaternion.slerp(FORME.slerpQuaternions(un.naturelle, forme < 0 ? un.ouverte : un.poing, Math.abs(forme)), prend)
        if (natif > 0) un.os.quaternion.slerp(POSEE, natif)
      }
      for (const un of os) un.os.updateMatrixWorld()
    }
  }
}

/** Écarte ses doigts en éventail, dans le plan de sa paume. À appeler tant qu'il est au repos. */
function ecartDe(perso: Perso, c: 'G' | 'D'): (nom: string, plate: THREE.Quaternion) => THREE.Quaternion {
  perso.modele.updateMatrixWorld(true)
  const ou = (nom: string) => new THREE.Vector3().setFromMatrixPosition(perso.os(nom + c).matrixWorld)
  const travers = ou('index1').sub(ou('petit1'))
  const normale = ou('majeur2').sub(ou('majeur1')).cross(travers).normalize()
  return (nom, plate) => {
    const combien = ECART[nom.slice(0, -2) as keyof typeof ECART]
    if (!nom.endsWith(`1${c}`) || combien === undefined) return plate
    const axe = normale.clone().transformDirection(perso.os(nom).parent!.matrixWorld.clone().invert())
    return new THREE.Quaternion().setFromAxisAngle(axe, combien).multiply(plate)
  }
}
