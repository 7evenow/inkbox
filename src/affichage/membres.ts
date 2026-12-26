import * as THREE from 'three'

/** Les os d'un bras, de la manche au bout des doigts. */
const OS_DU_BRAS = ['bras', 'manche', 'cloche', 'avantbras', 'main', 'doigts', 'bouts', 'pouce']
const OS_DE_LA_JAMBE = ['cuisse', 'pan1', 'pan2', 'toile1', 'mollet', 'toile2', 'pied', 'pointe', 'bas']
/** Pour les reconnaître, le bras droit est compté 10 m plus loin, les jambes 20 m, et le reste du corps bien au-delà. */
const [BRAS_DROIT, JAMBES, AILLEURS] = [10, 20, 100]

/** Pour chaque sommet, au repos : sa place, et sa distance au poignet, positive vers le coude. Pour une jambe : sa hauteur. */
export function mesurerLesMembres(sommets: THREE.BufferGeometry, squelette: THREE.Skeleton): Float32Array {
  const [position, os, poids] = [sommets.getAttribute('position'), sommets.getAttribute('skinIndex'), sommets.getAttribute('skinWeight')]
  const mesures = new Float32Array(position.count * 4)
  const passages = squelette.bones.map((un, i) => new THREE.Matrix4().multiplyMatrices(un.matrixWorld, squelette.boneInverses[i]!))
  const cotes = (['G', 'D'] as const).map((cote) => {
    const placeDe = (nom: string) => new THREE.Vector3().setFromMatrixPosition(squelette.bones.find(({ name }) => name === nom + cote)!.matrixWorld)
    const poignet = placeDe('main')
    return {
      siens: new Set(squelette.bones.flatMap(({ name }, i) => (OS_DU_BRAS.some((nom) => name === nom + cote) ? [i] : []))),
      poignet,
      versLeCoude: placeDe('avantbras').sub(poignet).normalize(),
      debut: cote === 'G' ? 0 : BRAS_DROIT,
    }
  })
  const jambes = new Set(squelette.bones.flatMap(({ name }, i) => (OS_DE_LA_JAMBE.some((nom) => name === nom + 'G' || name === nom + 'D') ? [i] : [])))
  const [point, place, part] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i)
    place.set(0, 0, 0)
    for (let k = 0; k < 4; k++) {
      const force = poids.getComponent(i, k)
      if (force > 0) place.addScaledVector(part.copy(point).applyMatrix4(passages[os.getComponent(i, k)]!), force)
    }
    const tient = (siens: ReadonlySet<number>) => [0, 1, 2, 3].reduce((somme, k) => somme + (siens.has(os.getComponent(i, k)) ? poids.getComponent(i, k) : 0), 0) > 0.5
    const bras = cotes.find(({ siens }) => tient(siens))
    let loin = AILLEURS
    if (bras) loin = bras.debut + part.copy(place).sub(bras.poignet).dot(bras.versLeCoude)
    else if (tient(jambes)) loin = JAMBES + place.y
    mesures.set([place.x, place.y, place.z, loin], i * 4)
  }
  return mesures
}
