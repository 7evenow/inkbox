import * as THREE from 'three'
import type { Repos } from '../../../affichage/repos'

/** Les os d'un bras, de la manche au bout des doigts, et ceux d'une jambe, avec la toile de son pantalon. */
const OS_DU_BRAS = ['bras', 'deltoide', 'manche', 'avantbras', 'main', 'doigts', 'bouts', 'pouce']
const OS_DE_LA_JAMBE = ['cuisse', 'toile1', 'mollet', 'toile2', 'pied', 'pointe', 'bas']
/** Pour les reconnaître, le bras droit est compté 10 m plus loin, les jambes 20 m, et le reste du corps bien au-delà. */
const [BRAS_DROIT, JAMBES, AILLEURS] = [10, 20, 100]

/** Pour chaque sommet, au repos : sa place, et sa distance au poignet, positive vers le coude. Pour une jambe : sa hauteur. C'est par là que l'encre grimpe sur lui. */
export function mesurerLesMembres(repos: Repos): (sommet: number) => number[] {
  const bras = (['G', 'D'] as const).map((cote) => {
    const poignet = repos.os(`main${cote}`)
    return {
      siens: repos.numeros(OS_DU_BRAS.map((nom) => nom + cote)),
      poignet,
      versLeCoude: repos.os(`avantbras${cote}`).sub(poignet).normalize(),
      debut: cote === 'G' ? 0 : BRAS_DROIT,
    }
  })
  const jambes = repos.numeros(OS_DE_LA_JAMBE.flatMap((nom) => [nom + 'G', nom + 'D']))
  const place = new THREE.Vector3()
  return (sommet) => {
    const { x, y, z } = repos.sommet(sommet, place)
    const sien = bras.find(({ siens }) => repos.portePar(sommet, siens) > 0.5)
    let loin = AILLEURS
    if (sien) loin = sien.debut + place.sub(sien.poignet).dot(sien.versLeCoude)
    else if (repos.portePar(sommet, jambes) > 0.5) loin = JAMBES + y
    return [x, y, z, loin]
  }
}
