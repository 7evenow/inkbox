/** Les corrections d'animation de l'éditeur : ce qu'elles changent, ce qu'elles laissent, et ce que les fichiers nomment. */
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { type Correction, correctionA, type Corrections, corriger, osTouches } from '../src/affichage/corrections'
import DE_BASE from '../src/affichage/corrections.json'
import DU_MANNEQUIN from '../src/affichage/mannequin.corrections.json'
import { type Fichier, lireLesMouvements } from '../src/affichage/moule'
import DES_SCENES from '../src/cinematique/corrections.json'
import DES_ENNEMIS from '../src/ennemis/corrections.json'
import DU_DEUXIEME from '../src/persos/deuxieme/corrections.json'
import DU_PREMIER from '../src/persos/premier/corrections.json'
import DES_PASSANTS from '../src/pnj/corrections.json'

const autourDeX = (degres: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), THREE.MathUtils.degToRad(degres))
const AXE = autourDeX(30).toArray()
const degresDe = (q: THREE.Quaternion) => THREE.MathUtils.radToDeg(2 * Math.atan2(q.x, q.w))

/** Un bras qui ne bouge pas, pendant une seconde. */
const clip = () => new THREE.AnimationClip('essai', 1, [new THREE.QuaternionKeyframeTrack('bras.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1])])
const REPOS = () => ({ quaternion: autourDeX(10), position: new THREE.Vector3(0, 1, 0) })

function lire(animation: THREE.AnimationClip, nom: string, t: number): number[] {
  const piste = animation.tracks.find((p) => p.name === nom)! as unknown as { createInterpolant(): { evaluate(t: number): number[] } }
  return [...piste.createInterpolant().evaluate(t)]
}
const bras = (animation: THREE.AnimationClip, t: number) => degresDe(new THREE.Quaternion().fromArray(lire(animation, 'bras.quaternion', t)))

describe('une correction', () => {
  const unPoint: Correction = { points: [{ t: 0.5, avant: 0.2, apres: 0.2, os: { bras: AXE } }] }

  it('change son instant, arrive et repart, et laisse le reste', () => {
    const origine = clip()
    const corrigee = corriger(origine, unPoint, false, REPOS)
    expect(bras(corrigee, 0.5)).toBeCloseTo(30, 3)
    expect(bras(corrigee, 0.4)).toBeCloseTo(15, 0)
    for (const t of [0, 0.25, 0.75, 1]) expect(bras(corrigee, t)).toBeCloseTo(0, 3)
    expect(bras(origine, 0.5)).toBe(0)
  })

  it('passe d’un point à un autre proche sans revenir à l’origine', () => {
    const deux: Correction = { points: [...unPoint.points!, { t: 0.8, avant: 0.2, apres: 0.1, os: { bras: AXE } }] }
    const corrigee = corriger(clip(), deux, false, REPOS)
    for (const t of [0.5, 0.6, 0.65, 0.7, 0.8]) expect(bras(corrigee, t)).toBeCloseTo(30, 3)
    expect(bras(corrigee, 0.95)).toBeCloseTo(0, 3)
  })

  it('fait le tour d’une boucle', () => {
    const debut: Correction = { points: [{ t: 0, avant: 0.2, apres: 0.2, os: { bras: AXE } }] }
    const corrigee = corriger(clip(), debut, true, REPOS)
    expect(bras(corrigee, 1)).toBeCloseTo(30, 3)
    expect(bras(corrigee, 0.9)).toBeCloseTo(15, 0)
    expect(bras(corriger(clip(), debut, false, REPOS), 1)).toBeCloseTo(0, 3)
  })

  it('peut valoir sur toute l’animation, et un point s’y ajoute', () => {
    const tout: Correction = { toute: { os: { bras: AXE } }, points: unPoint.points }
    const corrigee = corriger(clip(), tout, false, REPOS)
    expect(bras(corrigee, 0)).toBeCloseTo(30, 3)
    expect(bras(corrigee, 0.5)).toBeCloseTo(60, 3)
  })

  it('tient un os que l’animation ne bouge pas, depuis son repos, et déplace le bassin', () => {
    const corrigee = corriger(clip(), { toute: { os: { tete: AXE }, place: [0, -0.2, 0] } }, false, REPOS)
    expect(degresDe(new THREE.Quaternion().fromArray(lire(corrigee, 'tete.quaternion', 0.5)))).toBeCloseTo(40, 3)
    expect(lire(corrigee, 'bassin.position', 0.5)[1]).toBeCloseTo(0.8, 5)
  })

  it('n’ajoute rien quand il n’y a rien à corriger', () => {
    const origine = clip()
    expect(corriger(origine, {}, false, REPOS)).toBe(origine)
    expect(correctionA(unPoint, 0.1, 1, false).os.size).toBe(0)
  })
})

// Vérifié par `npm run types` : ce que TypeScript lit d'un fichier enregistré où chaque point touche d'autres os.
// S'il ne passe plus, le prochain enregistrement depuis le hub cassera la vérification.
const points = [
  { t: 0.1, avant: 0.1, apres: 0.1, os: { brasG: [0, 0, 0, 1] } },
  { t: 0.3, avant: 0.1, apres: 0.1, os: { brasD: [0, 0, 0, 1] }, place: [0, 0.1, 0] },
]
const enregistre = { Sprint: { toute: { os: {} }, points }, Course: { points: [] } }

describe('un fichier enregistré par l’éditeur', () => {
  it('se lit même quand ses points ne touchent pas les mêmes os', () => {
    const corrections: Corrections = enregistre
    expect([...osTouches(corrections.Sprint!)]).toEqual(['brasG', 'brasD'])
  })
})

/** Chaque fichier de corrections, avec les modèles qu'il corrige. */
const GROUPES: readonly [string, Corrections, Fichier[]][] = [
  ['de base', DE_BASE, [() => import('../src/affichage/mouvements.glb?inline'), () => import('../src/affichage/rue/gestes.glb?inline')]],
  ['du mannequin', DU_MANNEQUIN, [() => import('../src/affichage/mannequin-gestes.glb?inline')]],
  ['du premier', DU_PREMIER, [() => import('../src/persos/premier/premier.glb?inline'), () => import('../src/persos/premier/encaisses.glb?inline')]],
  ['du deuxième', DU_DEUXIEME, [() => import('../src/persos/deuxieme/gestes.glb?inline'), () => import('../src/persos/deuxieme/boss.glb?inline'), () => import('../src/persos/deuxieme/encaisses.glb?inline')]],
  ['des ennemis', DES_ENNEMIS, [() => import('../src/ennemis/gestes.glb?inline')]],
  ['des passants', DES_PASSANTS, [() => import('../src/pnj/gestes.glb?inline')]],
  [
    'des scènes',
    DES_SCENES,
    [
      () => import('../src/cinematique/gestes.glb?inline'),
      () => import('../src/cinematique/duel/gestes.glb?inline'),
      () => import('../src/cinematique/mue/gestes.glb?inline'),
      () => import('../src/cinematique/final/gestes.glb?inline'),
      () => import('../src/cinematique/fuite/gestes.glb?inline'),
    ],
  ],
]

describe.each(GROUPES)('les corrections %s', (_, corrections, fichiers) => {
  it('nomment des animations qui existent : sinon elles se perdraient sans rien dire', async () => {
    const connues = new Set((await Promise.all(fichiers.map((f) => lireLesMouvements(f)))).flatMap(({ animations }) => [...animations.keys()]))
    expect(Object.keys(corrections).filter((nom) => !connues.has(nom))).toEqual([])
  })
})
