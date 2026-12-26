import * as THREE from 'three'

/** Un autre perso, prêt à rejoindre le premier : ce qui amène ses sommets au même endroit, et le nouveau numéro de chacun de ses os. */
export interface Greffe {
  squelette: THREE.Skeleton
  passage: THREE.Matrix4
  os: readonly number[]
}

/**
 * Tous les persos partagent un seul squelette, donc les mêmes animations. Le premier l'apporte.
 * Les os souples que l'autre est seul à avoir (ses macarons, ses pans) s'accrochent aux mêmes endroits.
 */
export function greffer(premier: THREE.Skeleton, autre: THREE.Skeleton): Greffe {
  const bones = [...premier.bones]
  const inverses = [...premier.boneInverses]
  const rangDe = (nom: string) => bones.findIndex(({ name }) => name === nom)
  // Chaque fichier range ses sommets à sa propre échelle. Un os commun, au même endroit dans les deux, donne le passage de l'une à l'autre.
  const commun = autre.bones.findIndex(({ name }) => rangDe(name) >= 0)
  const passage = premier.boneInverses[rangDe(autre.bones[commun]!.name)]!.clone().invert().multiply(autre.boneInverses[commun]!)
  const retour = passage.clone().invert()
  const os = autre.bones.map((un, i) => {
    const deja = rangDe(un.name)
    if (deja >= 0) return deja
    const parent = bones[rangDe(un.parent!.name)]
    if (!parent) throw new Error(`L'os ${un.name} n'a pas où s'accrocher`)
    parent.add(un)
    bones.push(un)
    inverses.push(autre.boneInverses[i]!.clone().multiply(retour))
    return bones.length - 1
  })
  return { squelette: new THREE.Skeleton(bones, inverses), passage, os }
}
