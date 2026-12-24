import * as THREE from 'three'

/** Les triangles de plusieurs fils ronds : tant d'anneaux chacun, et tant de côtés par anneau. */
export function trianglesDeFils(fils: number, anneaux: number, cotes: number): number[] {
  const triangles: number[] = []
  for (let n = 0; n < fils; n++) {
    for (let a = 0; a < anneaux - 1; a++) {
      for (let c = 0; c < cotes; c++) {
        const debut = (n * anneaux + a) * cotes
        const [i, j] = [debut + c, debut + ((c + 1) % cotes)]
        triangles.push(i, j + cotes, j, i, i + cotes, j + cotes)
      }
    }
  }
  return triangles
}

/** Fait un fil rond le long de ces points. `rayon` : son épaisseur à cette part de sa longueur. `place` : où commencer dans les tableaux. */
export function enrober(points: readonly THREE.Vector3[], cotes: number, rayon: (part: number) => number, positions: Float32Array, normales: Float32Array, place: number): number {
  const dernier = points.length - 1
  points.forEach((point, a) => {
    SENS.subVectors(points[Math.min(dernier, a + 1)]!, points[Math.max(0, a - 1)]!)
    enTravers(SENS, COTE, DESSUS)
    const large = rayon(a / dernier)
    for (let c = 0; c < cotes; c++) {
      const angle = (c / cotes) * Math.PI * 2
      N.copy(COTE).multiplyScalar(Math.sin(angle)).addScaledVector(DESSUS, Math.cos(angle))
      N.toArray(normales, place)
      N.multiplyScalar(large).add(point).toArray(positions, place)
      place += 3
    }
  })
  return place
}

/** Deux directions en travers de `sens`, qui en ressort de longueur 1. */
export function enTravers(sens: THREE.Vector3, cote: THREE.Vector3, dessus: THREE.Vector3): void {
  if (sens.lengthSq() < 1e-10) sens.set(0, 0, 1)
  sens.normalize()
  cote.set(sens.z, 0, -sens.x)
  if (cote.lengthSq() < 1e-6) cote.set(1, 0, 0)
  cote.normalize()
  dessus.crossVectors(sens, cote)
}

const vecteur = () => new THREE.Vector3()
const [SENS, COTE, DESSUS, N] = [vecteur(), vecteur(), vecteur(), vecteur()]
