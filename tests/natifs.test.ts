import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import { lireLesMouvements, Moule, mouvementsDeBase } from '../src/affichage/moule'
import { deuxieme } from '../src/persos/deuxieme'

/** Un fichier de gestes quelconque joue ici le rôle d'un fichier natif : il doit arriver sans être transposé. */
const fichier = () => import('../src/persos/deuxieme/gestes.glb?inline')
/** Sa fiche sans ses gestes natifs : le témoin. */
const { natifs: _, ...sansNatifs } = deuxieme.apparence
const avec = (noms: string[]) => Moule.entier({ ...sansNatifs, natifs: { fichier, noms } }, communs)
// Ses habits peints sont des images : ici, sans navigateur, on fait comme si elles étaient lues.
vi.stubGlobal('self', globalThis)
vi.stubGlobal('createImageBitmap', async () => ({ width: 1, height: 1, close() {} }))
const communs = await mouvementsDeBase()
const valeurs = (moule: { animations: ReadonlyMap<string, { tracks: readonly { name: string; values: ArrayLike<number> }[] }> }, nom: string) =>
  moule.animations.get(nom)!.tracks.map((piste) => [piste.name, Array.from(piste.values)])

describe('les gestes natifs', () => {
  it('arrivent tels quels, et seuls les noms listés changent', async () => {
    const [temoin, neuf, brut] = await Promise.all([Moule.entier(sansNatifs, communs), avec(['Son attente']), lireLesMouvements(fichier)])
    expect(valeurs(neuf, 'Son attente')).toEqual(valeurs(brut, 'Son attente'))
    expect(valeurs(temoin, 'Son attente')).not.toEqual(valeurs(brut, 'Son attente'))
    for (const nom of ['Marche', 'Course', 'Son baillement']) expect(valeurs(neuf, nom)).toEqual(valeurs(temoin, nom))
  })

  it('ceux de sa fiche se chargent : la marche calme, et sa main dessinée doigt par doigt', async () => {
    const moule = await Moule.entier(deuxieme.apparence, communs)
    expect(moule.infos.Marche!.vitesse).toBeCloseTo(1.04, 2)
    const doigts = moule.animations.get('Main posture')!.tracks.map((piste) => piste.name.split('.')[0])
    expect(doigts).toEqual(expect.arrayContaining(['index1G', 'petit3G', 'pouce1D']))
  })

  it('ses occupations gardent les pieds de son attente : rien ne saute de l’une à l’autre', async () => {
    const moule = await Moule.entier(deuxieme.apparence, communs)
    const depart = (nom: string) => new Map(moule.animations.get(nom)!.tracks.map((piste) => [piste.name, Array.from(piste.values.slice(0, piste.getValueSize()))]))
    const repos = depart('Repos')
    for (const nom of ['Son poing dans la paume', 'Ses petards', 'Son baillement']) {
      for (const [piste, pose] of depart(nom)) if (/^(bassin|cuisse|mollet|pied)/.test(piste)) expect(pose).toEqual(repos.get(piste))
    }
  })

  it('un geste absent arrête le chargement', async () => {
    await expect(avec(['Pas un geste'])).rejects.toThrow('introuvable')
  })
})

/** Ce que `sources-perso/deuxieme/natifs/aller_retour.py` a écrit : un geste d'essai fait dans Blender, et la pose que Blender montrait à chaque instant. */
const DOSSIER = process.env.ALLER_RETOUR ?? ''
interface Instant { t: number; os: Record<string, [number, number, number, number, number, number, number]> }

describe.runIf(existsSync(`${DOSSIER}/essai.glb`))('l’aller-retour avec Blender', () => {
  it('le jeu prend la même pose que Blender', async () => {
    const essai = async () => ({ default: `data:;base64,${readFileSync(`${DOSSIER}/essai.glb`).toString('base64')}` })
    const moule = await Moule.entier({ ...deuxieme.apparence, natifs: { fichier: essai, noms: ['Son attente'] } }, communs)
    const attendu: Instant[] = JSON.parse(readFileSync(`${DOSSIER}/attendu.json`, 'utf8'))
    const { modele } = moule.tirer()
    modele.updateMatrixWorld(true)
    const repos = new Map(Object.keys(attendu[0]!.os).map((nom) => [nom, modele.getObjectByName(nom)!.getWorldQuaternion(new THREE.Quaternion()).invert()]))
    const mixeur = new THREE.AnimationMixer(modele)
    mixeur.clipAction(moule.animations.get('Son attente')!).setLoop(THREE.LoopOnce, 1).play().clampWhenFinished = true
    let [loin, angle, ou, tourne] = [0, 0, '', '']
    for (const { t, os } of attendu) {
      mixeur.setTime(t)
      modele.updateMatrixWorld(true)
      for (const [nom, [x, y, z, ...q]] of Object.entries(os)) {
        const un = modele.getObjectByName(nom)!
        const d = un.getWorldPosition(new THREE.Vector3()).distanceTo(new THREE.Vector3(x, y, z)) * 1000
        const a = THREE.MathUtils.radToDeg(un.getWorldQuaternion(new THREE.Quaternion()).multiply(repos.get(nom)!).angleTo(new THREE.Quaternion(...q)))
        if (d > loin) [loin, ou] = [d, `${nom} à ${t}`]
        if (a > angle) [angle, tourne] = [a, `${nom} à ${t}`]
      }
    }
    console.log(`Écart au pire : ${loin.toFixed(3)} mm (${ou}), ${angle.toFixed(3)}° (${tourne}), sur ${repos.size} os et ${attendu.length} instants`)
    expect(loin).toBeLessThan(2)
    expect(angle).toBeLessThan(0.5)
  })
})

/** Pour refaire ses gestes à partir de ceux du jeu : `BASE=sortie.json npx vitest run tests/natifs.test.ts` écrit la pose de chaque os, telle que le jeu la joue. */
const MOMENTS: Record<string, number[]> = {
  'Son attente': [0, 0.25, 0.5, 0.75],
  'Son poing dans la paume': [0.2, 0.4, 0.52, 0.64],
  'Ses petards': [0.23, 0.43, 0.575, 0.8],
  'Son baillement': [0.2, 0.4, 0.6, 0.8],
  Marche: [0, 0.25, 0.5, 0.75],
  Course: [0, 0.25, 0.5, 0.75],
}

describe.runIf(process.env.BASE)('les gestes du jeu, pour Blender', () => {
  it('s’écrivent', async () => {
    const moule = await Moule.entier(deuxieme.apparence, communs)
    const poses = Object.entries(MOMENTS).flatMap(([nom, moments]) => {
      const { modele } = moule.tirer()
      modele.updateMatrixWorld(true)
      const os: THREE.Bone[] = []
      modele.traverse((n) => void ((n as THREE.Bone).isBone && os.push(n as THREE.Bone)))
      const repos = new Map(os.map((un) => [un, un.getWorldQuaternion(new THREE.Quaternion()).invert()]))
      const clip = moule.animations.get(nom)!
      const mixeur = new THREE.AnimationMixer(modele)
      mixeur.clipAction(clip).play()
      return moments.map((a) => {
        mixeur.setTime(a * clip.duration)
        modele.updateMatrixWorld(true)
        const pose = os.map((un) => {
          const q = un.getWorldQuaternion(new THREE.Quaternion()).multiply(repos.get(un)!)
          return [un.name, [...un.getWorldPosition(new THREE.Vector3()).toArray(), q.x, q.y, q.z, q.w]]
        })
        return { nom, a, os: Object.fromEntries(pose) }
      })
    })
    writeFileSync(process.env.BASE!, JSON.stringify(poses))
  })
})
