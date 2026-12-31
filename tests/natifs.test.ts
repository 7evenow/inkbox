import { existsSync, readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import { lireLesMouvements, Moule, mouvementsDeBase } from '../src/affichage/moule'
import { deuxieme } from '../src/persos/deuxieme'

/** Un fichier de gestes quelconque joue ici le rôle d'un fichier natif : il doit arriver sans être transposé. */
const fichier = () => import('../src/persos/deuxieme/gestes.glb?inline')
const avec = (noms: string[]) => Moule.entier({ ...deuxieme.apparence, natifs: { fichier, noms } }, communs)
// Ses habits peints sont des images : ici, sans navigateur, on fait comme si elles étaient lues.
vi.stubGlobal('self', globalThis)
vi.stubGlobal('createImageBitmap', async () => ({ width: 1, height: 1, close() {} }))
const communs = await mouvementsDeBase()
const valeurs = (moule: { animations: ReadonlyMap<string, { tracks: readonly { name: string; values: ArrayLike<number> }[] }> }, nom: string) =>
  moule.animations.get(nom)!.tracks.map((piste) => [piste.name, Array.from(piste.values)])

describe('les gestes natifs', () => {
  it('arrivent tels quels, et seuls les noms listés changent', async () => {
    const [temoin, neuf, brut] = await Promise.all([Moule.entier(deuxieme.apparence, communs), avec(['Son attente']), lireLesMouvements(fichier)])
    expect(valeurs(neuf, 'Son attente')).toEqual(valeurs(brut, 'Son attente'))
    expect(valeurs(temoin, 'Son attente')).not.toEqual(valeurs(brut, 'Son attente'))
    for (const nom of ['Marche', 'Course', 'Son baillement']) expect(valeurs(neuf, nom)).toEqual(valeurs(temoin, nom))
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
