import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { CorpsCommun } from '../../src/affichage/corps-commun'
import { auSolDe, Poignets, retenu } from '../../src/persos/deuxieme/affichage/poignets'
import { filmer, moule } from './filmer'

const deg = THREE.MathUtils.degToRad
type Main = { cote: 'G' | 'D'; os: THREE.Object3D; repos: THREE.Quaternion; long: THREE.Vector3; normale: THREE.Vector3 }

/** Joue des ordres, et relève à chaque image de combien chaque main a tourné, avant puis après la limite. */
function relever(duree: number, ordres: Parameters<typeof filmer>[1], ips = 60) {
  const vus: Record<'G' | 'D', { avant: THREE.Quaternion; apres: THREE.Quaternion }[]> = { G: [], D: [] }
  filmer(duree, ordres, { avant: 0, ips, regler: (gestes) => {
    const poignets = (gestes as unknown as { poignets: Poignets }).poignets
    const mains = (poignets as unknown as { mains: Main[] }).mains
    const avancer = poignets.avancer.bind(poignets)
    poignets.avancer = (...donne) => {
      const avant = mains.map(({ os }) => os.quaternion.clone())
      avancer(...donne)
      mains.forEach(({ cote, os }, i) => vus[cote].push({ avant: avant[i]!, apres: os.quaternion.clone() }))
    }
  } })
  return vus
}
const plusVif = (suite: readonly THREE.Quaternion[]) => suite.slice(1).reduce((pire, q, i) => Math.max(pire, q.angleTo(suite[i]!)), 0)

describe('ses poignets', () => {
  it('ne changent rien sous 24°, freinent ensuite, et ne passent jamais 30°', () => {
    expect(retenu(deg(-23))).toBe(deg(-23))
    let avant = 0
    for (let a = 0; a <= 90; a++) {
      const ici = retenu(deg(a))
      expect(ici).toBeGreaterThanOrEqual(avant)
      expect(ici).toBeLessThanOrEqual(deg(30) + 1e-9)
      avant = ici
    }
  })

  it('une main posée au sol reste libre', () => {
    expect(auSolDe(0.08)).toBe(1)
    expect(auSolDe(0.5)).toBe(0)
  })

  it('gardent le pli vers la paume et la vrille', () => {
    const corps = new CorpsCommun(moule), poignets = new Poignets(corps)
    const { os, repos, long, normale } = (poignets as unknown as { mains: Main[] }).mains[0]!
    const travers = long.clone().cross(normale)
    const q = repos.clone().multiply(new THREE.Quaternion().setFromAxisAngle(travers, deg(50))).multiply(new THREE.Quaternion().setFromAxisAngle(long, deg(40)))
    os.quaternion.copy(q)
    poignets.avancer({ G: 0, D: 0 }, 1 / 60)
    expect(os.quaternion.angleTo(q)).toBeLessThan(0.01)
    os.quaternion.copy(repos).multiply(new THREE.Quaternion().setFromAxisAngle(normale, deg(70)))
    poignets.avancer({ G: 0, D: 0 }, 1 / 60)
    expect(THREE.MathUtils.radToDeg(os.quaternion.angleTo(repos))).toBeCloseTo(30, 0)
  })

  it.each([60, 144])('la limite ne fait pas sauter la main en vol, au tir chargé ni en dansant, à %i images par seconde', (ips) => {
    const scenes: Parameters<typeof filmer>[1][] = [
      (r, _, i) => { r.jeu.diriger(0, 1); r.jeu.regarder(0, 0.3); if (i === 0) { r.jeu.presser('charge'); r.jeu.garder('charge', true) } },
      (r, t, i) => { if (i === 0) { r.jeu.presser('pieds'); r.jeu.garder('pieds', true) } if (t > 1.2) r.jeu.garder('pieds', false) },
      (r, _, i) => { r.jeu.garder('pieds', false); if (i % Math.round(ips * 0.36) === 0) r.jeu.presser('pieds') },
    ]
    for (const scene of scenes) for (const main of Object.values(relever(3, scene, ips))) expect(plusVif(main.map(({ apres }) => apres))).toBeLessThan(plusVif(main.map(({ avant }) => avant)) + deg(6))
  }, 30000)
})
