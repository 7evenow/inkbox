import * as THREE from 'three'
import type { Perso } from './perso'

/** Les os d'aide du corps commun : ils font la moitié du chemin de l'os d'après. Genoux, coudes, hanches et épaules gardent ainsi leur épaisseur. */
const AIDES = { hanche: 'cuisse', genou: 'mollet', coude: 'avantbras', boule: 'bras' } as const
/** De combien l'os des doigts tourne quand le poing est fermé, en radians. */
const POING = (84 * Math.PI) / 180
const COTES = ['G', 'D'] as const
const POSEE = new THREE.Quaternion()
/** Le modèle d'une main dessinée doigt par doigt, quand un perso en apporte un avec ses gestes natifs. */
export const MAIN_POSEE = 'Main posture'

/** Ce que le corps commun fait tout seul, dans chaque pose : ses articulations, et ses quinze doigts d'après une main plus ou moins fermée. */
export class Articulations {
  private readonly aides: readonly { aide: THREE.Object3D; de: THREE.Object3D; repos: THREE.Quaternion }[]
  private readonly mains: readonly { doigts: THREE.Object3D; repos: THREE.Quaternion; os: readonly { os: THREE.Object3D; plate: THREE.Quaternion; naturelle: THREE.Quaternion; poing: THREE.Quaternion; posee?: THREE.Quaternion }[] }[]

  /** À créer tant qu'il est au repos. */
  constructor(perso: Perso) {
    this.aides = COTES.flatMap((c) => Object.entries(AIDES).map(([aide, de]) => ({ aide: perso.os(aide + c), de: perso.os(de + c), repos: perso.os(de + c).quaternion.clone() })))
    const pose = (nom: string): Map<string, THREE.Quaternion> => new Map(perso.moule.animations.get(`Main ${nom}`)!.tracks.map((piste) => [piste.name.split('.')[0]!, new THREE.Quaternion().fromArray(piste.values)]))
    const [plate, naturelle, poing] = [pose('plate'), pose('naturelle'), pose('poing')]
    const dessinee = perso.moule.animations.get(MAIN_POSEE)
    const posee = new Map(dessinee?.tracks.map((piste) => [piste.name.split('.')[0]!, new THREE.Quaternion().fromArray(piste.values)]))
    this.mains = COTES.map((c) => {
      const doigts = perso.os(`doigts${c}`)
      const os = [...poing.keys()].filter((nom) => nom.endsWith(c)).map((nom) => {
        const un = perso.os(nom), a = (p: ReadonlyMap<string, THREE.Quaternion>) => p.get(nom) ?? un.quaternion.clone()
        return { os: un, plate: a(plate), naturelle: a(naturelle), poing: a(poing), posee: posee.get(nom) }
      })
      return { doigts, repos: doigts.quaternion.clone(), os }
    })
  }

  /**
   * À appeler une fois sa pose finie. `part` : de combien ses mains prennent la forme dessinée, de 0 à 1.
   * `natifs` : de combien ses doigts sont déjà posés par son geste, et à laisser tels.
   */
  suivre(part = 0, natifs = 0): void {
    for (const { aide, de, repos } of this.aides) {
      aide.quaternion.slerpQuaternions(repos, de.quaternion, 0.5)
      aide.updateMatrixWorld(true)
    }
    for (const { doigts, repos, os } of this.mains) {
      const ferme = doigts.quaternion.angleTo(repos) / POING
      const [ouvre, serre] = [THREE.MathUtils.clamp(ferme / 0.35, 0, 1), THREE.MathUtils.smoothstep(ferme, 0.38, 0.6)]
      for (const un of os) {
        if (natifs > 0) POSEE.copy(un.os.quaternion)
        if (serre > 0) un.os.quaternion.slerpQuaternions(un.naturelle, un.poing, serre)
        else un.os.quaternion.slerpQuaternions(un.plate, un.naturelle, ouvre)
        if (part > 0 && un.posee) un.os.quaternion.slerp(un.posee, part)
        if (natifs > 0) un.os.quaternion.slerp(POSEE, natifs)
      }
      for (const un of os) un.os.updateMatrixWorld()
    }
  }
}
